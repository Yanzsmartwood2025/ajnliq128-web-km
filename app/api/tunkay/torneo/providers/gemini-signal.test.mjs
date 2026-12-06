import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkGeminiSignal } from './gemini-signal.mjs'

const fixture = 'test-key-value'
const reply = (parts) => Response.json({ candidates: [{ content: { parts } }] })

test('no request on missing Gemini credentials', async () => {
  assert.deepEqual(await checkGeminiSignal(' ', () => assert.fail('unexpected fetch')), { state: 'missing' })
})

test('sends one fixed Gemini generation with credential only in header', async () => {
  let calls = 0
  const result = await checkGeminiSignal(fixture, async (url, init) => {
    calls++
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent')
    assert.equal(init.method, 'POST')
    assert.equal(init.redirect, 'error')
    assert.equal(init.cache, 'no-store')
    assert.equal(new Headers(init.headers).get('x-goog-api-key'), fixture)
    assert.ok(init.signal instanceof AbortSignal)
    assert.ok(!url.includes(fixture) && !init.body.includes(fixture))
    const body = JSON.parse(init.body)
    assert.ok(body.generationConfig.maxOutputTokens <= 64)
    assert.equal(body.contents[0].parts[0].text, 'Responde solo con las palabras: señal recibida')
    return reply([{ text: 'Señal recibida' }])
  })
  // Assertions inside the fetch are suppressed by design if the real provider throws;
  // therefore also require a successful result here.
  assert.equal(calls, 1)
  assert.deepEqual(result, { state: 'ok', http: 200 })
})

test('does not report success with thoughts only, blocked response or bad JSON', async () => {
  for (const makeResponse of [
    () => reply([{ thought: true, text: 'internal' }, { text: '  ' }]),
    () => Response.json({ promptFeedback: { blockReason: 'OTHER' } }),
    () => new Response('invalid JSON'),
    () => new Response('x'.repeat(16385)),
  ]) {
    assert.deepEqual(await checkGeminiSignal(fixture, async () => makeResponse()),
      { state: 'unavailable', http: 200 })
  }
})

test('reports only sanitized status for provider failures, never its error body', async () => {
  for (const http of [400, 401, 403, 404, 429, 503]) {
    const result = await checkGeminiSignal(fixture, async () => new Response(fixture, { status: http }))
    assert.deepEqual(result, { state: http < 500 ? 'rejected' : 'unavailable', http })
  }
  assert.deepEqual(await checkGeminiSignal(fixture, async () => { throw new Error(fixture) }),
    { state: 'unavailable' })
})

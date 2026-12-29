import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'
import { resolveEditorUrl } from '../lib/editor-origin.mjs'

async function mount(path, { user = null, loading = false, query = '', hostname = 'ajnliq128.vercel.app', pendingEditor = false, configuredEditor = '' } = {}) {
  const effects = [], redirects = [], states = []
  const timers = [], listeners = new Map(), childWindow = {}
  let cursor = 0
  const jsx = (type, props) => ({ type, props })
  const router = { replace: url => redirects.push(url), push: url => redirects.push(url), prefetch() {} }
  const modules = {
    react: { useEffect: callback => effects.push(callback), useMemo: callback => callback(), useRef: value => ({ current: value === null ? { contentWindow: childWindow } : value }), useState: value => {
      const index = cursor++; if (!(index in states)) states[index] = typeof value === 'function' ? value() : value
      return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value }]
    }, useCallback: callback => callback, useTransition: () => [false, callback => callback()] },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    './ambient-sound': { useAmbientWelcome: () => () => {}, useAmbientNavigation: () => () => {} },
    '@/lib/home-welcome': { shouldSkipWelcome: query => query.get('skipIntro') === '1' || query.get('login') === 'true' || !!query.get('next'), hasSeenWelcome: () => false, markWelcomeSeen() {} },
    './i18n-provider': { useI18n: () => ({t: key => key}), LanguageSelector: 'select' },
    'next/navigation': { useRouter: () => router, useSearchParams: () => new URLSearchParams(query) },
    '@/lib/editor-origin.mjs': { resolveEditorUrl },
    '@/lib/auth-context': { useAuth: () => ({ user, loading }) },
    '@/components/AriaLaunchScreen': { AriaLaunchScreen: 'LaunchScreen' },
    '@/lib/media-urls': { mediaUrl: path => path },
    'framer-motion': { motion: { div: 'div' }, AnimatePresence: 'div' },
  }
  const source = await readFile(new URL('../' + path, import.meta.url), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText
  const exports = {}
  const win = { location: { hostname, origin: 'https://' + hostname, search: '?' + query, href: 'https://' + hostname + '/?' + query }, history: { replaceState() {} }, addEventListener: (type, callback) => listeners.set(type, callback), removeEventListener() {}, setTimeout: (callback, delay) => { timers.push({ callback, delay }); return timers.length }, clearTimeout() {} }
  vm.runInNewContext(code, { exports, require: name => modules[name] || { default: () => null }, process: { env: { NEXT_PUBLIC_EDITOR_URL: configuredEditor } }, window: win,
    URL, URLSearchParams, AbortSignal, localStorage: { getItem: () => pendingEditor ? 'true' : null, removeItem() {} }, fetch: async () => ({ ok: true, json: async () => ({ customToken: 'fake-test-token' }) }) })
  const Component = exports.default || exports.FuegoHome
  Component()
  effects.forEach(callback => callback())
  await new Promise(resolve => setTimeout(resolve, 0))
  return { redirects, states, timers, location: win.location, async ready(origin = 'https://aria-llm.vercel.app', source = childWindow) {
    await listeners.get('message')?.({ origin, source, data: { type: 'AJN_ARIA_READY' } })
  } }
}

test('AJN waits for Firebase restoration before deciding to redirect', async () => {
  const result = await mount('app/aria/aria/page.tsx', { loading: true })
  assert.deepEqual(result.redirects, [])
})

test('anonymous arIA bridge returns to central Home login with its destination', async () => {
  const result = await mount('app/aria/aria/page.tsx')
  assert.equal(result.redirects[0], '/?login=true&skipIntro=1&next=%2Faria%2Faria')
})

test('signed-in central account opens arIA without another login', async () => {
  const result = await mount('app/aria/aria/page.tsx', { user: { getIdToken: async () => 'private-token' } })
  assert.deepEqual(result.redirects, [])
  const url = new URL(result.states[0])
  assert.equal(url.origin, 'https://aria-llm.vercel.app')
  assert.equal(url.searchParams.get('source'), 'ajnliq128')
  assert.equal(url.hash, '')
})

test('central entry uses a three-second logo and accepts readiness only from its own arIA frame', async () => {
  const result = await mount('app/aria/aria/page.tsx', { user: { getIdToken: async () => 'private-token' } })
  assert.ok(result.timers.some(timer => timer.delay === 3000))
  assert.equal(result.states[3], false)
  await result.ready('https://evil.example')
  assert.equal(result.states[3], false)
  await result.ready('https://aria-llm.vercel.app', {})
  assert.equal(result.states[3], false)
  await result.ready()
  assert.equal(result.states[3], true)
})

test('central Home resumes arIA after login', async () => {
  const result = await mount('components/fuego-home.tsx', { user: {}, query: 'skipIntro=1&login=true&next=%2Faria%2Faria' })
  assert.equal(result.redirects[0], '/aria/aria')
})

test('central Home never follows a foreign login destination', async () => {
  const result = await mount('components/fuego-home.tsx', { user: {}, query: 'skipIntro=1&login=true&next=https%3A%2F%2Fevil.example' })
  assert.deepEqual(result.redirects, [])
})


test('central Home resumes authorization only for the fixed route and a valid nonce', async () => {
  const nonce = '12345678-1234-1234-1234-123456789012'
  const valid = await mount('components/fuego-home.tsx', { user: {}, query: 'next=%2Faria%2Fsession&requestId=' + nonce })
  assert.equal(valid.redirects[0], '/aria/session?requestId=' + nonce)
  const invalid = await mount('components/fuego-home.tsx', { user: {}, query: 'next=%2Faria%2Fsession&requestId=bad' })
  assert.deepEqual(invalid.redirects, [])
})

test('AJN central Home retains installed PWA SSO redirect after signing in',async()=>{
 const nonce='12345678-1234-1234-1234-123456789012'
 const flow=await mount('components/fuego-home.tsx',{
  user:{},query:'next=%2Faria%2Fsession&requestId='+nonce+'&flow=redirect'
 })
 assert.equal(flow.redirects[0],'/aria/session?requestId='+nonce+'&flow=redirect')
});


test('central Home resumes Lumenfall after Google or email login', async () => {
  const result = await mount('components/fuego-home.tsx', { user: {}, query: 'next=%2Fjoziel%2Flumenfall' })
  assert.equal(result.redirects[0], '/joziel/lumenfall')
  const preview = await mount('components/fuego-home.tsx', { user: {}, query: 'next=%2Fjoziel%2Flumenfall&preview=door-i' })
  assert.equal(preview.redirects[0], '/joziel/lumenfall?preview=door-i')
})

test('central Home resumes the canonical Fuego game and its Aria room after Google or email login', async () => {
  for (const path of ['/juegos/fuego', '/juegos/tunkay', '/juegos/fuego/aria-sala', '/juegos/tunkay/aria-sala']) {
    const result = await mount('components/fuego-home.tsx', { user: {}, query: 'skipIntro=1&login=true&next=' + encodeURIComponent(path) })
    assert.equal(result.redirects[0], path.replace('/juegos/tunkay', '/juegos/fuego'))
  }
  const invalid = await mount('components/fuego-home.tsx', { user: {}, query: 'next=' + encodeURIComponent('/juegos/fuego/../evil') })
  assert.deepEqual(invalid.redirects, [])
})

test('Nayla Home bridge uses the verified own domain in production and keeps preview endpoint', async () => {
  for (const host of ['ajnliq128.com', 'www.ajnliq128.com', 'ajnliq128.vercel.app', 'ajn-aria.ajnliq128.com', 'ajn-joziel.ajnliq128.com']) {
    const result = await mount('components/fuego-home.tsx', {
      user: { getIdToken: async () => 'fake-test-id-token' }, hostname: host,
      configuredEditor: 'https://editor-preview.example/', pendingEditor: true,
    })
    assert.equal(result.location.href, 'https://ajn-nayla.ajnliq128.com/#authToken=fake-test-token')
  }
  const preview = await mount('components/fuego-home.tsx', {
    user: { getIdToken: async () => 'fake-test-id-token' }, hostname: 'ajnliq128-git-private.vercel.app',
    configuredEditor: 'https://editor-preview.example/', pendingEditor: true,
  })
  assert.equal(preview.location.href, 'https://editor-preview.example/#authToken=fake-test-token')
  assert.equal(resolveEditorUrl('ajnliq128.com.evil.example', 'https://editor-preview.example'), 'https://editor-preview.example')
})

test('central direct login/register query bypasses account options and opens the existing auth modal', async () => {
  const login = await mount('components/fuego-home.tsx', { query: 'skipIntro=1&login=true' })
  const register = await mount('components/fuego-home.tsx', { query: 'skipIntro=1&login=true&register=1' })
  assert.equal(login.states[2], 'login')
  assert.equal(register.states[2], 'register')
})

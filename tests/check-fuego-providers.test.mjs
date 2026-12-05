import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFuegoProviders } from '../scripts/check-fuego-providers.mjs';

test('does not send a single request in an unconfigured preview', async () => {
  const res = await checkFuegoProviders({}, () => assert.fail('no fetch expected'));
  assert.equal(res.gemini.state, 'no-usable-local-key');
  assert.equal(res.deepgram1.state, 'no-usable-local-key');
  assert.equal(res.deepgram2.state, 'no-usable-local-key');
});

test('metadata only; redacts keys, ids, provider payloads and exceptions', async () => {
  const requests = [];
  const res = await checkFuegoProviders({
    FUEGO_GEMINI_KEY:'google-hidden', FUEGO_DEEPGRAM_KEY_1:'deep-hidden-one',
    FUEGO_DEEPGRAM_KEY_2:'deep-hidden-two', FUEGO_DEEPGRAM_VOICE_1:'retained-voice',
  }, async (url, opts) => {
    requests.push({url, opts});
    if (url.includes('googleapis')) return Response.json({models:[{name:'private-model'}]});
    if (opts.headers.Authorization.endsWith('two')) return Response.json({message:'deep-hidden-two'}, {status:403});
    if (url.endsWith('/projects')) return Response.json({projects:[{project_id:'private-project-id'}]});
    return Response.json({stt:[], tts:[{canonical_name:'retained-voice'}]});
  });
  assert.deepEqual(res.gemini, {state:'metadata-ok', modelsReturned:1});
  assert.equal(res.deepgram1.models.selectedVoiceListed,true);
  assert.deepEqual(res.deepgram2,{state:'forbidden-or-restricted', http:403});
  assert.equal(res.testedSynthesis,false);
  assert.equal(requests.length,4);
  for (const {url, opts} of requests) {
    assert.equal(opts.redirect,'error');
    assert.equal(opts.method,'GET');
    assert.equal(opts.body,undefined);
    assert(!url.includes('hidden'));
  }
  for (const str of ['hidden','private-project-id','retained-voice','private-model']) assert(!JSON.stringify(res).includes(str));
  const failure = await checkFuegoProviders({FUEGO_GEMINI_KEY:'google-hidden'}, () => { throw new Error('google-hidden'); });
  assert.deepEqual(failure.gemini,{state:'unreachable-or-timeout'});
});

test('won’t choose a project at random; does not treat quota failure as invalid key', async () => {
  const res = await checkFuegoProviders({FUEGO_GEMINI_KEY:'google-hidden',FUEGO_DEEPGRAM_KEY_1:'deep-hidden-one'}, async (url) =>
    url.includes('googleapis') ? new Response(null,{status:429}) : Response.json({projects:[{project_id:'a'}, {project_id:'b'}]}));
  assert.equal(res.gemini.state,'rate-or-quota-limit');
  assert.equal(res.deepgram1.state,'metadata-ok-project-required');
});

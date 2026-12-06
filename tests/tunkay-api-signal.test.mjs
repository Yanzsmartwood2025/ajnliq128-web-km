import {test} from 'node:test'
import assert from 'node:assert/strict'
import {collectFuegoSignals,shouldCheckFuegoSignals} from '../scripts/check-fuego-provider-signal.mjs'

const baseline={VERCEL:'1',VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',
  VERCEL_GIT_COMMIT_MESSAGE:'Confirm Fuego providers [fuego-api-signal-20261206]\n\nValidated changes.'}
const now=()=>Date.parse('2026-12-06T13:30:00Z')
test('signal calls run only for the marked, time-bounded production build',()=>{
  assert.equal(shouldCheckFuegoSignals(baseline,now()),true)
  for(const override of [{VERCEL_ENV:'preview'}, {VERCEL:'0'}, {VERCEL_GIT_COMMIT_REF:'other'},
    {VERCEL_GIT_COMMIT_MESSAGE:'Future release'}, {VERCEL_GIT_COMMIT_MESSAGE:'Regular commit\n[fuego-api-signal-20261206]'}]){
    assert.equal(shouldCheckFuegoSignals({...baseline,...override},now()),false)
  }
  assert.equal(shouldCheckFuegoSignals(baseline,Date.parse('2026-12-06T16:00:00Z')),false)
})
test('report publishes statuses only, even on a broken upstream',async()=>{
  const report=await collectFuegoSignals({TUNKAY_DEEPGRAM_API_KEY:'secret-one',GEMINI_API_KEY:'secret-two'},{
    now,deepgram(key){assert.equal(key,'secret-one');return {state:'ok',http:200,rawBody:key}},
    gemini(key){assert.equal(key,'secret-two');throw new Error(key)},
  })
  assert.deepEqual(report,{checkedAt:'2026-12-06T13:30:00.000Z',deepgram:{state:'ok',http:200},gemini:{state:'unavailable'}})
})

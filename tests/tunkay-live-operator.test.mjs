import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolveTournamentOperator} from '../app/api/tunkay/torneo/live/operator.mjs'

const config={operatorEmail:'owner@example.test',operatorUid:'expected-firebase-id'}
const good={email_verified:true,email:'Owner@Example.test',uid:'expected-firebase-id'}
const from=(identity,settings=()=>config)=>({
  settings, verifyToken:async token=>{
    assert.equal(token,'testtoken.abcdefgh.abcdefgh')
    return identity()
  }
})
const send=(headers={authorization:'Bearer testtoken.abcdefgh.abcdefgh'})=>
  new Request('https://example.test/api/tunkay/torneo/live',{method:'POST',headers})

test('only the server-configured verified email and optional exact Firebase UID unlock Live',async()=>{
  assert.equal((await resolveTournamentOperator(send(),from(()=>good))).ok,true)
  for(const identity of [null,{...good,email_verified:false},{...good,email_verified:'true'},{...good,email:'other@example.test'},{...good,uid:'other-firebase-id'},{...good,uid:''},{uid:good.uid}])
    assert.deepEqual(await resolveTournamentOperator(send(),from(()=>identity)),{ok:false,status:403})
  assert.equal((await resolveTournamentOperator(send(),from(()=>good,()=>({operatorEmail:config.operatorEmail})))).ok,true)
})

test('no config, absent or bogus token, and revoked credentials fail closed',async()=>{
  for(const conf of [{},{operatorUid:config.operatorUid},{operatorEmail:' '}]){
    const r=await resolveTournamentOperator(send(),from(()=>assert.fail('verify with no config'),()=>conf))
    assert.deepEqual(r,{ok:false,status:503})
  }
  for(const headers of [{},{Authorization:'Bearer arbitrary'},{Authorization:'Bearer '+'a'.repeat(5000)}])
    assert.deepEqual(await resolveTournamentOperator(send(headers),from(()=>assert.fail('verify bogus token'))),{ok:false,status:401})
  assert.deepEqual(await resolveTournamentOperator(send(),from(()=>{throw Error('revoked')})),{ok:false,status:401})
})

test('public HTML has no exposed Live entry, legacy Live control or operator identity',async()=>{
  const html=await readFile(new URL('../public/tunkay/index.html',import.meta.url),'utf8')
  assert.match(html,/<button id="prepare-tournament"[^>]*\bhidden\b/)
  assert.match(html,/<button id="confirm-tournament"[^>]*\bhidden\b[^>]*\bdisabled\b/)
  assert.doesNotMatch(html,/data-value="live"|[A-Za-z0-9_.+-]+@[A-Za-z0-9.-]+\.(?:com|net)/i)
})

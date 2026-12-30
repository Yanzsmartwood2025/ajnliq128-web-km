import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolveOwner,ownerStatusResponse} from '../lib/security/owner-policy.mjs'

const ownerEmail='owner@example.test', ownerUid='verified-owner-firebase-uid'
const token='testtoken.abcdefgh.abcdefgh'
const config={ownerEmail,ownerUid}
const valid={uid:ownerUid,email:'Owner@Example.test',email_verified:true,auth_time:1760000000,firebase:{sign_in_provider:'google.com'}}
const current={uid:ownerUid,email:ownerEmail,emailVerified:true,disabled:false,providerData:[{providerId:'google.com'}],tokensValidAfterTime:new Date((valid.auth_time-1)*1000).toUTCString()}
const sameRequest=(headers={authorization:'Bearer '+token},url='https://example.test/api/owner/status')=>new Request(url,{headers})
const mock=({settings=config,identity=valid,account=current,verifyError=false,lookupError=false}={})=>{
  let verifyCalls=0,lookups=0
  return {settings:()=>settings,verifyToken:async (value,revoked)=>{assert.equal(value,token);assert.equal(revoked,true);verifyCalls++;if(verifyError)throw Error('revoked');return identity},getUser:async uid=>{assert.equal(uid,ownerUid);lookups++;if(lookupError)throw Error('unavailable');return account},calls:()=>({verifyCalls,lookups})}
}

test('unique configured email + UID, Google, verified, current enabled account succeeds',async()=>{
  const opt=mock()
  assert.deepEqual(await resolveOwner(sameRequest(),opt),{ok:true,uid:ownerUid,authTime:valid.auth_time})
  assert.deepEqual(opt.calls(),{verifyCalls:1,lookups:1})
})
test('missing either server identity setting fails closed before verifying',async()=>{
  for(const settings of [{},{ownerEmail},{ownerUid},{ownerEmail:' ',ownerUid},{ownerEmail,ownerUid:' '},{ownerEmail,ownerUid:'x'.repeat(129)}]){
    const opt=mock({settings})
    assert.deepEqual(await resolveOwner(sameRequest(),opt),{ok:false,status:503})
    assert.deepEqual(opt.calls(),{verifyCalls:0,lookups:0})
  }
})
test('missing, malformed, oversized token fail before Firebase',async()=>{
  for(const headers of [{},{authorization:'Bearer bad'},{authorization:'Bearer '+'y'.repeat(5000)},{'x-owner-email':ownerEmail,'x-owner-uid':ownerUid,role:'admin'}]){
    const opt=mock()
    assert.deepEqual(await resolveOwner(sameRequest(headers),opt),{ok:false,status:401})
    assert.deepEqual(opt.calls(),{verifyCalls:0,lookups:0})
  }
})
test('Firebase verifies signature, revocation and disabled account: provider error is denied',async()=>{
  const opt=mock({verifyError:true})
  assert.deepEqual(await resolveOwner(sameRequest(),opt),{ok:false,status:401})
  assert.deepEqual(opt.calls(),{verifyCalls:1,lookups:0})
})
test('non-owner UID or email, unverified/non-Google auth, admin client claims cannot bypass',async()=>{
  for(const identity of [null,{...valid,uid:'other',admin:true,role:'admin'},{...valid,email:'other@example.test'},{...valid,email_verified:false},{...valid,email_verified:'true'},{...valid,firebase:{sign_in_provider:'password'}},{...valid,firebase:undefined},{...valid,auth_time:undefined},{...valid,auth_time:-1}]){
    const opt=mock({identity})
    assert.deepEqual(await resolveOwner(sameRequest({authorization:'Bearer '+token,'x-owner-email':ownerEmail,role:'admin'},'https://example.test/api/owner/status?uid='+ownerUid),opt),{ok:false,status:403})
    assert.deepEqual(opt.calls(),{verifyCalls:1,lookups:0})
  }
})
test('current account email, verification, disabled state and Google link are rechecked',async()=>{
  for(const account of [{...current,uid:'other'},{...current,email:'new@example.test'},{...current,emailVerified:false},{...current,disabled:true},{...current,disabled:undefined},{...current,providerData:[]},{...current,providerData:[{providerId:'password'}]}]){
    assert.deepEqual(await resolveOwner(sameRequest(),mock({account})),{ok:false,status:403})
  }
})
test('record revocation cutoff updated after token verification still denies',async()=>{
  for(const tokensValidAfterTime of ['invalid',new Date((valid.auth_time+1)*1000).toUTCString()]){
    assert.deepEqual(await resolveOwner(sameRequest(),mock({account:{...current,tokensValidAfterTime}})),{ok:false,status:401})
  }
})
test('account lookup unavailable does not disclose or allow',async()=>{
  assert.deepEqual(await resolveOwner(sameRequest(),mock({lookupError:true})),{ok:false,status:503})
})
test('status route returns boolean only, never identity, no cache and no CORS',async()=>{
  for(const result of [{ok:true,uid:ownerUid},{ok:false,status:401},{ok:false,status:403},{ok:false,status:503}]){
    const response=ownerStatusResponse(result)
    assert.equal(response.status,result.ok?200:result.status)
    assert.deepEqual(await response.json(),{owner:result.ok})
    assert.match(response.headers.get('cache-control'),/no-store/)
    assert.equal(response.headers.get('vary'),'Authorization')
    assert.equal(response.headers.get('access-control-allow-origin'),null)
  }
})
test('only server-owned environment binding; status route uses same guard',async()=>{
  const adapter=await readFile(new URL('../lib/security/owner-auth.ts',import.meta.url),'utf8')
  const route=await readFile(new URL('../app/api/owner/status/route.ts',import.meta.url),'utf8')
  assert.match(adapter,/import 'server-only'/)
  assert.match(adapter,/process\.env\.AJN_OWNER_EMAIL/)
  assert.match(adapter,/process\.env\.AJN_OWNER_UID/)
  assert.doesNotMatch(adapter,/NEXT_PUBLIC_|TUNKAY_LIVE_OPERATOR_EMAIL|ARIA_LIVE_OPERATOR_UID/)
  assert.match(adapter,/adminAuth\.verifyIdToken\(token, checkRevoked\)/)
  assert.match(route,/ownerStatusResponse\(await requireOwner\(request\)\)/)
})

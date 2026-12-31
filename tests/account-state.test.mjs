import test from 'node:test'
import assert from 'node:assert/strict'
import { makeAccountStateHandlers } from '../lib/account-state/service.mjs'
import { accountStateStore } from '../lib/account-state/store.mjs'

function fixture(){
 const rows=new Map(),calls=[]
 const store={
  async read(uid,module,slot){calls.push(['read',uid,module,slot]);return rows.get(JSON.stringify([uid,module,slot]))??null},
  async cas(uid,module,slot,expected,progress){calls.push(['write',uid,module,slot]);const k=JSON.stringify([uid,module,slot]);const old=rows.get(k);if((old?.revision??0)!==expected)return null;const row={revision:expected+1,progress};rows.set(k,row);return row}
 }
 const handle=makeAccountStateHandlers({verifyToken:async token=>{
  if(!['A','B'].includes(token))throw Error('expired');return {uid:token}
 },store,validators:{'game/aria':p=>Number.isInteger(p.level)&&Object.keys(p).length===1,'game/nayla':p=>Object.keys(p).length===1&&Number.isInteger(p.level)}})
 async function req(method,token='A',module='game',slot='aria',body,query=''){
  const headers={'content-type':'application/json'};if(token)headers.authorization='Bearer '+token
  return handle(new Request('https://ajnliq128.com/api/account-state/'+module+'/'+slot+query,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)})}),module,slot)
 }
 return {req,rows,calls}
}
test('guest, expired tokens, URL identity and unknown resources denied before DB',async()=>{
 const {req,calls}=fixture();assert.equal((await req('GET',null)).status,401);assert.equal((await req('GET','expired')).status,401);assert.equal((await req('GET','A','game','aria',undefined,'?uid=B')).status,400);assert.equal((await req('GET','A','billing','balance')).status,404);assert.equal(calls.length,0)
})
test('two users, two game slots, cross-device same UID, data keys not client controlled',async()=>{
 const {req}=fixture();assert.deepEqual(await (await req('GET')).json(),{schema:1,revision:0,progress:null})
 const a=await req('PUT','A','game','aria',{expectedRevision:0,progress:{level:3}})
 assert.equal(a.status,200);assert.equal(a.headers.get('cache-control'),'private, no-store, max-age=0');assert.equal(a.headers.get('cloudflare-cdn-cache-control'),'no-store');assert.equal(a.headers.get('access-control-allow-origin'),null)
 assert.deepEqual(await (await req('GET','A')).json(),{schema:1,revision:1,progress:{level:3}})
 assert.deepEqual(await(await req('GET','B')).json(),{schema:1,revision:0,progress:null})
 assert.equal((await req('PUT','B','game','aria',{expectedRevision:0,progress:{level:7}})).status,200)
 assert.deepEqual(await(await req('GET','A')).json(),{schema:1,revision:1,progress:{level:3}})
 assert.deepEqual(await(await req('GET','A','game','nayla')).json(),{schema:1,revision:0,progress:null})
 assert.equal((await req('PUT','A','game','aria',{uid:'B',expectedRevision:1,progress:{level:9}})).status,400)
 assert.equal((await req('PUT','A','game','aria',{expectedRevision:1,progress:{level:9,user_id:'B'}})).status,400)
})
test('concurrent same revision: exactly one succeeds; conflict does not overwrite',async()=>{
 const {req}=fixture()
 const [a,b]=await Promise.all([req('PUT','A','game','aria',{expectedRevision:0,progress:{level:4}}),req('PUT','A','game','aria',{expectedRevision:0,progress:{level:5}})])
 assert.deepEqual([a.status,b.status].sort(),[200,409]);assert.deepEqual(await(a.status===409?a:b).json(),await(await req('GET')).json())
})
test('invalid, oversized, disallowed roles and unavailable modules',async()=>{
 const {req,calls}=fixture()
 assert.equal((await req('PUT','A','game','aria',{expectedRevision:-1,progress:{level:1}})).status,400)
 assert.equal((await req('PUT','A','game','aria',{expectedRevision:0,progress:{level:'x'.repeat(40000)}})).status,413)
 assert.equal((await req('PUT','A','settings','profile',{expectedRevision:0,progress:{isAdmin:true}})).status,404)
 assert.equal((await req('GET','A','music','player')).status,404)
 assert.equal(calls.length,0)
})
test('RPC store only passes structured parameters; no UID in path, no data returned to client beyond row',async()=>{
 const calls=[];const rest=async(path,init)=>{calls.push([path,JSON.parse(init.body)]);return [{revision:1,progress:{level:1}}]}
 const s=accountStateStore(rest);await s.read('A.with,(punctuation)','game','aria');await s.cas('B','game','nayla',0,{level:1})
 assert.deepEqual(calls,[['rpc/ajn_account_state_read',{p_uid:'A.with,(punctuation)',p_module:'game',p_slot:'aria'}],['rpc/ajn_account_state_write',{p_uid:'B',p_module:'game',p_slot:'nayla',p_expected:0,p_progress:{level:1}}]])
})
test('upstream errors fail closed and do not leak vendor details',async()=>{
 const handle=makeAccountStateHandlers({verifyToken:async()=>({uid:'A'}),store:{read:async()=>{throw Error('secret details')}},validators:{'game/aria':()=>true}})
 const r=await handle(new Request('https://ajnliq128.com/api/account-state/game/aria',{headers:{authorization:'Bearer A'}}),'game','aria')
 assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'STATE_UNAVAILABLE'})
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {fetchOwnerDemo} from '../lib/owner-demo/client-authorized-fetch.mjs'
const response=status=>new Response(null,{status})
test('invalid session refreshes once; same endpoint and no-store, verified gate still decides',async()=>{
 const tokens=[],requests=[]
 const r=await fetchOwnerDemo('/api/owner-demo/nayla',{getToken:async force=>{tokens.push(force);return force?'refreshed':'stale'},isCurrent:()=>true,signal:new AbortController().signal,fetcher:async(path,opts)=>{requests.push([path,opts.headers.Authorization,opts.cache,opts.credentials]);return response(requests.length===1?401:200)}})
 assert.equal(r.status,200);assert.deepEqual(tokens,[false,true]);assert.deepEqual(requests,[['/api/owner-demo/nayla','Bearer stale','no-store','omit'],['/api/owner-demo/nayla','Bearer refreshed','no-store','omit']])
})
test('nonowner remains denied; never retries more than once or follows external routes',async()=>{
 let calls=0; const opts={getToken:async()=> 'fake',isCurrent:()=>true,fetcher:async()=>{calls++;return response(403)}}
 assert.equal((await fetchOwnerDemo('/api/owner-demo/aria',opts)).status,403);assert.equal(calls,2)
 await assert.rejects(fetchOwnerDemo('https://example.com/api/owner-demo',opts));assert.equal(calls,2)
})
test('account switch prevents retry or delivery, network error does not refresh',async()=>{
 let isCurrent=true,calls=0
 const opts={getToken:async()=> 'fake',isCurrent:()=>isCurrent,fetcher:async()=>{calls++;isCurrent=false;return response(401)}}
 await assert.rejects(fetchOwnerDemo('/api/owner-demo',opts));assert.equal(calls,1)
 isCurrent=true;calls=0
 await assert.rejects(fetchOwnerDemo('/api/owner-demo',{...opts,fetcher:async()=>{calls++;throw Error('network')}}));assert.equal(calls,1)
})

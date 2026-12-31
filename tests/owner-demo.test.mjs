import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { makeOwnerDemoHandlers,authorizeOwnerDemo,OWNER_EMAIL } from '../lib/owner-demo/service.mjs'
import { isolateDemoDocument } from '../lib/owner-demo/document.mjs'
import worker from '../infra/owner-demo/reader.mjs'

const token='abcdefgh.ijklmnop.qrstuvwx'
const valid={uid:'verified-owner',email:OWNER_EMAIL,email_verified:true}
const account={uid:valid.uid,email:OWNER_EMAIL,emailVerified:true,disabled:false}
const secret='a'.repeat(64)
const request=(auth='Bearer '+token)=>new Request('https://ajnliq128.com/api/owner-demo/aria',{headers:auth?{authorization:auth}:{}})
const deps={verifyToken:async()=>valid,getUser:async()=>account}
const body=Buffer.from('<!doctype html><html><head></head><body>Owner demo</body></html>')
const entries={aria:{version:'V16',path:'/v1/aria/v16.html',bytes:body.length,sha256:createHash('sha256').update(body).digest('hex')}}
const response=(bytes=body,length=bytes.length)=>new Response(bytes,{headers:{'Content-Length':String(length)}})
const make=(extra={})=>makeOwnerDemoHandlers({...deps,readerSecret:()=>secret,entries,fetcher:async()=>response(),...extra})

test('no bearer or malformed JWT rejected before Firebase and storage',async()=>{
  let calls=0
  const verifyToken=async()=>{calls++;return valid}
  const handlers=make({verifyToken,fetcher:async()=>{calls++;return response()}})
  for(const auth of ['', 'Bearer malformed', 'Bearer '+token+' junk','Basic '+token]){
    assert.equal((await handlers.access(request(auth))).status,401)
    assert.equal((await handlers.artifact(request(auth),'aria')).status,401)
  }
  assert.equal(calls,0)
})
test('only verified current Firebase owner gets capability; rejected token, forged/unverified emails and disabled/deleted/changed accounts denied',async()=>{
  const invalid=[{...valid,email:'other@example.com'}, {...valid,email_verified:false}, {...valid,uid:''}]
  for(const identity of invalid){
    let lookups=0
    assert.equal(await authorizeOwnerDemo(request(),{verifyToken:async()=>identity,getUser:async()=>{lookups++;return account}}),403)
    assert.equal(lookups,0)
  }
  assert.equal(await authorizeOwnerDemo(request(),{verifyToken:async()=>{throw Error('revoked')},getUser:deps.getUser}),401)
  for(const user of [{...account,email:'other@example.com'},{...account,emailVerified:false},{...account,disabled:true},{...account,uid:'other'}]){
    assert.equal(await authorizeOwnerDemo(request(),{verifyToken:deps.verifyToken,getUser:async()=>user}),403)
  }
  assert.equal(await authorizeOwnerDemo(request(),deps),200)
})
test('gate is server-authenticated and fails closed with no storage configuration',async()=>{
  const access=await make().access(request())
  assert.deepEqual(await access.json(),{available:true})
  assert.match(access.headers.get('cache-control'),/no-store/)
  assert.equal((await make({readerSecret:()=>undefined}).access(request())).status,503)
  assert.equal((await make({readerSecret:()=>undefined}).artifact(request(),'aria')).status,503)
})
test('unauthorized account cannot invoke private reader; unknown artist and traversal blocked',async()=>{
  let fetches=0
  const handlers=make({verifyToken:async()=>({...valid,email:'guest@example.com'}),fetcher:async()=>{fetches++;return response()}})
  assert.equal((await handlers.artifact(request(),'aria')).status,403)
  for(const id of ['joziel','__proto__','../aria','https://example.org']){
    assert.equal((await make({fetcher:async()=>{fetches++;return response()}}).artifact(request(),id)).status,404)
  }
  assert.equal(fetches,0)
})
test('exact owner copy uses pinned reader, no redirects, no query/token leak, returns inert exact bytes and no-store',async()=>{
  let seen
  const handlers=make({fetcher:async(url,options)=>{seen={url,options};return response()}})
  const r=await handlers.artifact(request(),'aria')
  assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'text/plain; charset=utf-8')
  assert.equal(r.headers.get('vary'),'Authorization');assert.match(r.headers.get('cache-control'),/private.*no-store/)
  for(const h of ['cdn-cache-control','cloudflare-cdn-cache-control','vercel-cdn-cache-control'])assert.equal(r.headers.get(h),'no-store')
  assert.match(r.headers.get('content-security-policy'),/sandbox/);assert.equal(r.headers.get('x-content-type-options'),'nosniff')
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),body)
  assert.equal(seen.url.pathname,entries.aria.path);assert.equal(seen.url.search,'');assert.equal(seen.options.redirect,'error');assert.equal(seen.options.cache,'no-store')
  assert.equal(seen.options.headers.Authorization,'Bearer '+secret);assert.notEqual(seen.options.headers.Authorization,'Bearer '+token)
})
test('wrong hash, length, excess streamed bytes, missing body, and upstream failures disclose nothing',async()=>{
  const cases=[response(Buffer.alloc(body.length,120)),response(body,1),response(Buffer.concat([body,body]),body.length),new Response(null,{status:404}),new Response(null,{status:200,headers:{'Content-Length':String(body.length)}})]
  for(const bad of cases){
    const r=await make({fetcher:async()=>bad}).artifact(request(),'aria')
    assert.equal(r.status,502);assert.equal(await r.text(),'')
  }
  assert.equal((await make({fetcher:async()=>{throw Error('private upstream detail')}}).artifact(request(),'aria')).status,502)
})
test('Worker is a separate read-only secret-protected exact demo object reader',async()=>{
  let calls=[]
  const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async key=>{calls.push(key);return {size:body.length,body}}}}
  const req=(path,auth='',method='GET')=>new Request('https://reader.example/'+path,{method,headers:auth?{Authorization:auth}:{}})
  for(const p of ['v1/aria/v16.html','v1/nayla/v8.html']){
    assert.equal((await worker.fetch(req(p),env)).status,401)
    assert.equal((await worker.fetch(req(p,'Bearer wrong'),env)).status,401)
  }
  assert.equal(calls.length,0)
  for(const p of ['v1/joziel/v1.html','v1/aria/../nayla/master.zip','v1/aria/v16.html?token=evil','v1/aria/v16%2ehtml']){
    assert.equal((await worker.fetch(req(p,'Bearer '+secret),env)).status,404)
  }
  assert.equal((await worker.fetch(req('v1/aria/v16.html','Bearer '+secret,'POST'),env)).status,405)
  const r=await worker.fetch(req('v1/aria/v16.html','Bearer '+secret),env)
  assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/octet-stream');assert.match(r.headers.get('cache-control'),/no-store/)
  assert.deepEqual(calls,['v1/aria/v16.html'])
})
test('opaque isolated document CSP inserted before scripts; no external network or parent permission',()=>{
  const doc=isolateDemoDocument('<!doctype html><html><head><script>1</script></head></html>')
  assert.ok(doc.indexOf('Content-Security-Policy')<doc.indexOf('<script>'))
  assert.match(doc,/connect-src 'none'/)
  assert.match(doc,/frame-src 'none'/)
  assert.throws(()=>isolateDemoDocument('not HTML'))
  const component=fs.readFileSync('components/owner-demo.tsx','utf8')
  assert.match(component,/sandbox="allow-scripts" allow="fullscreen" allowFullScreen/)
  assert.doesNotMatch(component,/allow-same-origin|allow-top-navigation|allow-popups/)
  assert.match(component,/credentials:'omit'/)
  assert.match(component,/granted\?\.user===user/)
})
test('portal additions are isolated to authorized Aria/Nayla; show and public catalogue not extended',()=>{
  const aria=fs.readFileSync('components/character-hub.tsx','utf8'),nayla=fs.readFileSync('app/nayla/page.tsx','utf8')
  assert.match(aria,/useOwnerDemoAccess\(isAria&&!showMode\)/)
  assert.match(aria,/ownerDemo && isAria && !showMode && <AriaDemoCard/)
  assert.match(nayla,/ownerDemo && <li/)
  const config=JSON.parse(fs.readFileSync('lib/owner-demo/manifest.json','utf8'))
  assert.deepEqual(Object.keys(config),['aria','nayla'])
  for(const artist of Object.keys(config))assert.match(config[artist].sha256,/^[a-f0-9]{64}$/)
  assert.ok(!fs.existsSync('public/juegos/owner-demo'))
  assert.ok(!fs.existsSync('public/aria/demo'))
  assert.ok(!fs.existsSync('public/nayla/demo'))
})

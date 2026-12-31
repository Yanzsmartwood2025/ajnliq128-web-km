import './owner-demo-parts-static.test.mjs'
import './owner-demo-resilience.test.mjs'
import './owner-demo-outfits.test.mjs'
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
  assert.match(component,/fetchOwnerDemo/);const ownerFetcher=fs.readFileSync(new URL('../lib/owner-demo/client-authorized-fetch.mjs',import.meta.url),'utf8');assert.match(ownerFetcher,/credentials:'omit'/)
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

// Larger owner-only asset transport; tests contain only synthetic bytes and public
// metadata. An opt-in local QA fixture may check the user's exact private GLB.
import { NAYLA_MODEL, MODEL_REQUEST, MODEL_RESPONSE, MODEL_HEADER, MAX_MODEL_BYTES, MAX_CHUNK_BYTES, validModelSpec, getModelChunk, modelRange, modelContentRange, modelChunkEndpoint } from '../lib/owner-demo/model-spec.mjs'
import { fetchNaylaModel, createModelChannel, freshModelNonce } from '../lib/owner-demo/client-model.mjs'
import { MODEL_PATH, MODEL_BYTES, MODEL_CHUNK_BYTES } from '../infra/owner-demo/reader.mjs'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const tiny=Buffer.from('GLB synthetic fixture only')
const tinyChunks=[tiny.subarray(0,10),tiny.subarray(10)]
const tinySpec={...NAYLA_MODEL,shellVersion:'V13',shellBytes:body.length,shellSha256:sha(body),bytes:tiny.length,sha256:sha(tiny),chunks:tinyChunks.map((b,i)=>({offset:i*10,bytes:b.length,sha256:sha(b)}))}
const shellEntries={...entries,nayla:{version:'V13',path:'/v1/nayla/v13.html',bytes:body.length,sha256:sha(body)}}
const chunkReq=(i='0',auth='Bearer '+token,path,headers={})=>new Request('https://ajnliq128.com'+(path??'/api/owner-demo/nayla/model/v13/'+i),{headers:{...(auth?{Authorization:auth}:{}),...headers}})
const ranged=(data,chunk=tinySpec.chunks[0],extra={})=>new Response(data,{status:206,headers:{'Content-Type':'application/octet-stream','Content-Length':String(chunk.bytes),'Content-Range':modelContentRange(tinySpec,chunk),...extra}})
const assetMake=(extra={})=>make({entries:shellEntries,modelSpec:tinySpec,fetcher:async()=>ranged(tinyChunks[0]),...extra})
const browserChunk=(data,chunk,extra={})=>new Response(data,{status:200,headers:{'Content-Type':'application/octet-stream','Content-Length':String(chunk.bytes),'Cache-Control':'private, no-store',...extra}})
const goodGate=()=>Response.json({available:true})
const browserFixture=({spec=tinySpec,override}={})=>{
  const calls=[]
  const fetcher=async(url,options)=>{calls.push({url,options});if(url==='/api/owner-demo')return override?.(url,options)??goodGate();const i=Number(url.split('/').at(-1));return override?.(url,options)??browserChunk(tinyChunks[i],spec.chunks[i])}
  return {calls,fetcher}
}

test('model spec exact release, worker limits agree, all chunks bounded and contiguous',()=>{
  assert.equal(validModelSpec(NAYLA_MODEL),true)
  assert.equal(NAYLA_MODEL.path,MODEL_PATH);assert.equal(NAYLA_MODEL.bytes,MODEL_BYTES);assert.equal(MAX_CHUNK_BYTES,MODEL_CHUNK_BYTES)
  assert.equal(NAYLA_MODEL.chunks.reduce((n,c)=>n+c.bytes,0),NAYLA_MODEL.bytes)
  assert.ok(NAYLA_MODEL.chunks.every(c=>c.bytes<=2_000_000))
  for(const bad of ['00','-1','1.0','6','__proto__','../0','https://bad','%30',0,null])assert.equal(getModelChunk(NAYLA_MODEL,bad),null)
  for(const spec of [{...tinySpec,bytes:MAX_MODEL_BYTES+1},{...tinySpec,path:'https://bad'},{...tinySpec,sha256:'bad'},{...tinySpec,chunks:[{...tinySpec.chunks[0],offset:1}]},{...tinySpec,chunks:[{...tinySpec.chunks[0],bytes:MAX_CHUNK_BYTES+1}]}])assert.equal(validModelSpec(spec),false)
})

test('chunk route defers to Firebase per request; no auth, revocation, nonowner, missing key, and old shell deny before R2',async()=>{
  let fetches=0
  const fetcher=async()=>{fetches++;return ranged(tinyChunks[0])}
  for(const auth of ['', 'Bearer malformed','Basic '+token])assert.equal((await assetMake({fetcher}).modelChunk(chunkReq('0',auth),'v13','0')).status,401)
  assert.equal((await assetMake({fetcher,verifyToken:async()=>{throw Error('revoked')}}).modelChunk(chunkReq(),'v13','0')).status,401)
  assert.equal((await assetMake({fetcher,verifyToken:async()=>({...valid,email:'someone@example.com'})}).modelChunk(chunkReq(),'v13','0')).status,403)
  assert.equal((await assetMake({fetcher,getUser:async()=>({...account,disabled:true})}).modelChunk(chunkReq(),'v13','0')).status,403)
  assert.equal((await assetMake({fetcher,readerSecret:()=>undefined}).modelChunk(chunkReq(),'v13','0')).status,503)
  assert.equal((await assetMake({fetcher,entries:{...shellEntries,nayla:{...shellEntries.nayla,sha256:'0'.repeat(64)}}}).modelChunk(chunkReq(),'v13','0')).status,404)
  assert.equal((await assetMake({fetcher,entries}).modelChunk(chunkReq(),'v13','0')).status,404)
  assert.equal(fetches,0)
})

test('malformed version, index, URL/query or caller Range are denied, not an arbitrary object fetch',async()=>{
  let calls=0;const h=assetMake({fetcher:async()=>{calls++;return ranged(tinyChunks[0])}})
  for(const [version,index] of [['v12','0'],['v13','00'],['v13','2'],['V13','0'],['v13','-1'],['https://x','0']])assert.equal((await h.modelChunk(chunkReq(index),version,index)).status,404)
  for(const url of ['/api/owner-demo/nayla/model/v13/0?x=1','/api/owner-demo/nayla/model/v13/%30','/api/owner-demo/aria/model/v13/0','/api/owner-demo/nayla/model/v13/0/'])assert.equal((await h.modelChunk(chunkReq('0','Bearer '+token,url),'v13','0')).status,404)
  assert.equal((await h.modelChunk(chunkReq('0','Bearer '+token,undefined,{Range:'bytes=0-1'}),'v13','0')).status,404)
  assert.equal(calls,0)
})

test('only V13 Nayla HTML signals model; original Aria and old Nayla isolation unchanged',async()=>{
  const h=assetMake({fetcher:async()=>response()})
  assert.equal((await h.artifact(request(),'nayla')).headers.get(MODEL_HEADER),'nayla-v13')
  assert.equal((await h.artifact(request(),'aria')).headers.get(MODEL_HEADER),null)
  assert.equal((await make().artifact(request(),'aria')).headers.get(MODEL_HEADER),null)
})

test('authenticated chunks have fixed reader URL, secret-only range, per-chunk owner checks, integrity and no-store',async()=>{
  let checks=0;let calls=[]
  const h=assetMake({verifyToken:async()=>{checks++;return valid},fetcher:async(url,options)=>{calls.push({url,options});const i=tinySpec.chunks.findIndex(c=>modelRange(c)===options.headers.Range);return ranged(tinyChunks[i],tinySpec.chunks[i])}})
  for(let i=0;i<tinySpec.chunks.length;i++){
    const r=await h.modelChunk(chunkReq(String(i)),'v13',String(i));assert.equal(r.status,200)
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),tinyChunks[i]);assert.equal(r.headers.get('content-type'),'application/octet-stream')
    for(const key of ['cdn-cache-control','cloudflare-cdn-cache-control','vercel-cdn-cache-control'])assert.equal(r.headers.get(key),'no-store')
    assert.match(r.headers.get('cache-control'),/no-store/);assert.equal(r.headers.get('vary'),'Authorization')
    assert.equal(r.headers.get('access-control-allow-origin'),null);assert.equal(r.headers.get('content-range'),null)
  }
  assert.equal(checks,2);assert.equal(calls.length,2)
  for(let i=0;i<calls.length;i++){const {url,options}=calls[i];assert.equal(url.pathname,NAYLA_MODEL.path);assert.equal(url.search,'');assert.equal(options.headers.Range,modelRange(tinySpec.chunks[i]));assert.equal(options.headers.Authorization,'Bearer '+secret);assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store')}
})

test('upstream wrong hash, oversized/short stream, wrong content-range/length/type/status disclose no model bytes',async()=>{
  const c=tinySpec.chunks[0],b=tinyChunks[0]
  const cases=[()=>ranged(Buffer.alloc(b.length,120)),()=>ranged(Buffer.concat([b,b])),()=>ranged(b.subarray(0,1)),()=>ranged(b,c,{'Content-Length':'1'}),()=>ranged(b,c,{'Content-Range':'bytes 0-1/2'}),()=>ranged(b,c,{'Content-Type':'text/html'}),()=>response(b),()=>new Response(null,{status:404}),()=>{throw Error('upstream secret')}]
  for(const fetcher of cases){const r=await assetMake({fetcher}).modelChunk(chunkReq(),'v13','0');assert.equal(r.status,502);assert.equal(await r.text(),'')}
})

test('Worker authorizes before storage; exact immutable model ranges only, correct R2 full size/range metadata',async()=>{
  let calls=[]
  const chunk=NAYLA_MODEL.chunks[0];const range=modelRange(chunk)
  const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async(key,opt)=>{calls.push({key,opt});return {size:MODEL_BYTES,range:opt.range,body:new Uint8Array(opt.range.length)}}}}
  const req=(path=MODEL_PATH,r=range,auth='Bearer '+secret,method='GET')=>new Request('https://reader.example'+path,{method,headers:{...(r?{Range:r}:{}),...(auth?{Authorization:auth}:{})}})
  assert.equal((await worker.fetch(req(MODEL_PATH,range,''),env)).status,401)
  assert.equal((await worker.fetch(req(),{...env,DEMO_READER_SECRET:undefined})).status,503)
  for(const r of ['', 'bytes=0-','bytes=-10','bytes=0-1','bytes=0-1999999,bytes=2000000-3999999','bytes=00-1999999','bytes=0-999999999'])assert.equal((await worker.fetch(req(MODEL_PATH,r),env)).status,416)
  for(const path of ['/v1/nayla/v12.glb','/v1/aria/v13.glb',MODEL_PATH+'?x=1','/v1/nayla/v13%2eglb','/v1/nayla/secret.glb'])assert.equal((await worker.fetch(req(path),env)).status,404)
  assert.equal((await worker.fetch(req(MODEL_PATH,range,'Bearer '+secret,'POST'),env)).status,405);assert.equal(calls.length,0)
  for(const c of NAYLA_MODEL.chunks){const r=await worker.fetch(req(MODEL_PATH,modelRange(c)),env);assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),modelContentRange(NAYLA_MODEL,c));assert.equal(r.headers.get('content-length'),String(c.bytes));assert.equal((await r.arrayBuffer()).byteLength,c.bytes)}
  assert.deepEqual(calls,NAYLA_MODEL.chunks.map(c=>({key:MODEL_PATH.slice(1),opt:{range:{offset:c.offset,length:c.bytes}}})))
  for(const bad of [{size:1,range:{offset:chunk.offset,length:chunk.bytes},body:new ReadableStream()},{size:MODEL_BYTES,range:{offset:1,length:chunk.bytes},body:new ReadableStream()},{size:MODEL_BYTES,range:{offset:chunk.offset,length:1},body:new ReadableStream()}]){
    const r=await worker.fetch(req(),{...env,DEMO_BUCKET:{get:async()=>bad}});assert.equal(r.status,404);assert.equal(await r.text(),'')
  }
})

test('parent assembles bounded sequential model, hashes exact chunks and full bytes, final auth check, no URL/credentials to iframe',async()=>{
  const fixture=browserFixture();let tokens=0
  const bytes=await fetchNaylaModel({getToken:async()=>{tokens++;return token},signal:new AbortController().signal,fetcher:fixture.fetcher,spec:tinySpec})
  assert.deepEqual(Buffer.from(bytes),tiny);assert.equal(tokens,3)
  assert.deepEqual(fixture.calls.map(c=>c.url),[modelChunkEndpoint(tinySpec,'0'),modelChunkEndpoint(tinySpec,'1'),'/api/owner-demo'])
  for(const c of fixture.calls){assert.equal(c.options.credentials,'omit');assert.equal(c.options.cache,'no-store');assert.equal(c.options.redirect,'error');assert.equal(c.options.headers.Authorization,'Bearer '+token)}
})

test('client tamper, truncated, overflowing stream, invalid content type/no-store, full SHA failure and final auth loss fail closed',async()=>{
  const c=tinySpec.chunks[0],b=tinyChunks[0],base={getToken:async()=>token,signal:new AbortController().signal,spec:tinySpec}
  for(const override of [()=>browserChunk(Buffer.alloc(b.length,90),c),()=>browserChunk(Buffer.concat([b,b]),c),()=>browserChunk(b.subarray(0,1),c),()=>browserChunk(b,c,{'Content-Length':'1'}),()=>browserChunk(b,c,{'Content-Type':'text/html'}),()=>browserChunk(b,c,{'Cache-Control':'public'}),()=>new Response(null,{status:403})]){
    await assert.rejects(fetchNaylaModel({...base,fetcher:browserFixture({override}).fetcher}))
  }
  await assert.rejects(fetchNaylaModel({...base,spec:{...tinySpec,sha256:'0'.repeat(64)},fetcher:browserFixture().fetcher}))
  await assert.rejects(fetchNaylaModel({...base,fetcher:browserFixture({override:url=>url==='/api/owner-demo'?new Response(null,{status:401}):undefined}).fetcher}))
  const controller=new AbortController();controller.abort();let calls=0
  await assert.rejects(fetchNaylaModel({...base,signal:controller.signal,fetcher:async()=>{calls++;throw Error('should not fetch')}}));assert.equal(calls,0)
  let current=true;const fixture=browserFixture({override:url=>{if(url.includes('/v13/0'))current=false}})
  await assert.rejects(fetchNaylaModel({...base,isCurrent:()=>current,fetcher:fixture.fetcher}));assert.equal(fixture.calls.length,1)
})

test('one shot iframe channel requires source, opaque origin and fresh nonce; transfer detaches; rejects replay',async()=>{
  const nonce=freshModelNonce(),posted=[];let loads=0;const array=new ArrayBuffer(NAYLA_MODEL.bytes)
  const child={postMessage(data,target,transfer){posted.push({data:structuredClone(data,{transfer}),target});assert.equal(transfer.length,1)}}
  const ch=createModelChannel({nonce,getWindow:()=>child,load:async()=>{loads++;return array}})
  for(const event of [{source:{},origin:'null',data:{type:MODEL_REQUEST,nonce}},{source:child,origin:'https://bad',data:{type:MODEL_REQUEST,nonce}},{source:child,origin:'null',data:{type:MODEL_REQUEST,nonce:'wrong'}},{source:child,origin:'null',data:{type:'wrong',nonce}}])assert.equal(await ch.receive(event),false)
  assert.equal(loads,0)
  const event={source:child,origin:'null',data:{type:MODEL_REQUEST,nonce}}
  const first=ch.receive(event);assert.equal(await ch.receive(event),false);assert.equal(await first,true)
  assert.equal(loads,1);assert.equal(posted.length,1);assert.equal(array.byteLength,0);assert.deepEqual(Object.keys(posted[0].data).sort(),['buffer','nonce','type']);assert.equal(posted[0].data.type,MODEL_RESPONSE);assert.equal(posted[0].data.nonce,nonce);assert.equal(posted[0].data.buffer.byteLength,NAYLA_MODEL.bytes)
  assert.equal(await ch.receive(event),false);ch.dispose();assert.equal(await ch.receive(event),false)
})

test('auth loss, frame navigation/disposal, stale source or invalid model length cannot transfer or reload',async()=>{
  const nonce=freshModelNonce();let send=0;let current=true;let window={postMessage(){send++}},errors=0;let resolve
  const ch=createModelChannel({nonce,getWindow:()=>window,isCurrent:()=>current,onError:()=>errors++,load:()=>new Promise(r=>{resolve=r})})
  const event={source:window,origin:'null',data:{type:MODEL_REQUEST,nonce}}
  const p=ch.receive(event);current=false;resolve(new ArrayBuffer(NAYLA_MODEL.bytes));assert.equal(await p,false);assert.equal(send,0);assert.equal(await ch.receive(event),false)
  const other=createModelChannel({nonce,getWindow:()=>window,load:signal=>new Promise(r=>{resolve=r;signal.addEventListener('abort',()=>r(new ArrayBuffer(NAYLA_MODEL.bytes)))})})
  const p2=other.receive(event);other.dispose();assert.equal(await p2,false);assert.equal(send,0)
  const stale=createModelChannel({nonce,getWindow:()=>window,load:()=>new Promise(r=>{resolve=r})});const p3=stale.receive(event);window={postMessage(){send++}};resolve(new ArrayBuffer(NAYLA_MODEL.bytes));assert.equal(await p3,false);assert.equal(send,0)
  const invalid=createModelChannel({nonce,getWindow:()=>window,onError:()=>errors++,load:async()=>new ArrayBuffer(1)});assert.equal(await invalid.receive({...event,source:window}),false);assert.equal(errors,1);assert.equal(send,0)
})

test('only model shell gets blob CSP + nonce meta before script; strict nonce and duplicate meta rejection',()=>{
  const nonce=freshModelNonce(),raw="<!doctype html><html><head><script>const n='ajn-game-asset-nonce'</script></head></html>"
  const doc=isolateDemoDocument(raw,nonce)
  assert.match(doc,/img-src data: blob:/);assert.match(doc,/connect-src blob:/);assert.match(doc,/default-src 'none'/)
  assert.ok(doc.indexOf('name="ajn-game-asset-nonce" content="'+nonce+'"')<doc.indexOf('<script>'))
  assert.throws(()=>isolateDemoDocument(raw,'"bad'))
  assert.throws(()=>isolateDemoDocument('<!doctype html><html><head><meta name="ajn-game-asset-nonce" content="evil"></head></html>',nonce))
  const old=isolateDemoDocument(raw);assert.match(old,/connect-src 'none'/);assert.doesNotMatch(old,/img-src data: blob:/)
})

test('opt-in exact private GLB byte and chunk SHA verification (never committed)',{skip:!process.env.AJN_NAYLA_QA_GLB},()=>{
  const data=fs.readFileSync(process.env.AJN_NAYLA_QA_GLB);assert.equal(data.length,NAYLA_MODEL.bytes);assert.equal(sha(data),NAYLA_MODEL.sha256)
  for(const c of NAYLA_MODEL.chunks)assert.equal(sha(data.subarray(c.offset,c.offset+c.bytes)),c.sha256)
  if(process.env.AJN_NAYLA_QA_SHELL){const shell=fs.readFileSync(process.env.AJN_NAYLA_QA_SHELL);assert.equal(shell.length,NAYLA_MODEL.shellBytes);assert.equal(sha(shell),NAYLA_MODEL.shellSha256);assert.ok(isolateDemoDocument(shell.toString('utf8'),freshModelNonce()).includes('name="ajn-game-asset-nonce"'))}
})

test('V15 shell is explicitly bound to the existing immutable V13 GLB, not arbitrary versions',async()=>{
  const s={...tinySpec,shellVersion:'V15'}
  assert.equal(validModelSpec(s),true)
  assert.equal(s.path,'/v1/nayla/v13.glb')
  assert.equal(modelChunkEndpoint(s,'0'),'/api/owner-demo/nayla/model/v13/0')
  for(const bad of [{...s,shellVersion:'V14'},{...s,shellVersion:'V16'},{...s,path:'/v1/nayla/v15.glb'},{...s,id:'nayla-v15'},{...s,shellVersion:'toString'}])assert.equal(validModelSpec(bad),false)
  const e={...shellEntries,nayla:{version:'V15',path:'/v1/nayla/v15.html',bytes:body.length,sha256:sha(body)}}
  let calls=0;const h=assetMake({entries:e,modelSpec:s,fetcher:async(url,o)=>{calls++;if(url.pathname.endsWith('.html'))return response();assert.equal(url.pathname,'/v1/nayla/v13.glb');return ranged(tinyChunks[0])}})
  assert.equal((await h.artifact(request(),'nayla')).headers.get(MODEL_HEADER),'nayla-v13')
  const denied=await h.modelChunk(chunkReq('0','Bearer '+token,'/api/owner-demo/nayla/model/v15/0'),'v15','0');assert.equal(denied.status,404)
  assert.equal(calls,1)
  const ok=await h.modelChunk(chunkReq(),'v13','0');assert.equal(ok.status,200)
  assert.deepEqual(Buffer.from(await ok.arrayBuffer()),tinyChunks[0]);assert.equal(calls,2)
  const stale=assetMake({entries:shellEntries,modelSpec:s,fetcher:async()=>{throw Error('should never fetch')}})
  assert.equal((await stale.modelChunk(chunkReq(),'v13','0')).status,404)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {ARIA_SHELL_PARTS} from '../lib/owner-demo/part-spec.mjs'
import {ARIA_CINEMATIC as spec,CINEMATIC_HEADER,enabledCinematic} from '../lib/owner-demo/cinematic-spec.mjs'
import {makeOwnerDemoHandlers,OWNER_EMAIL} from '../lib/owner-demo/service.mjs'
import {isolateDemoDocument} from '../lib/owner-demo/document.mjs'
import {createCinematicChannel,fetchCinematicPack,freshCinematicNonce} from '../lib/owner-demo/client-cinematic.mjs'
const havePack=!!process.env.AJN_CINEMATIC_PACK_FILE
const pack=havePack?fs.readFileSync(process.env.AJN_CINEMATIC_PACK_FILE):Buffer.alloc(spec.bytes)
const haveShell=!!process.env.AJN_CINEMATIC_SHELL_FILE
const shell=haveShell?fs.readFileSync(process.env.AJN_CINEMATIC_SHELL_FILE):Buffer.alloc(spec.shellBytes)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const entry={version:spec.shellVersion,path:spec.shellPath,bytes:spec.shellBytes,sha256:spec.shellSha256}
const identity={uid:'local-testing-only',email:OWNER_EMAIL,email_verified:true}
const owner={uid:identity.uid,email:OWNER_EMAIL,emailVerified:true,disabled:false}
const secret='a'.repeat(64),token='abcdefgh.ijklmnop.qrstuvwx'
const request=(path=spec.endpoint,headers={Authorization:'Bearer '+token})=>new Request('https://ajnliq128.com'+path,{headers})
const response=(body=pack,type='application/octet-stream',length=body.length)=>new Response(body,{headers:{'Content-Length':String(length),'Content-Type':type,'Cache-Control':'private,no-store'}})
const make=(extra={})=>makeOwnerDemoHandlers({verifyToken:async()=>identity,getUser:async()=>owner,readerSecret:()=>secret,entries:{aria:entry},fetcher:async()=>response(),...extra})
test('exact immutable pack and exact V25 shell',{skip:!havePack||!haveShell},()=>{
 assert.equal(pack.length,spec.bytes);assert.equal(sha(pack),spec.sha256)
 assert.equal(shell.length,spec.shellBytes);assert.equal(sha(shell),spec.shellSha256)
 assert.equal(enabledCinematic(entry),true);assert.equal(enabledCinematic({...entry,sha256:'a'.repeat(64)}),false)
})
test('anonymous, revoked and incorrect verified identity denied before reader',async()=>{
 let reads=0;const fetcher=async()=>{reads++;return response()}
 for(const [handler,req,status] of [[make({fetcher}),request(spec.endpoint,{}),401],[make({fetcher,verifyToken:async()=>{throw Error('revoked')}}),request(),401],[make({fetcher,getUser:async()=>({...owner,disabled:true})}),request(),403],[make({fetcher,verifyToken:async()=>({...identity,email:'other@example.com'})}),request(),403]]){
  const r=await handler.cinematic(req);assert.equal(r.status,status);assert.equal((await r.arrayBuffer()).byteLength,0);assert.match(r.headers.get('cache-control'),/no-store/)
 }
 assert.equal(reads,0)
})
test('version, query, foreign path, range and missing secret fail closed',async()=>{
 let reads=0;const fetcher=async()=>{reads++;return response()}
 for(const [handler,req,status] of [[make({fetcher,entries:{aria:{...entry,version:'V23'}}}),request(),404],[make({fetcher}),request(spec.endpoint+'?x=1'),404],[make({fetcher}),request('/api/owner-demo/nayla/cinematic/v25'),404],[make({fetcher}),request(spec.endpoint,{Authorization:'Bearer '+token,Range:'bytes=0-10'}),404],[make({fetcher,readerSecret:()=>''}),request(),503]]){
  assert.equal((await handler.cinematic(req)).status,status)
 }
 assert.equal(reads,0)
})
test('authorized exact reader transport and strict byte/hash/type checks',{skip:!havePack},async()=>{
 const h=make({fetcher:async(url,options)=>{assert.equal(url.pathname,spec.path);assert.equal(options.headers.Authorization,'Bearer '+secret);assert.equal(options.redirect,'error');return response()}})
 const r=await h.cinematic(request());assert.equal(r.status,200);assert.equal(sha(Buffer.from(await r.arrayBuffer())),spec.sha256);assert.equal(r.headers.get('vary'),'Authorization')
 assert.equal(r.headers.get('accept-ranges'),'none');assert.match(r.headers.get('cache-control'),/no-store/)
 const corrupt=Buffer.from(pack);corrupt[pack.length-3]^=1
 for(const result of [response(corrupt),response(pack,'text/html'),response(pack.subarray(0,-1),'application/octet-stream',pack.length),response(Buffer.concat([pack,Buffer.from('a')]),'application/octet-stream',pack.length)]){
  const denied=await make({fetcher:async()=>result}).cinematic(request());assert.equal(denied.status,502);assert.equal((await denied.arrayBuffer()).byteLength,0)
 }
})
test('only exact V25 gets feature header, no CSP widening, nonce collision rejected',async()=>{
 if(haveShell){const r=await make({fetcher:async url=>{const part=ARIA_SHELL_PARTS.parts.find(p=>p.path===url.pathname);assert.ok(part);const r=response(shell.subarray(part.offset,part.offset+part.bytes));r.headers.set('Cache-Control','no-store');return r}}).artifact(request(),'aria');assert.equal(r.headers.get(CINEMATIC_HEADER),spec.id)}
 const n=freshCinematicNonce(),raw='<!doctype html><html><head></head></html>'
 const prior=isolateDemoDocument(raw)
 assert.equal(isolateDemoDocument(raw,undefined,undefined,n).replace('<meta name="ajn-aria-cinematic-nonce" content="'+n+'">',''),prior)
 assert.throws(()=>isolateDemoDocument(raw,n,undefined,n))
 assert.throws(()=>isolateDemoDocument(raw,undefined,undefined,'evil'))
 assert.throws(()=>isolateDemoDocument(raw.replace('</head>','<meta name="ajn-aria-cinematic-nonce"></head>'),undefined,undefined,n))
})
test('client exact pack verified, wrong hash denied',{skip:!havePack},async()=>{
 const opts={getToken:async()=>token,signal:new AbortController().signal,isCurrent:()=>true,fetcher:async(path,options)=>{assert.equal(path,spec.endpoint);assert.equal(options.credentials,'omit');return response()}}
 assert.equal(sha(Buffer.from(await fetchCinematicPack(opts))),spec.sha256)
 const corrupt=Buffer.from(pack);corrupt[0]^=1
 await assert.rejects(fetchCinematicPack({...opts,fetcher:async()=>response(corrupt)}))
})
test('channel exact source/origin/nonce, one transfer, no stale or disposed result',async()=>{
 const nonce=freshCinematicNonce();let sent=0,loads=0,current=true
 const target={postMessage(data,origin,transfer){assert.equal(data.nonce,nonce);assert.equal(origin,'*');assert.equal(transfer[0],data.pack);sent++}}
 const request={source:target,origin:'null',data:{type:'AJN_ARIA_CINEMATIC_REQUEST_V25',nonce}}
 const c=createCinematicChannel({nonce,getWindow:()=>target,isCurrent:()=>current,load:async()=>{loads++;return pack.buffer.slice(pack.byteOffset,pack.byteOffset+pack.byteLength)}})
 await c.receive({...request,source:{}});await c.receive({...request,origin:'https://evil.example'});await c.receive({...request,data:{...request.data,nonce:'invalid'}});assert.equal(loads,0)
 c.prefetch();assert.equal(await c.receive(request),true);assert.equal(await c.receive(request),false);assert.equal(sent,1);assert.equal(loads,1);c.dispose()
 let finish;const stale=createCinematicChannel({nonce,getWindow:()=>target,isCurrent:()=>current,load:()=>new Promise(r=>{finish=r})})
 const p=stale.receive(request);await Promise.resolve();current=false;finish(pack.buffer.slice(pack.byteOffset,pack.byteOffset+pack.byteLength));assert.equal(await p,false);assert.equal(sent,1);stale.dispose()
})

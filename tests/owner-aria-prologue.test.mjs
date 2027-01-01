import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {makeOwnerDemoHandlers,OWNER_EMAIL} from '../lib/owner-demo/service.mjs'
import worker from '../infra/owner-demo/reader.mjs'
import {ARIA_PROLOGUE as spec,PROLOGUE_HEADER,enabledAriaPrologue} from '../lib/owner-demo/prologue-spec.mjs'
import {ARIA_V28_SAVE_PIN} from '../lib/owner-demo/game-save-spec.mjs'
import {selectPinnedParts} from '../lib/owner-demo/part-reader.mjs'
import {fetchAriaPrologue} from '../lib/owner-demo/client-prologue.mjs'
const sha=b=>createHash('sha256').update(b).digest('hex')
const have=!!process.env.AJN_ARIA_PROLOGUE_QA_FILE,shellFile=process.env.AJN_ARIA_V28_QA_FILE
const media=have?fs.readFileSync(process.env.AJN_ARIA_PROLOGUE_QA_FILE):Buffer.alloc(spec.bytes)
const token='abcdefgh.ijklmnop.qrstuvwx',secret='a'.repeat(64)
const id={uid:'test-only',email:OWNER_EMAIL,email_verified:true},owner={uid:id.uid,email:OWNER_EMAIL,emailVerified:true,disabled:false}
const request=(path=spec.endpoint,headers={authorization:'Bearer '+token})=>new Request('https://ajnliq128.com'+path,{headers})
const make=(extra={})=>makeOwnerDemoHandlers({verifyToken:async()=>id,getUser:async()=>owner,readerSecret:()=>secret,entries:{aria:ARIA_V28_SAVE_PIN},fetcher:()=>{throw Error('unexpected read')},...extra})
const metadata=(b,length=b.length)=>new Response(b,{headers:{'content-type':'application/octet-stream','content-length':String(length),'cache-control':'private,no-store'}})
test('exact V28-only capability and fixed three-part full assembly',()=>{
 assert.equal(enabledAriaPrologue(ARIA_V28_SAVE_PIN),true)
 assert.equal(enabledAriaPrologue({...ARIA_V28_SAVE_PIN,sha256:'a'.repeat(64)}),false)
 assert.equal(spec.parts.length,3);assert.equal(selectPinnedParts(spec,0,spec.bytes).length,3)
 assert.equal(selectPinnedParts(spec,0,1000000),null);assert.equal(selectPinnedParts(spec,1,spec.bytes-1),null)
})
test('anonymous, wrong owner, disabled owner, unknown shell, bad path/query/range denied before R2',async()=>{
 let reads=0;const f=async()=>{reads++;throw Error('bad')}
 for(const [h,r,s] of [
  [make({fetcher:f}),request(spec.endpoint,{}),401],
  [make({verifyToken:async()=>({...id,email:'other@example.com'}),fetcher:f}),request(),403],
  [make({getUser:async()=>({...owner,disabled:true}),fetcher:f}),request(),403],
  [make({entries:{aria:{...ARIA_V28_SAVE_PIN,version:'V27'}},fetcher:f}),request(),404],
  [make({fetcher:f}),request(spec.endpoint+'?x=1'),404],
  [make({fetcher:f}),request('/api/owner-demo/aria/prologue/v2'),404],
  [make({fetcher:f}),request(spec.endpoint,{authorization:'Bearer '+token,range:'bytes=0-5'}),404],
  [make({readerSecret:()=>'',fetcher:f}),request(),503],
 ]){const res=await h.prologue(r);assert.equal(res.status,s);assert.equal((await res.arrayBuffer()).byteLength,0);assert.match(res.headers.get('cache-control'),/no-store/)}
 assert.equal(reads,0)
})
test('worker allowlisted exact three parts, disallows other keys or arbitrary range',async()=>{
 let reads=0;const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async key=>{reads++;const p=spec.parts.find(x=>x.path.slice(1)===key);return p?{size:p.bytes,body:new Response(Buffer.alloc(p.bytes)).body}:null}}}
 const req=(path,headers={authorization:'Bearer '+secret})=>new Request('https://reader.example'+path,{headers})
 for(const p of spec.parts)assert.equal((await worker.fetch(req(p.path),env)).status,200)
 assert.equal((await worker.fetch(req('/v1/aria/prologue-v4/3.bin'),env)).status,404)
 assert.equal((await worker.fetch(req(spec.parts[0].path,{authorization:'Bearer '+secret,range:'bytes=0-2'}),env)).status,416)
 assert.equal((await worker.fetch(req(spec.parts[0].path,{}),env)).status,401)
 assert.equal(reads,3)
})
test('real exact private payload verified server and browser loader; corrupt part denied, no fallback',{skip:!have},async()=>{
 assert.equal(media.length,spec.bytes);assert.equal(sha(media),spec.sha256)
 let reads=0,corrupt=false
 const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async key=>{
  reads++;const p=spec.parts.find(x=>x.path.slice(1)===key);assert.ok(p)
  const b=Buffer.from(media.subarray(p.offset,p.offset+p.bytes));if(corrupt&&p.offset===1000000)b[0]^=1
  return {size:p.bytes,body:new Response(b).body}
 }}}
 const h=make({fetcher:(u,o)=>worker.fetch(new Request(u,o),env)})
 const r=await h.prologue(request());assert.equal(r.status,200);assert.equal(sha(Buffer.from(await r.arrayBuffer())),spec.sha256);assert.equal(reads,3)
 assert.match(r.headers.get('cache-control'),/no-store/);assert.equal(r.headers.get('accept-ranges'),'none')
 const opts={getToken:async()=>token,isCurrent:()=>true,signal:new AbortController().signal,fetcher:async(path,o)=>h.prologue(new Request('https://ajnliq128.com'+path,{headers:o.headers}))}
 assert.equal(sha(Buffer.from(await fetchAriaPrologue(opts))),spec.sha256);assert.equal(reads,6)
 const bad=Buffer.from(media);bad[0]^=1
 await assert.rejects(fetchAriaPrologue({...opts,fetcher:async()=>metadata(bad)}),/Integrity/)
 corrupt=true;assert.equal((await h.prologue(request())).status,502)
})
test('unchanged V28 shell provides optional prologue header without changing bytes or fifth gate/save protocol',{skip:!shellFile},async()=>{
 const {ARIA_V28_SHELL_PARTS}=await import('../lib/owner-demo/part-spec.mjs')
 const shell=fs.readFileSync(shellFile)
 let reads=0;const h=make({fetcher:async u=>{reads++;const p=ARIA_V28_SHELL_PARTS.parts.find(x=>x.path===u.pathname);assert.ok(p);return metadata(shell.subarray(p.offset,p.offset+p.bytes))}})
 const r=await h.artifact(request('/api/owner-demo/aria'),'aria');assert.equal(r.status,200);assert.equal(r.headers.get(PROLOGUE_HEADER),spec.id)
 assert.equal(r.headers.get('X-AJN-Game-Save'),'v1');assert.equal(r.headers.get('X-AJN-Aria-Cinematic'),'aria-first-portal-v25')
 assert.equal(sha(Buffer.from(await r.arrayBuffer())),ARIA_V28_SAVE_PIN.sha256);assert.equal(reads,4)
})
test('client rejects content-type, cache, overflow, incomplete, stale session before play',async()=>{
 const opts={getToken:async()=>token,isCurrent:()=>true,signal:new AbortController().signal}
 for(const makeResponse of [
   ()=>new Response(media,{headers:{'content-type':'video/mp4','content-length':String(spec.bytes),'cache-control':'no-store'}}),
   ()=>new Response(media,{headers:{'content-type':'application/octet-stream','content-length':String(spec.bytes)}}),
   ()=>metadata(media.subarray(0,1),spec.bytes),()=>metadata(Buffer.concat([media,Buffer.alloc(1)]),spec.bytes)
 ])await assert.rejects(fetchAriaPrologue({...opts,fetcher:async()=>makeResponse()}))
 await assert.rejects(fetchAriaPrologue({...opts,isCurrent:()=>false,fetcher:async()=>{throw Error('not requested')}}),/session changed/)
})
test('optional Content-Length: browser transport may omit it, exact pinned bytes/SHA and real progress still required',{skip:!have},async()=>{
 const progress=[]
 const chunks=[media.subarray(0,1_000_000),media.subarray(1_000_000,2_000_000),media.subarray(2_000_000)]
 const noLength=()=>new Response(new ReadableStream({start(c){for(const b of chunks)c.enqueue(new Uint8Array(b));c.close()}}),{headers:{'content-type':'application/octet-stream','cache-control':'private,no-store'}})
 const opts={getToken:async()=>token,isCurrent:()=>true,signal:new AbortController().signal,fetcher:async()=>noLength(),onProgress:(loaded,total)=>progress.push([loaded,total])}
 assert.equal(sha(Buffer.from(await fetchAriaPrologue(opts))),spec.sha256)
 assert.deepEqual(progress,[[1000000,spec.bytes],[2000000,spec.bytes],[spec.bytes,spec.bytes]])
 for(const wrong of ['0',String(spec.bytes+1),String(spec.bytes-1)])await assert.rejects(fetchAriaPrologue({...opts,fetcher:async()=>metadata(media,wrong)}),/Unverified prologue/)
 const noLen=b=>new Response(b,{headers:{'content-type':'application/octet-stream','cache-control':'private,no-store'}})
 await assert.rejects(fetchAriaPrologue({...opts,fetcher:async()=>noLen(media.subarray(0,-1))}),/Incomplete/)
 await assert.rejects(fetchAriaPrologue({...opts,fetcher:async()=>noLen(Buffer.concat([media,Buffer.from('x')]))}),/Cancelled/)
 const corrupt=Buffer.from(media);corrupt[1]^=1
 await assert.rejects(fetchAriaPrologue({...opts,fetcher:async()=>noLen(corrupt)}),/Integrity/)
})

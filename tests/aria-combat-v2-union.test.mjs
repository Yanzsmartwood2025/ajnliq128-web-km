import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {ARIA_COMBAT_MEDIA,COMBAT_MEDIA_HEADER} from '../lib/owner-demo/combat-media-spec.mjs'
import {ARIA_V31_SAVE_PIN,ARIA_V30_SAVE_PIN,ARIA_V29_SAVE_PIN,ARIA_V28_SAVE_PIN,NAYLA_V27_SAVE_PIN,NAYLA_V29_SAVE_PIN,enabledGameSave} from '../lib/owner-demo/game-save-spec.mjs'
import {ARIA_V29_SHELL_PARTS,PART_SPECS} from '../lib/owner-demo/part-spec.mjs'
import {ARIA_PROLOGUE,PROLOGUE_HEADER,enabledAriaPrologue} from '../lib/owner-demo/prologue-spec.mjs'
import {ARIA_CINEMATIC,CINEMATIC_HEADER} from '../lib/owner-demo/cinematic-spec.mjs'
import manifest from '../lib/owner-demo/manifest.json' with {type:'json'}
import {makeOwnerDemoHandlers,OWNER_EMAIL} from '../lib/owner-demo/service.mjs'
import {isolateDemoDocument} from '../lib/owner-demo/document.mjs'
import {createCinematicChannel,fetchCinematicPack} from '../lib/owner-demo/client-cinematic.mjs'
import worker from '../infra/owner-demo/reader.mjs'
const token='abcdefgh.ijklmnop.qrstuvwx', secret='a'.repeat(64),nonce='a'.repeat(48),id={uid:'test',email:OWNER_EMAIL,email_verified:true}
const available=!!(process.env.AJN_ARIA_COMBAT_FILE&&process.env.AJN_ARIA_V29_FILE),bytes=available?readFileSync(process.env.AJN_ARIA_COMBAT_FILE):Buffer.alloc(0),shell=available?readFileSync(process.env.AJN_ARIA_V29_FILE):Buffer.alloc(0)
const hash=b=>createHash('sha256').update(b).digest('hex')
const req=(path=ARIA_COMBAT_MEDIA.endpoint,bearer=token,headers={})=>new Request('https://ajnliq128.com'+path,{headers:{...(bearer?{Authorization:'Bearer '+bearer}:{}),...headers}})
function fixture({pin=ARIA_V29_SAVE_PIN,wrong=false,tamper=false}={}){
 let reads=0;const map=new Map([[ARIA_COMBAT_MEDIA.path.slice(1),bytes],...ARIA_V29_SHELL_PARTS.parts.map(p=>[p.path.slice(1),shell.subarray(p.offset,p.offset+p.bytes)])])
 const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async key=>{reads++;const b=map.get(key);if(!b)return null;const d=Buffer.from(b);if(tamper)d[0]^=1;return {size:d.length,body:new Response(d).body}}}}
 const h=makeOwnerDemoHandlers({verifyToken:async()=>wrong?{...id,email:'other@example.invalid'}:id,getUser:async()=>({uid:'test',email:OWNER_EMAIL,emailVerified:true,disabled:false}),readerSecret:()=>secret,entries:{aria:pin,nayla:NAYLA_V27_SAVE_PIN},fetcher:(u,o)=>worker.fetch(new Request(u,o),env)})
 return {h,env,reads:()=>reads}
}
test('union manifest pins Aria V31 and Nayla V29; V27 rollback retained, V4 prologue supported only exact V28/V29/V30/V31',()=>{
 assert.deepEqual(manifest.nayla,NAYLA_V29_SAVE_PIN);assert.deepEqual(manifest.aria,ARIA_V31_SAVE_PIN)
 assert.equal(enabledAriaPrologue(ARIA_V28_SAVE_PIN),true);assert.equal(enabledAriaPrologue(ARIA_V29_SAVE_PIN),true);assert.equal(enabledAriaPrologue(ARIA_V30_SAVE_PIN),true);assert.equal(enabledAriaPrologue(ARIA_V31_SAVE_PIN),true);assert.equal(enabledAriaPrologue({...ARIA_V29_SAVE_PIN,sha256:'0'.repeat(64)}),false)
 assert.equal(enabledGameSave('aria',ARIA_V29_SAVE_PIN),true);assert.equal(PART_SPECS.flatMap(s=>s.parts).length,68)
})
test('exact V29 owner shell, both independent feature headers, media raw bytes, no cache',{skip:!available},async()=>{
 const x=fixture();assert.equal(hash(bytes),ARIA_COMBAT_MEDIA.sha256)
 const r=await x.h.artifact(req('/api/owner-demo/aria'),'aria');assert.equal(r.status,200);assert.equal(r.headers.get(COMBAT_MEDIA_HEADER),ARIA_COMBAT_MEDIA.id);assert.equal(r.headers.get(PROLOGUE_HEADER),ARIA_PROLOGUE.id);assert.equal(r.headers.get(CINEMATIC_HEADER),ARIA_CINEMATIC.id);assert.equal(hash(Buffer.from(await r.arrayBuffer())),ARIA_V29_SAVE_PIN.sha256)
 const p=await x.h.combatMedia(req());assert.equal(p.status,200);assert.match(p.headers.get('cache-control'),/no-store/);assert.equal(p.headers.get('vary'),'Authorization');assert.equal(hash(Buffer.from(await p.arrayBuffer())),ARIA_COMBAT_MEDIA.sha256)
 const pack=JSON.parse(bytes);assert.equal(pack.version,2);assert.equal(pack.assets.length,27);for(const a of pack.assets){const b=Buffer.from(a.data,'base64');assert.equal(b.length,a.bytes);assert.equal(hash(b),a.sha256)}
 assert.equal(x.reads(),5)
})
test('anonymous/non-owner, unknown/old route, query/range, old/invalid shell deny before storage',async()=>{
 for(const [opt,request,status] of [[{},req(undefined,''),401],[{wrong:true},req(),403],[{},req('/api/owner-demo/aria/combat/v1'),404],[{},req(ARIA_COMBAT_MEDIA.endpoint+'?x=1'),404],[{},req(undefined,token,{Range:'bytes=0-1'}),404],[{pin:ARIA_V28_SAVE_PIN},req(),404],[{pin:{...ARIA_V29_SAVE_PIN,sha256:'0'.repeat(64)}},req(),404]]){const x=fixture(opt);const res=await x.h.combatMedia(request);assert.equal(res.status,status);assert.equal((await res.arrayBuffer()).byteLength,0);assert.equal(x.reads(),0)}
})
test('tampered V2 rejected, no/fake secret denies all 70 paths without reads',{skip:!available},async()=>{
 const x=fixture({tamper:true});const r=await x.h.combatMedia(req());assert.equal(r.status,502);assert.equal((await r.arrayBuffer()).byteLength,0)
 const before=x.reads(),paths=PART_SPECS.flatMap(s=>s.parts.map(p=>p.path)).concat(ARIA_CINEMATIC.path,ARIA_COMBAT_MEDIA.path)
 assert.equal(paths.length,70);for(const path of paths)for(const bearer of ['', 'fake']){const a=await worker.fetch(req(path,bearer),x.env);assert.equal(a.status,401);assert.equal((await a.arrayBuffer()).byteLength,0)}
 assert.equal(x.reads(),before)
})
test('opaque media handshake source/nonce, old cinematic distinct, no CSP expansion',{skip:!available},async()=>{
 const raw='<!doctype html><html><head></head></html>';const doc=isolateDemoDocument(raw,undefined,undefined,'b'.repeat(48),'c'.repeat(48),nonce);assert.match(doc,/ajn-aria-combat-media-nonce/);assert.match(doc,/connect-src 'none'/);assert.throws(()=>isolateDemoDocument(raw.replace('</head>','<meta name="ajn-aria-combat-media-nonce" content="x"></head>'),undefined,undefined,undefined,undefined,nonce))
 let n=0;const target={postMessage:(data,origin,transfer)=>{n++;assert.equal(data.type,'AJN_ARIA_COMBAT_MEDIA_DATA_V1');assert.equal(data.nonce,nonce);assert.equal(transfer.length,1);assert.equal(hash(Buffer.from(data.pack)),ARIA_COMBAT_MEDIA.sha256)}}
 const channel=createCinematicChannel({nonce,getWindow:()=>target,isCurrent:()=>true,load:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),spec:ARIA_COMBAT_MEDIA,requestType:'AJN_ARIA_COMBAT_MEDIA_REQUEST_V1',dataType:'AJN_ARIA_COMBAT_MEDIA_DATA_V1'})
 const d={type:'AJN_ARIA_COMBAT_MEDIA_REQUEST_V1',nonce};assert.equal(await channel.receive({source:{},origin:'null',data:d}),false);assert.equal(await channel.receive({source:target,origin:'https://evil.invalid',data:d}),false);assert.equal(await channel.receive({source:target,origin:'null',data:{...d,nonce:'x'}}),false);assert.equal(await channel.receive({source:target,origin:'null',data:{...d,type:'AJN_ARIA_CINEMATIC_REQUEST_V25'}}),false);assert.equal(await channel.receive({source:target,origin:'null',data:d}),true);assert.equal(await channel.receive({source:target,origin:'null',data:d}),false);assert.equal(n,1);channel.dispose()
})

test('exact optional combat and fifth-door packs tolerate missing Content-Length only; no-store, hash and byte bounds remain strict',{skip:!available||!process.env.AJN_CINEMATIC_PACK_FILE},async()=>{
 const fifth=readFileSync(process.env.AJN_CINEMATIC_PACK_FILE)
 for(const [spec,raw,kind] of [[ARIA_COMBAT_MEDIA,bytes,'combatMedia'],[ARIA_CINEMATIC,fifth,'cinematic']]){
  assert.equal(hash(raw),spec.sha256)
  const response=(data=raw,extra={})=>new Response(data,{headers:{'content-type':'application/octet-stream','cache-control':'private,no-store',...extra}})
  const make=(fetcher)=>makeOwnerDemoHandlers({verifyToken:async()=>id,getUser:async()=>({uid:'test',email:OWNER_EMAIL,emailVerified:true,disabled:false}),readerSecret:()=>secret,entries:{aria:ARIA_V29_SAVE_PIN,nayla:NAYLA_V27_SAVE_PIN},fetcher})
  const exact=await make(async()=>response())[kind](req(spec.endpoint));assert.equal(exact.status,200);assert.equal(hash(Buffer.from(await exact.arrayBuffer())),spec.sha256)
  const opts={getToken:async()=>token,signal:new AbortController().signal,isCurrent:()=>true,spec,fetcher:async()=>response()}
  assert.equal(hash(Buffer.from(await fetchCinematicPack(opts))),spec.sha256)
  for(const wrong of [()=>response(raw,{'content-length':String(raw.length-1)}),()=>response(raw,{'content-length':String(raw.length+1)}),()=>response(raw,{'cache-control':'public,max-age=600'}),()=>response(raw.subarray(0,-1)),()=>response(Buffer.concat([raw,Buffer.from('x')]))]){
    const bad=await make(async()=>wrong())[kind](req(spec.endpoint));assert.equal(bad.status,502);assert.equal((await bad.arrayBuffer()).byteLength,0)
    await assert.rejects(fetchCinematicPack({...opts,fetcher:async()=>wrong()}))
  }
  const corrupt=Buffer.from(raw);corrupt[0]^=1
  const bad=await make(async()=>response(corrupt))[kind](req(spec.endpoint));assert.equal(bad.status,502)
  await assert.rejects(fetchCinematicPack({...opts,fetcher:async()=>response(corrupt)}))
 }
})

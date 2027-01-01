import {ARIA_COMBAT_MEDIA} from '../lib/owner-demo/combat-media-spec.mjs'
import {ARIA_PROLOGUE} from '../lib/owner-demo/prologue-spec.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {GAME_SAVE_PINS,GAME_SAVE_HEADER,enabledGameSave,ARIA_V28_SAVE_PIN,ARIA_V29_SAVE_PIN,ARIA_V30_SAVE_PIN,ARIA_V31_SAVE_PIN,NAYLA_V20_SAVE_PIN,NAYLA_V21_SAVE_PIN,NAYLA_V22_SAVE_PIN,NAYLA_V23_SAVE_PIN,NAYLA_V24_SAVE_PIN,NAYLA_V25_SAVE_PIN,NAYLA_V26_SAVE_PIN,NAYLA_V27_SAVE_PIN,NAYLA_V29_SAVE_PIN} from '../lib/owner-demo/game-save-spec.mjs'
import {ARIA_SHELL_PARTS,SHELL_PARTS,PAJAMA_PARTS,ARIA_V28_SHELL_PARTS,NAYLA_V20_SHELL_PARTS,NAYLA_V21_SHELL_PARTS,NAYLA_V22_SHELL_PARTS,NAYLA_V23_SHELL_PARTS,NAYLA_V24_SHELL_PARTS,NAYLA_V25_SHELL_PARTS,NAYLA_V26_SHELL_PARTS,NAYLA_V27_SHELL_PARTS,ARIA_V29_SHELL_PARTS,ARIA_V30_SHELL_PARTS,ARIA_V31_SHELL_PARTS,NAYLA_V29_SHELL_PARTS,PART_SPECS} from '../lib/owner-demo/part-spec.mjs'
import {selectPinnedParts} from '../lib/owner-demo/part-reader.mjs'
import {ARIA_CINEMATIC,CINEMATIC_HEADER} from '../lib/owner-demo/cinematic-spec.mjs'
import {MODEL_HEADER} from '../lib/owner-demo/model-spec.mjs'
import {makeOwnerDemoHandlers,OWNER_EMAIL} from '../lib/owner-demo/service.mjs'
import worker from '../infra/owner-demo/reader.mjs'
import {isolateDemoDocument} from '../lib/owner-demo/document.mjs'
// No intermediate V27/V19 fixtures or routes: those versions never entered production.
const paths=[process.env.AJN_SAVE_ARIA_V25_FILE,process.env.AJN_SAVE_NAYLA_V18_FILE,process.env.AJN_SAVE_PACK_FILE,process.env.AJN_SAVE_ARIA_V28_FILE,process.env.AJN_SAVE_NAYLA_V20_FILE]
const fixture=paths.every(Boolean)
const [oldA,oldN,pack,a28,n20]=fixture?paths.map(p=>fs.readFileSync(p)):[]
const sha=b=>createHash('sha256').update(b).digest('hex'),secret='a'.repeat(64),token='abcdefgh.ijklmnop.qrstuvwx'
const id={uid:'test',email:OWNER_EMAIL,email_verified:true},user={uid:id.uid,email:OWNER_EMAIL,emailVerified:true,disabled:false}
const req=(path,auth=token,extra={})=>new Request('https://ajnliq128.com'+path,{headers:{...(auth?{Authorization:'Bearer '+auth}:{}),...extra}})
const unpublished={aria:{version:'V27',path:'/v1/aria/v27.html',bytes:3984038,sha256:'b51a010dd917039329e0096285476cbecc62cc38f359f17165ff8eab9b2387c1'},nayla:{version:'V19',path:'/v1/nayla/v19.html',bytes:3395471,sha256:'4ac1597523c2abee2ff8f64f7db724625646568c51186a65225c89bff6ee31e1'}}
const rollback={aria:{version:'V25',path:'/v1/aria/v25.html',bytes:ARIA_SHELL_PARTS.bytes,sha256:ARIA_SHELL_PARTS.sha256},nayla:{version:'V18',path:'/v1/nayla/v18.html',bytes:SHELL_PARTS.bytes,sha256:SHELL_PARTS.sha256}}
function make(entries,corrupt=false){
 const data=new Map([[ARIA_CINEMATIC.path.slice(1),pack]])
 if(fixture)for(const [spec,source] of [[ARIA_SHELL_PARTS,oldA],[SHELL_PARTS,oldN],[ARIA_V28_SHELL_PARTS,a28],[NAYLA_V20_SHELL_PARTS,n20]])for(const p of spec.parts)data.set(p.path.slice(1),source.subarray(p.offset,p.offset+p.bytes))
 let reads=0
 const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async key=>{reads++;const b=data.get(key);if(!b)return null;const d=Buffer.from(b);if(corrupt)d[0]^=1;return {size:d.length,body:new Response(d).body}}}}
 const h=makeOwnerDemoHandlers({verifyToken:async()=>id,getUser:async()=>user,readerSecret:()=>secret,entries,fetcher:(u,o)=>worker.fetch(new Request(u,o),env)})
 return {h,env,reads:()=>reads}
}
test('exact 70 owner-only pinned paths, additive prologue V4, unpublished versions fail closed before R2',async()=>{
 const specs=[SHELL_PARTS,PAJAMA_PARTS,ARIA_SHELL_PARTS,ARIA_V28_SHELL_PARTS,NAYLA_V20_SHELL_PARTS,NAYLA_V21_SHELL_PARTS,NAYLA_V22_SHELL_PARTS,NAYLA_V23_SHELL_PARTS,NAYLA_V24_SHELL_PARTS,NAYLA_V25_SHELL_PARTS,NAYLA_V26_SHELL_PARTS,NAYLA_V27_SHELL_PARTS,ARIA_PROLOGUE,ARIA_V29_SHELL_PARTS,ARIA_V30_SHELL_PARTS,ARIA_V31_SHELL_PARTS,NAYLA_V29_SHELL_PARTS]
 assert.deepEqual(PART_SPECS,specs)
 const known=specs.flatMap(s=>s.parts).concat({path:ARIA_CINEMATIC.path,bytes:ARIA_CINEMATIC.bytes},{path:ARIA_COMBAT_MEDIA.path,bytes:ARIA_COMBAT_MEDIA.bytes})
 assert.equal(known.length,70)
 let reads=[]
 const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async key=>{reads.push(key);const item=known.find(x=>x.path.slice(1)===key);return item?{size:item.bytes,body:new Blob([new Uint8Array(item.bytes)]).stream()}:null}}}
 for(const p of known){
  const unauthorized=await worker.fetch(req(p.path,''),env);assert.equal(unauthorized.status,401);assert.equal((await unauthorized.arrayBuffer()).byteLength,0)
  const r=await worker.fetch(req(p.path,secret),env);assert.equal(r.status,200);assert.equal(r.headers.get('content-length'),String(p.bytes));await r.body.cancel()
 }
 assert.equal(reads.length,70)
 for(const v of ['aria/v27','nayla/v19','nayla/v28'])for(const path of [`/v1/${v}.html`,...Array.from({length:4},(_,i)=>`/v1/${v}-parts/shell/${i}.bin`)]){
  const r=await worker.fetch(req(path,secret),env);assert.equal(r.status,404);assert.equal((await r.arrayBuffer()).byteLength,0)
 }
 assert.equal((await worker.fetch(req('/v1/aria/v28-parts/shell/9.bin',secret),env)).status,404);assert.equal(reads.length,70)
 const x=make(unpublished)
 for(const g of ['aria','nayla']){
  assert.equal(enabledGameSave(g,unpublished[g]),false)
  const r=await x.h.artifact(req('/api/owner-demo/'+g),g);assert.equal(r.status,404);assert.equal((await r.arrayBuffer()).byteLength,0)
 }
 assert.equal(x.reads(),0)
})
test('exact Aria V28/V29/V30/V31 and Nayla V20/V21/V22/V23/V24/V25/V26/V27/V29 release pins only; arbitrary part geometries denied',()=>{
 for(const [g,spec,p] of [['aria',ARIA_V28_SHELL_PARTS,ARIA_V28_SAVE_PIN],['aria',ARIA_V29_SHELL_PARTS,ARIA_V29_SAVE_PIN],['aria',ARIA_V30_SHELL_PARTS,ARIA_V30_SAVE_PIN],['aria',ARIA_V31_SHELL_PARTS,ARIA_V31_SAVE_PIN],['nayla',NAYLA_V20_SHELL_PARTS,NAYLA_V20_SAVE_PIN],['nayla',NAYLA_V21_SHELL_PARTS,NAYLA_V21_SAVE_PIN],['nayla',NAYLA_V22_SHELL_PARTS,NAYLA_V22_SAVE_PIN],['nayla',NAYLA_V23_SHELL_PARTS,NAYLA_V23_SAVE_PIN],['nayla',NAYLA_V24_SHELL_PARTS,NAYLA_V24_SAVE_PIN],['nayla',NAYLA_V25_SHELL_PARTS,NAYLA_V25_SAVE_PIN],['nayla',NAYLA_V26_SHELL_PARTS,NAYLA_V26_SAVE_PIN],['nayla',NAYLA_V27_SHELL_PARTS,NAYLA_V27_SAVE_PIN],['nayla',NAYLA_V29_SHELL_PARTS,NAYLA_V29_SAVE_PIN]]){
  assert.equal(spec.sha256,p.sha256);assert.equal(spec.bytes,p.bytes);assert.ok(spec.bytes<4_000_000);assert.ok(enabledGameSave(g,p))
  assert.equal(enabledGameSave(g,{...p,sha256:'0'.repeat(64)}),false);assert.equal(selectPinnedParts(spec,0,spec.bytes).length,4)
  assert.equal(selectPinnedParts(spec,0,1_000_000),null);assert.equal(selectPinnedParts({...spec},0,spec.bytes),null)
 }
 assert.equal(enabledGameSave('aria',NAYLA_V20_SAVE_PIN),false);assert.equal(enabledGameSave('aria',NAYLA_V21_SAVE_PIN),false);assert.equal(enabledGameSave('aria',NAYLA_V22_SAVE_PIN),false)
})
test('exact new shells and unchanged cinematic, actual rollback V25/V18 with no save header',{skip:!fixture},async()=>{
 const x=make(GAME_SAVE_PINS)
 for(const [g,b,header,pin] of [['aria',a28,CINEMATIC_HEADER,ARIA_V28_SAVE_PIN],['nayla',n20,MODEL_HEADER,NAYLA_V20_SAVE_PIN]]){
  const r=await x.h.artifact(req('/api/owner-demo/'+g),g);assert.equal(r.status,200);assert.equal(r.headers.get(GAME_SAVE_HEADER),'v1');assert.ok(r.headers.get(header));assert.equal(sha(Buffer.from(await r.arrayBuffer())),pin.sha256);assert.equal(sha(b),pin.sha256);assert.equal((await worker.fetch(req(pin.path,secret),x.env)).status,404)
 }
 const p=await x.h.cinematic(req(ARIA_CINEMATIC.endpoint));assert.equal(p.status,200);assert.equal(sha(Buffer.from(await p.arrayBuffer())),ARIA_CINEMATIC.sha256)
 const y=make(rollback)
 for(const g of ['aria','nayla']){const r=await y.h.artifact(req('/api/owner-demo/'+g),g);assert.equal(r.status,200);assert.equal(r.headers.get(GAME_SAVE_HEADER),null);assert.equal(sha(Buffer.from(await r.arrayBuffer())),rollback[g].sha256)}
})
test('auth, range, query and tampered exact new part fail closed',{skip:!fixture},async()=>{
 const x=make(GAME_SAVE_PINS);assert.equal((await x.h.artifact(req('/api/owner-demo/aria',''),'aria')).status,401);assert.equal(x.reads(),0)
 for(const spec of [ARIA_V28_SHELL_PARTS,NAYLA_V20_SHELL_PARTS]){
  assert.equal((await worker.fetch(req(spec.parts[0].path,secret,{Range:'bytes=0-1'}),x.env)).status,416)
  assert.equal((await worker.fetch(req(spec.parts[0].path+'?x=1',secret),x.env)).status,404)
 }
 assert.equal(x.reads(),0)
 const y=make(GAME_SAVE_PINS,true);const r=await y.h.artifact(req('/api/owner-demo/aria'),'aria');assert.equal(r.status,502);assert.equal((await r.arrayBuffer()).byteLength,0)
})
test('opaque document save nonce once, no CSP expansion',()=>{
 const nonce='a'.repeat(48)
 for(const raw of ['<!doctype html><html lang=es><body>fixture</body></html>','<!doctype html><html><head><meta charset=utf-8></head><body>fixture</body></html>']){
  const old=isolateDemoDocument(raw),fresh=isolateDemoDocument(raw,undefined,undefined,undefined,nonce);assert.equal(fresh.replace(`<meta name="ajn-game-save-nonce" content="${nonce}">`,''),old);assert.throws(()=>isolateDemoDocument(fresh,undefined,undefined,undefined,nonce));assert.throws(()=>isolateDemoDocument(raw,undefined,undefined,undefined,'bad'))
 }
})

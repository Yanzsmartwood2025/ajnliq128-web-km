import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {ARIA_SHELL_PARTS,SHELL_PARTS,PAJAMA_PARTS} from '../lib/owner-demo/part-spec.mjs'
import {selectPinnedParts} from '../lib/owner-demo/part-reader.mjs'
import {ARIA_CINEMATIC as cin,CINEMATIC_HEADER} from '../lib/owner-demo/cinematic-spec.mjs'
import {makeOwnerDemoHandlers,OWNER_EMAIL} from '../lib/owner-demo/service.mjs'
import worker from '../infra/owner-demo/reader.mjs'
const sha=b=>createHash('sha256').update(b).digest('hex')
const shellPath=process.env.AJN_CINEMATIC_SHELL_FILE,packPath=process.env.AJN_CINEMATIC_PACK_FILE
const shell=shellPath?fs.readFileSync(shellPath):null,pack=packPath?fs.readFileSync(packPath):null
const fixture=!!shell&&!!pack,secret='a'.repeat(64),token='abcdefgh.ijklmnop.qrstuvwx'
const identity={uid:'local-test',email:OWNER_EMAIL,email_verified:true},user={uid:identity.uid,email:OWNER_EMAIL,emailVerified:true,disabled:false}
const entry={version:cin.shellVersion,path:cin.shellPath,bytes:cin.shellBytes,sha256:cin.shellSha256}
const request=(path,auth=token,extra={})=>new Request('https://ajnliq128.com'+path,{headers:{...(auth?{Authorization:'Bearer '+auth}:{}),...extra}})
const path='/api/owner-demo/aria'
function harness(tamper=null){
 let reads=[],active=0,max=0
 const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async key=>{
  reads.push(key);active++;max=Math.max(active,max)
  await new Promise(r=>setTimeout(r,1));active--
  const part=ARIA_SHELL_PARTS.parts.find(p=>p.path.slice(1)===key)
  let bytes=part&&shell?Buffer.from(shell.subarray(part.offset,part.offset+part.bytes)):key===cin.path.slice(1)&&pack?Buffer.from(pack):null
  if(!bytes||tamper?.missing===key)return null
  if(tamper?.corrupt===key)bytes[0]^=1
  return {size:bytes.length,body:new Response(bytes).body}
 }}}
 const h=makeOwnerDemoHandlers({verifyToken:async()=>identity,getUser:async()=>user,readerSecret:()=>secret,entries:{aria:entry},fetcher:(u,o)=>worker.fetch(new Request(u,o),env)})
 return {h,env,reads,get max(){return max}}
}
test('Aria and Nayla fixed full-shell pins; arbitrary partial paths or forged spec denied',()=>{
 assert.equal(ARIA_SHELL_PARTS.sha256,cin.shellSha256);assert.equal(ARIA_SHELL_PARTS.bytes,cin.shellBytes)
 assert.equal(selectPinnedParts(ARIA_SHELL_PARTS,0,cin.shellBytes).length,4)
 assert.deepEqual(ARIA_SHELL_PARTS.parts.map(p=>p.path),[0,1,2,3].map(i=>'/v1/aria/v25-parts/shell/'+i+'.bin'))
 assert.equal(selectPinnedParts(ARIA_SHELL_PARTS,0,1_000_000),null)
 assert.equal(selectPinnedParts({...ARIA_SHELL_PARTS},0,cin.shellBytes),null)
 assert.equal(selectPinnedParts(SHELL_PARTS,0,SHELL_PARTS.bytes).length,4)
 assert.equal(selectPinnedParts(PAJAMA_PARTS,0,2_000_000).length,2)
})
test('reader no-key, arbitrary parts, whole V25, wrong range/query and app anonymous denied before object reads',async()=>{
 const x=harness();assert.equal((await x.h.artifact(request(path,''),'aria')).status,401)
 assert.equal((await x.h.cinematic(request(cin.endpoint,''))).status,401)
 for(const [p,k,extra,status] of [[ARIA_SHELL_PARTS.parts[0].path,'',{},401],[cin.path,'bad',{},401],['/v1/aria/v25-parts/shell/4.bin',secret,{},404],[cin.shellPath,secret,{},404],[cin.path+'?x=1',secret,{},404],[cin.path,secret,{Range:'bytes=0-1'},416]]){
  assert.equal((await worker.fetch(request(p,k,extra),x.env)).status,status)
 }
 assert.equal(x.reads.length,0)
})
test('exact immutable 4 part shell + one pack transported through real service and proposed worker',{skip:!fixture},async()=>{
 const x=harness(),r=await x.h.artifact(request(path),'aria')
 assert.equal(r.status,200);assert.equal(r.headers.get(CINEMATIC_HEADER),cin.id);assert.equal(sha(Buffer.from(await r.arrayBuffer())),cin.shellSha256)
 assert.deepEqual(x.reads,ARIA_SHELL_PARTS.parts.map(p=>p.path.slice(1)));assert.equal(x.max,2)
 const p=await x.h.cinematic(request(cin.endpoint));assert.equal(p.status,200);assert.equal(sha(Buffer.from(await p.arrayBuffer())),cin.sha256);assert.equal(x.reads.at(-1),cin.path.slice(1));assert.equal(x.reads.length,5)
})
test('corrupt or missing immutable shell part and pack return zero bytes; never whole shell fallback',{skip:!fixture},async()=>{
 for(const asset of [ARIA_SHELL_PARTS.parts[1].path,cin.path])for(const mode of ['missing','corrupt']){
  const x=harness({[mode]:asset.slice(1)})
  const r=asset===cin.path?await x.h.cinematic(request(cin.endpoint)):await x.h.artifact(request(path),'aria')
  assert.equal(r.status,502);assert.equal((await r.arrayBuffer()).byteLength,0)
  assert.ok(!x.reads.includes(cin.shellPath.slice(1)))
 }
})

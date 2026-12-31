import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createModelChannel,createFrameLoadGuard,modelDeadline,abortableModelStep,fetchNaylaModel} from '../lib/owner-demo/client-model.mjs'
import {NAYLA_MODEL,MODEL_REQUEST,modelChunkEndpoint} from '../lib/owner-demo/model-spec.mjs'
test('portable timeout aborts even a pending token and does not require AbortSignal.any/timeout',async()=>{
 const parent=new AbortController(),d=modelDeadline(parent.signal,15)
 await assert.rejects(abortableModelStep(new Promise(()=>{}),d.signal),e=>e.name==='AbortError')
 d.dispose();const p=new AbortController(),q=modelDeadline(p.signal,1000);const wait=abortableModelStep(new Promise(()=>{}),q.signal);p.abort();await assert.rejects(wait,e=>e.name==='AbortError');q.dispose()
})
test('first load after request never aborts, later navigation rejects pending transfer',async()=>{
 const nonce='a'.repeat(48);let resolve,tapped=0;const child={postMessage(){tapped++}},ch=createModelChannel({nonce,getWindow:()=>child,load:()=>new Promise(r=>{resolve=r})})
 const guard=createFrameLoadGuard(()=>ch.dispose())
 const request=ch.receive({source:child,origin:'null',data:{type:MODEL_REQUEST,nonce}});assert.equal(guard(),true);resolve(new ArrayBuffer(NAYLA_MODEL.bytes));assert.equal(await request,true);assert.equal(tapped,1);assert.equal(guard(),false)
 const ch2=createModelChannel({nonce,getWindow:()=>child,load:()=>new Promise(r=>{resolve=r})});const g2=createFrameLoadGuard(()=>ch2.dispose());g2();const r2=ch2.receive({source:child,origin:'null',data:{type:MODEL_REQUEST,nonce}});g2();resolve(new ArrayBuffer(NAYLA_MODEL.bytes));assert.equal(await r2,false);assert.equal(tapped,1)
})
test('host listener is mounted before srcDoc; retry uses new authenticated result, no sandbox changes',()=>{
 const s=fs.readFileSync('components/owner-demo.tsx','utf8');assert.ok(s.indexOf("window.addEventListener('message',listener)")<s.indexOf('setListenerReady(true)'));const saveGate=s.indexOf('const saveChannel=createGameSaveChannel');assert.ok(saveGate>=0&&s.indexOf("window.addEventListener('message',listener)",saveGate)<s.indexOf('setSaveReady(true)',saveGate));assert.match(s,/listenerReady&&saveReady&&<iframe/);assert.match(s,/sandbox="allow-scripts"/);assert.doesNotMatch(s,/allow-same-origin/);assert.match(s,/onRetry=\{current\.outfits\?manualRetry:/);assert.match(s,/freshModelNonce\(\)/)
})
test('actual GLB download works without modern AbortSignal utilities, bounded progress and final gate',{skip:!process.env.AJN_NAYLA_QA_GLB},async()=>{
 const origAny=AbortSignal.any,origTimeout=AbortSignal.timeout;const model=fs.readFileSync(process.env.AJN_NAYLA_QA_GLB);let reads=0,gates=0;const progress=[]
 try{AbortSignal.any=undefined;AbortSignal.timeout=undefined;
 const buffer=await fetchNaylaModel({getToken:async()=> 'fake-token',signal:new AbortController().signal,onProgress:x=>progress.push(x),fetcher:async url=>{if(url==='/api/owner-demo'){gates++;return Response.json({available:true})}const c=NAYLA_MODEL.chunks[reads];assert.equal(url,modelChunkEndpoint(NAYLA_MODEL,String(reads++)));return new Response(model.subarray(c.offset,c.offset+c.bytes),{headers:{'Content-Length':String(c.bytes),'Content-Type':'application/octet-stream','Cache-Control':'no-store'}})}})
 assert.equal(buffer.byteLength,NAYLA_MODEL.bytes);assert.equal(reads,3);assert.equal(gates,1);assert.equal(progress.at(-1).stage,'authorized');assert.equal(progress.at(-1).loaded,NAYLA_MODEL.bytes);assert.ok(progress.every((p,i)=>p.loaded<=p.total&&(i===0||p.loaded>=progress[i-1].loaded)))
 }finally{AbortSignal.any=origAny;AbortSignal.timeout=origTimeout}
})

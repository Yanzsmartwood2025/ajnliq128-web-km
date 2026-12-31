import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {SHELL_PARTS,PAJAMA_PARTS} from '../lib/owner-demo/part-spec.mjs'
import {OUTFIT_ID,OUTFIT_SHELL,OUTFIT_ASSETS,OUTFIT_MAX_TOTAL,OUTFIT_REQUEST,OUTFIT_RESPONSE,outfitEndpoint,getOutfitChunk,enabledOutfit} from '../lib/owner-demo/outfit-spec.mjs'
import {modelRange,modelContentRange,NAYLA_MODEL} from '../lib/owner-demo/model-spec.mjs'
import {makeOwnerDemoHandlers,OWNER_EMAIL} from '../lib/owner-demo/service.mjs'
import {createOutfitChannel,fetchNaylaOutfit} from '../lib/owner-demo/client-model.mjs'
import {isolateDemoDocument} from '../lib/owner-demo/document.mjs'
import worker,{OUTFIT_MODEL_PATH,OUTFIT_MODEL_BYTES} from '../infra/owner-demo/reader.mjs'
const nonce='a'.repeat(48),secret='b'.repeat(64),token='abcdefgh.ijklmnop.qrstuvwx',hash=b=>createHash('sha256').update(b).digest('hex')
const request=(url,auth=token,headers={},method='GET')=>new Request('https://ajnliq128.com'+url,{method,headers:{...headers,...(auth?{Authorization:'Bearer '+auth}:{})}})
const identity={uid:'local-qa-owner',email:OWNER_EMAIL,email_verified:true},owner={uid:identity.uid,email:OWNER_EMAIL,emailVerified:true,disabled:false}
const entry={version:'V18',path:'/v1/nayla/v18.html',bytes:OUTFIT_SHELL.bytes,sha256:OUTFIT_SHELL.sha256}
const exact=process.env.AJN_NAYLA_PAJAMA_QA_GLB&&process.env.AJN_NAYLA_QA_GLB
const bytes=exact?[fs.readFileSync(process.env.AJN_NAYLA_PAJAMA_QA_GLB),fs.readFileSync(process.env.AJN_NAYLA_QA_GLB)]:null
const pinnedShell=process.env.AJN_NAYLA_V17_QA_SHELL?fs.readFileSync(process.env.AJN_NAYLA_V17_QA_SHELL):null
const deps={verifyToken:async()=>identity,getUser:async()=>owner,readerSecret:()=>secret,entries:{nayla:entry}}
const make=(options={})=>makeOwnerDemoHandlers({...deps,...options})
const chunkResponse=(spec,c,b)=>new Response(b,{status:206,headers:{'Content-Length':String(c.bytes),'Content-Type':'application/octet-stream','Content-Range':modelContentRange(spec,c)}})
test('V17 fixed two-phase, precise budget, Worker path, no dynamic assets',()=>{
 assert.equal(OUTFIT_MAX_TOTAL,8_496_644);assert.equal(OUTFIT_ASSETS[0].path,OUTFIT_MODEL_PATH);assert.equal(OUTFIT_ASSETS[0].bytes,OUTFIT_MODEL_BYTES);assert.equal(OUTFIT_ASSETS[1].path,NAYLA_MODEL.path);
 for(const s of OUTFIT_ASSETS){assert.equal(s.chunks.reduce((n,c)=>n+c.bytes,0),s.bytes);assert.equal(getOutfitChunk(s,'3'),null);assert.equal(getOutfitChunk({...s},'0'),null);assert.equal(getOutfitChunk(s,'00'),null);for(let i=0;i<3;i++)assert.equal(outfitEndpoint(s,String(i)),'/api/owner-demo/nayla/model/'+s.version+'/'+i)}
 assert.equal(enabledOutfit({...entry,version:'V13'}),false);assert.equal(enabledOutfit({...entry,sha256:'0'.repeat(64)}),false)
 if(!OUTFIT_SHELL.bytes)assert.equal(enabledOutfit(entry),false);else assert.equal(enabledOutfit(entry),true)
})
test('actual private GLB complete and fixed chunk hash matches (local only)',{skip:!exact},()=>{for(const [i,s] of OUTFIT_ASSETS.entries()){assert.equal(hash(bytes[i]),s.sha256);assert.equal(bytes[i].length,s.bytes);for(const c of s.chunks)assert.equal(hash(bytes[i].subarray(c.offset,c.offset+c.bytes)),c.sha256)}})
test('exact V17 shell bytes and capability pin; no manifest or shell mismatch grant',{skip:!pinnedShell||!OUTFIT_SHELL.bytes},async()=>{
 assert.equal(pinnedShell.length,entry.bytes);assert.equal(hash(pinnedShell),entry.sha256);
 const f=async u=>{const p=SHELL_PARTS.parts.find(x=>x.path===u.pathname);if(!p)throw Error('No unpinned shell object');return new Response(pinnedShell.subarray(p.offset,p.offset+p.bytes),{headers:{'Content-Length':String(p.bytes),'Content-Type':'application/octet-stream','Cache-Control':'no-store'}})}
 const r=await make({fetcher:f}).artifact(request('/api/owner-demo/nayla'),'nayla');assert.equal(r.status,200);assert.equal(r.headers.get('X-AJN-Owner-Demo-Model'),OUTFIT_ID);
 const blocked=await make({entries:{nayla:{...entry,sha256:'0'.repeat(64)}},fetcher:f}).artifact(request('/api/owner-demo/nayla'),'nayla');assert.equal(blocked.status,502);assert.equal(blocked.headers.get('X-AJN-Owner-Demo-Model'),null)
})
test('owner gate and path restrictions per phase; zero preauthorization reads',async()=>{
 let reads=0;const f=async()=>{reads++;throw Error('must not read')};
 for(const s of OUTFIT_ASSETS){const p=outfitEndpoint(s,'0');assert.equal((await make({fetcher:f}).modelChunk(request(p,''),s.version,'0')).status,401);
 assert.equal((await make({fetcher:f,verifyToken:async()=>{throw Error('revoked')}}).modelChunk(request(p),s.version,'0')).status,401);
 assert.equal((await make({fetcher:f,getUser:async()=>({...owner,disabled:true})}).modelChunk(request(p),s.version,'0')).status,403);
 for(const [url,v,i,headers,method] of [[p+'?x=1',s.version,'0',{},'GET'],[p,s.version,'0',{Range:'bytes=0-1'},'GET'],[p,s.version,'0',{},'POST'],[p,'v17-unknown','0',{},'GET'],[p,s.version,'3',{},'GET'],[p,s.version,'00',{},'GET']])assert.equal((await make({fetcher:f}).modelChunk(request(url,token,headers,method),v,i)).status,404)
 const missing=await make({fetcher:f,readerSecret:()=>undefined}).modelChunk(request(p),s.version,'0');assert.equal(missing.status,enabledOutfit(entry)?503:404)
 assert.equal((await make({fetcher:f,entries:{nayla:{...entry,sha256:'0'.repeat(64)}}}).modelChunk(request(p),s.version,'0')).status,404)
 }assert.equal(reads,0)
})
test('actual server+Worker+client both phases 6 owner checks, 2 final gates; tamper rejects',{skip:!exact||!OUTFIT_SHELL.bytes},async()=>{
 let gates=0,reads=0,tamper=false,wrongRange=false,wrongSize=false
 const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async(key,opts)=>{reads++;const p=PAJAMA_PARTS.parts.find(x=>x.path.slice(1)===key);if(p){assert.equal(opts,undefined);const b=Buffer.from(bytes[0].subarray(p.offset,p.offset+p.bytes));if(tamper)b[0]^=1;return{body:new Response(wrongRange?b.subarray(0,b.length-1):b).body,size:p.bytes+(wrongSize?1:0)}}const range=opts?.range;assert.equal(key,NAYLA_MODEL.path.slice(1));let b=Buffer.from(bytes[1].subarray(range.offset,range.offset+range.length));if(tamper)b[0]^=1;return{body:new Response(b).body,size:bytes[1].length+(wrongSize?1:0),range:{...range,offset:range.offset+(wrongRange?1:0)}}}}}
 const handlers=make({verifyToken:async()=>{gates++;return identity},fetcher:async(url,opts)=>worker.fetch(new Request(url,opts),env)})
 const fetcher=async(url,opts)=>{assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');assert.equal(opts.headers.Authorization,'Bearer '+token);const r=request(url,token);if(url==='/api/owner-demo')return handlers.access(r);let parts=url.split('/');return handlers.modelChunk(r,parts.at(-2),parts.at(-1))}
 for(const s of OUTFIT_ASSETS){const b=await fetchNaylaOutfit({phase:s.phase,getToken:async()=>token,signal:new AbortController().signal,fetcher});assert.equal(hash(Buffer.from(b)),s.sha256)}assert.equal(gates,8);assert.equal(reads,8);
 const s=OUTFIT_ASSETS[0],p=outfitEndpoint(s,'0');tamper=true;assert.equal((await handlers.modelChunk(request(p),s.version,'0')).status,502);tamper=false;wrongRange=true;assert.equal((await handlers.modelChunk(request(p),s.version,'0')).status,502);wrongRange=false;wrongSize=true;assert.equal((await handlers.modelChunk(request(p),s.version,'0')).status,502)
})
test('worker two paths exact range only, no arbitrary R2, no credentials no read',async()=>{
 let reads=0;const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async()=>{reads++;return null}}};
 const w=(path,range,auth=secret,method='GET')=>worker.fetch(request(path,auth,{Range:range},method),env)
 const s=OUTFIT_ASSETS[1],range=modelRange(s.chunks[0]);assert.equal((await w(s.path,range,'')).status,401);assert.equal((await w(s.path,range,secret,'POST')).status,405);for(const bad of ['','bytes=0-1','bytes=0-1999999,bytes=2000000-3999999','bytes=00-1999999'])assert.equal((await w(s.path,bad)).status,416);assert.equal((await w(s.path+'?x=1',range)).status,404);
 for(const part of [...SHELL_PARTS.parts,...PAJAMA_PARTS.parts]){assert.equal((await worker.fetch(request(part.path,''),env)).status,401);assert.equal((await w(part.path,'bytes=0-1')).status,416);assert.equal((await w(part.path+'?x=1','bytes=0-1')).status,404);assert.equal((await w(part.path,'bytes=0-1',secret,'POST')).status,405)}
 for(const bad of ['/v1/nayla/v17-street.glb','/v1/nayla/v17-pajama.glb','/v1/nayla/v18.html','/v1/nayla/v18-parts/shell/99.bin','/v1/nayla/v17-Pajama.glb','/v1/nayla/v17-pajama%2eglb','/v1/aria/v17-pajama.glb'])assert.equal((await w(bad,'bytes=0-1999999')).status,404);assert.equal(reads,0)
})
test('outfit channel exact source opaque origin nonce type phase, no replay or concurrent phase',async()=>{
 let sent=[],loads=[],release;let win={postMessage:(value,target,list)=>{assert.equal(target,'*');assert.equal(list[0],value.buffer);sent.push({...value,buffer:undefined});structuredClone(value.buffer,{transfer:list})}};
 const state={requested:0,delivered:0},ch=createOutfitChannel({nonce,getWindow:()=>win,state,load:(phase)=>{loads.push(phase);return new Promise(r=>{release=r})}})
 const evt=(phase,over={})=>({source:win,origin:'null',data:{type:OUTFIT_REQUEST,nonce,asset:phase===1?'pajama':'street',phase,...over}})
 for(const event of [evt(2),evt(1,{nonce:'x'}),evt(1,{type:'AJN_NAYLA_GLB_REQUEST_V13'}),evt(1,{asset:'street'}),{...evt(1),origin:'https://ajnliq128.com'},{...evt(1),source:{}},evt(1,{phase:'1'})])assert.equal(await ch.receive(event),false);assert.equal(loads.length,0)
 const p=ch.receive(evt(1));assert.equal(await ch.receive(evt(1)),false);assert.equal(await ch.receive(evt(2)),false);const a=new ArrayBuffer(OUTFIT_ASSETS[0].bytes);release(a);assert.equal(await p,true);assert.equal(a.byteLength,0)
 assert.equal(await ch.receive(evt(1)),false);const q=ch.receive(evt(2));const b=new ArrayBuffer(OUTFIT_ASSETS[1].bytes);release(b);assert.equal(await q,true);assert.equal(b.byteLength,0);assert.equal(await ch.receive(evt(2)),false);assert.deepEqual(loads,[1,2]);assert.deepEqual(sent.map(x=>[x.type,x.phase,x.asset]),[[OUTFIT_RESPONSE,1,'pajama'],[OUTFIT_RESPONSE,2,'street']]);assert.equal(state.delivered,2)
})
test('logout/revocation/disposal/stale frame during phase stops transfer; no retry on error',async()=>{
 for(const reason of ['logout','dispose','navigate','bad-size']){let current=true,sent=0,resolve,win={postMessage(v){if(v.type===OUTFIT_RESPONSE)sent++}},errors=0;const ch=createOutfitChannel({nonce,getWindow:()=>win,isCurrent:()=>current,onError:()=>errors++,load:()=>new Promise(r=>{resolve=r})});const event={source:win,origin:'null',data:{type:OUTFIT_REQUEST,nonce,asset:'pajama',phase:1}};const p=ch.receive(event);if(reason==='logout')current=false;if(reason==='dispose')ch.dispose();if(reason==='navigate')win={postMessage(){sent++}};resolve(new ArrayBuffer(reason==='bad-size'?1:OUTFIT_ASSETS[0].bytes));assert.equal(await p,false);assert.equal(sent,0);assert.equal(await ch.receive(event),false);assert.equal(errors,reason==='bad-size'?1:0)}
})
test('origin meta strict production host only, duplicate nonce/host meta fail, legacy bytes unaffected',()=>{
 const raw='<!doctype html><html><head></head><body></body></html>';const v17=isolateDemoDocument(raw,nonce,'https://ajnliq128.com');assert.match(v17,/<meta name="ajn-game-host-origin" content="https:\/\/ajnliq128.com">/);assert.match(v17,/connect-src blob:/);assert.doesNotMatch(isolateDemoDocument(raw,nonce),/ajn-game-host-origin/);assert.doesNotMatch(isolateDemoDocument(raw),/ajn-game-asset-nonce/);
 for(const bad of ['null','https://evil.example','https://ajnliq128.com.evil.example','https://ajnliq128.com/"','http://localhost:3000'])assert.throws(()=>isolateDemoDocument(raw,nonce,bad));assert.throws(()=>isolateDemoDocument(raw.replace('<head>','<head><meta name="ajn-game-host-origin" content="evil">'),nonce,'https://ajnliq128.com'))
})

import {OUTFIT_PROGRESS,OUTFIT_RETRY} from '../lib/owner-demo/outfit-spec.mjs'
test('V18 progress bounded, monotonic, exact asset and stage, retry checked by source/nonce/origin and fresh reload only',async()=>{
 const seen=[],state={requested:0,delivered:0};let tries=0,allow=true
 const child={postMessage(v){seen.push(v)}}
 const ch=createOutfitChannel({nonce,getWindow:()=>child,state,onRetry:()=>{tries++;return allow},load:async(phase,signal,notify)=>{const spec=OUTFIT_ASSETS[phase-1];notify({loaded:100,total:spec.bytes,stage:'chunk'});notify({loaded:99,total:spec.bytes,stage:'chunk'});notify({loaded:spec.bytes+1,total:spec.bytes,stage:'chunk'});notify({loaded:200,total:spec.bytes+1,stage:'chunk'});notify({loaded:200,total:spec.bytes,stage:'arbitrary'});notify({loaded:spec.bytes,total:spec.bytes,stage:'authorized'});return new ArrayBuffer(spec.bytes)}})
 const evt=(type,phase,data={})=>({source:child,origin:'null',data:{type,nonce,phase,...data}})
 assert.equal(await ch.receive(evt(OUTFIT_RETRY,1)),false);assert.equal(await ch.receive({...evt(OUTFIT_RETRY,0),origin:'https://ajnliq128.com'}),false);assert.equal(await ch.receive(evt(OUTFIT_RETRY,0,{nonce:'wrong'})),false)
 assert.equal(await ch.receive(evt(OUTFIT_REQUEST,1,{asset:'pajama'})),true)
 const progress=seen.filter(v=>v.type===OUTFIT_PROGRESS);assert.deepEqual(progress.map(v=>v.loaded),[100,OUTFIT_ASSETS[0].bytes]);assert.ok(progress.every(v=>v.nonce===nonce&&v.phase===1&&v.asset==='pajama'&&v.total===OUTFIT_ASSETS[0].bytes))
 allow=false;assert.equal(await ch.receive(evt(OUTFIT_RETRY,0)),false);allow=true;assert.equal(await ch.receive(evt(OUTFIT_RETRY,0)),true);assert.equal(await ch.receive(evt(OUTFIT_RETRY,1)),false);assert.equal(await ch.receive(evt(OUTFIT_REQUEST,2,{asset:'street'})),false);assert.equal(tries,2)
})

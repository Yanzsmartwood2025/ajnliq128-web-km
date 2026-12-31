// Actual browser local fault injection; no live credentials/request/server.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const {PAJAMA_PARTS}=await import('../lib/owner-demo/part-spec.mjs');
 const {OUTFIT_ASSETS,OUTFIT_SHELL,OUTFIT_REQUEST,OUTFIT_RESPONSE,OUTFIT_PROGRESS,OUTFIT_RETRY}=await import('../lib/owner-demo/outfit-spec.mjs');
 const {makeOwnerDemoHandlers,OWNER_EMAIL}=await import('../lib/owner-demo/service.mjs');const {default:worker}=await import('../infra/owner-demo/reader.mjs');
 const model=[fs.readFileSync(process.env.AJN_NAYLA_PAJAMA_QA_GLB),fs.readFileSync(process.env.AJN_NAYLA_QA_GLB)];
 const secret='b'.repeat(64),token='abcdefgh.ijklmnop.qrstuvwx',owner={uid:'local-qa',email:OWNER_EMAIL,emailVerified:true,disabled:false};let auth=0,r2=0,fail1=true,fail2=true
 const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async(key,opts)=>{r2++;const p=PAJAMA_PARTS.parts.find(x=>x.path.slice(1)===key);if(p){const b=Buffer.from(model[0].subarray(p.offset,p.offset+p.bytes));if(fail1){fail1=false;b[0]^=1}return {size:p.bytes,body:new Response(b).body}}const range=opts?.range;assert.equal(key,OUTFIT_ASSETS[1].path.slice(1));const b=Buffer.from(model[1].subarray(range.offset,range.offset+range.length));if(fail2){fail2=false;b[0]^=1}return {body:new Response(b).body,size:model[1].length,range}}}}
 const handlers=makeOwnerDemoHandlers({readerSecret:()=>secret,verifyToken:async t=>{assert.equal(t,token);auth++;return {uid:owner.uid,email:OWNER_EMAIL,email_verified:true}},getUser:async()=>owner,entries:{nayla:{...OUTFIT_SHELL,path:'/v1/nayla/v18.html'}},fetcher:(url,opts)=>worker.fetch(new Request(url,opts),env)})
 const child=`<!doctype html><html><head></head><body><button id="retry" hidden>Retry</button><script>
 const nonce=document.querySelector('meta[name=ajn-game-asset-nonce]').content,host=document.querySelector('meta[name=ajn-game-host-origin]').content;let verified=0,loading=1;
 let wrongOrigin=false;let readDenied=false;try{parent.document.body}catch(e){readDenied=e.name==='SecurityError'}
 const send=(phase=loading)=>parent.postMessage({type:'${OUTFIT_REQUEST}',nonce,phase,asset:phase===1?'pajama':'street'},host);
 const retry=document.getElementById('retry');
 let progress=0;addEventListener('message',async e=>{
 if(e.source!==parent||e.origin!==host||e.data.nonce!==nonce)return;const d=e.data;
 if(d.type==='${OUTFIT_PROGRESS}'){
  if(d.phase!==loading||d.loaded<progress)return;progress=d.loaded;
  if(d.stage==='error'){retry.hidden=false;parent.postMessage({type:'QA_ERROR',phase:loading,verified,readDenied},host)}return
 }
 if(d.type!=='${OUTFIT_RESPONSE}'||d.phase!==loading)return;
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',d.buffer)),x=>x.toString(16).padStart(2,'0')).join('');
 const spec=${JSON.stringify(OUTFIT_ASSETS.map(x=>({asset:x.asset,bytes:x.bytes,sha256:x.sha256})))}[loading-1];if(sha!==spec.sha256||d.buffer.byteLength!==spec.bytes)return;
 verified=loading;parent.postMessage({type:'QA_VERIFIED',phase:verified,sha,readDenied},host);
 if(verified===1){loading=2;progress=0;send()}else parent.postMessage({type:'QA_DONE',verified},host);
 });
 retry.onclick=()=>{retry.hidden=true;parent.postMessage({type:'${OUTFIT_RETRY}',nonce:'wrong',phase:verified},host);parent.postMessage({type:'${OUTFIT_RETRY}',nonce,phase:verified+4},host);parent.postMessage({type:'${OUTFIT_RETRY}',nonce,phase:verified},host);parent.postMessage({type:'${OUTFIT_RETRY}',nonce,phase:verified},host)};
 send();
 </script></body></html>`;
 const host=`<!doctype html><html><body><script type="module">
 import {createOutfitChannel,fetchNaylaOutfit,freshModelNonce,createFrameLoadGuard} from '/lib/owner-demo/client-model.mjs';import {isolateDemoDocument} from '/lib/owner-demo/document.mjs';
 window.qa={attempts:0,retries:0,nonceHashes:[],errors:[],verified:[],done:false};let frame=null,channel=null,generation=0,last=0;
 AbortSignal.any=undefined;AbortSignal.timeout=undefined;
 function mount(){const gen=++generation;channel?.dispose();frame?.remove();const nonce=freshModelNonce();qa.attempts++;
 crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce)).then(h=>qa.nonceHashes.push(Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,'0')).join('')));
 const f=document.createElement('iframe');const current=()=>gen===generation;channel=createOutfitChannel({nonce,getWindow:()=>f.contentWindow,isCurrent:current,load:(phase,signal,onProgress)=>fetchNaylaOutfit({phase,signal,onProgress,getToken:async()=>${JSON.stringify(token)}}),onRetry:()=>{if(qa.retries>=2||Date.now()-last<3000)return false;qa.retries++;last=Date.now();setTimeout(mount,0);return true}});
 const guard=createFrameLoadGuard(()=>channel?.dispose());f.addEventListener('load',guard);f.setAttribute('sandbox','allow-scripts');f.srcdoc=isolateDemoDocument(${JSON.stringify(child).replace(/<\/script/gi,'<\\/script')},nonce,location.origin);frame=f;document.body.appendChild(f);}
 addEventListener('message',e=>{if(e.source===frame?.contentWindow&&e.origin==='null'){if(e.data.type==='QA_ERROR')qa.errors.push(e.data);if(e.data.type==='QA_VERIFIED')qa.verified.push(e.data);if(e.data.type==='QA_DONE')qa.done=true}void channel?.receive(e)});mount();
 </script></body></html>`;
 const browser=await chromium.launch({executablePath:process.env.AJN_CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const page=await browser.newPage();const errors=[],outside=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(u.origin!=='https://ajnliq128.com'){outside.push(u.origin);return route.abort()}if(u.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:host});if(u.pathname.startsWith('/lib/owner-demo/')&&u.pathname.endsWith('.mjs'))return route.fulfill({status:200,contentType:'text/javascript',body:fs.readFileSync(path.resolve('.'+u.pathname),'utf8')});if(u.pathname.startsWith('/api/owner-demo')){const r=new Request(req.url(),{headers:req.headers()});const parts=u.pathname.split('/');const result=u.pathname==='/api/owner-demo'?await handlers.access(r):await handlers.modelChunk(r,parts.at(-2),parts.at(-1));return route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body:Buffer.from(await result.arrayBuffer())})}return route.abort()});
 await page.goto('https://ajnliq128.com/');await page.waitForFunction(()=>qa.errors.length===1);await page.frameLocator('iframe').getByRole('button',{name:'Retry'}).click();
 await page.waitForFunction(()=>qa.errors.length===2);await page.waitForTimeout(3100);await page.frameLocator('iframe').getByRole('button',{name:'Retry'}).click();
 await page.waitForFunction(()=>qa.done,{},{timeout:90000});const proof=await page.evaluate(()=>qa);assert.deepEqual(proof.errors.map(x=>[x.phase,x.verified]),[[1,0],[2,1]]);assert.equal(proof.retries,2);assert.equal(proof.attempts,3);assert.equal(new Set(proof.nonceHashes).size,3);assert.ok(proof.verified.every(x=>x.readDenied===true));assert.equal(proof.verified.at(-1).sha,OUTFIT_ASSETS[1].sha256);assert.equal(r2,16);assert.equal(auth,14);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);console.log(JSON.stringify({status:'PASS two real server hash fault injections, UI retry gestures, new nonce each attempt, old/wrong messages rejected, final exact models',auth,r2,proof,errors,outside},null,2));await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})

// Local QA only. No live network, credentials, storage changes or production.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const {PAJAMA_PARTS}=await import('../lib/owner-demo/part-spec.mjs');
 const {OUTFIT_ASSETS,OUTFIT_REQUEST,OUTFIT_RESPONSE,OUTFIT_SHELL,OUTFIT_ID}=await import('../lib/owner-demo/outfit-spec.mjs');
 const {makeOwnerDemoHandlers,OWNER_EMAIL}=await import('../lib/owner-demo/service.mjs');const {default:worker}=await import('../infra/owner-demo/reader.mjs');
 const {isolateDemoDocument}=await import('../lib/owner-demo/document.mjs');
 const files=[process.env.AJN_NAYLA_PAJAMA_QA_GLB,process.env.AJN_NAYLA_QA_GLB];assert.ok(files.every(Boolean));const data=files.map(f=>fs.readFileSync(f));const secret='a'.repeat(64),token='abcdefgh.ijklmnop.qrstuvwx';
 const entry={version:OUTFIT_SHELL.version,bytes:OUTFIT_SHELL.bytes,sha256:OUTFIT_SHELL.sha256,path:'/v1/nayla/v18.html'};let auth=0,r2=0;
 const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async(key,opts)=>{r2++;const p=PAJAMA_PARTS.parts.find(x=>x.path.slice(1)===key);if(p)return {size:p.bytes,body:new Response(data[0].subarray(p.offset,p.offset+p.bytes)).body};const range=opts?.range;assert.equal(key,OUTFIT_ASSETS[1].path.slice(1));return {size:data[1].length,range,body:new Response(data[1].subarray(range.offset,range.offset+range.length)).body}}}}
 const owner={uid:'test',email:OWNER_EMAIL,emailVerified:true,disabled:false};
 const handlers=makeOwnerDemoHandlers({readerSecret:()=>secret,verifyToken:async t=>{assert.equal(t,token);auth++;return {uid:'test',email:OWNER_EMAIL,email_verified:true}},getUser:async()=>owner,entries:{nayla:entry},fetcher:(url,opts)=>worker.fetch(new Request(url,opts),env)})
 const nonce='c'.repeat(48),childScript=`
 const nonce=document.querySelector('meta[name=ajn-game-asset-nonce]').content;
 const host=document.querySelector('meta[name=ajn-game-host-origin]').content;
 const send=(phase,asset,n=nonce)=>parent.postMessage({type:'${OUTFIT_REQUEST}',nonce:n,phase,asset},host);
 let parentBlocked=false,storageBlocked=false;try{parent.document.body}catch(e){parentBlocked=e.name==='SecurityError'}try{localStorage.getItem('secret')}catch(e){storageBlocked=e.name==='SecurityError'}
 parent.postMessage({type:'QA_OPAQUE',parentBlocked,storageBlocked},host)
 const seen=[];addEventListener('message',async e=>{
 if(e.source!==parent||e.origin!==host||e.data.type!=='${OUTFIT_RESPONSE}'||e.data.nonce!==nonce)return;
 const x=e.data;const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x.buffer)),v=>v.toString(16).padStart(2,'0')).join('');
 seen.push({asset:x.asset,phase:x.phase,bytes:x.buffer.byteLength,sha});
 if(x.phase===1){send(1,'pajama');send(2,'street');send(2,'street')}
 if(x.phase===2){send(2,'street');parent.postMessage({type:'QA_DONE',seen},host)}
 });
 document.querySelector('button').onclick=()=>{send(2,'street');send(1,'pajama','wrong');send(1,'street');send(1,'pajama');send(1,'pajama');send(2,'street')};
 `;
 const child=isolateDemoDocument('<!doctype html><html><head></head><body><button>Start</button><script>'+childScript+'</script></body></html>',nonce,'https://ajnliq128.com');
 const host=`<!doctype html><html><body><iframe sandbox="allow-scripts"></iframe><script type="module">
 import {createOutfitChannel,fetchNaylaOutfit} from '/lib/owner-demo/client-model.mjs';
 const frame=document.querySelector('iframe');const state={requested:0,delivered:0};window.qa={state,requests:[],errors:[]};
 const ch=createOutfitChannel({nonce:${JSON.stringify(nonce)},getWindow:()=>frame.contentWindow,state,isCurrent:()=>true,load:(phase,signal,onProgress)=>{qa.requests.push(phase);return fetchNaylaOutfit({phase,signal,onProgress,getToken:async()=>${JSON.stringify(token)}})},onError:()=>qa.errors.push('channel')});
 addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.origin==='null'&&e.data.type==='QA_OPAQUE')qa.opaque=e.data;if(e.source===frame.contentWindow&&e.origin==='null'&&e.data.type==='QA_DONE')qa.done=e.data;void ch.receive(e)});
 localStorage.setItem('secret','parent-only');frame.srcdoc=${JSON.stringify(child).replace(/<\/script/gi,'<\\/script')};
 </script></body></html>`;
 const browser=await chromium.launch({executablePath:process.env.AJN_CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const page=await browser.newPage();let outside=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin!=='https://ajnliq128.com'){outside.push(u.origin);return route.abort()}
  if(u.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:host})
  if(u.pathname.startsWith('/lib/owner-demo/')&&/\.mjs$/.test(u.pathname))return route.fulfill({status:200,contentType:'text/javascript',body:fs.readFileSync(path.resolve('.'+u.pathname),'utf8')})
  if(u.pathname.startsWith('/api/owner-demo')){const r=new Request(req.url(),{headers:req.headers()});const parts=u.pathname.split('/');const result=u.pathname==='/api/owner-demo'?await handlers.access(r):await handlers.modelChunk(r,parts.at(-2),parts.at(-1));return route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body:Buffer.from(await result.arrayBuffer())})}
  return route.abort()
 });
 await page.goto('https://ajnliq128.com/');await page.waitForFunction(()=>window.qa?.opaque);const opaque=await page.evaluate(()=>qa.opaque);assert.equal(opaque.parentBlocked,true);assert.equal(opaque.storageBlocked,true);assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts');
 await page.frameLocator('iframe').getByRole('button',{name:'Start'}).click();await page.waitForFunction(()=>qa.done,{},{timeout:90000});await page.waitForTimeout(500);
 const proof=await page.evaluate(()=>qa);assert.deepEqual(proof.requests,[1,2]);assert.deepEqual(proof.state,{requested:2,delivered:2});assert.equal(proof.errors.length,0);for(const [i,s] of OUTFIT_ASSETS.entries())assert.deepEqual(proof.done.seen[i],{asset:s.asset,phase:s.phase,bytes:s.bytes,sha:s.sha256});assert.equal(auth,8);assert.equal(r2,8);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);await browser.close();console.log(JSON.stringify({status:'PASS actual opaque browser transfers; source/nonce/origin; no external network/storage',auth,r2,proof,outside,errors},null,2));
})().catch(e=>{console.error(e);process.exit(1)})

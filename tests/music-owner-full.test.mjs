import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import {createHash} from 'node:crypto'
import {verifyFullManifest,sha256Hex} from '../lib/music/full-manifest.mjs'
import {makeOwnerFullMusicHandlers,FULL_PART_BYTES,OWNER_EMAIL,OWNER_ORIGIN,READER_ORIGIN} from '../lib/music/owner-full-service.mjs'
import {avoidMusicMediaCache} from '../lib/music/cache-policy.mjs'
const bytes=new Uint8Array(FULL_PART_BYTES+17);for(let i=0;i<bytes.length;i++)bytes[i]=(i*31+17)%251
const id='aria/digital-signal/en',key='v1/aria/fixture.mp3',sha256=createHash('sha256').update(bytes).digest('hex')
const raw=JSON.stringify([{id,key,bytes:bytes.length,durationSeconds:240,sha256}])
const manifestSha=await sha256Hex(new TextEncoder().encode(raw))
const config={ownerOrigin:OWNER_ORIGIN,readerOrigin:READER_ORIGIN,readerSecret:'a'.repeat(64),manifest:raw,manifestSha}
const token='synthetic.fixturetoken.signature'
const request=(header=token,extra={},method='GET',query='')=>new Request(OWNER_ORIGIN+'/api/music/owner/catalog'+query,{method,headers:{...(header?{Authorization:'Bearer '+header}:{}),...extra}})
const owner={uid:'fixture-owner',email:OWNER_EMAIL,email_verified:true}
const ownerRecord={uid:owner.uid,email:OWNER_EMAIL,emailVerified:true,disabled:false}
function rig(options={}){
 let fetches=0,verifications=0,records=0
 const api=makeOwnerFullMusicHandlers({verifyToken:async t=>{verifications++;assert.equal(t,token);if(options.revoke)throw Error('expired/revoked');return options.identity??owner},
  getUser:async uid=>{records++;return options.record??ownerRecord},config:()=>options.config??config,knownRoute:x=>x===id,
  fetcher:async (source,init)=>{fetches++;assert.equal(source.href,READER_ORIGIN+'/'+key);assert.equal(init.headers.Authorization,'Bearer '+config.readerSecret);assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');return options.response?options.response():new Response(bytes,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(bytes.length)}})}
 })
 return {api,get fetches(){return fetches},get verifications(){return verifications},get records(){return records}}
}
test('anonymous, malformed bearer, other verified account, Flow account, unverified owner, revoked, disabled/mismatched fresh record deny before upstream',async()=>{
 for(const [r,req,status] of [[rig(),request(''),401],[rig(),request('bad'),401],[rig({identity:{...owner,email:'other@example.invalid'}}),request(),403],[rig({identity:{...owner,email:'jusntrader38@gmail.com'}}),request(),403],[rig({identity:{...owner,email_verified:false}}),request(),403],[rig({revoke:true}),request(),401],[rig({record:{...ownerRecord,disabled:true}}),request(),403],[rig({record:{...ownerRecord,email:'old@example.invalid'}}),request(),403],[rig({record:{...ownerRecord,uid:'different'}}),request(),403],[rig({record:{...ownerRecord,emailVerified:false}}),request(),403]]){
  const meta=await r.api.catalog(req),part=await r.api.part(req,id,'0');assert.equal(meta.status,status);assert.equal(part.status,status);assert.equal((await part.arrayBuffer()).byteLength,0);assert.equal(r.fetches,0);assert.match(part.headers.get('Cache-Control'),/no-store/)
 }
})
test('full routes unavailable even for owner unless exact pinned config is present; metadata excludes object keys/secret',async()=>{
 for(const c of [{...config,readerSecret:''},{...config,readerOrigin:'https://example.invalid'},{...config,ownerOrigin:'https://ajnliq128.vercel.app'},{...config,manifestSha:'b'.repeat(64)},{...config,manifest:'[]'}]){
  const r=rig({config:c});assert.equal((await r.api.catalog(request())).status,503);assert.equal((await r.api.part(request(),id,'0')).status,503);assert.equal(r.fetches,0)
 }
 const r=rig(),m=await r.api.catalog(request()),body=await m.json();assert.equal(m.status,200);assert.equal(r.fetches,0);assert.deepEqual(body,{entries:[{id,bytes:bytes.length,durationSeconds:240,sha256}],partBytes:FULL_PART_BYTES})
 assert.doesNotMatch(JSON.stringify(body),/fixture\.mp3|https:|Bearer/)
 assert.match(m.headers.get('Vary'),/Authorization/)
 assert.equal(m.headers.get('Cloudflare-CDN-Cache-Control'),'no-store')
})
test('fixed 2MB parts exact SHA, every request revalidates identity and current record, no audio/full response URL',async()=>{
 const r=rig()
 const first=await r.api.part(request(),id,'0'),second=await r.api.part(request(),id,'1')
 assert.equal(first.status,200);assert.equal(second.status,200);assert.equal(first.headers.get('Content-Type'),'application/octet-stream')
 assert.equal(first.headers.get('X-AJN-Music-Part'),'0');assert.equal(second.headers.get('Content-Length'),'17')
 const data=Buffer.concat([Buffer.from(await first.arrayBuffer()),Buffer.from(await second.arrayBuffer())])
 assert.equal(createHash('sha256').update(data).digest('hex'),sha256);assert.equal(r.fetches,2);assert.equal(r.verifications,2);assert.equal(r.records,2)
 assert.equal(first.headers.get('Location'),null);assert.equal(first.headers.get('Access-Control-Allow-Origin'),null);assert.equal(first.headers.get('Vercel-CDN-Cache-Control'),'no-store')
})
test('range, query, foreign origin metadata, direct document, wrong part/slug/locale denied before reader',async()=>{
 const r=rig()
 for(const req of [request(token,{Range:'bytes=0-1'}),request(token,{},'GET','?key=fixture.mp3'),request(token,{'sec-fetch-site':'cross-site'}),request(token,{'sec-fetch-dest':'document'}),request(token,{},'HEAD')])assert.equal((await r.api.part(req,id,'0')).status,403)
 for(const [track,p] of [[id,'2'],[id,'00'],[id,'-1'],['aria/digital-signal/ja','0'],['aria/../digital-signal/en','0'],['aria/other/en','0']])assert.equal((await r.api.part(request(),track,p)).status,404)
 assert.equal(r.fetches,0)
})
test('bad upstream status, redirect MIME, length, streamed truncation, hash or overflow yields zero bytes',async()=>{
 for(const response of [
 ()=>new Response(null,{status:302,headers:{Location:'https://example.invalid'}}),
 ()=>new Response(bytes,{headers:{'Content-Type':'text/html','Content-Length':String(bytes.length)}}),
 ()=>new Response(bytes,{headers:{'Content-Type':'audio/mpeg','Content-Length':'5'}}),
 ()=>new Response(bytes.slice(0,-1),{headers:{'Content-Type':'audio/mpeg','Content-Length':String(bytes.length)}}),
 ()=>{const bad=bytes.slice();bad[bad.length-1]^=1;return new Response(bad,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(bytes.length)}})},
 ()=>new Response(new Uint8Array(bytes.length+1),{headers:{'Content-Type':'audio/mpeg','Content-Length':String(bytes.length)}}),
 ]){
  const r=rig({response});const out=await r.api.part(request(),id,'0');assert.equal(out.status,502);assert.equal((await out.arrayBuffer()).byteLength,0)
 }
})
test('manifest rejects repeated IDs/keys, cross-artist, sample paths, unsupported locales and oversized recordings',async()=>{
 const first=JSON.parse(raw)[0]
 for(const rows of [[first,first],[{...first,key:'v1/joziel/fixture.mp3'}],[{...first,key:'v1/aria/fixture-muestra.mp3'}],[{...first,id:'aria/digital-signal/ja'}],[{...first,bytes:16000001}],[{...first,durationSeconds:60}]]){
  const text=JSON.stringify(rows);assert.equal(await verifyFullManifest(text,await sha256Hex(new TextEncoder().encode(text))),null)
 }
})
function loadTS(path,require){
 const exports={};const code=ts.transpileModule(fs.readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 vm.runInNewContext(code,{exports,require,AbortController,Blob,URL,Uint8Array,TextEncoder,TextDecoder,crypto,setTimeout,clearTimeout,fetch});return exports
}
const engine=loadTS('../lib/music/player-engine.ts',()=>({}))
const {OwnerFullClient}=loadTS('../lib/music/owner-full-client.ts',()=>engine)
const ref={artist:'aria',trackId:'digital-signal',locale:'en'}
const browserOwner={uid:'owner-fixture',email:OWNER_EMAIL,emailVerified:true,getIdToken:async()=>token}
function clientRig(options={}){
 let current=browserOwner,created=0,revoked=[],requests=[]
 const metadata={entries:[{id,bytes:bytes.length,durationSeconds:240,sha256}],partBytes:FULL_PART_BYTES}
 const fetcher=async function(path,init){assert.equal(this,undefined);requests.push(path);assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');assert.equal(init.headers.Authorization,'Bearer '+token);assert.doesNotMatch(path,/\?|fixture\.mp3/)
  if(path.endsWith('/catalog'))return Response.json(metadata)
  if(options.delay){await options.delay(init.signal)}
  const index=Number(path.split('/').at(-1)),part=bytes.slice(index*FULL_PART_BYTES,(index+1)*FULL_PART_BYTES)
  if(options.corrupt)part[0]^=1
  return new Response(part,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(part.length),'X-AJN-Music-Part':String(index)}})
 }
 const c=new OwnerFullClient(browserOwner,()=>current,()=>options.origin??OWNER_ORIGIN,fetcher,blob=>{created++;assert.equal(blob.size,bytes.length);return 'blob:https://ajnliq128.com/fixture'},url=>revoked.push(url))
 return {c,requests,revoked,get created(){return created},switchUser:user=>current=user}
}
test('client sequentially assembles one verified in-memory Blob; account switch blocks resolve and destroy revokes',async()=>{
 const r=clientRig();assert.equal(await r.c.loadCatalog(),true);assert.equal(r.c.has(ref),true);assert.equal(await r.c.prepare(ref),true)
 assert.equal(r.c.resolve(ref).kind,'owner');assert.equal(r.created,1);assert.equal(r.requests.length,3)
 assert.equal(await r.c.prepare(ref),true);assert.equal(r.requests.length,3)
 r.switchUser({...browserOwner,uid:'other'});assert.equal(r.c.resolve(ref),null);assert.equal(r.c.has(ref),false);r.c.destroy();assert.deepEqual(r.revoked,['blob:https://ajnliq128.com/fixture'])
})
test('client foreign origin/other user/corrupt part/aborted logout never creates Blob',async()=>{
 const foreign=clientRig({origin:'https://ajnliq128.vercel.app'});assert.equal(await foreign.c.loadCatalog(),false);assert.equal(foreign.requests.length,0)
 const other=clientRig();other.switchUser({...browserOwner,email:'other@example.invalid'});assert.equal(await other.c.loadCatalog(),false)
 const bad=clientRig({corrupt:true});assert.equal(await bad.c.loadCatalog(),true);assert.equal(await bad.c.prepare(ref),false);assert.equal(bad.created,0);bad.c.destroy()
 let start;const began=new Promise(resolve=>start=resolve)
 const aborted=clientRig({delay:signal=>new Promise((resolve,reject)=>{start();signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true})})})
 await aborted.c.loadCatalog();const p=aborted.c.prepare(ref);await began;aborted.c.destroy();assert.equal(await p,false);assert.equal(aborted.created,0)
})
test('same player prepares a full Blob without autoplay; owner asset rejects network URLs, seek beyond preview when authorized',async()=>{
 const audio={src:'',get currentSrc(){return this.src},currentTime:0,duration:240,paused:true,ended:false,volume:1,muted:false,playbackRate:1,getAttribute(){return this.src||null},removeAttribute(){this.src=''},load(){},pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()}}
 let asset={kind:'owner',url:'https://example.invalid/fixture.mp3',durationSeconds:240,verified:true}
 const player=new engine.MusicTransport(audio,()=>asset,()=>{})
 assert.equal(player.prepareOwner(ref),false)
 asset={...asset,url:'blob:https://ajnliq128.com/fixture'}
 assert.equal(player.prepareOwner(ref),true);assert.equal(audio.src,'');assert.equal(player.getSnapshot().position,0);assert.equal(player.getSnapshot().duration,240)
 player.resume();player.event('loadedmetadata');await Promise.resolve();assert.equal(player.seek(150),true);assert.equal(audio.currentTime,150);player.destroy();assert.equal(audio.src,'')
})
test('route/auth/client source scoped; no master path in public manifest and PWA no caching',()=>{
 const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')
 assert.match(read('lib/music/owner-full-handlers.ts'),/verifyIdToken\(token,true\)/)
 assert.match(read('lib/music/owner-full-handlers.ts'),/adminAuth\.getUser\(uid\)/)
 assert.doesNotMatch(read('lib/music/owner-full-client.ts'),/FULL_READER_SECRET|MANIFEST_JSON|localStorage|sessionStorage|indexedDB/)
 assert.doesNotMatch(read('lib/music/media-manifest.json'),/album-privado|\/master|kind":\s*"owner"/)
 assert.ok(avoidMusicMediaCache('/api/music/owner/catalog'));assert.ok(avoidMusicMediaCache('/api/music/owner/full/aria/test/en/0'))
 assert.match(read('components/music/music-player.tsx'),/client\.destroy\(\)/);assert.match(read('components/music/music-player.tsx'),/if\(wasActive\)transport.current\?\.stop\(\)/)
})
test('catalog diagnostic distinguishes authentication and unavailable metadata without returning private entries',async()=>{
 for(const status of [401,403,503]){
  const c=new OwnerFullClient(browserOwner,()=>browserOwner,()=>OWNER_ORIGIN,async()=>new Response(null,{status}))
  assert.equal(await c.loadCatalog(),false);assert.equal(c.catalogFailure,status===503?'unavailable':'auth');assert.equal(c.entry(ref),null)
 }
 let fail=true
 const c=new OwnerFullClient(browserOwner,()=>browserOwner,()=>OWNER_ORIGIN,async()=>fail?new Response(null,{status:503}):Response.json({entries:[{id,bytes:bytes.length,durationSeconds:240,sha256}],partBytes:FULL_PART_BYTES}))
 assert.equal(await c.loadCatalog(),false);fail=false;assert.equal(await c.loadCatalog(),true);assert.equal(c.catalogFailure,null);assert.equal(c.entry(ref).durationSeconds,240)
})
test('owner default and queued next defer public source assignment until private verified blob exists',async()=>{
 const audio={src:'',get currentSrc(){return this.src},currentTime:0,duration:240,paused:true,ended:false,volume:1,muted:false,playbackRate:1,getAttribute(){return this.src||null},removeAttribute(){this.src=''},load(){},pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()}}
 const second={...ref,trackId:'second'}, requests=[],ready=new Set()
 const p=new engine.MusicTransport(audio,r=>ready.has(r.trackId)?{kind:'owner',url:'blob:https://ajnliq128.com/'+r.trackId,durationSeconds:240,verified:true}:{kind:'preview',url:'/sample',durationSeconds:60,verified:true},()=>{},undefined,r=>{if(ready.has(r.trackId))return false;requests.push(r.trackId);return true})
 assert.equal(p.play(ref,[ref,second]),true);assert.equal(audio.src,'');assert.deepEqual(requests,[ref.trackId]);assert.equal(p.getSnapshot().queue.length,1)
 ready.add(ref.trackId);assert.equal(p.refreshOwnerCurrent(),true);p.resume();assert.match(audio.src,/^blob:/);assert.equal(p.getSnapshot().duration,240)
 p.next();assert.equal(audio.src,'');assert.deepEqual(requests,[ref.trackId,second.trackId]);assert.equal(p.getSnapshot().history.length,1)
 ready.add(second.trackId);p.refreshOwnerCurrent();p.resume();assert.match(audio.src,/second$/);assert.equal(p.getSnapshot().history.length,1);p.destroy()
})
test('cached unverified owner hint can request but server still decides; auth denial refreshes once only',async()=>{
 for(const serverVerified of [true,false]){
  const calls=[],refresh=[]
  const stale={...browserOwner,emailVerified:false,getIdToken:async(force)=>{refresh.push(force);return token}}
  const handler=rig({identity:{...owner,email_verified:serverVerified}})
  const c=new OwnerFullClient(stale,()=>stale,()=>OWNER_ORIGIN,async(path,init)=>{calls.push(path);return handler.api.catalog(new Request(OWNER_ORIGIN+path,init))})
  assert.equal(await c.loadCatalog(),serverVerified)
  assert.equal(c.has(ref),serverVerified)
  assert.equal(c.resolve(ref),null)
  assert.deepEqual(refresh,serverVerified?[false]:[false,true])
  assert.equal(calls.length,serverVerified?1:2)
  assert.equal(handler.fetches,0)
 }
})
test('401 retries with refreshed token and fails closed on account switch before retry',async()=>{
 const refresh=[];let current
 const user={...browserOwner,emailVerified:false,getIdToken:async(force)=>{refresh.push(force);return token}}
 current=user
 const c=new OwnerFullClient(user,()=>current,()=>OWNER_ORIGIN,async(_path,init)=>refresh.at(-1)?Response.json({entries:[{id,bytes:bytes.length,durationSeconds:240,sha256}],partBytes:FULL_PART_BYTES}):new Response(null,{status:401}))
 assert.equal(await c.loadCatalog(),true);assert.deepEqual(refresh,[false,true])
 const stopped=new OwnerFullClient(user,()=>current,()=>OWNER_ORIGIN,async()=>{current={...user,uid:'different'};return new Response(null,{status:401})})
 refresh.length=0;assert.equal(await stopped.loadCatalog(),false);assert.deepEqual(refresh,[false]);assert.equal(stopped.entry(ref),null)
})
test('owner-only metadata admits exact full tracks into ordered queue without assigning any preview for them; logout removes eligibility',async()=>{
 const audio={src:'',get currentSrc(){return this.src},currentTime:0,duration:240,paused:true,ended:false,volume:1,muted:false,playbackRate:1,getAttribute(){return this.src||null},removeAttribute(){this.src=''},load(){},pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()}}
 const mk=trackId=>({artist:'joziel',trackId,locale:'en'}),a=mk('front-row-seat'),b=mk('joziels-diary'),missing=mk('the-empty-room')
 let ownerSession=true,active=null
 const starts=[]
 const eligible=r=>ownerSession&&[a.trackId,b.trackId].includes(r.trackId)
 const resolve=r=>ownerSession&&active===r.trackId?{kind:'owner',url:'blob:https://ajnliq128.com/'+r.trackId,durationSeconds:240,verified:true}:r.trackId===a.trackId?{kind:'preview',url:'/sample',durationSeconds:60,verified:true}:null
 const p=new engine.MusicTransport(audio,resolve,()=>{},undefined,r=>{if(eligible(r)&&active!==r.trackId){starts.push(r.trackId);return true}return false},eligible)
 assert.equal(p.play(a,[a,missing,b]),true);assert.equal(audio.src,'');assert.deepEqual(Array.from(p.getSnapshot().queue,x=>x.ref.trackId),[b.trackId])
 active=a.trackId;p.refreshOwnerCurrent();p.resume();assert.match(audio.src,/front-row-seat$/)
 p.event('ended');assert.equal(p.getSnapshot().current.ref.trackId,b.trackId);assert.equal(audio.src,'');assert.deepEqual(starts,[a.trackId,b.trackId])
 active=b.trackId;p.refreshOwnerCurrent();p.resume();assert.match(audio.src,/joziels-diary$/);assert.equal(p.getSnapshot().queue.length,0)
 p.previous();assert.equal(p.getSnapshot().current.ref.trackId,a.trackId);assert.equal(audio.src,'')
 active=a.trackId;p.refreshOwnerCurrent();p.resume();ownerSession=false;active=null;p.stop()
 assert.equal(p.enqueue(b),false);assert.equal(p.next(),false);assert.equal(audio.src,'')
 assert.equal(p.play(b,[a,b]),false);assert.equal(audio.src,'');p.destroy()
})
test('HTTP2/CDN absent Content-Length permits only exact bounded and hashed chunks; incorrect present lengths still fail',async()=>{
 const streamBody=data=>new ReadableStream({start(c){for(let i=0;i<data.length;i+=32768)c.enqueue(data.slice(i,i+32768));c.close()}})
 const upstream=rig({response:()=>new Response(streamBody(bytes),{headers:{'Content-Type':'audio/mpeg'}})})
 const part=await upstream.api.part(request(),id,'0');assert.equal(part.status,200);assert.equal((await part.arrayBuffer()).byteLength,FULL_PART_BYTES)
 for(const mode of ['missing-ok','wrong-present','short','tamper','bad-marker']){
  let created=0
  const client=new OwnerFullClient(browserOwner,()=>browserOwner,()=>OWNER_ORIGIN,async path=>{
   if(path.endsWith('/catalog'))return Response.json({entries:[{id,bytes:bytes.length,durationSeconds:240,sha256}],partBytes:FULL_PART_BYTES})
   const index=Number(path.split('/').at(-1)),data=bytes.slice(index*FULL_PART_BYTES,(index+1)*FULL_PART_BYTES)
   if(mode==='tamper'&&index===0)data[0]^=1
   const headers={'Content-Type':'application/octet-stream','X-AJN-Music-Part':mode==='bad-marker'?'99':String(index)}
   if(mode==='wrong-present')headers['Content-Length']='1'
   return new Response(streamBody(mode==='short'?data.slice(0,-1):data),{headers})
  },()=>{created++;return 'blob:https://ajnliq128.com/synthetic'},()=>{})
  assert.equal(await client.loadCatalog(),true)
  const ok=await client.prepare(ref);assert.equal(ok,mode==='missing-ok');assert.equal(created,ok?1:0)
  assert.equal(client.prepareFailure,({'missing-ok':null,'wrong-present':'M-HEADERS',short:'M-LENGTH',tamper:'M-INTEGRITY','bad-marker':'M-HEADERS'})[mode])
  client.destroy()
 }
})

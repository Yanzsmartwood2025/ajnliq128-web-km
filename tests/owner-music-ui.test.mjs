import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {makeOwnerAvailabilityHandler} from '../lib/music/owner-availability.mjs'
import {sha256Hex} from '../lib/music/full-manifest.mjs'
import {FULL_READER_ORIGIN} from '../lib/music/full-stream-policy.mjs'
async function load(path){
 let ts;try{ts=(await import('typescript')).default}catch{return import(path)}
 const source=fs.readFileSync(new URL(path,import.meta.url),'utf8'),{outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}),exports={}
 vm.runInNewContext(outputText,{exports,URL,Map,Set,Object,Date,Promise,AbortSignal,fetch,Response});return exports
}
const {OwnerMusicClient,OWNER_STATUS_PATH,OWNER_SESSION_PATH,OWNER_AVAILABILITY_PATH,parseAvailability,OWNER_CLIENT_LIFETIME_MS}=await load('../lib/music/owner-client.ts')
const {MusicTransport}=await load('../lib/music/player-engine.ts')
const id='aria/test/en',other='aria/other/en',full={full:[{id,durationSeconds:210},{id:other,durationSeconds:200}]},tick=()=>new Promise(setImmediate)
const identity=(uid='owner',reauth=async()=>{})=>({uid,getIdToken:async(force)=>'token-'+uid+(force?'-fresh':''),reauthenticate:reauth})
const ok=body=>Response.json(body)
function clientMock({isOwner=true,sessionResponse=()=>ok({session:true}),availabilityResponse=()=>ok(full),clock=()=>1000}={}){
 const calls=[];const client=new OwnerMusicClient(async(path,opts)=>{calls.push([path,opts.method,opts.headers]);assert.equal(opts.credentials,'same-origin');assert.equal(opts.cache,'no-store');assert.equal(opts.redirect,'error');if(path===OWNER_STATUS_PATH)return ok({owner:isOwner&&opts.headers.Authorization.includes('token-owner')});if(path===OWNER_SESSION_PATH&&opts.method==='DELETE')return ok({session:false});if(path===OWNER_SESSION_PATH&&opts.method==='POST')return sessionResponse(opts);if(path===OWNER_AVAILABILITY_PATH){assert.equal(opts.headers,undefined);return availabilityResponse()};throw Error('unexpected request')},clock)
 return {calls,client}
}
test('guest and regular account cannot activate session or full URL',async()=>{
 for(const user of [null,identity('regular')]){const {client,calls}=clientMock();client.setIdentity(user);await tick();assert.equal(client.getSnapshot().owner,false);assert.equal(await client.enable(),false);assert.equal(client.ownerAsset(id),null);assert.equal(calls.filter(x=>x[0]===OWNER_SESSION_PATH&&x[1]==='POST').length,0);assert.equal(calls.some(x=>x[0]===OWNER_AVAILABILITY_PATH),false)}
})
test('server-confirmed owner has no full URL until explicit cookie exchange and exact availability',async()=>{
 const {client,calls}=clientMock();client.setIdentity(identity());await tick();assert.equal(client.getSnapshot().owner,true);assert.equal(client.ownerAsset(id),null);assert.equal(calls.length,1);assert.equal(await client.enable(),true);assert.deepEqual(calls.map(x=>x.slice(0,2)),[[OWNER_STATUS_PATH,'GET'],[OWNER_SESSION_PATH,'POST'],[OWNER_AVAILABILITY_PATH,'GET']]);assert.equal(client.ownerAsset(id).url,'/api/music/owner/play/'+id);assert.equal(client.ownerAsset(id).kind,'owner');assert.equal(client.ownerAsset('aria/unknown/en'),null);assert.equal(client.getSnapshot().active,true)
})
test('401 stale session requires explicit Google reauthentication; no full while waiting',async()=>{
 let calls=0,reauth=0;const {client}=clientMock({sessionResponse:opts=>{calls++;if(calls===1)return Response.json({session:false,recentSignInRequired:true},{status:401});assert.equal(opts.headers.Authorization,'Bearer token-owner-fresh');return ok({session:true})}})
 client.setIdentity(identity('owner',async()=>{reauth++}));await tick();assert.equal(await client.enable(),false);assert.equal(client.getSnapshot().problem,'reauth');assert.equal(client.ownerAsset(id),null);assert.equal(reauth,0);assert.equal(await client.enable(true),true);assert.equal(reauth,1);assert.ok(client.ownerAsset(id))
})
test('no availability or malformed data never grants owner playback and clears minted cookie',async()=>{
 for(const availabilityResponse of [()=>Response.json({error:'no reader'},{status:503}),()=>ok({full:[{id,durationSeconds:200,key:'private'}]}),()=>ok({full:[{id,durationSeconds:60}]}),()=>ok({full:[{id,durationSeconds:200},{id,durationSeconds:201}]})]){const {client,calls}=clientMock({availabilityResponse});client.setIdentity(identity());await tick();assert.equal(await client.enable(),false);assert.equal(client.ownerAsset(id),null);assert.equal(client.getSnapshot().problem,'unavailable');assert.deepEqual(calls.at(-1).slice(0,2),[OWNER_SESSION_PATH,'DELETE'])}
 assert.equal(parseAvailability({full:[{id:'aria/../secret/en',durationSeconds:200}]}),null)
})
test('account switch invalidates synchronously; stale mint never obtains availability and is followed by DELETE',async()=>{
 let release,started=false;const {client,calls}=clientMock({sessionResponse:()=>{started=true;return new Promise(resolve=>{release=resolve})}})
 client.setIdentity(identity());await tick();const pending=client.enable();while(!started)await tick();client.setIdentity(identity('regular'));assert.equal(client.ownerAsset(id),null);assert.equal(client.getSnapshot().owner,false);release(ok({session:true}));assert.equal(await pending,false);await tick();assert.equal(calls.some(c=>c[0]===OWNER_AVAILABILITY_PATH),false);assert.equal(calls.at(-1)[1],'DELETE')
})
test('expiry cannot return full URL even before timer, and disable clears local state before network',async()=>{
 let now=1000;const {client,calls}=clientMock({clock:()=>now});client.setIdentity(identity());await tick();assert.equal(await client.enable(),true);now+=OWNER_CLIENT_LIFETIME_MS+1;assert.equal(client.ownerAsset(id),null);client.expire();assert.equal(client.getSnapshot().active,false);assert.equal(client.getSnapshot().problem,'expired');await tick();assert.equal(calls.at(-1)[1],'DELETE');now=1000;assert.equal(await client.enable(),true);const stop=client.disable(null,true);assert.equal(client.ownerAsset(id),null);assert.equal(client.getSnapshot().owner,false);assert.equal(client.getSnapshot().availability.size,0);await stop
})
function transportRig(){let permitted=false;const actions=[],audio={src:'',get currentSrc(){return this.src},currentTime:0,duration:NaN,paused:true,ended:false,volume:1,muted:false,playbackRate:1,getAttribute(){return this.src||null},removeAttribute(){this.src='';actions.push('remove')},load(){this.currentTime=0;this.duration=NaN;actions.push('load')},pause(){this.paused=true;actions.push('pause')},play(){this.paused=false;this.ended=false;actions.push('play');return Promise.resolve()}};const asset=ref=>({verified:true,kind:permitted?'owner':'preview',durationSeconds:permitted?210:60,url:permitted?'/api/music/owner/play/'+ref.artist+'/'+ref.trackId+'/'+ref.locale:'/api/music/play/'+ref.artist+'/'+ref.trackId+'/'+ref.locale});const p=new MusicTransport(audio,asset,()=>{});return {p,audio,actions,permit:value=>{permitted=value}}}
const ref={artist:'aria',trackId:'test',locale:'en'},ref2={...ref,trackId:'other'}
test('owner transport full seek/queue/repeat, revocation unloads never silently starts preview',async()=>{
 const {p,audio,actions,permit}=transportRig();permit(true);p.play(ref,[ref,ref2]);await tick();assert.equal(audio.src,'/api/music/owner/play/'+id);audio.duration=210;p.event('loadedmetadata');assert.equal(p.seek(155),true);assert.equal(audio.currentTime,155);p.next();assert.equal(audio.src,'/api/music/owner/play/'+other);p.setRepeat('one');p.event('ended');assert.equal(audio.currentTime,0);permit(false);const count=actions.filter(x=>x==='play').length;p.event('timeupdate');assert.equal(audio.src,'');assert.equal(p.getSnapshot().queue.length,0);assert.equal(p.getSnapshot().current,null);assert.equal(actions.filter(x=>x==='play').length,count);p.play(ref);assert.equal(audio.src,'/api/music/play/'+id);assert.equal(p.seek(155),true);assert.equal(audio.currentTime,60)
})
test('owner full source exact duration validation rejects sample bytes',()=>{
 const {p,audio,permit}=transportRig();permit(true);p.play(ref);audio.duration=60;p.event('loadedmetadata');assert.equal(audio.src,'');assert.equal(p.getSnapshot().error,'invalid-media')
})
test('owner availability route denies non-owner before manifest; returns only canonical id/duration',async()=>{
 const manifest=JSON.stringify([{id,key:'v1/aria/test.mp3',bytes:12,sha256:'a'.repeat(64),durationSeconds:210}]),manifestSha256=await sha256Hex(new TextEncoder().encode(manifest));const settings=()=>({appOrigin:'https://public.test',readerEnvironment:'production',readerOrigin:FULL_READER_ORIGIN,readerSecret:'b'.repeat(64),manifest,manifestSha256});const request=new Request('https://public.test/api/music/owner/availability',{headers:{'sec-fetch-site':'same-origin','sec-fetch-dest':'empty'}});const allowed=makeOwnerAvailabilityHandler({settings,authorize:async()=>({ok:true})}),denied=makeOwnerAvailabilityHandler({settings,authorize:async()=>({ok:false,status:403})});assert.equal((await denied(request)).status,403);const response=await allowed(request);assert.equal(response.status,200);assert.deepEqual(await response.json(),{full:[{id,durationSeconds:210}]});assert.match(response.headers.get('cache-control'),/no-store/)
})
test('UI checks server owner, no client identity list or private lyrics props, closes auth cookie; only individual lyrics',()=>{
 const source=fs.readFileSync(new URL('../components/music/owner-music.tsx',import.meta.url),'utf8'),controller=fs.readFileSync(new URL('../lib/music/owner-client.ts',import.meta.url),'utf8'),lyrics=fs.readFileSync(new URL('../components/music/music-lyrics.tsx',import.meta.url),'utf8'),page=fs.readFileSync(new URL('../app/musica/[artist]/page.tsx',import.meta.url),'utf8'),auth=fs.readFileSync(new URL('../lib/auth-context.tsx',import.meta.url),'utf8');assert.match(source,/state\.owner&&/);assert.match(controller,/result\?\.owner===true/);assert.doesNotMatch(source,/yanzsmartwood|customClaims|user\.email/);assert.doesNotMatch(controller,/localStorage|sessionStorage|document\.cookie/);assert.match(auth,/await clearOwnerMusicBeforeSignOut\(\)\s+await firebaseSignOut/);assert.doesNotMatch(page,/archive=|readPrivateArchivalLyrics/);assert.match(lyrics,/owner\.snapshot\.active\?<OwnerLyrics/);assert.match(lyrics,/abort\.abort\(\)/);assert.doesNotMatch(lyrics,/sunoId|dangerouslySetInnerHTML|localStorage/)
})

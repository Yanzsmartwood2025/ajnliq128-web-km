import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {readFile} from 'node:fs/promises'
import {parseKaraokeManifest,karaokeSha256,karaokeClipKey,karaokeRoute,validateKaraokeRecord} from '../lib/music/karaoke-private-manifest.mjs'
import {makeOwnerKaraokeHandlers} from '../lib/music/owner-karaoke-service.mjs'
import worker from '../infra/eorliq128-karaoke-reader/karaoke.mjs'
const id='00000000-0000-4000-8000-000000000001'
const alt='00000000-0000-4000-8000-000000000002'
const owner='yanzsmartwood@gmail.com',token='abcdeABC1.ABCDEabc1.ABCDEabc1',secret='1'.repeat(64)
const linkedHash='a'.repeat(64)
const route=karaokeRoute('aria','synthetic-soul','en',id)
const key=karaokeClipKey('aria','synthetic-soul','en',id)
const json=v=>JSON.stringify(v)
const hashText=v=>karaokeSha256(new TextEncoder().encode(v))
async function makeSource({clipId=id,language='en',masterLink=null,artist='aria',track='synthetic-soul',wordSuccess=true}={}){
  const source={key:artist+'/'+track,language,clipId,sourceDuration:123,actualDuration:123,match:'S',initialAlignment:'complete',sourceTitle:'Synthetic QA take',lyrics:'Fictitious fixture line, not a song',alignmentStatus:'complete',words:[{word:'fixture',start_s:1,end_s:1.5,success:wordSuccess,p_align:1}],masterLinked:false}
  const raw=Buffer.from(json(source)),packed=gzipSync(raw)
  return {packed,raw,source,e:{artist,track,language,clipId,key:karaokeClipKey(artist,track,language,clipId),bytes:packed.length,rawBytes:raw.length,sha256:await karaokeSha256(packed),rawSha256:await karaokeSha256(raw),sourceDuration:123,actualDuration:123,match:'S',sourceTitle:source.sourceTitle,alignmentStatus:'complete',masterLink}}
}
const link={masterSha256:linkedHash,sourceClipId:id,proof:'verified-audio-lineage',timebase:'exact-source-timeline',verifiedAt:'2026-12-31'}
async function fixture(options={}){
  let source=await makeSource(options),extra=await makeSource({clipId:alt,language:'es'})
  const manifest=json({schema:2,entries:[source.e,extra.e]})
  const fullManifest=json([{id:'aria/synthetic-soul/en',key:'v1/aria/synthetic-soul.mp3',bytes:1000000,sha256:options.fullSha??linkedHash,durationSeconds:options.fullDuration??123}])
  const config={ownerOrigin:'https://ajnliq128.com',readerOrigin:'https://eorliq128-full-reader.jusntrader38.workers.dev',readerSecret:secret,manifest,manifestSha:await hashText(manifest),fullManifest,fullManifestSha:await hashText(fullManifest)}
  let calls=0,authChecks=0,revoked=false
  const handler=makeOwnerKaraokeHandlers({
    verifyToken:async(t)=>{authChecks++;if(t!==token||revoked)throw Error('fixture revoked');return {uid:'owner',email:options.identityEmail??owner,email_verified:options.verified??true}},
    getUser:async(uid)=>({uid,email:owner,emailVerified:true,disabled:false}),
    config:()=>config,knownTrack:(a,t)=>a==='aria'&&t==='synthetic-soul',
    fetcher:async(url,init)=>{calls++;assert.equal(String(url),'https://eorliq128-full-reader.jusntrader38.workers.dev'+route);assert.equal(init.headers.Authorization,'Bearer '+secret);assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');
      const body=options.tamper?Buffer.concat([source.packed.subarray(0,-1),Buffer.from([source.packed.at(-1)^1])]):source.packed
      if(options.revokeDuring)revoked=true
      return new Response(body,{status:200,headers:{'Content-Type':'application/gzip','Content-Length':String(body.length)}})}
  })
  return {handler,source,config,get calls(){return calls},get authChecks(){return authChecks}}
}
const req=(header='Bearer '+token,extra={})=>new Request('https://ajnliq128.com/api/music/owner/lyrics/aria/synthetic-soul',{headers:{...(header?{Authorization:header}:{}),...extra}})
test('owner list only metadata, explicit clip/locale, no R2 read; others denied',async()=>{
 const f=await fixture()
 const r=await f.handler.list(req(),'aria','synthetic-soul');assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/private, no-store/);const b=await r.json();assert.equal(b.choices.length,2);assert.equal(f.calls,0)
 assert.deepEqual(Object.keys(b.choices[0]).sort(),['clipId','language','match','sourceDuration','sourceTitle'])
 for(const r of [await f.handler.list(req(''),'aria','synthetic-soul'),await f.handler.record(req('Bearer malformed'),'aria','synthetic-soul','en',id)])assert.equal(r.status,401)
 const other=await fixture({identityEmail:'someone@example.invalid'});assert.equal((await other.handler.record(req(),'aria','synthetic-soul','en',id)).status,403);assert.equal(other.calls,0)
})
test('verified owner obtains exact source text but no timing without proven master link',async()=>{
 const f=await fixture();const r=await f.handler.record(req(),'aria','synthetic-soul','en',id);assert.equal(r.status,200)
 const data=await r.json();assert.equal(data.sourceText,f.source.source.lyrics);assert.equal(data.masterSha256,null);assert.deepEqual(data.words,[]);assert.equal(f.authChecks,2)
 assert.equal((await f.handler.record(req(),'aria','synthetic-soul','es',id)).status,404);assert.equal((await f.handler.record(req(),'aria','different','en',id)).status,404)
})
test('future master linkage requires exact clip and pinned full master hash, not duration',async()=>{
 const f=await fixture({masterLink:link});const r=await f.handler.record(req(),'aria','synthetic-soul','en',id);const b=await r.json();assert.equal(b.masterSha256,linkedHash);assert.deepEqual(b.words,[{word:'fixture',start:1,end:1.5}])
 const changed=await fixture({masterLink:link,fullSha:'b'.repeat(64)});const x=await changed.handler.record(req(),'aria','synthetic-soul','en',id);assert.deepEqual((await x.json()).words,[])
 const edited=await fixture({masterLink:link,fullDuration:124});const y=await edited.handler.record(req(),'aria','synthetic-soul','en',id);assert.deepEqual((await y.json()).words,[])
 const failedWords=await fixture({masterLink:link,wordSuccess:false});assert.deepEqual((await (await failedWords.handler.record(req(),'aria','synthetic-soul','en',id)).json()).words,[])
})
test('tampered bytes, revoked during transfer, query/range and foreign origin return no data',async()=>{
 for(const [options,status] of [[{tamper:true},502],[{revokeDuring:true},403]]){
  const f=await fixture(options);const r=await f.handler.record(req(),'aria','synthetic-soul','en',id);assert.equal(r.status,status);assert.equal((await r.arrayBuffer()).byteLength,0)
 }
 const f=await fixture()
 for(const r of [req(undefined,{Range:'bytes=0-1'}),req(undefined,{'sec-fetch-site':'cross-site'}),new Request('https://ajnliq128.com/api/music/owner/lyrics/aria/synthetic-soul?x=1',{headers:{Authorization:'Bearer '+token}})]){
  assert.equal((await f.handler.record(r,'aria','synthetic-soul','en',id)).status,403)
 }
 assert.equal(f.calls,0)
})
test('worker v2: lyrics secret only, fixed manifest and exact gzip, no audio or v1 reads',async()=>{
 const f=await fixture(),reads=[]
 const values=new Map([['manifests/lyrics-v2.json',Buffer.from(f.config.manifest)],[key,f.source.packed]])
 const env={EORLIQ_LYRICS_READER_SECRET:secret,EORLIQ_KARAOKE_MANIFEST_SHA256:f.config.manifestSha,FULL_MASTERS:{async get(k){reads.push(k);const b=values.get(k);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}}}
 const r=path=>new Request('https://eorliq128-full-reader.jusntrader38.workers.dev'+path,{headers:{Authorization:'Bearer '+secret}})
 assert.equal((await worker.fetch(new Request('https://worker.invalid'+route,{headers:{Authorization:'Bearer '+'2'.repeat(64)}}),env)).status,403);assert.deepEqual(reads,[])
 const ok=await worker.fetch(r(route),env);assert.equal(ok.status,200);assert.equal(ok.headers.get('content-encoding'),null);assert.deepEqual(Buffer.from(await ok.arrayBuffer()),f.source.packed);assert.deepEqual(reads,['manifests/lyrics-v2.json',key])
 assert.equal((await worker.fetch(r('/v1/aria/synthetic-soul.mp3'),env)).status,404);assert.equal((await worker.fetch(r('/lyrics/v1/aria'),env)).status,404)
})
test('invalid manifest/record association and guessed master proof fail closed',async()=>{
 const f=await fixture()
 assert.ok(await parseKaraokeManifest(f.config.manifest,f.config.manifestSha));assert.equal(await parseKaraokeManifest(f.config.manifest,'b'.repeat(64)),null)
 const bad={...f.source.e,masterLink:{...link,proof:'same-duration'}}
 const raw=json({schema:2,entries:[bad]});assert.equal(await parseKaraokeManifest(raw,await hashText(raw)),null)
 assert.equal(validateKaraokeRecord({...f.source.source,clipId:alt},f.source.e),null)
})
test('client integration uses explicit source choice, owner auth guard, live verified hash and no persistent storage',async()=>{
 const base=await readFile(new URL('../lib/music/owner-karaoke-client.ts',import.meta.url),'utf8')
 const ui=await readFile(new URL('../components/music/owner-karaoke.tsx',import.meta.url),'utf8')
 const player=await readFile(new URL('../components/music/music-player.tsx',import.meta.url),'utf8')
 assert.match(base,/record\.masterSha256===playingMasterSha/)
 assert.match(base,/record\.language===playingLocale/)
 assert.match(base,/redirect:'error',cache:'no-store'/)
 assert.doesNotMatch(base,/localStorage|sessionStorage|indexedDB/)
 assert.match(ui,/onClick=\{\(\)=>select\(item\)\}/)
 assert.match(ui,/identityCurrent/)
 assert.match(player,/ownerMasterSha256=\{owner\.current\?\.activeMasterSha256/)
})
test('browser client rejects nonowner and stale user, never fetches with replacement account',async()=>{
 const {default:ts}=await import('typescript'),{default:vm}=await import('node:vm')
 const code=ts.transpileModule(await readFile(new URL('../lib/music/owner-karaoke-client.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText
 const exports={}
 vm.runInNewContext(code,{exports,require:()=>({isOwnerEmail:u=>!!u?.uid&&u.email===owner,OWNER_APP_ORIGIN:'https://ajnliq128.com'}),Response,TextDecoder,Uint8Array,AbortController,setTimeout,clearTimeout})
 const user={uid:'owner',email:owner,emailVerified:true,getIdToken:async()=>token}
 const other={uid:'B',email:'other@example.invalid',emailVerified:true,getIdToken:async()=>token}
 let active=other,calls=0
 const client=new exports.OwnerKaraokeClient(user,()=>active,()=> 'https://ajnliq128.com',async()=>{calls++;return Response.json({choices:[]},{headers:{'Cache-Control':'private, no-store'}})})
 assert.equal(await client.list('aria','synthetic-soul'),null);assert.equal(calls,0)
 active=user;assert.equal((await client.list('aria','synthetic-soul')).length,0);assert.equal(calls,1)
 let release;user.getIdToken=()=>new Promise(r=>release=r)
 const waiting=client.list('aria','synthetic-soul');active=other;release(token);assert.equal(await waiting,null);assert.equal(calls,1)
 client.destroy()
})
test('exact UI timing function follows seek/time intervals only when selected hash and language match',async()=>{
 const {default:ts}=await import('typescript'),{default:vm}=await import('node:vm')
 const code=ts.transpileModule(await readFile(new URL('../lib/music/owner-karaoke-client.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText
 const exports={};vm.runInNewContext(code,{exports,require:()=>({})})
 const words=[{word:'QA',start:1,end:1.5},{word:'fixture',start:3,end:4}]
 const record={language:'en',masterSha256:linkedHash,words}
 assert.equal(exports.activeKaraokeWord(words,0),-1);assert.equal(exports.activeKaraokeWord(words,1),0);assert.equal(exports.activeKaraokeWord(words,1.5),-1);assert.equal(exports.activeKaraokeWord(words,3.5),1);assert.equal(exports.activeKaraokeWord(words,1.2),0)
 assert.equal(exports.canSyncKaraoke(record,true,linkedHash,'en'),true)
 assert.equal(exports.canSyncKaraoke(record,true,linkedHash,'es'),false)
 assert.equal(exports.canSyncKaraoke(record,true,'b'.repeat(64),'en'),false)
 assert.equal(exports.canSyncKaraoke(record,false,linkedHash,'en'),false)
 assert.equal(exports.canSyncKaraoke({...record,masterSha256:null},true,linkedHash,'en'),false)
})
test('owner lyric component loads sole documented ES and S EN text, no mixing, logout hides stale data',async()=>{
 const {default:ts}=await import('typescript'),{default:vm}=await import('node:vm')
 const code=ts.transpileModule(await readFile(new URL('../components/music/owner-karaoke.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText
 const state=[],refs=[],memos=[],effects=[],pending=[],calls=[]
 let cursor=0,rendered
 const en={clipId:id,language:'en',sourceTitle:'English fixture take',sourceDuration:123,match:'S'}
 let records=[en]
 const es={clipId:alt,language:'es',sourceTitle:'Spanish fixture take',sourceDuration:124,match:'A'}
 const ownerUser={uid:'owner',email:owner,emailVerified:true,getIdToken:async()=>token}
 const auth={currentUser:ownerUser}
 let delayed=false,resolveDelay
 const actualRecord=selected=>({...selected,artist:'aria',track:'synthetic-soul',sourceText:selected.language==='es'?'QA Spanish source only':'QA English source only',masterSha256:null,words:[]})
 class Client{
  allowed(){return auth.currentUser?.uid==='owner'&&!this.dead}
  async list(){calls.push('list');return [...records,es]}
  async record(a,t,selected){calls.push(selected.language);if(delayed)return new Promise(resolve=>resolveDelay=()=>resolve(actualRecord(selected)));return actualRecord(selected)}
  cancel(){} destroy(){this.dead=true}
 }
 const jsx=(type,props,key)=>({type,props,key})
 const mods={
  react:{useState(v){const i=cursor++;if(!(i in state))state[i]=v;return [state[i],x=>state[i]=typeof x==='function'?x(state[i]):x]},
   useRef(v){const i=cursor++;return refs[i]??(refs[i]={current:v})},
   useMemo(fn,deps){const i=cursor++,old=memos[i];if(!old||deps.some((x,j)=>!Object.is(x,old.deps[j])))memos[i]={deps,value:fn()};return memos[i].value},
   useEffect(fn,deps){const i=cursor++,old=effects[i];if(!old||deps.some((x,j)=>!Object.is(x,old.deps[j])))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()}})},
  },
  'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'fragment'},
  '@/components/i18n-provider':{useI18n:()=>({locale:'es'})},
  '@/lib/firebase':{auth}, '@/lib/i18n':{languages:[{code:'es',name:'Español'},{code:'en',name:'English'}]},
  '@/lib/music/owner-full-client':{isOwnerEmail:u=>u?.uid==='owner',OWNER_APP_ORIGIN:'https://ajnliq128.com'},
  '@/lib/music/owner-karaoke-client':{OwnerKaraokeClient:Client,activeKaraokeWord:()=>-1,canSyncKaraoke:()=>false},
 }
 const exports={};vm.runInNewContext(code,{exports,require:n=>mods[n],window:{location:{origin:'https://ajnliq128.com'}}})
 const props={user:ownerUser,artist:'aria',track:'synthetic-soul',preferred:'es',playback:{loaded:true,position:5,masterSha256:null,locale:'es'},fallback:'public fixture'}
 const render=async()=>{cursor=0;rendered=exports.OwnerKaraoke(props);pending.splice(0).forEach(fn=>fn());await new Promise(r=>setImmediate(r))}
 const settle=async()=>{for(let i=0;i<3;i++)await render()}
 const flatten=n=>n==null?[]:Array.isArray(n)?n.flatMap(flatten):typeof n==='object'?[n,...flatten(n.props?.children)]:[n]
 const text=()=>flatten(rendered).filter(v=>typeof v==='string').join(' ')
 const button=label=>flatten(rendered).find(x=>typeof x==='object'&&x.type==='button'&&flatten(x.props.children).join(' ').includes(label))
 await settle();assert.deepEqual(calls,['list','es'])
 assert.match(text(),/QA Spanish source only/);assert.doesNotMatch(text(),/QA English source only/);assert.match(text(),/Sincronización pendiente/);assert.doesNotMatch(text(),/fuente|Suno|fixture take/)
 // Exact catalog and language with one S archive source also opens text.
 // The unlinked master must still not render timed words.
 button('EN').props.onClick();await settle()
 assert.match(text(),/QA English source only/);assert.doesNotMatch(text(),/QA Spanish source only|fuente|Suno|fixture take/);assert.match(text(),/Sincronización pendiente/);assert.deepEqual(calls,['list','es','en'])
 delayed=true;button('ES').props.onClick();await settle()
 auth.currentUser={uid:'other'};await settle();assert.match(text(),/public fixture/);resolveDelay();await settle();assert.doesNotMatch(text(),/QA Spanish source only|QA English source only/)
 // A second same-language candidate requires an explicit neutral version choice.
 state.length=refs.length=memos.length=effects.length=pending.length=calls.length=0
 auth.currentUser=ownerUser;delayed=false;records=[en,{...en,clipId:'00000000-0000-4000-8000-000000000003'}]
 props.preferred='en';props.playback.locale='en';await settle()
 assert.deepEqual(calls,['list']);assert.match(text(),/Versión 1/);assert.match(text(),/Versión 2/);assert.doesNotMatch(text(),/fixture take|QA English source only/)
 button('Versión 2').props.onClick();await settle();assert.match(text(),/QA English source only/);assert.deepEqual(calls,['list','en'])
 // Only documented standalone arrangement labels disappear. Sung words, inline brackets and repetitions survive.
 const raw='[Coro 1: respuestas femeninas suaves en palabras escogidas]\nQA line\nQA line\n[Verso 2: bajo y guitarra limpia, vuelta del tarareo]\n[Oh, QA]\nQA [echo]\n[Bridge: drums]\nQA ending'
 assert.equal(exports.cleanLyricPresentation(raw),'QA line\nQA line\n[Oh, QA]\nQA [echo]\nQA ending')
 assert.equal(exports.cleanLyricPresentation('[Unknown bracketed QA]\nQA'), '[Unknown bracketed QA]\nQA')
})
test('catalog ES/EN selection remains playback selection; private lyrics receive exact row and selected locale',async()=>{
 const source=await readFile(new URL('../components/music/music-catalog.tsx',import.meta.url),'utf8')
 const now=await readFile(new URL('../components/music/music-now-playing.tsx',import.meta.url),'utf8')
 assert.match(source,/const current = \{artist,track,locale:language\}/)
 assert.match(source,/onClick=\{\(\)=>selected&&playing\?toggle\(\):play\(current\)\}/)
 assert.match(source,/MusicLyrics artist=\{artist\} track=\{track\} preferred=\{language\}/)
 assert.match(now,/preferred=\{selection\.locale\}/)
 assert.match(now,/locale:selection\.locale/)
})

test('all track lyric panels lock anonymous and nonowners; owner UI is selector only; no public lyric text transport',async()=>{
 const {default:ts}=await import('typescript'),{default:vm}=await import('node:vm')
 const path=new URL('../components/music/music-lyrics.tsx',import.meta.url)
 const source=await readFile(path,'utf8')
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText
 let current=null,locale='es',session=null
 const auth={get currentUser(){return current}}
 const jsx=(type,props,key)=>({type,props,key})
 const ownerSelector=()=>null
 const mods={
  'react/jsx-runtime':{jsx,jsxs:jsx},
  '@/components/i18n-provider':{useI18n:()=>({locale,t:()=>locale==='es'?'Letra reservada para futura membresía. Aún no disponible.':'Lyrics reserved for future membership. Not available yet.'})},
  '@/lib/auth-context':{useAuth:()=>({user:session})},
  '@/lib/music/catalog':{catalog:Object.fromEntries(['aria','joziel','nayla'].map(x=>[x,{album:{cover:'/assets/fixture.png'},portrait:'/assets/fixture.png'}]))},
  '@/lib/firebase':{auth},
  '@/lib/music/owner-full-client':{isOwnerEmail:u=>u?.uid==='owner',OWNER_APP_ORIGIN:'https://ajnliq128.com'},
  './owner-karaoke':{OwnerKaraoke:ownerSelector}
 }
 const exports={};vm.runInNewContext(code,{exports,require:n=>mods[n],window:{location:{origin:'https://ajnliq128.com'}}})
 for(const artist of ['aria','joziel','nayla']){
  const p={artist,track:{id:'any-track',lyrics:{es:'PRIVATE FIXTURE'}}}
  for(const user of [null,{uid:'other'}]){
   session=current=user
   const element=exports.MusicLyrics(p);assert.equal(element.type,exports.LyricsLocked)
   assert.match(exports.LyricsLocked().props.children,/futura membresía/)
   locale='en';assert.match(exports.LyricsLocked().props.children,/future membership/);locale='es'
  }
  session=current={uid:'owner'};assert.equal(exports.MusicLyrics(p).type,ownerSelector)
  current={uid:'other'};assert.equal(exports.MusicLyrics(p).type,'p')
 }
 const catalog=await readFile(new URL('../lib/music/catalog.ts',import.meta.url),'utf8')
 const page=await readFile(new URL('../app/musica/[artist]/page.tsx',import.meta.url),'utf8')
 const row=await readFile(new URL('../components/music/music-catalog.tsx',import.meta.url),'utf8')
 assert.doesNotMatch(catalog,/digital-signal-lyrics|lyrics\??:/)
 assert.doesNotMatch(page,/readPrivateArchivalLyrics|archive=/)
 assert.match(row,/musicLyricsLocked/)
 assert.match(source,/musicLyricsMemberPending/)
 assert.doesNotMatch(row,/track\.lyrics|archive=/)
 assert.doesNotMatch(source,/track\.lyrics|selected\.lines/)
})
test('lyric client stale verification hint only attempts server request; denial retries once and no lyric text escapes',async()=>{
 const {default:ts}=await import('typescript'),{default:vm}=await import('node:vm')
 const code=ts.transpileModule(await readFile(new URL('../lib/music/owner-karaoke-client.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText
 const exports={};vm.runInNewContext(code,{exports,require:()=>({isOwnerEmail:u=>!!u?.uid&&u.email===owner,OWNER_APP_ORIGIN:'https://ajnliq128.com'}),Response,TextDecoder,Uint8Array,AbortController,setTimeout,clearTimeout})
 for(const verified of [true,false]){
  const refresh=[],calls=[]
  const user={uid:'owner',email:owner,emailVerified:false,getIdToken:async force=>{refresh.push(force);return token}}
  const client=new exports.OwnerKaraokeClient(user,()=>user,()=> 'https://ajnliq128.com',async path=>{calls.push(path);return verified?Response.json({choices:[]},{headers:{'Cache-Control':'private, no-store'}}):new Response(null,{status:403})})
  const result=await client.list('aria','synthetic-soul')
  assert.equal(verified?result.length:result,verified?0:null)
  assert.deepEqual(refresh,verified?[false]:[false,true]);assert.equal(calls.length,verified?1:2)
  assert.equal(client.failure,verified?null:'auth')
 }
})
test('missing upstream gzip Content-Length still requires exact bounded raw and compressed hashes',async()=>{
 const f=await fixture()
 // Fixture service normally pins a header; test equivalent transport through
 // strict source handler with an independent streamed response lacking it.
 const handler=makeOwnerKaraokeHandlers({verifyToken:async()=>({uid:'owner',email:owner,email_verified:true}),getUser:async uid=>({uid,email:owner,emailVerified:true,disabled:false}),knownTrack:()=>true,config:()=>f.config,fetcher:async()=>new Response(new ReadableStream({start(c){c.enqueue(f.source.packed);c.close()}}),{headers:{'Content-Type':'application/gzip'}})})
 const result=await handler.record(req(),'aria','synthetic-soul','en',id);assert.equal(result.status,200)
 assert.equal((await result.json()).sourceText,f.source.source.lyrics)
})

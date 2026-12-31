import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import ts from 'typescript'
import vm from 'node:vm'
import {avoidMusicMediaCache} from '../lib/music/cache-policy.mjs'
const read = name => fs.readFileSync(new URL('../'+name,import.meta.url),'utf8')
const {outputText} = ts.transpileModule(read('lib/music/brand.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
const brand = {}; vm.runInNewContext(outputText,{exports:brand})
test('brand matches approved identity; selected orientation maps to one distinct native asset',()=>{
  assert.equal(brand.musicBrand,'eORLiq128')
  assert.equal(brand.introSource(true),'/assets/music/intro/eorliq128-portrait.mp4')
  assert.equal(brand.introSource(false),'/assets/music/intro/eorliq128-landscape.mp4')
  assert.ok(fs.existsSync(new URL('../public'+brand.musicBrandMark,import.meta.url)))
  assert.ok(fs.existsSync(new URL('../public/assets/music/art/eorliq128-mark.svg',import.meta.url)))
  for (const portrait of [true,false]) assert.equal(avoidMusicMediaCache(brand.introSource(portrait)),true)
  assert.equal(avoidMusicMediaCache(brand.musicBrandMark),false)
})
test('brand audio honors mute, silence, competing media and zero volume',()=>{
  const pref={muted:false,ambientSilent:false,competing:false,volume:1}
  assert.equal(brand.introMuted(pref),false)
  for(const key of ['muted','ambientSilent','competing'])assert.equal(brand.introMuted({...pref,[key]:true}),true)
  assert.equal(brand.introMuted({...pref,volume:0}),true)
})
test('approved clips remain exact, keep dimensions, soundtrack and 8-second duration',()=>{
  for(const [path,hash,width,height] of [
    [brand.introSource(false),'954aac1b093ede9b9d6a3f1c8248ef931cdd447840411b09b2d92b865202a11d',1280,720],
    [brand.introSource(true),'aa9dc08037ea4d0a56ffeab256b98348216d516e230d874905db2497d522668f',720,1280],
  ]){
    const file=new URL('../public'+path,import.meta.url)
    assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),hash)
    const probe=spawnSync('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type,width,height','-of','json',file.pathname],{encoding:'utf8',timeout:10000})
    if(probe.error?.code==='ENOENT') continue
    assert.equal(probe.status,0)
    const data=JSON.parse(probe.stdout)
    assert.equal(Number(data.format.duration),8)
    assert.ok(data.streams.some(s=>s.codec_type==='video'&&s.width===width&&s.height===height))
    assert.ok(data.streams.some(s=>s.codec_type==='audio'))
  }
})
test('entry intro plays from explicit outside links only; no inline replay or media mutation',()=>{
  const ui=read('components/music/music-entry-link.tsx')
  assert.match(ui,/preload="none"/)
  assert.doesNotMatch(ui,/<source\b|autoPlay=|<video[^>]+\bsrc=/)
  assert.match(ui,/el\.src=introSource/)
  assert.match(ui,/el\.play\(\)/)
  assert.match(ui,/el\.removeAttribute\('src'\)/)
  assert.match(ui,/event\.metaKey\|\|event\.ctrlKey/)
  assert.match(ui,/12500/)
  assert.match(ui,/onEnded=\{finish\}/)
  assert.match(ui,/onCancel=\{/)
  assert.match(ui,/router\.push\(href\)/)
  assert.match(ui,/introMuted\(/)
  assert.match(read('components/fuego-portal-chooser.tsx'),/<MusicEntryLink href=\{musicPath\} className=\{styles.card\} fuegoMusic>/)
  assert.doesNotMatch(read('components/music/music-catalog.tsx'),/MusicBrandIntro|musicIntroPlay/)
  assert.doesNotMatch(read('components/music/music-shell.tsx'),/MusicEntryLink/)
})
test('distinct artist and album modules; lyrics exact authored source only',()=>{
  const cards=read('components/music/music-discovery.tsx')
  assert.match(cards,/music-discovery-artists/)
  assert.match(cards,/music-discovery-releases/)
  assert.match(cards,/catalog\[id\]/)
  assert.match(cards,/publicPlayback/)
  const lyrics=read('components/music/music-lyrics.tsx')
  assert.match(lyrics,/musicLyricsMemberPending/)
  assert.match(lyrics,/usePrivateLyricsAccess/)
  assert.match(lyrics,/OwnerKaraoke/)
  assert.doesNotMatch(lyrics,/track\.lyrics|archive=/)
  assert.match(read('lib/music/owner-karaoke-service.mjs'),/verifyToken/)
})

test('private archive is never loaded unless local development expressly enables it',async()=>{
 const source=read('lib/music/private-archival-lyrics.ts')
 assert.match(source,/NODE_ENV !== 'development'/)
 assert.match(source,/EORLIQ_PRIVATE_LYRICS_PREVIEW !== '1'/)
 const counts={aria:11,joziel:11,nayla:16}
 for(const [artist,file] of Object.entries({aria:'aria-code-of-light-source.json',joziel:'joziel-hosts-source.json',nayla:'nayla-beyond-my-eyes-source.json'})){
  if(fs.existsSync(new URL('../docs/projects/lyrics/'+file,import.meta.url))){
   const records=JSON.parse(read('docs/projects/lyrics/'+file))
   assert.equal(records.length,counts[artist])
   assert.ok(records.every(record=>record.artist===artist&&record.lines.length&&record.lines.every(line=>typeof line==='string')))
  }
  assert.ok(!fs.existsSync(new URL('../public/docs/projects/lyrics/'+file,import.meta.url)))
 }
 assert.doesNotMatch(read('app/musica/[artist]/page.tsx'),/privateLyrics|readPrivateArchivalLyrics|archive=/)
})

test('entry runtime: one exact orientation, native gesture, finish once, skip/fault/watchdog and internal bypass',async()=>{
 const source=read('components/music/music-entry-link.tsx')
 const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}})
 function fixture({portrait=false,path='/',muted=false,competing=false,reject=false,modalFailure=false}={}){
  const refs=[],pushes=[],sources=[],timers=new Map(),clean=[],events=[]
  let sequence=0
  const vid={paused:true,ended:false,muted:false,volume:1,src:'',hasAttribute:k=>k==='src'&&Boolean(vid.src),
    removeAttribute(k){if(k==='src')vid.src=''},load(){events.push('unload')},pause(){vid.paused=true;events.push('pause')},
    play(){vid.paused=false;sources.push(vid.src);events.push('play');return reject?Promise.reject(new Error('fixture')):Promise.resolve()}}
  const modal={open:false,showModal(){if(modalFailure)throw Error('fixture');modal.open=true;events.push('show')},close(){modal.open=false;events.push('close')}}
  const skip={focus:()=>events.push('focus')}
  const jsx=(type,props)=>({type,props})
  const modules={
   'next/link':{default:'link',__esModule:true},'next/navigation':{useRouter:()=>({push:p=>pushes.push(p)})},
   react:{useId:()=>':entry',useRef:x=>{const r={current:x};refs.push(r);return r},useCallback:f=>f,useEffect:f=>clean.push(f())},
   'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'fragment'},'lucide-react':{X:'x'},
   '@/components/i18n-provider':{useI18n:()=>({t:k=>k})},'@/lib/ambient-audio':{readAmbientSilence:()=>false},
   '@/lib/music/brand':brand,'@/lib/music/player-engine':{loadMusicPreferences:()=>({muted,volume:.7})},
   './music-entry-link.module.css':{default:{entry:'entry',video:'video',skip:'skip',srOnly:'srOnly'},__esModule:true}
  }
  const win={location:{pathname:path},matchMedia:()=>({matches:portrait}),localStorage:{},
    setTimeout(fn,ms){const k=++sequence;timers.set(k,{fn,ms});return k},clearTimeout:k=>timers.delete(k)}
  const exports={};vm.runInNewContext(outputText,{exports,window:win,require:n=>modules[n],document:{querySelectorAll:()=>[vid,...(competing?[{paused:false,ended:false,muted:false,volume:1}]:[])]}})
  const rendered=exports.MusicEntryLink({href:'/eorliq128',fuegoMusic:true,children:'Music',onBeforeNavigate:()=>events.push('before')})
  const [link,dialog]=rendered.props.children
  refs[0].current=modal;refs[1].current=vid;refs[2].current=skip
  const video=dialog.props.children[1],button=dialog.props.children[2]
  function tap(extra={}){const e={button:0,preventDefault:()=>events.push('prevent'),...extra};link.props.onClick(e)}
  return {vid,modal,link,dialog,video,button,pushes,sources,timers,events,tap,cleanup:()=>clean.forEach(fn=>fn())}
 }
 let f=fixture({portrait:true});f.tap({ctrlKey:true});assert.deepEqual(f.events,[])
 f.tap();assert.equal(f.modal.open,true);assert.deepEqual(f.sources,[brand.introSource(true)]);assert.equal(f.vid.muted,false);assert.equal(f.vid.volume,.7);assert.equal(f.timers.size,1);f.tap();assert.equal(f.sources.length,1)
 f.video.props.onEnded();assert.deepEqual(f.pushes,['/eorliq128']);assert.equal(f.vid.src,'');assert.equal(f.timers.size,0);f.button.props.onClick();assert.equal(f.pushes.length,1)
 f=fixture({competing:true});f.tap();assert.equal(f.vid.muted,true);assert.deepEqual(f.sources,[brand.introSource(false)]);f.button.props.onClick();assert.equal(f.pushes.length,1)
 f=fixture({muted:true});f.tap();assert.equal(f.vid.muted,true);let prevented=false,stopped=false;f.dialog.props.onCancel({preventDefault:()=>prevented=true,stopPropagation:()=>stopped=true});assert.ok(prevented&&stopped);assert.equal(f.pushes.length,1)
 f=fixture();f.tap();f.video.props.onError();assert.equal(f.pushes.length,1)
 f=fixture();f.tap();const watchdog=[...f.timers.values()][0];assert.equal(watchdog.ms,12500);watchdog.fn();assert.equal(f.pushes.length,1)
 f=fixture({reject:true});f.tap();await Promise.resolve();assert.equal(f.pushes.length,1)
 f=fixture({modalFailure:true});f.tap();assert.equal(f.pushes.length,1);assert.equal(f.sources.length,0)
 f=fixture({path:'/eorliq128/joziel'});f.tap();assert.equal(f.pushes.length,1);assert.equal(f.sources.length,0)
 f=fixture();f.tap();f.cleanup();assert.equal(f.vid.src,'');assert.equal(f.pushes.length,0)
})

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
test('intro never autoplays, only chooses a source on tap, stops/unloads and yields to player',()=>{
  const ui=read('components/music/music-brand-intro.tsx')
  assert.match(ui,/preload="none"/)
  assert.doesNotMatch(ui,/<source\b|autoPlay=|<video[^>]+\bsrc=/)
  assert.match(ui,/el\.src = introSource/)
  assert.match(ui,/const attempt = el\.play\(\)/)
  assert.match(ui,/el\.removeAttribute\('src'\)/)
  assert.match(ui,/if \(playing && active\) stop\(\)/)
  assert.match(ui,/onEnded=\{\(\) => stop\(true\)\}/)
})
test('distinct artist and album modules; lyrics exact authored source only',()=>{
  const cards=read('components/music/music-discovery.tsx')
  assert.match(cards,/music-discovery-artists/)
  assert.match(cards,/music-discovery-releases/)
  assert.match(cards,/catalog\[id\]/)
  assert.match(cards,/useMusic/)
  assert.match(read('components/music/music-player.tsx'),/resolvePublicTrack/)
  assert.doesNotMatch(cards,/workers\.dev|r2\.dev|owner\/play/)
  const lyrics=read('components/music/music-lyrics.tsx')
  assert.match(lyrics,/musicLyricsUnavailable/)
  assert.match(lyrics,/track\.lyrics\?\.\[language\]/)
  assert.match(lyrics,/owner\.snapshot\.active\?<OwnerLyrics/)
  assert.match(lyrics,/fetch\('\/api\/music\/owner\/lyrics\/'\+key/)
  assert.doesNotMatch(lyrics,/http:|https:|sunoId|dangerouslySetInnerHTML/)
})

test('private archive is never loaded into public page props; legacy local reader remains restricted',async()=>{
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

test('central music entry is visible outside account menu and starts the approved clip only on its click',()=>{
 const home=read('components/fuego-home.tsx'), entry=read('components/music/home-music-entry.tsx')
 assert.match(home,/<HomeMusicEntry ref=/)
 assert.match(home,/<PhysicsBubbles /)
 assert.match(entry,/href="\/musica" prefetch=\{false\} className="home-music-entry"/)
 assert.match(entry,/modal\.showModal\(\)/)
 assert.match(entry,/el\.src = introSource\(window\.matchMedia/)
 assert.match(entry,/el\.play\(\)/)
 assert.match(entry,/preload="none"/)
 assert.doesNotMatch(entry,/<video[^>]+\bsrc=|autoPlay=/)
 assert.match(entry,/onEnded=\{finish\}/)
 assert.match(entry,/introMuted/)
 assert.match(entry,/suspendAmbient\(\)/)
 assert.match(entry,/hasSeenMusicIntro/)
 assert.match(entry,/markMusicIntroSeen/)
 assert.match(entry,/router\.push\('\/musica'\)/)
 const state=new Map(),store={getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v)}
 assert.equal(brand.hasSeenMusicIntro(store),false)
 brand.markMusicIntroSeen(store)
 assert.equal(brand.hasSeenMusicIntro(store),true)
 assert.equal(brand.hasSeenMusicIntro({getItem(){throw Error('denied')}}),false)
})

test('music entry and catalog components have valid TypeScript and JSX syntax',()=>{
 for(const file of ['app/page.tsx','components/fuego-home.tsx','components/home-account-options.tsx','components/music/home-music-entry.tsx','components/music/music-catalog.tsx','components/music/music-discovery.tsx','components/music/music-now-playing.tsx','components/music/music-player.tsx','lib/music/catalog.ts','lib/music/player-catalog.ts','lib/music/brand.ts','components/music/owner-music.tsx','components/music/music-lyrics.tsx','lib/music/owner-client.ts','lib/music/player-engine.ts','lib/auth-context.tsx','lib/security/owner-auth.ts','lib/security/owner-music-auth.ts','app/api/owner/status/route.ts','app/api/music/owner/session/route.ts','app/api/music/owner/availability/route.ts','app/api/music/owner/play/[artist]/[track]/[locale]/route.ts','app/api/music/owner/lyrics/[artist]/[track]/[locale]/route.ts']){
  const parsed=ts.createSourceFile(file,read(file),ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
  assert.equal(parsed.parseDiagnostics.length,0,file+': '+parsed.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,' ')).join('; '))
 }
})

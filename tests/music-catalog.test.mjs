import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import vm from 'node:vm'
const read = file => fs.readFileSync(new URL('../'+file, import.meta.url), 'utf8')
function loadTs(file, resolve) {
  const {outputText} = ts.transpileModule(read(file), {compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}})
  const exports = {}
  vm.runInNewContext(outputText, {exports, require: resolve})
  return exports
}
const media = loadTs('lib/music/media-manifest.ts', id => {
  if (id === './media-manifest.json') return JSON.parse(read('lib/music/media-manifest.json'))
  throw Error(id)
})
const exports = loadTs('lib/music/catalog.ts', id => {
  if (id === './media-manifest') return media
  throw Error(id)
})
const {catalog, artistIds, publicPlayback, isArtistId} = exports
test('three artist identities and exactly one free featured track each',()=>{
  assert.equal(artistIds.join(','),'aria,joziel,nayla')
  for (const artist of artistIds) {
    assert.equal(catalog[artist].tracks.filter(x=>x.access==='free').length,1)
    assert.equal(catalog[artist].tracks[0].access,'free')
    assert.ok(fs.existsSync(new URL('../public'+catalog[artist].portrait,import.meta.url)))
  }
  assert.equal(catalog.aria.tracks[0].title,'Digital Signal')
  assert.equal(catalog.aria.tracks.length,12)
  assert.equal(catalog.aria.tracks[4].id,'binary-heartbeat')
  assert.equal(catalog.nayla.tracks.length,8)
  assert.equal(catalog.nayla.album.coverPendingApproval,true)
  assert.equal(catalog.nayla.album.title,'Beyond My Eyes')
  assert.equal(catalog.nayla.album.localizedTitles.es,'Más allá de mis ojos')
  assert.equal(catalog.nayla.album.localizedTitles.ko,undefined)
  assert.ok(fs.existsSync(new URL('../public'+catalog.nayla.album.cover,import.meta.url)))
  assert.equal(catalog.nayla.album.cover,catalog.nayla.album.localizedCovers.en)
  assert.ok(fs.existsSync(new URL('../public'+catalog.nayla.album.localizedCovers.es,import.meta.url)))
  assert.equal(catalog.nayla.tracks[0].englishTitle,'Someone Stays With Me')
  assert.equal(catalog.joziel.tracks[0].title,'My Tempo')
  assert.equal(catalog.joziel.album.title,'HOSTS')
  assert.equal(catalog.joziel.album.coverPendingApproval,true)
  assert.equal(catalog.joziel.tracks.length,12)
  assert.equal(catalog.joziel.tracks.map(x=>x.title).join('|'),"My Tempo|Static Veins|Smiling Glitch|Sister's Kiss|Birthright Error|House of Mirrors|Flesh Cage|The Empty Room|Perfection's Price|Porcelain|Front Row Seat|Joziel's Diary")
  assert.equal(catalog.joziel.tracks[11].mediaState,'review-required')
  assert.equal(catalog.joziel.tracks[7].id,'the-empty-room')
  assert.equal(catalog.joziel.tracks[7].mediaState,'review-required')
  assert.equal(catalog.joziel.tracks.slice(0,11).filter(t=>t.mediaState==='ready').length,10)
  assert.equal(isArtistId('fake'), false)
})
test('selected versions preserve localization and no full lyrics are in the public catalog',()=>{
  const track=catalog.aria.tracks[0]
  assert.equal(Object.keys(track.versions).length,9)
  assert.ok(!track.versions.ko)
  for(const artist of artistIds)for(const song of catalog[artist].tracks)assert.equal(song.lyrics,undefined)
  assert.equal(fs.existsSync(new URL('../lib/music/digital-signal-lyrics.json',import.meta.url)),false)
})
test('audio policy fails closed: verified separate <=60s previews only',()=>{
  const base={id:'test',title:'Test',access:'album',rights:'verified-preview'}
  const asset={kind:'preview',url:'/api/music/play/aria/test/es',durationSeconds:60,verified:true}
  assert.equal(publicPlayback({...base,audio:{es:asset}},'es').url,asset.url)
  assert.equal(publicPlayback({...base,audio:{es:{...asset,durationSeconds:60.1}}},'es'),null)
  assert.equal(publicPlayback({...base,audio:{es:{...asset,url:'/assets/music/free/test.mp3'}}},'es'),null)
  assert.equal(publicPlayback({...base,rights:'pending',audio:{es:asset}},'es'),null)
  assert.equal(publicPlayback({...base,audio:{es:{...asset,url:'https://other.invalid/full.mp3'}}},'es'),null)
  assert.equal(publicPlayback({...base,audio:{es:{...asset,kind:'free'}}},'es'),null)
  assert.equal(publicPlayback({...base,access:'free',rights:'verified-free',audio:{es:{...asset,url:'/api/music/play/aria/test/es',kind:'free',durationSeconds:268}}},'es').durationSeconds,268)
  for(const artist of artistIds) for(const track of catalog[artist].tracks) {
    for (const language of ['en','es','ko']) {const a=publicPlayback(track,language);if(a){assert.equal(a.kind,'preview');assert.ok(a.durationSeconds<=60)}}
  }
})
test('navigation and audio remain isolated from existing experiences',()=>{
  assert.match(read('components/character-menu.tsx'),/musica\/.*character/)
  assert.match(read('components/home-account-options.tsx'),/href=\{musicPath\}/)
  assert.match(read('components/music/music-player.tsx'),/preload="none"/)
  assert.doesNotMatch(read('components/music/music-player.tsx'),/autoPlay/)
  assert.doesNotMatch(read('lib/ambient-audio.ts'),/musica/)
  assert.doesNotMatch(read('components/music/music-catalog.tsx'),/fetch\(|paypal|crypto/i)
})

test('media manifest covers exact catalog; pending sources cannot expose any public audio',()=>{
  const keys=artistIds.flatMap(a=>catalog[a].tracks.map(t=>a+'/'+t.id)).sort()
  assert.equal(keys.length,32)
  assert.equal(Object.keys(media.mediaManifest.tracks).sort().join(','),keys.join(','))
  for(const [key,record] of Object.entries(media.mediaManifest.tracks)){
    if(record.state==='ready'){assert.ok(Object.keys(record.versions).length);for(const v of Object.values(record.versions)){assert.equal(v.kind,'preview');assert.ok(v.durationSeconds<=60)}}else assert.equal(Object.keys(record.versions).length,0,key)
  }
  assert.equal(media.resolveMedia('joziel','joziels-diary','album').rights,'pending')
  assert.equal(media.resolveMedia('aria','../secret','free').rights,'pending')
})


test('Nayla original intake provides 8 songs and only 15 main locale sources, separate preview copies',()=>{
 const tracks=catalog.nayla.tracks
 assert.equal(tracks.map(x=>x.englishTitle).join('|'),'Someone Stays With Me|I Just Wanted to Dance|Butterflies|On the Outside|Missed My Stop|The Girl in the Mirror|One More Coin|Among the Ashes')
 assert.equal(tracks.reduce((n,x)=>n+Object.keys(x.versions||{}).length,0),15)
 assert.equal(tracks[3].versions.en,undefined)
 assert.equal(tracks.filter(x=>x.mediaState==='ready').length,8)
 for(const track of tracks)for(const l of ['es','en']){const a=publicPlayback(track,l);if(a)assert.equal(a.kind,'preview')}
 assert.equal(tracks.reduce((n,x)=>n+Object.keys(x.audio||{}).length,0),15)
})


test('default song version prefers playable audio, retaining explicit locale when ready and text-only fallback',()=>{
  const {defaultMusicLocale}=exports
  assert.equal(defaultMusicLocale(catalog.aria.tracks[0],'es',['es','en','pt']),'en')
  assert.equal(defaultMusicLocale(catalog.aria.tracks[0],'en',['es','en','pt']),'en')
  assert.equal(defaultMusicLocale(catalog.nayla.tracks[0],'es',['es','en']),'es')
  assert.equal(defaultMusicLocale(catalog.nayla.tracks[0],'en',['es','en']),'en')
  assert.equal(defaultMusicLocale(catalog.nayla.tracks[0],'fr',['es','en']),'es')
  const pending=catalog.joziel.tracks.find(x=>x.id==='the-empty-room')
  assert.equal(defaultMusicLocale(pending,'es',['en','es']),'es')
  assert.match(read('components/music/music-catalog.tsx'),/choice \?\? defaultMusicLocale/)
})

test('FUEGO bubble opens the two official destinations; no loose Home music entry or fifth bubble', () => {
 const home=read('components/fuego-home.tsx'), chooser=read('components/fuego-portal-chooser.tsx')
 assert.match(home,/setSelectedModule\('FLAME'\)/)
 assert.match(home,/selectedModule === 'FLAME' && <FuegoPortalChooser/)
 assert.match(home,/!selectedModule && <PhysicsBubbles/)
 assert.doesNotMatch(home,/HomeMusicEntry|href="\/eorliq128"/)
 assert.match(chooser,/href=\{musicPath\}/)
 assert.match(chooser,/href="\/juegos\/fuego"/)
 assert.match(chooser,/src=\{musicBrandMark\}/)
 assert.match(chooser,/element\.showModal\(\)/)
 assert.match(chooser,/onCancel=.*onClose/)
 assert.match(chooser,/prefetch=\{false\}/)
 assert.doesNotMatch(chooser,/autoPlay|<audio|<video|https:\/\//)
 for(const locale of ['es','en','pt','fr','it','de','ru','ja','ko','zh']) {
   assert.ok(JSON.parse(read('lib/i18n/messages/'+locale+'.json')).fuegoPortalGames)
 }
})

test('brand aliases share the existing route tree, layout, player and exact artist paths', () => {
 const config=read('next.config.mjs'), paths=read('lib/music/routes.ts'), shell=read('components/music/music-shell.tsx')
 assert.match(config,/source: '\/eorliq128', destination: '\/musica'/)
 assert.match(config,/source: '\/eorliq128\/:artist\(aria\|joziel\|nayla\)', destination: '\/musica\/:artist'/)
 assert.match(paths,/musicPath = '\/eorliq128'/)
 assert.match(paths,/legacyMusicPath = '\/musica'/)
 assert.match(shell,/canonicalMusicPath\(usePathname\(\)\)/)
 assert.match(shell,/href=\{musicArtistPath\(id\)\}/)
 assert.equal((shell.match(/<MusicPlayerProvider>/g)||[]).length,1)
 assert.match(read('app/musica/layout.tsx'),/<MusicShell>/)
 assert.match(read('app/musica/page.tsx'),/canonical: musicPath/)
 assert.match(read('app/musica/[artist]/page.tsx'),/canonical:musicArtistPath\(artist\)/)
 assert.match(read('components/home-account-options.tsx'),/href=\{musicPath\}/)
 assert.match(read('components/music/music-discovery.tsx'),/href=\{musicArtistPath\(id\)\}/)
})

test('Spanish/English display labels for every artist; preserve canonical IDs and approved media',()=>{
 const {localizedTrackTitle}=exports
 for(const [artist,es,en] of [['aria','Señal digital','Digital Signal'],['joziel','Mi Ritmo','My Tempo'],['nayla','Alguien se queda','Someone Stays With Me']]){
  const track=catalog[artist].tracks[0],before=JSON.stringify(track.audio)
  assert.equal(localizedTrackTitle(track,'es'),es)
  assert.equal(localizedTrackTitle(track,'en'),en)
  assert.equal(JSON.stringify(track.audio),before)
  assert.notEqual(localizedTrackTitle(track,'es'),localizedTrackTitle(track,'en'))
  assert.ok(catalog[artist].tracks.every(t=>localizedTrackTitle(t,'es')&&localizedTrackTitle(t,'en')))
 }
 assert.equal(catalog.aria.album.localizedTitles.es,'Código de Luz')
 assert.equal(catalog.joziel.album.title,'HOSTS')
 const details=loadTs('lib/music/player-catalog.ts',id=>id==='./catalog'?exports:id==='@/lib/i18n'?{isLocale:x=>['es','en','pt','fr','it','de','ru','ja','ko','zh'].includes(x)}:id==='./player-engine'?{}:undefined)
 for(const artist of artistIds){
   const t=catalog[artist].tracks[0],selection={artist,track:t,locale:'en'},before=JSON.stringify(selection)
   assert.equal(details.trackDetails(selection,'es').title,localizedTrackTitle(t,'es'))
   assert.equal(details.trackDetails(selection,'en').title,localizedTrackTitle(t,'en'))
   assert.equal(JSON.stringify(selection),before)
 }
 for(const file of ['components/music/music-catalog.tsx','components/music/music-discovery.tsx','lib/music/player-catalog.ts']) {
   assert.match(read(file),/localizedTrackTitle/)
   assert.doesNotMatch(read(file),/englishTitle/)
 }
})


test('per-track ES/EN choice updates display, changes only the explicitly selected recording, and preserves global labels',()=>{
 const {trackTitleLocale,localizedTrackTitle}=exports
 for(const artist of artistIds){const track=catalog[artist].tracks[0],active={artist,trackId:track.id,locale:'en'},before=JSON.stringify(active)
   assert.equal(localizedTrackTitle(track,trackTitleLocale('en','es','en')),localizedTrackTitle(track,'es'))
   assert.equal(localizedTrackTitle(track,trackTitleLocale('es','en','es')),localizedTrackTitle(track,'en'))
   assert.equal(trackTitleLocale('en','es','es'),'en')
   assert.equal(trackTitleLocale('es','de','es'),'es')
   assert.equal(JSON.stringify(active),before)
 }
 const row=read('components/music/music-catalog.tsx')
 assert.match(row,/setChoice\(next\);setChosenAt\(locale\)/)
 assert.match(row,/if\(fromLyrics&&selectedTrack&&selection.locale!==next\)changeVersion/)
 assert.match(row,/onLanguageChange=\{next=>chooseLanguage\(next,true\)\}/)
 const player=read('components/music/music-player.tsx')
 assert.match(player,/current.artist!==ref.artist\|\|current.trackId!==ref.trackId\|\|current.locale===ref.locale/)
 assert.match(player,/if\(wasActive&&available&&/)
 assert.match(player,/player.stop\(\);player.select\(ref\)/)
 assert.match(row,/useEffect\(\(\)=>setChosenAt\(null\),\[locale\]\)/)
 assert.match(row,/disabled=\{!asset&&!fullAvailable\}/)
 assert.match(row,/musicAwaitingAudio/)
})

test('HOSTS unlocks exactly the canonical Diary ID for separately authorized private lookup, not a public preview',()=>{
  const expected=['my-tempo','static-veins','smiling-glitch','sisters-kiss','birthright-error','house-of-mirrors','flesh-cage','the-empty-room','perfections-price','porcelain','front-row-seat','joziels-diary']
  assert.equal(catalog.joziel.tracks.map(x=>x.id).join(','),expected.join(','))
  const diary=catalog.joziel.tracks[11],empty=catalog.joziel.tracks[7]
  assert.equal(exports.localizedTrackTitle(diary,'es'),'El diario de Joziel')
  assert.equal(exports.localizedTrackTitle(diary,'en'),"Joziel's Diary")
  for(const t of [diary,empty])for(const l of ['es','en'])assert.equal(publicPlayback(t,l),null)
  assert.equal(Object.hasOwn(media.mediaManifest.tracks,'joziel/the-feast-epilogue'),false)
  assert.deepEqual(Object.keys(media.mediaManifest.tracks['joziel/joziels-diary'].versions),[])
  // Both strict server handlers use the canonical catalog as an additional allowlist.
  assert.match(read('lib/music/owner-full-handlers.ts'),/catalog\[artist\]\.tracks\.some\(t=>t\.id===track\)/)
  assert.match(read('lib/music/owner-karaoke-handlers.ts'),/catalog\[artist\]\.tracks\.some/)
})

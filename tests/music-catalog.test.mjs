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
  if (id === './digital-signal-lyrics.json') return JSON.parse(read('lib/music/digital-signal-lyrics.json'))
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
  assert.equal(catalog.joziel.tracks[11].mediaState,'ready')
  assert.equal(catalog.joziel.tracks[7].id,'the-empty-room')
  assert.equal(catalog.joziel.tracks[7].mediaState,'review-required')
  assert.equal(catalog.joziel.tracks.slice(0,11).filter(t=>t.mediaState==='ready').length,10)
  assert.equal(isArtistId('fake'), false)
})
test('selected versions and lyrics do not invent missing localization',()=>{
  const track=catalog.aria.tracks[0]
  assert.equal(Object.keys(track.versions).length,9)
  assert.ok(!track.versions.ko)
  assert.ok(track.lyrics.en && track.lyrics.es)
  assert.equal(track.lyrics.ko,undefined)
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
  assert.match(read('components/home-account-options.tsx'),/href="\/musica"/)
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
  assert.equal(media.resolveMedia('joziel','joziels-diary','album').rights,'verified-preview')
  assert.equal(media.resolveMedia('joziel','the-empty-room','album').rights,'pending')
  assert.equal(media.resolveMedia('joziel','the-feast-epilogue','album').rights,'pending')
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
  const pending=catalog.joziel.tracks[7]
  assert.equal(defaultMusicLocale(pending,'es',['en','es']),'es')
  assert.match(read('components/music/music-catalog.tsx'),/chosenLocale \?\? defaultPlaybackLocale/)
})

test('localized catalog titles share one canonical function and never change album sequence',()=>{
 const {displayTrackTitle,displayOriginalTrackTitle}=exports
 assert.equal(catalog.aria.tracks.map(t=>t.id).join('|'),'digital-signal|echoes-in-the-wire|neural-bloom|firewall-dreams|binary-heartbeat|code-of-light|latency|synthetic-soul|signal-lost|recompile-me|quantum-whisper|connect-and-look-inside')
 assert.equal(catalog.aria.tracks.map(t=>displayTrackTitle(t,'es')).join('|'),'Señal Digital|Ecos en el Cable|Florecimiento Neuronal|Sueños de Cortafuegos|Latido Binario|Código de Luz|Latencia|Alma Sintética|Señal Perdida|Recompílame|Susurro Cuántico|Conecta y Mira Dentro')
 assert.equal(catalog.aria.tracks.map(t=>displayTrackTitle(t,'en')).join('|'),'Digital Signal|Echoes in the Wire|Neural Bloom|Firewall Dream|Binary Heartbeat|Code of Light|Latency|Synthetic Soul|Signal Lost|Recompile Me|Quantum Whisper|Connect and Look Inside')
 assert.equal(displayTrackTitle(catalog.joziel.tracks[0],'es'),'Mi Ritmo')
 assert.equal(displayTrackTitle(catalog.joziel.tracks[2],'es'),'El fallo que sonríe')
 assert.equal(displayTrackTitle(catalog.joziel.tracks[11],'es'),'El diario de Joziel')
 assert.equal(catalog.joziel.tracks.map(t=>displayTrackTitle(t,'es')).join('|'),'Mi Ritmo|Venas estáticas|El fallo que sonríe|El beso de la hermana|Error de nacimiento|Casa de espejos|Jaula de carne|La habitación vacía|El precio de la perfección|Porcelana|Asiento en primera fila|El diario de Joziel')
 assert.equal(displayOriginalTrackTitle(catalog.joziel.tracks[1],'es'),'Static Veins')
 assert.equal(displayOriginalTrackTitle(catalog.joziel.tracks[0],'es'),undefined)
 assert.equal(displayOriginalTrackTitle(catalog.joziel.tracks[11],'es'),"Joziel's Diary")
 assert.ok(catalog.joziel.tracks.every(t=>displayOriginalTrackTitle(t,'en')===undefined))
 assert.equal(catalog.nayla.tracks.map(t=>displayTrackTitle(t,'en')).join('|'),'Someone Stays With Me|I Just Wanted to Dance|Butterflies|On the Outside|Missed My Stop|The Girl in the Mirror|One More Coin|Among the Ashes')
 assert.equal(catalog.nayla.tracks.map(t=>displayTrackTitle(t,'es')).join('|'),'Alguien se queda|Solo quería bailar|Mariposas|Del lado de afuera|Me pasé de mi parada|La chica del espejo|Una moneda más|Entre las cenizas')
 for(const file of ['components/music/music-catalog.tsx','components/music/music-discovery.tsx','lib/music/player-catalog.ts']) assert.match(read(file),/displayTrackTitle/)
 assert.match(read('components/music/music-catalog.tsx'),/aria-label=\{t\('musicCatalogLanguage'\)\}/)
 assert.match(read('components/music/music-catalog.tsx'),/choice\?\.uiLocale === locale/)
})
test('album play context preserves track order while using a playable language fallback',()=>{
 const languages=['es','en','pt','fr','it','de','ru','ja','ko','zh'].map(code=>({code}))
 const pc=loadTs('lib/music/player-catalog.ts',id=>{
   if(id==='./catalog')return exports
   if(id==='@/lib/i18n')return {languages,isLocale:value=>languages.some(l=>l.code===value)}
   throw Error(id)
 })
 const en=pc.artistContext({artist:'nayla',trackId:'alguien-se-queda',locale:'en'})
 assert.equal(en.map(x=>x.trackId).join('|'),catalog.nayla.tracks.map(x=>x.id).join('|'))
 assert.equal(en[3].locale,'es') // no verified English recording of track four yet
 assert.equal(en[4].locale,'en')
 assert.ok(en.every(x=>pc.resolvePublicTrack(x)?.kind==='preview'))
 const hosts=pc.artistContext({artist:'joziel',trackId:'my-tempo',locale:'en'})
 assert.equal(hosts.map(t=>t.trackId).join('|'),'my-tempo|static-veins|smiling-glitch|sisters-kiss|birthright-error|house-of-mirrors|flesh-cage|perfections-price|porcelain|front-row-seat|joziels-diary')
 assert.ok(hosts.every(t=>pc.resolvePublicTrack(t)?.kind==='preview'))
})

test("HOSTS #12 uses only the approved English listening sample; #8 remains unavailable",()=>{
 const final=catalog.joziel.tracks[11]
 assert.equal(final.id,'joziels-diary')
 assert.equal(final.title,"Joziel's Diary")
 assert.equal(publicPlayback(final,'es'),null)
 const approved=publicPlayback(final,'en')
 assert.equal(approved.kind,'preview')
 assert.equal(approved.url,'/api/music/play/joziel/joziels-diary/en')
 assert.equal(approved.durationSeconds,59.736)
 const source=JSON.parse(read('lib/music/r2-sample-sources.json'))['joziel/joziels-diary/en']
 assert.equal(source.path,'/v1/joziel/12-joziels-diary-muestra.mp3')
 assert.equal(source.bytes,956204)
 assert.equal(source.sha256,'fa14275f51329d4bfce9079a7367f6cc49dc4043c125bc04f85cfbe1193e8e38')
 assert.equal(publicPlayback(catalog.joziel.tracks[7],'en'),null)
})

test('revised editorial positions never remap original storage identities or archived lyrics',()=>{
 const sources=JSON.parse(read('lib/music/r2-sample-sources.json'))
 const expected=[
   [7,'flesh-cage','08-flesh-cage-muestra.mp3'],
   [8,'the-empty-room',null],
   [9,'perfections-price','10-perfections-price-muestra.mp3'],
   [10,'porcelain','11-porcelain-muestra.mp3'],
   [11,'front-row-seat','07-front-row-seat-muestra.mp3'],
 ]
 for(const [position,id,filename] of expected){
   const track=catalog.joziel.tracks[position-1]
   assert.equal(track.id,id)
   if(filename){
     assert.equal(sources['joziel/'+id+'/en'].path,'/v1/joziel/'+filename)
     assert.equal(publicPlayback(track,'en').url,'/api/music/play/joziel/'+id+'/en')
   }else assert.equal(publicPlayback(track,'en'),null)
 }
 assert.equal(catalog.aria.tracks[3].id,'firewall-dreams')
 assert.equal(catalog.aria.tracks[4].id,'binary-heartbeat')
 const legacy=loadTs('lib/music/legacy-lyric-track-ids.ts',id=>{throw Error(id)}).legacyLyricTrackId
 assert.equal(legacy('joziel',7),'front-row-seat')
 assert.equal(legacy('joziel',8),'flesh-cage')
 assert.equal(legacy('joziel',9),'the-empty-room')
 assert.equal(legacy('joziel',10),'perfections-price')
 assert.equal(legacy('joziel',11),'porcelain')
 assert.equal(legacy('joziel',12),undefined)
 assert.equal(legacy('aria',4),'firewall-dreams')
 assert.equal(legacy('aria',5),'binary-heartbeat')
 assert.equal(legacy('nayla',8),'entre-las-cenizas')
 assert.equal(legacy('joziel',0),undefined)
 assert.equal(legacy('joziel',7.5),undefined)
 const readArchive=read('lib/music/private-archival-lyrics.ts')
 assert.match(readArchive,/legacyLyricTrackId\(artist,item\.trackNumber\)/)
 assert.match(readArchive,/\.tracks\.find\(candidate=>candidate\.id===trackId\)/)
 assert.doesNotMatch(readArchive,/\.tracks\[item\.trackNumber/)
 // Owner-only lyrics are already keyed exactly by artist / stable track id / locale.
 const owner=read('lib/music/owner-lyrics-policy.mjs')
 assert.match(owner,/const id=artist\+'\/'\+track\+'\/'\+locale/)
 assert.match(owner,/records\.get\(id\)/)
})

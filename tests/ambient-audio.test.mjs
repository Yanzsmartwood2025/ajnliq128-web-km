import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8')
const exports={}
vm.runInNewContext(ts.transpileModule(read('lib/ambient-audio.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports,Object})
const {ambientTrack,AMBIENT_VOLUME,isCompetingMedia,AMBIENT_SILENCE_KEY,readAmbientSilence,saveAmbientSilence}=exports
const base='https://pub-a13328795bd948f88f03c7671a60d6c7.r2.dev/portales/audio/v1/'
test('exact four approved ambient tracks; exclude programs, auth, APIs, games and unknown paths',()=>{
 for(const [route,track] of [['/','central'],['/aria','aria'],['/joziel','joziel'],['/nayla','nayla']]) assert.equal(ambientTrack(route),base+track+'.mp3')
 for(const path of ['/aria/aria','/aria/session','/aria/starlight-log','/aria/anthem','/nayla/naylas-echo','/joziel/lumenfall','/juegos/fuego','/burbuja','/api','/auth','/login','/cookies','/show','__proto__','toString'])assert.equal(ambientTrack(path),null,path)
 assert.ok(AMBIENT_VOLUME>0&&AMBIENT_VOLUME<=.2)
})
test('decorative muted looping videos do not suppress sound; actual media does',()=>{
 const video={tagName:'VIDEO',paused:false,ended:false,muted:false,volume:1,loop:false}
 assert.equal(isCompetingMedia(video),true)
 assert.equal(isCompetingMedia({...video,muted:true,loop:true}),false)
 assert.equal(isCompetingMedia({...video,volume:0,loop:true}),false)
 assert.equal(isCompetingMedia({...video,muted:true}),true)
 assert.equal(isCompetingMedia({...video,tagName:'AUDIO',loop:true,muted:true}),true)
 assert.equal(isCompetingMedia({...video,paused:true}),false)
 assert.equal(isCompetingMedia({...video,ended:true}),false)
})
test('one player with no source or autoplay before user gesture; real competing media and hidden pages pause',()=>{
 const src=read('components/ambient-sound.tsx')
 const audio=[]; const tree=ts.createSourceFile('ambient-sound.tsx',src,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
 function walk(node){if(ts.isJsxSelfClosingElement(node)&&node.tagName.getText(tree)==='audio')audio.push(node);ts.forEachChild(node,walk)};walk(tree)
 assert.equal(audio.length,1);const attrs=audio[0].attributes.properties.map(p=>p.getText(tree));assert.ok(attrs.includes('preload="none"'));assert.ok(!attrs.some(p=>/^src=|^autoPlay(?:=|$)/.test(p)))
 assert.match(src,/useRef\(false\)/);assert.match(src,/useState\(false\)/)
 assert.match(src,/if \(!wanted.current \|\| !source \|\| leaving.current\)/)
 assert.match(src,/audio\.removeAttribute\('src'\)/);assert.match(src,/audio\.load\(\)/)
 assert.match(src,/document\.hidden \|\| competing/);assert.match(src,/visibilitychange/);assert.match(src,/!enabled \|\| !ambientTrack\(path\)/)
 assert.match(src,/data-ambient-toggle aria-pressed=\{audio.enabled\}/)
 assert.doesNotMatch(src,/sessionStorage|Analytics|privacy-consent/)
 assert.match(src,/saveAmbientSilence\(window.localStorage, !sound\)/)
 assert.match(read('app/layout.tsx'),/<AmbientSoundProvider>/)
 for(const path of ['components/home-account-options.tsx','components/character-menu.tsx'])assert.match(read(path),/<AmbientSoundButton/)
})

test('explicit silence survives reload and is cleared only by a sound choice; no saved autoplay',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
 assert.equal(readAmbientSilence(storage),false);saveAmbientSilence(storage,true);assert.equal(readAmbientSilence(storage),true)
 assert.deepEqual([...data.keys()],[AMBIENT_SILENCE_KEY]);saveAmbientSilence(storage,false);assert.equal(readAmbientSilence(storage),false)
 assert.equal(readAmbientSilence({getItem:()=>{throw Error('blocked')}}),false)
 const source=read('components/ambient-sound.tsx');assert.match(source,/setEntryOffer\(!readAmbientSilence/);assert.match(source,/audio.choose\(true\)/);assert.match(source,/audio.choose\(false\)/)
 assert.match(read('components/fuego-home.tsx'),/!splash && !selectedModule && !showAuthModal && !openingModule && <AmbientEntryChoice/);
})
test('Flama opens the canonical game on first activation, suspending ambient only',()=>{
 const home=read('components/fuego-home.tsx');assert.match(home,/const handleFlameSelect = useCallback\(\(\) => \{\s*if \(openingModule\) return\s*suspendAmbient\(\)\s*enterModule\('FLAME'\)/)
 assert.match(home,/onSelectFlame=\{handleFlameSelect\}/);assert.equal(ambientTrack('/juegos/fuego'),null)
})

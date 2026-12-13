import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FUEGO_AUDIO_KEYS,approvedImpactKey,approvedSfxWindow,createFuegoStageAudio} from '../public/tunkay/stage-audio.mjs'
const tick=()=>new Promise(r=>setImmediate(r))
function fixture(){
 const played=[], fetched=[], stops=[], gains=[],sweeps=[]
 const media={paused:true,dataset:{},play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}}
 const ac={state:'running',currentTime:1,sampleRate:8000,
  createBuffer(_channels,n){return {getChannelData:()=>new Float32Array(n)}},
  createBiquadFilter(){return {frequency:{},connect(node){return node},disconnect(){}}},
  createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(node){return node},disconnect(){},start(){sweeps.push(this)},stop(){}}},
  createMediaElementSource(){return {connect(node){return node},disconnect(){}}},
  decodeAudioData:async()=>({duration:3}),
  createGain(){const node={gain:{value:0,setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}},connect(){return this},disconnect(){}};gains.push(node);return node},
  createStereoPanner:()=>({pan:{value:0},connect(){return this},disconnect(){}}),
  createBufferSource(){return {playbackRate:{},connect(node){return node},disconnect(){},start(){played.push(this)},stop(){stops.push(this);this.onended?.()}}}
 }
 const cues=[]
 const audio=createFuegoStageAudio({base:'https://fixture.test/audio/',makeMedia:()=>media,load:async url=>{fetched.push(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(12)}},onCue:s=>cues.push(s)})
 audio.connect(ac,{})
 return {audio,ac,media,cues,played,fetched,stops,gains,sweeps}
}
test('the 37 supported audio keys are unique and safe relative object names',()=>{
 assert.equal(FUEGO_AUDIO_KEYS.length,37)
 assert.equal(new Set(FUEGO_AUDIO_KEYS).size,37)
 for(const name of FUEGO_AUDIO_KEYS)assert.match(name,/^(?:puente|cielo|estudio|menu|impactos|musica)\/[a-z0-9/-]+\.mp3$/)
})
test('stage, menu, music gain, ambient bed and current track follow the active scene',async()=>{
 const {audio,ac,media,cues,stops,gains}=fixture()
 audio.sync('menu')
 await tick()
 assert.equal(media.src,'https://fixture.test/audio/musica/menu.mp3')
 assert.equal(gains[0].gain.value,.25)
 audio.menu('confirm')
 await tick()
 assert.equal(cues.at(-1),'menu/confirmar.mp3')
 ac.currentTime+=.10;audio.menu('move');await tick();assert.equal(cues.at(-1),'menu/mover.mp3')
 ac.currentTime+=.10;audio.menu('back');await tick();assert.equal(cues.at(-1),'menu/volver.mp3')
 ac.currentTime+=.10;audio.menu('versus');await tick();assert.equal(cues.at(-1),'menu/entrada-versus.mp3')
 audio.sync('cloud')
 await tick()
 assert.equal(media.src,'https://fixture.test/audio/musica/cielo.mp3')
 assert.equal(cues.at(-1),'cielo/ambiente/digital.mp3')
 audio.startRound('cloud',true);await tick()
 assert.equal(cues.at(-1),'cielo/encendido.mp3')
 audio.duck(.7);assert.equal(gains[0].gain.value,.35*.57)
 ac.currentTime+=1;audio.tick(.1);assert.equal(gains[0].gain.value,.35)
 audio.sync('studio');await tick()
 assert.equal(media.src,'https://fixture.test/audio/musica/estudio.mp3')
 assert.equal(cues.at(-1),'estudio/ambiente/amplificador.mp3')
 audio.roundLive('studio');await tick()
 assert.equal(cues.at(-1),'estudio/entrada/acople-de-guitarra.mp3')
 assert(stops.length>=2)
 audio.sync(null);assert(media.paused)
})
test('real grounded footsteps cycle variants; landing has its dedicated sound; bridge hazards honor weather',async()=>{
 const {audio,ac,cues}=fixture()
 audio.sync('bridge',{nightOn:true});audio.startRound('bridge',true);await tick()
 for(let i=0;i<4;i++){
   audio.ground('bridge',[{kind:'step',x:.4,amount:.25,index:0}]);await tick();ac.currentTime+=.5
   assert.equal(cues.at(-1),`puente/pisadas/madera-0${i+1}.mp3`)
 }
 audio.ground('bridge',[{kind:'landing',x:.6,amount:.9,index:1}]);await tick()
 assert.equal(cues.at(-1),'puente/aterrizaje.mp3')
 audio.thunder();await tick();assert.equal(cues.at(-1),'puente/tormenta/trueno-01.mp3')
 ac.currentTime+=14;audio.tick(14);await tick();assert.equal(cues.at(-1),'puente/pesadilla/murcielagos.mp3')
 audio.sync('bridge',{weatherOn:false});ac.currentTime+=20
 const n=cues.length;audio.thunder();audio.tick(20);await tick();assert.equal(cues.length,n)
})
test('each signed impact fires once on real contact, excludes blocked or phantom beats and respects fighter',async()=>{
 const {audio,ac,cues}=fixture()
 const hit={kind:'power-beat',character:'aria',hit:true,contact:{kind:'hit',x:720}}
 assert.equal(approvedImpactKey(hit),'impactos/aria/digital.mp3')
 assert.equal(approvedImpactKey({...hit,blocked:true}),null)
 assert.equal(approvedImpactKey({...hit,audioOnly:true}),null)
 assert.equal(approvedImpactKey({character:'aria',contact:{kind:'hit',move:'punch'}}),null)
 audio.sync('bridge');await tick()
 audio.impact([hit,hit,{...hit}]);await tick()
 assert.equal(cues.filter(k=>k.startsWith('impactos/')).length,1)
 ac.currentTime+=1;audio.impact([hit]);await tick()
 assert.equal(cues.filter(k=>k.startsWith('impactos/')).length,1)
 for(const [character,move,expected] of [['joziel','flame-shot','flama-azul'],['nayla','baqueta','baqueta'],['lore','ember','brasas']]){
   audio.impact([{character,contact:{kind:'hit',move}}]);await tick()
   assert.equal(cues.at(-1),`impactos/${character}/${expected}.mp3`)
 }
})

test('ordinary, heavy and guard are distinct; whiffs, closed events and echo duplicates never play',async()=>{
 const {audio,ac,cues}=fixture()
 audio.sync('studio');await tick()
 const n=cues.length
 audio.impact([{contact:{kind:'hit'},hit:false},{contact:{kind:'hit'},audioOnly:true},{move:'jab'}])
 await tick();assert.equal(cues.length,n)
 const hit={target:0,move:'jab',contact:{kind:'hit',zone:'face'}}
 audio.impact([hit,hit]);await tick()
 assert.equal(cues.filter(x=>x==='cue/hit-light').length,1)
 ac.currentTime+=.1
 audio.impact([{target:1,move:'uppercut',strength:.8,contact:{kind:'hit',zone:'face'}}])
 assert.equal(cues.at(-1),'cue/hit-heavy')
 ac.currentTime+=.1
 audio.impact([{target:0,blocked:true,damage:0,contact:{kind:'block',zone:'face'}}])
 assert.equal(cues.at(-1),'cue/block')
 assert.equal(approvedSfxWindow('estudio/aterrizaje.mp3')[0],.60)
})
test('one sweep per real spawned projectile and one release accent per burst; neither emits out of match',async()=>{
 const {audio,ac,cues,sweeps}=fixture()
 audio.sync('cloud');await tick()
 const shot={owner:0,binary:true}
 audio.projectiles([shot,shot]);audio.projectiles([shot])
 assert.equal(cues.filter(x=>x==='cue/throw').length,1)
 ac.currentTime+=.25;audio.release('aria',0);audio.release('aria',0)
 assert.equal(cues.filter(x=>x==='cue/release').length,1)
 audio.sync(null);ac.currentTime+=1;audio.release('aria',0);audio.projectiles([{owner:0}])
 assert.equal(sweeps.length,2)
})

test('the bed remains present with storm visuals off, then stops when leaving the arena',async()=>{
 const {audio,cues,gains,stops}=fixture()
 audio.sync('bridge',{weatherOn:false})
 await tick()
 assert.equal(cues.at(-1),'puente/ambiente/lluvia-y-cascada.mp3')
 assert.equal(gains.at(-1).gain.value,.28)
 audio.sync(null)
 assert.equal(stops.length,1)
})
test('the studio amp uses measured source compensation',async()=>{
 const {audio,gains}=fixture()
 audio.sync('studio')
 await tick()
 assert.equal(gains.at(-1).gain.value,1.20)
 assert.equal(gains[0].gain.value,.38)
})

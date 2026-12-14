import {createContactVoice} from './contact-voice.mjs?v=fuego-duelo-completo-1'
import {comboVoiceCue,createComboProjectileVoice} from './combo-voice-v3.mjs?v=fuego-duelo-completo-1'
import {createFuegoStageAudio} from './stage-audio.mjs?v=fuego-puente-claridad-2'
import {overloadVoiceStage,createFighterVoiceV2,createVoiceHitBuffers,isVoiceV2Fighter,resolveVoiceV2Language} from './fighter-voice-v2.mjs?v=fuego-duelo-completo-1'
import {notePowerLaugh,takePowerLaugh,interruptPowerLaughOnHits} from './fight-ending-audio.mjs?v=fuego-duelo-completo-1'
import {FUEGO_PALETTES,createPaletteSlots,paletteChoice,volumenGuard,decorateFader} from './fuego-dials.mjs?v=2'
import {FACE_OFF_CLOSE_MS,KNUCKLE_BEAT_MS,confrontationArt,createFaceOff,paintApproach,preparationArt,warmApproach} from './select-motion.mjs?v=fuego-iniciar-1'
import {prepareDuelShowcase,showcaseOpeningCommands,createJozielExhibitionRotation,requestedJozielShowcase} from './duel-showcase.mjs?v=fuego-triple-rebote-1'
import {jumpCanvasRate} from './jump-motion.mjs?v=fuego-duelo-completo-1'
import {ROUND_GREETING_SECONDS,roundGreetingPose,roundGuardFrame} from './fighter-entry.mjs?v=flama-20261212-r2'
import {clearSignatureVoices,emitCombatImpactSounds,emitSignatureFloor,emitSignatureVoice} from './signature-routing.mjs?v=fuego-duelo-completo-1'
import {modernSoundReady,primeModernSounds,playModernSound} from './modern-sound.mjs?v=voice-catalog-12'
import {fighterVoiceUrl,COMMON_NONVOCAL_ACTIONS,JOZIEL_ONLY_NONVOCAL_ACTIONS} from './fighter-voice-bank.mjs?v=voice-catalog-12'
import {playPearlCue} from './contact-sound.mjs';
import {createPowerVoice} from './power-voice.mjs?v=2'
import {mountTournament} from './tournament-console.mjs?v=fuego-dials-1'
import {fightNoticeSide} from './fight-notice-side.mjs?v=contact-cues-1'
import { createStageDepth } from './stage-depth.mjs?v=sky-start-1'
import {bridgeContact,createBridgeMotion} from './bridge-contact.mjs?v=flama-20261212-r2'
import {fightCanvasResolution} from './fighter-clarity.mjs'
import {createFightWear,updateFightWear} from './fight-wear.mjs?v=flama-20261212-r2'
import {VICTORY_BANNER_AT,VICTORY_FREEZE_AT,victoryVariant} from './victory-motion.mjs?v=flama-20261212-r2'
import {createHudWear} from './hud-wear.mjs'
import {mouthFrame} from './hud-speaking.mjs?v=fuego-actor-labios-1'
import { createFightChords } from './fight-chords.mjs'
import { readGamepad, rumble } from './gamepad.mjs'
import { FIGHT_ANNOUNCEMENT, roundAnnouncement } from './round-announcer.mjs?v=cartesia-only-1'
import { FLOOR, WORLD_WIDTH, canAirRecover, createMatch, nextRound, isFightFinished, matchChampion, tick, hasFreeProjectile, DEFAULT_MATCH_ROUNDS, availableBreaker, availableGuardCross, POWER_COST, ENERGY_CAPSULES, ENERGY_PER_CAPSULE, canStartPower } from './combat.mjs?v=fuego-duelo-completo-1'
import { createOpponent } from './opponent.mjs?v=fuego-triple-rebote-1'
import { renderFrame, warmBattleArt, fighterToneFilter } from './scene.mjs?v=fuego-duelo-completo-1'
import { fighterHeightCm } from './fighter-scale.mjs?v=flama-20261212-r2'
import { makeCamera, cueCameraImpact } from './fight-camera.mjs?v=fuego-escala-fija-2'
const $ = id => document.getElementById(id)
let tournament=null
let liveAccess=false, liveSelection=false
// Review hold: silence only legacy effects and music until replacement samples are approved.
const LEGACY_FOLEY_ENABLED=false
const urlOptions=new URLSearchParams(location.search)
const previewComboAudio=urlOptions.get('combo-audio')!=='off'
const previewProjectileVoice=createComboProjectileVoice()
const showcasePreset=urlOptions.get('demostracion')==='joziel-aria'
const demoPair=urlOptions.get('combate')==='joziel-aria'?['joziel','aria']:['lore','nayla']
const nextJozielAutoOpening=createJozielExhibitionRotation()
const demoJozielPower=demoPair[0]==='joziel'?requestedJozielShowcase(urlOptions.get('especial')):null
const demoAriaTriple=demoPair[1]==='aria'&&urlOptions.get('especial')==='triple-rebote'
const demoJozielNames={ladder:'Escalera de Flama',spiral:'Súper Espiral',overload:'Sobrecarga Azul',inferno:'Inferno Azul','double-impact':'Doble Impacto'}
const directDuel=['lore-nayla','joziel-aria'].includes(urlOptions.get('combate'))
const demoArena=urlOptions.get('escenario')==='puente'?'bridge':'studio'
const canvas=$('arena'), ctx=canvas.getContext('2d',{alpha:false}), camera=makeCamera({stablePortrait:true})
const stageAudio=createFuegoStageAudio({
  base:document.querySelector('meta[name="tunkay-stage-audio-base"]')?.content,
  onCue:key=>{
    canvas.dataset.lastStageAudio=key
    canvas.dataset.stageAudioCues=String(1+Number(canvas.dataset.stageAudioCues??0))
    if(key==='puente/ambiente/lluvia-y-cascada.mp3')canvas.dataset.bridgeRainCues=String(1+Number(canvas.dataset.bridgeRainCues??0))
    if(/^puente\/pesadilla\/murcielagos/.test(key))canvas.dataset.bridgeBatCues=String(1+Number(canvas.dataset.bridgeBatCues??0))
  },
  onMusic:(key,state)=>{canvas.dataset.stageMusic=key;canvas.dataset.stageMusicState=state;
    const retry=$('music-retry'); if(retry)retry.hidden=!['blocked','error'].includes(state)},
  onError:key=>{canvas.dataset.stageAudioErrors=String(1+Number(canvas.dataset.stageAudioErrors??0));canvas.dataset.stageAudioLastError=key}
})
const reduceCameraMotion=matchMedia('(prefers-reduced-motion: reduce)')
let stageThunderAt=0
const bridgeMotion=createBridgeMotion()
const stageDepth=createStageDepth(document, {onChange:()=>syncActivity(),bridgeMotion:bridgeMotion.read,onBridgeLightning:()=>{if(shouldRun()&&match.arena==='bridge')stageThunderAt=elapsed+.48}})
const depthChoice=$('stage-depth')
let classicForMatch=false
function resetStageChoice(){
  classicForMatch=false
  syncDepthChoice()
}
try { if(localStorage.getItem('tunkay-stage-depth')==='classic') depthChoice.dataset.value='classic' } catch {}

const keys=new Set(), pressed=new Set(), keyboardChords=createFightChords()
const press=action=>pressed.add(action)
const actions={ShiftLeft:'walk',ShiftRight:'walk',ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'down',KeyX:'attack',KeyV:'heavy-punch',KeyB:'light-kick',KeyN:'heavy-kick',KeyC:'charge',KeyZ:'fire',KeyP:'power',KeyR:'recover'}
for (const group of document.querySelectorAll('.option-choices')) {
  group.value=group.querySelector('[aria-pressed="true"]').dataset.value
  group.addEventListener('click',event=>{
    const button=event.target.closest('button[data-value]')
    if(!button||button.dataset.value===group.value)return
    group.value=button.dataset.value
    for(const option of group.querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===button))
    group.dispatchEvent(new Event('change',{bubbles:true}))
  })
}
const selectedArena=$('arena-choice')
const DEFAULT_FIGHTERS=Object.freeze(['joziel','aria'])
let match=createMatch(60), paused=true, last=0, elapsed=0
match.fighters=[...DEFAULT_FIGHTERS]
let endIdle=0
const victoryWins=new Map()
let opponent=createOpponent(), audio, cues={}
let liveGameGain=1,gameVolume=100
try{gameVolume=volumenGuard(localStorage.getItem('fuego-game-volume-v1'))}catch{}
const actualGameGain=()=>liveGameGain*gameVolume/100
const gameMedia=new Map()
const unit=n=>Math.max(0,Math.min(1,n))
function gameLevel(media,base){
  gameMedia.set(media,base)
  media.volume=unit(base*actualGameGain())
}
const gameBase=media=>gameMedia.get(media)??0
function applyLiveGameGain(gain){
  liveGameGain=gain
  const actual=actualGameGain()
  for(const [media,base] of gameMedia)media.volume=unit(base*actual)
  if(mix&&audio)mix.game.gain.setTargetAtTime(actual,audio.currentTime,.035)
}

const roundVoice=new Audio()
roundVoice.preload='auto'
gameLevel(roundVoice,1)
let pad=null, padIndex=null, padHeld={}, gamepadCommand=null
let liveOpponent=createOpponent()
let firstNoticeSide='left'
let frozenPadInput=null
const controlMode=$('control-mode')
if (depthChoice.dataset.value==='classic') depthChoice.value='classic'
function syncDepthChoice(){
  const mode=depthChoice.value??depthChoice.dataset.value
  for(const button of depthChoice.querySelectorAll('button[data-value]'))button.setAttribute('aria-pressed',String(button.dataset.value===mode))
  stageDepth.setEnabled(mode!=='classic'&&!classicForMatch)
  if(mode!=='classic'&&!classicForMatch && $('intro').hidden && $('versus-menu').hidden) stageDepth.select(match.arena)
}
depthChoice.addEventListener('change',()=>{
  try { localStorage.setItem('tunkay-stage-depth',depthChoice.value) } catch {}
  resetStageChoice()
})
const durationChoice=$('duration')
const roundChoices=[$('rounds'),$('versus-rounds')].filter(Boolean)
let roundLimit=DEFAULT_MATCH_ROUNDS
try{const saved=Number(localStorage.getItem('tunkay-round-limit'));if(saved>=1&&saved<=6&&Number.isInteger(saved))roundLimit=saved}catch{}
for(const group of roundChoices)group.addEventListener('change',()=>{
  const requested=Number(group.value)
  if(!Number.isInteger(requested)||requested<1||requested>6)return
  roundLimit=requested
  syncRoundChoice()
  try{localStorage.setItem('tunkay-round-limit',String(roundLimit))}catch{}
})
function syncRoundChoice(){
  for(const group of roundChoices){
    group.value=String(roundLimit)
    for(const button of group.querySelectorAll('button[data-value]'))button.setAttribute('aria-pressed',String(button.dataset.value===group.value))
  }
}
syncRoundChoice()
let regularDuration=60, cpuDuration=60
const inExhibition=()=>match.exhibition&&$('intro').hidden&&$('versus-menu').hidden
const bothCpu=()=>inExhibition()
function syncDurationChoice(exhibition=inExhibition()){
  durationChoice.value=String(exhibition?cpuDuration:regularDuration)
  for(const button of durationChoice.querySelectorAll('button[data-value]')){
    button.setAttribute('aria-pressed',String(button.dataset.value===durationChoice.value))
  }
}
durationChoice.addEventListener('change',()=>{
  const seconds=Number(durationChoice.value)
  if(inExhibition())cpuDuration=seconds
  else regularDuration=seconds
  match.seconds=seconds
})
const controlHost=document.querySelector('main')
const wearToggle=$('fight-wear')
const hudWear=createHudWear(document.querySelector('.hud'))
let showFightWear=true
try{showFightWear=localStorage.getItem('tunkay-fight-wear')!=='off'}catch{}
function updateWearLabel(){
  hudWear.setEnabled(showFightWear)
  wearToggle.setAttribute('aria-pressed',String(showFightWear))
  wearToggle.textContent=showFightWear?'Marcas de combate activadas':'Marcas de combate desactivadas'
}
wearToggle.onclick=()=>{
  showFightWear=!showFightWear
  updateWearLabel()
  try{localStorage.setItem('tunkay-fight-wear',showFightWear?'on':'off')}catch{}
  resizeNeeded=true
  syncActivity()
}
updateWearLabel()
const rumbleOption=$('rumble')
rumbleOption.checked=true
rumbleOption.onclick=()=>{
  rumbleOption.checked=!rumbleOption.checked
  rumbleOption.setAttribute('aria-pressed',String(rumbleOption.checked))
  rumbleOption.textContent=rumbleOption.checked?'Vibración activada':'Vibración desactivada'
}
function updateControlDisplay(){
  const mode=inExhibition()?'cpu':controlMode.value
  controlMode.disabled=inExhibition()
  const active=mode==='gamepad'&&!pad?'touch':mode
  if(controlHost.dataset.control!==active)controlHost.dataset.control=active
  const status=mode==='gamepad'
    ? pad?'Mando conectado · A/✕ saltar · X/□ puño · L1 puño fuerte · R1 patada · R2 patada fuerte · X/□ + R1 esquiva · L1 + R2 Breaker · Y/△ recargar · B/○ rayo · Start/Options pausa'
      :'Conecta el mando y pulsa un botón. Los controles táctiles siguen disponibles.'
    : mode==='cpu'?'Exhibición: ambos luchadores son IA. Empate si la vida queda igual al agotarse el tiempo.':''
  if($('pad-status').textContent!==status)$('pad-status').textContent=status
  $('rumble-setting').hidden=mode!=='gamepad'
}
function pollGamepad(){
  if(inExhibition()||controlMode.value!=='gamepad')return
  let detected
  try {
    const pads=Array.from(navigator.getGamepads?.()??[])
    detected=pads.find(g=>g?.connected&&g.index===padIndex)??pads.find(g=>g?.connected&&g.mapping==='standard')??pads.find(g=>g?.connected)
  } catch { /* Touch remains available if gamepads are blocked. */ }
  const nextIndex=detected?.index??null
  if(nextIndex!==padIndex){
    clear()
    padHeld={}
  }
  pad=detected??null
  padIndex=nextIndex
  updateControlDisplay()
  if(!pad||document.hidden){gamepadCommand=null;return}
  const sample=readGamepad(pad,padHeld)
  gamepadCommand=sample.command
  padHeld={...sample.held,confirm:Boolean(pad.buttons[0]?.pressed)}
  if(sample.pause&&$('intro').hidden&&versusMenu.hidden){
    if($('options').open)$('options').close()
    else $('settings').click()
  }else if(sample.confirm&&$('intro').hidden&&!$('options').open&&!$('result').hidden)$('next').click()
}
function vibrate(strong,weak,duration){
  if(!inExhibition()&&controlMode.value==='gamepad'&&rumbleOption.checked)rumble(pad,strong,weak,duration)
}
let countdown=0
let roundGreeting=0
let displayGo=0
let fightVoiceHold=0
let voicePlaying=false
let roundCue=roundAnnouncement(1)
let voiceRequest=0
function syncRoundVoice(){
  const request=++voiceRequest
  if(!roundCue.file||roundVoice.ended||paused||document.hidden||roundGreeting>0||countdown<=0||esVoices.tail(match,'entry')>0){
    roundVoice.pause()
    return
  }
  stageAudio.duck(Math.max(.22,countdown))
  void roundVoice.play().then(()=>{if(request===voiceRequest)voicePlaying=true}).catch(()=>{if(request===voiceRequest)voicePlaying=false})
}
document.addEventListener('visibilitychange',syncRoundVoice)
const counter=document.createElement('div')
counter.setAttribute('role','status')
counter.className='round-callout'
canvas.after(counter)
const soundRoot='https://lumen-fall-official.vercel.app/Lumenfall-juego/assets/audio/characters/joziel/'
const musicOrigin='https://bunker-media-origin.tail6132e1.ts.net/v1/media/figth-ajnliq128/'
const arenaMusicFiles={
  bridge:'3bbecd03a75e92659888e0fd68a27ccb7b514f7b0e50b309fd9caef9994070c6.mp3',
  cloud:'07238bb816beca0bf09b7cb6aa2f7467a37a62ff5b533524a4f996fbd16e80f9.mp3',
  studio:'f5862084b2107add1c2023510f4f8fdc4f6b3f7bce61b37d25f7dea26c5de8a8.mp3'
}
const arenaMusic=new Audio()
arenaMusic.preload='none'
arenaMusic.loop=false
gameLevel(arenaMusic,0)
const musicEntry=12
let musicDuckedUntil=0
let nextMixUpdate=0
let musicSeeking=false
function updateMusicMix(){
  if(elapsed<nextMixUpdate)return
  nextMixUpdate=elapsed+.065
  const target=musicSeeking?0:countdown>0?.12:elapsed<musicDuckedUntil?.12:.37
  gameLevel(arenaMusic,gameBase(arenaMusic)+(target-gameBase(arenaMusic))*.34)
}
function duckMusic(seconds=.4,forHitVoice=false){
  stageAudio.duck(seconds)
  musicDuckedUntil=Math.max(musicDuckedUntil,elapsed+seconds)
  if(forHitVoice&&gameBase(arenaMusic)>.12)gameLevel(arenaMusic,.12)
}
function cueMusic(){
  if(!Number.isFinite(arenaMusic.duration)||arenaMusic.duration<=0)return
  arenaMusic.currentTime=Math.min(musicEntry,Math.max(0,arenaMusic.duration-1))
}
arenaMusic.addEventListener('loadedmetadata',cueMusic)
arenaMusic.addEventListener('seeked',()=>{musicSeeking=false})
arenaMusic.addEventListener('ended',()=>{
  cueMusic()
  if(LEGACY_FOLEY_ENABLED&&shouldRun())void arenaMusic.play().catch(()=>{musicRetry.hidden=false})
})
let musicArena
let musicFromBodega=false
const musicRetry=$('music-retry')
function syncArenaMusic(running){
  if(!LEGACY_FOLEY_ENABLED||!running){
    arenaMusic.pause()
    if(LEGACY_FOLEY_ENABLED)musicRetry.hidden=true
    return
  }
  if(musicArena!==match.arena){
    musicArena=match.arena
    musicSeeking=true
    gameLevel(arenaMusic,0)
    musicFromBodega=false
    musicRetry.hidden=true
    arenaMusic.src='./music/'+musicArena+'.mp3'
  }
  if(arenaMusic.paused)void arenaMusic.play().catch(error=>{
    if(error.name!=='AbortError'&&shouldRun())musicRetry.hidden=false
  })
}

arenaMusic.addEventListener('playing',()=>{musicRetry.hidden=true})
arenaMusic.addEventListener('error',()=>{
  if(!LEGACY_FOLEY_ENABLED)return
  if(!musicFromBodega&&musicArena&&shouldRun()){
    musicFromBodega=true
    musicSeeking=true
    gameLevel(arenaMusic,0)
    arenaMusic.src=musicOrigin+arenaMusicFiles[musicArena]
    syncArenaMusic(true)
  }else if(shouldRun())musicRetry.hidden=false
})
musicRetry.onclick=()=>{
  if(LEGACY_FOLEY_ENABLED)return syncArenaMusic(shouldRun())
  void primeArenaAudio();stageAudio.retryMusic()
}
const bridgeWood=new Audio('./audio/bridge-3d/wood.mp3')
bridgeWood.preload='none'
let woodAt=-Infinity, woodEnd=0, woodGain=0
function stopBridgeWood(){
  if(!bridgeWood.paused)bridgeWood.pause()
  woodEnd=0
}
function playBridgeWood(events){
  if(!LEGACY_FOLEY_ENABLED||!shouldRun()||match.arena!=='bridge'||$('effects').value==='off')return
  const strongest=events.reduce((best,event)=>!best||event.amount>best.amount?event:best,null)
  if(!strongest)return
  const landing=strongest.kind==='landing'
  if(elapsed-woodAt<(landing?.14:.38))return
  woodAt=elapsed
  woodEnd=elapsed+(landing?.55:.36)
  woodGain=landing?.11+strongest.amount*.13:.085+strongest.amount*.14
  gameLevel(bridgeWood,woodGain)
  bridgeWood.playbackRate=landing?.89:1.16
  try{bridgeWood.currentTime=landing?.16:.22}catch{}
  void bridgeWood.play().catch(()=>{})
}
function updateBridgeWood(){
  if(!woodEnd)return
  if(elapsed>=woodEnd){stopBridgeWood();return}
  gameLevel(bridgeWood,woodGain*Math.min(1,(woodEnd-elapsed)/.12))
}
const ambienceRoot=new URL('../../ambience/',soundRoot)
const rain=new Audio(new URL('door-i-rain.mp3',ambienceRoot))
rain.loop=true
gameLevel(rain,.30)
const thunder=new Audio('./audio/bridge-3d/thunder.mp3')
gameLevel(thunder,.38)
const batCall=new Audio(new URL('door-i-bat.mp3',ambienceRoot))
gameLevel(batCall,.24)
let batBeat=0
let stormBeat=-1
function syncAmbience(){
  if(!LEGACY_FOLEY_ENABLED || !shouldRun() || match.flatArena || $('effects').value==='off'){
    if(!shouldRun()||match.arena!=='bridge'||$('effects').value==='off')stageThunderAt=0
    rain.pause()
    thunder.pause()
    batCall.pause()
    stopBridgeWood()
  } else if(rain.paused) void rain.play().catch(()=>{})
}
document.addEventListener('visibilitychange',syncAmbience)
$('effects').addEventListener('change',()=>{syncAmbience();syncApprovedAudio()})
const fighterAudio=Array.from({length:2},()=>{
  const makeClip=name=>{
    const clip=new Audio()
    clip.preload='none'
    clip.src=name
    return clip
  }
  const bank=Object.fromEntries(Object.entries({
    charge:'./audio/charge-bed.mp3',
    punchKungFu:'./audio/sfx-candidates/freesound_community-kung-fu-punch-4-105262.mp3',
    punchShort:'./audio/sfx-candidates/universfield-punch-04-383965.mp3',
    punchLight:'./audio/sfx-candidates/khoamthanh-hit3-566905.mp3',
    punchHeavyA:'./audio/sfx-candidates/dragon-studio-punch-431475.mp3',
    punchHeavyB:'./audio/sfx-candidates/khoamthanh-punch-sound-effect-7ehhx2evi5k-500092.mp3',
    kickLight:'./audio/sfx-candidates/eaglaxle-not-seriuos-kick-3-530804.mp3',
    kickMedium:'./audio/sfx-candidates/khoamthanh-kick-bright-medium-504170.mp3',
    braidWhip:'./audio/sfx-candidates/freesound_community-whips01-94043.mp3',
    drumstickSpin:'./audio/sfx-candidates/freesound_community-punch-in-the-air-81750.mp3',
    spinShort:'./audio/sfx-candidates/alice_soundz-spin_300ms_03-224071.mp3',
    maleImpact:'./audio/sfx-candidates/freesound_community-big-punch-short-with-male-moan-83735.mp3'
  }).map(([key,name])=>[key,makeClip(name)]))
  bank.charge.loop=true
  bank.drumstickSpin.loop=true
  if(LEGACY_FOLEY_ENABLED)for(const [key,clip] of Object.entries(bank))if(key.startsWith('punch')||['kickLight','kickMedium','braidWhip','drumstickSpin','spinShort','maleImpact'].includes(key))clip.preload='auto'
  return bank
})
const chargePlaying=[false,false]
const chargeSources=[null,null]
const chargeTokens=[0,0]
let chargeBuffers, heldVoice
let mix
const powerVoice=createPowerVoice({context:()=>audio,buffer:()=>heldVoice,destination:()=>mix?.voice})
// Voice elements are per owner per fighter slot, never a single shared character bank.
const vocalPlayers=Array.from({length:2},()=>new Map())
const characterFoleyPlayers=Array.from({length:2},()=>new Map())
function ownedClip(players,index,cue,url){
  if(!url)return null
  const key=match.fighters?.[index]+':'+cue
  if(!players[index].has(key)){
    const clip=new Audio()
    clip.preload='none';clip.src=url
    players[index].set(key,clip)
  }
  return players[index].get(key)
}
function fighterVoiceClip(index,cue){
  return ownedClip(vocalPlayers,index,cue,fighterVoiceUrl(match.fighters?.[index],cue))
}
function pauseVocalCue(index,cue){
  for(const [key,clip] of vocalPlayers[index])if(key.endsWith(':'+cue))clip.pause()
}
function createFightMix(context){
  const voice=context.createGain()
  voice.gain.value=1.45
  const effects=context.createGain()
  effects.gain.value=LEGACY_FOLEY_ENABLED?1:0
  const limiter=context.createDynamicsCompressor()
  // Peak protection only; the measured balance happens at the individual cues.
  limiter.threshold.value=-7
  limiter.knee.value=10
  limiter.ratio.value=7
  limiter.attack.value=.003
  limiter.release.value=.16
  const headroom=context.createGain()
  headroom.gain.value=.9
  const game=context.createGain()
  game.gain.value=actualGameGain()
  voice.connect(game)
  effects.connect(game)
  game.connect(limiter)
  limiter.connect(headroom).connect(context.destination)
  return {voice,effects,game}
}
function loadChargeBuffers(){
  if(!audio)return
  chargeBuffers ??= Promise.all(['charge-voice-held.mp3','charge-bed.mp3'].map(name=>
    fetch('./audio/'+name).then(response=>{
      if(!response.ok)throw Error('Charge audio unavailable')
      return response.arrayBuffer()
    }).then(bytes=>audio.decodeAudioData(bytes)).then(buffer=>{
      if(name==='charge-voice-held.mp3')heldVoice=buffer
      return buffer
    })
  )).catch(()=>null)
}
function startCharge(index){
  chargePlaying[index]=true
  if(isVoiceV2Fighter(match.fighters?.[index])){
    esVoices.ensureCharge(match,index)
    return
  }
  if(match.fighters?.[index]!=='joziel'){sound('charge',.30,index);return}
  duckMusic(.6)
  const token=++chargeTokens[index]
  const load=chargeBuffers??Promise.resolve(null)
  void load.then(buffers=>{
    if(chargeTokens[index]!==token||!chargePlaying[index]||!shouldRun())return
    if(!buffers || !audio || audio.state!=='running'){
      const cue=fighterVoiceClip(index,'startCharge')
      if(cue){cue.loop=true;sound('startCharge',.5,index)}
      sound('charge',.25,index)
      return
    }
    chargeSources[index]=buffers.map((buffer,i)=>{
      const source=audio.createBufferSource()
      const gain=audio.createGain()
      source.buffer=buffer
      source.loop=true
      if(i===0&&buffer.duration>1.68){
        source.loopStart=1.56
        source.loopEnd=Math.min(2.0106875,buffer.duration-.012)
      }
      gain.gain.value=i===0?1.12:.54
      source.connect(gain)
      gain.connect((i===0?mix?.voice:mix?.effects)??audio.destination)
      source.onended=()=>{source.disconnect();gain.disconnect()}
      source.start()
      return source
    })
  })
}
function sound(name, volume=.45, index=0) {
  const who=match.fighters?.[index]
  const voice=fighterVoiceClip(index,name)
  if(!LEGACY_FOLEY_ENABLED&&!voice)return
  const charFoley=who==='joziel'?ownedClip(characterFoleyPlayers,index,name,JOZIEL_ONLY_NONVOCAL_ACTIONS[name]):null
  const clip=voice??charFoley??fighterAudio[index][name]
  if(!clip){
    const neutral=COMMON_NONVOCAL_ACTIONS[name]
    if(neutral==='spinShort')playLocalEffect(neutral,index,volume*.55)
    else if(neutral)playModernSound(audio,mix?.effects,neutral,{strength:volume,volume:name==='steps'?.24:.78})
    return
  }
  if(voice){
    duckMusic(name==='startCharge'?.6:.35)
    canvas.dataset.legacyVocal=who+':'+name
  }
  gameLevel(clip,Math.min(1,volume*(voice?1.34:1.12)))
  clip.currentTime=0
  void clip.play().catch(()=>{})
}
// Seek past measured leading silence, leaving the attack transient intact.
const contactOffsets={punchLight:.08,punchShort:.045,punchKungFu:.19,punchHeavyA:.40,punchHeavyB:.49,kickLight:.04,kickMedium:.14,braidWhip:.18,maleImpact:.06,spinShort:0}
function playLocalEffect(key,index,volume,fallback=false){
  if(!LEGACY_FOLEY_ENABLED)return
  const clip=fighterAudio[index][key]
  gameLevel(clip,volume)
  try{clip.currentTime=contactOffsets[key]??0}catch{}
  void clip.play().catch(error=>{
    if(fallback&&error?.name!=='AbortError'&&shouldRun())sound('hit',.45,index)
  })
}
// Original electronic toms; no sampled drums or third-party music.
function playPowerTom(beat){
  if(!LEGACY_FOLEY_ENABLED||!audio||audio.state!=='running')return
  const now=audio.currentTime, osc=audio.createOscillator(), gain=audio.createGain()
  const hits=beat.index??beat.beat??0
  const burst=/burst|blast|bomb/.test(beat.cue??'')
  const base=burst?114-Math.min(2,hits)*14:176+(hits%4)*22
  osc.type=burst?'triangle':'sine'
  osc.frequency.setValueAtTime(base,now)
  osc.frequency.exponentialRampToValueAtTime(base*.46,now+.095)
  gain.gain.setValueAtTime(.001,now)
  gain.gain.exponentialRampToValueAtTime(burst?.30:.22,now+.006)
  gain.gain.exponentialRampToValueAtTime(.001,now+(burst?.21:.115))
  osc.connect(gain);gain.connect(mix?.effects??audio.destination)
  osc.onended=()=>{osc.disconnect();gain.disconnect()}
  osc.start(now);osc.stop(now+.23)
}
let infernoThunder
function queueInfernoThunder(){
  if(!LEGACY_FOLEY_ENABLED||!audio||infernoThunder)return
  infernoThunder=fetch('./audio/bridge-3d/thunder.mp3').then(response=>{
    if(!response.ok)throw Error('Thunder audio unavailable')
    return response.arrayBuffer()
  }).then(bytes=>audio.decodeAudioData(bytes)).catch(()=>null)
}
function playInfernoThunder(){
  if(!LEGACY_FOLEY_ENABLED||!audio||audio.state!=='running')return
  queueInfernoThunder()
  const eventMatch=match
  void infernoThunder?.then(buffer=>{
    if(!buffer||match!==eventMatch||!shouldRun())return
    const source=audio.createBufferSource(),gain=audio.createGain(),now=audio.currentTime
    source.buffer=buffer
    gain.gain.setValueAtTime(.35,now)
    gain.gain.exponentialRampToValueAtTime(.012,now+2.2)
    source.connect(gain);gain.connect(mix?.effects??audio.destination)
    source.onended=()=>{source.disconnect();gain.disconnect()}
    source.start(now,0,Math.min(2.4,buffer.duration))
  })
}
// Short nonverbal release layer: blue-flame bass for Joziel, binary rise for Aria.
// It starts under the sustained voice; regular hit and arena sounds stay separate.
function playChargedVoiceEffect(who,index){
  if(!LEGACY_FOLEY_ENABLED){stageAudio.release(who,index);return}
  if(!audio||audio.state!=='running')return
  const binary=who==='aria', t=audio.currentTime
  for(const [i,hz] of (binary?[320,540,760]:[99,158]).entries()){
    const osc=audio.createOscillator(), gain=audio.createGain()
    const at=t+i*.045, span=binary?.22:.35
    osc.type=binary?'sine':i?'triangle':'sine'
    osc.frequency.setValueAtTime(hz,at)
    osc.frequency.exponentialRampToValueAtTime(binary?hz*1.36:hz*.49,at+span)
    gain.gain.setValueAtTime(.001,at)
    gain.gain.exponentialRampToValueAtTime(binary?.044:.085,at+.025)
    gain.gain.exponentialRampToValueAtTime(.001,at+span)
    osc.connect(gain);gain.connect(mix?.effects??audio.destination)
    osc.onended=()=>{osc.disconnect();gain.disconnect()}
    osc.start(at);osc.stop(at+span+.015)
  }
}
function playPowerBeat(beat,hasPowerVoice=false,contactPlayed=false){
  const cue=beat.cue??''
  if(beat.character==='nayla'){
    if(contactPlayed)return
    if(/kick|launch/.test(cue)&&!/burst/.test(cue))playLocalEffect('kickMedium',beat.target,.53,true)
    else playPowerTom(beat)
  }else if(beat.character==='joziel'||beat.character==='black'){
    if(cue==='final-cry'){
      if(!hasPowerVoice)sound('release',.7,beat.fighter)
      sound('fire',.45,beat.fighter)
    }else if(cue==='blue-inferno-rain'){if(!contactPlayed)playPowerTom(beat)}
    else if(cue==='blue-inferno-launch'){
      if(!hasPowerVoice)sound('release',.68,beat.fighter)
      playInfernoThunder()
    }else if(cue==='blue-pillar')sound('fire',.36,beat.fighter)
    else if(!contactPlayed)playLocalEffect('punchHeavyA',beat.target,.55,true)
  }else if(beat.character==='lore'){
    if(!contactPlayed)playLocalEffect('kickMedium',beat.target,.56,true)
  }else if(beat.character==='aria'){
    if(/braid|whip|swing/.test(cue))playLocalEffect('braidWhip',beat.fighter,.52)
    else if(/bomb|binary|pulse/.test(cue)){if(!contactPlayed)playPowerTom(beat)}
    else if(!contactPlayed)playLocalEffect('punchShort',beat.target,.52,true)
  }
}
const drumstickActive=[false,false]
function stopDrumstickAudio(){
  for(let i=0;i<2;i++){
    drumstickActive[i]=false
    const clip=fighterAudio[i].drumstickSpin
    clip.pause()
    gameLevel(clip,0)
  }
}
function syncDrumstickAudio(dt){
  if(!LEGACY_FOLEY_ENABLED)return
  for(let i=0;i<2;i++){
    const clip=fighterAudio[i].drumstickSpin
    const active=match.result===null&&!match.ending&&match.shots.some(shot=>shot.baqueta&&shot.owner===i&&!shot.drop)
    if(active&&!drumstickActive[i]){
      drumstickActive[i]=true
      gameLevel(clip,.16)
      try{clip.currentTime=.10}catch{}
      void clip.play().catch(()=>{})
    }
    if(!active)drumstickActive[i]=false
    const target=active?.78:0
    gameLevel(clip,target>gameBase(clip)?Math.min(target,gameBase(clip)+dt*10):Math.max(target,gameBase(clip)-dt*12))
    if(!active&&gameBase(clip)<=.01&&!clip.paused)clip.pause()
  }
}
function updateFighterSounds(fighter,before,index){
  const changed=fighter.state!==before.state
  const who=match.fighters?.[index],authored=isVoiceV2Fighter(who)
  if(changed&&authored){
    if(fighter.state==='shoot'&&!previewComboAudio)esVoices.play(match,index,'shot')
    if(fighter.state.endsWith('-rise'))esVoices.play(match,index,'rise')
    if(fighter.state.startsWith('guard-')&&fighter.block>0)esVoices.play(match,index,'guard')
  }
  if(fighter.state==='charge'){
    if(!chargePlaying[index])startCharge(index)
    else if(authored)esVoices.ensureCharge(match,index)
  }else if(before.state==='charge'||chargePlaying[index]){
    const released=esVoices.release(match,index)
    if(released&&fighter.state==='charge-release')playChargedVoiceEffect(who,index)
    stopCharge(index)
    if(fighter.state==='charge-release'&&before.frame>=.22&&match.fighters?.[index]==='joziel'&&!authored)sound('release',.4,index)
  }
  if(changed){
    if(['jump','double-jump','short-hop'].includes(fighter.state)&&
      (fighter.state!=='double-jump'||fighterVoiceUrl(who,'jump'))){
      if(authored){esVoices.play(match,index,'attack',{state:'air-jump'});playLocalEffect('spinShort',index,.19)}
      else sound('jump',.45,index)
    }
    if(fighter.state==='shoot'&&match.fighters?.[index]!=='nayla')sound('fire',.45,index)
    if(['melee-low-spin','melee-spin','double-jump','roll-forward','roll-back'].includes(fighter.state))playLocalEffect('spinShort',index,.30)
    if(fighter.state==='portal-swing'&&who==='aria'){esVoices.play(match,index,'cross');playLocalEffect('braidWhip',index,.60)}

  }
  if((changed||fighter.frame+.001<before.frame)&&(fighter.state==='melee'||fighter.state.startsWith('melee-')||fighter.state==='slide')){
    const isHeavy=/heavy|uppercut|spin|throw|combo/.test(fighter.state)
    const legacy=match.fighters?.[index]==='joziel'?()=>{
      const clip=fighterVoiceClip(index,'attack')
      if(!clip)return null
      sound('attack',.45,index)
      return {duration:Number.isFinite(clip.duration)?Math.max(.32,clip.duration):.6,stop:()=>clip.pause()}
    }:null
    emitSignatureVoice(audio,mix?.voice,match,index,'attack',{strength:isHeavy?.79:.52,pan:Math.max(-.64,Math.min(.64,(fighter.x-600)/650)),fallback:legacy})
  }
  if(fighter.state==='melee-braid'&&fighter.frame>=.12&&(changed||before.frame<.12))playLocalEffect('braidWhip',index,.65)
  if((fighter.state==='run'||fighter.state==='walk'||fighter.state==='backstep')&&Math.floor(fighter.frame*5)!==Math.floor(before.frame*5))sound('steps',.22,index)
}
let restoreFullscreen = false
let fullscreenWasActive = false
document.addEventListener('fullscreenchange',()=>{
  const active=Boolean(document.fullscreenElement)
  if(!active&&fullscreenWasActive)restoreFullscreen=true
  fullscreenWasActive=active
})
document.addEventListener('pointerup',event=>{
  if(!restoreFullscreen||paused||!event.target.closest('#arena,#joystick,[data-action]'))return
  restoreFullscreen=false
  void fullscreen()
})
async function fullscreen() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
  } catch { /* The layout still works when browser controls stay visible. */ }
}
const announcerAudioPath=id=>'./audio/announcer/'+id+'.mp3?v=clear-cues-1'
const fighterVoiceIds=new Set(['joziel','aria','nayla','lore','beat'])
const selectionVoice=new Audio()
gameLevel(selectionVoice,.95)
let activeAnnouncements=[]
let audioAnnouncementEpoch=0
const fightAnnounced=new WeakSet()

function announceSelection(fighter){
  selectionVoice.pause()
  if(!fighterVoiceIds.has(fighter))return
  const src=announcerAudioPath(fighter)
  if(selectionVoice.getAttribute('src')===src)selectionVoice.currentTime=0
  else selectionVoice.src=src
  void selectionVoice.play().catch(()=>{})
}

function stopRoundAnnouncements(){
  audioAnnouncementEpoch++
  for(const source of activeAnnouncements)try{source.stop()}catch{}
  activeAnnouncements=[]
}
async function announceFight(round){
  if(fightAnnounced.has(round))return
  const epoch=audioAnnouncementEpoch
  fightAnnounced.add(round)
  const id=FIGHT_ANNOUNCEMENT.file
  const clip=await cues[id]
  if(!clip||!audio||audio.state!=='running'||match!==round||epoch!==audioAnnouncementEpoch||!shouldRun()||round.result!==null)return
  duckMusic(clip.duration+.14)
  const source=audio.createBufferSource()
  source.buffer=clip
  source.connect(mix?.voice??audio.destination)
  activeAnnouncements.push(source)
  source.onended=()=>{
    activeAnnouncements=activeAnnouncements.filter(item=>item!==source)
    source.disconnect()
  }
  source.start()
  canvas.dataset.announcerCues=[canvas.dataset.announcerCues,id].filter(Boolean).join(' ')
}
const fighterNames={joziel:'Joziel',aria:'Aria',nayla:'Nayla',lore:'Lore',beat:'Beat'}
$('fighter-heights').textContent=Object.entries(fighterNames)
  .filter(([id])=>fighterHeightCm(id)!==undefined)
  .map(([id,name])=>name+' '+fighterHeightCm(id)+' cm')
  .join(' · ')
const portraitPlayer=side=>side==='right'?2:1
const ariaArt=(use,side)=>'./brand/aria-'+use+'-j'+portraitPlayer(side)+'.webp'
const naylaSelectArt=side=>'./brand/nayla-select-j'+portraitPlayer(side)+'.webp'
const fighterPortrait=(id,side='left')=>id==='aria'?ariaArt('hud',side):
  id==='beat'?'./brand/beat-portrait.webp?v=beat-square-1':'./brand/'+(id==='black'?'joziel':id)+'-portrait.webp'
const fighterLogo=id=>id==='black'||id==='beat'?null:id==='aria'?'./brand/aria-wordmark-tight.webp':'./brand/'+id+'.webp'
let selectedFighter='joziel'
let selectedRival=null
const fighterCards=$('fighter-grid').querySelectorAll('[data-fighter]')
const ariaRosterFace=$('fighter-grid').querySelector('[data-fighter="aria"] .roster-face')
const paletteSlots=createPaletteSlots()
const selectedTone=(side,id)=>paletteSlots.forSide(side,id)
const voiceOptions=$('fight-voice-language')
const voiceLanguageKey='fuego-fighter-voice-language-v2'
let storedVoiceLanguage
try{storedVoiceLanguage=localStorage.getItem(voiceLanguageKey)}catch{}
voiceOptions.value=resolveVoiceV2Language(urlOptions.get('lang'),storedVoiceLanguage)
for(const option of voiceOptions.querySelectorAll('[data-value]'))
  option.setAttribute('aria-pressed',String(option.dataset.value===voiceOptions.value))
const voiceHitBuffers=createVoiceHitBuffers()
const contactVoice=createContactVoice({onCue:(who,kind,index)=>{
  canvas.dataset.contactVoiceCount=String(Number(canvas.dataset.contactVoiceCount??0)+1)
  canvas.dataset.lastContactVoice=[who,index,kind].join(':')
}})
const esVoices=createFighterVoiceV2({
  transient:voiceHitBuffers,language:voiceOptions.value,
  level:gameLevel,forget:clip=>gameMedia.delete(clip),active:who=>match===who&&shouldRun()
})
voiceOptions.addEventListener('change',()=>{
  esVoices.setLanguage(voiceOptions.value)
  try{localStorage.setItem(voiceLanguageKey,voiceOptions.value)}catch{}
  // An explicitly shared ?lang link is respected until the player deliberately changes it.
  if(urlOptions.has('lang')){
    urlOptions.set('lang',voiceOptions.value)
    try{history.replaceState(history.state,'',location.pathname+'?'+urlOptions.toString()+location.hash)}catch{}
  }
})
function bindFightAudio(fight){
  fight.spanishCombatVoice=(index,cue,opts)=>esVoices.play(fight,index,cue,opts)
  fight.spanishVoiceTail=()=>esVoices.tail(fight)
  fight.emitContactHurt=(event,index,who,opts)=>{
    if(!shouldRun()||match!==fight)return false
    esVoices.interruptOnContact(fight,index)
    return contactVoice.play(event,index,who,{...opts,quiet:event.presentation==='joziel-overload'&&event.cue!=='overload-strike'})
  }
  fight.canBeginRoundRise=index=>!esVoices.knockoutPending(fight,index)
  fight.onFloorSound=(kind)=>{if(kind==='fall')canvas.dataset.bodyFalls=String(Number(canvas.dataset.bodyFalls??0)+1)}
  fight.onImpactSound=({kind,mode})=>{canvas.dataset.hitAudio=String(Number(canvas.dataset.hitAudio)+1);canvas.dataset.lastImpactSound=kind+':'+mode}
  fight.onFighterVocal=(who,index,sample,cue)=>{
    if(cue==='fall'||cue==='attack'||cue==='overload-effort')duckMusic(.29,true)
    else if(cue==='shot'||cue==='charge')duckMusic(.38,true)
    else if(['recovery','ko','victory','power','entry','cross','combo','portal','ladder','laugh','danger'].includes(cue))duckMusic(.75,true)
    canvas.dataset.lastFighterVocal=[who,index,cue,sample].join(':')
  }
  fight.onHurtVocal=(who,index,sample)=>{
    duckMusic(.62,true)
    canvas.dataset.hurtVocal=[who,index,sample].join(':')
    if(who==='lore')canvas.dataset.loreReaction=sample
  }
}
function prepareFight(exhibition=false,tour=null,demo=false){
  esVoices.stop(match)
  clearSignatureVoices(match)
  contactVoice.reset()
  const fight=createMatch(demo?60:tour?.roundSeconds??(exhibition?cpuDuration:regularDuration),selectedArena.value,exhibition,demo?DEFAULT_MATCH_ROUNDS:tour?.rounds??roundLimit,exhibition)
  if(demo)prepareDuelShowcase(fight)
  canvas.dataset.duelMode=demo?'showcase':'normal'
  delete canvas.dataset.announcerCues
  delete canvas.dataset.finishKind
  delete canvas.dataset.loreReaction
  delete canvas.dataset.hurtVocal
  delete canvas.dataset.contactVoiceCount
  delete canvas.dataset.lastContactVoice
  delete canvas.dataset.lastFighterVocal
  delete canvas.dataset.lastRecovery
  delete canvas.dataset.lastFlameContact
  delete canvas.dataset.lastBinaryContact
  canvas.dataset.hitAudio='0'
  canvas.dataset.bodyFalls='0'
  bindFightAudio(fight)
  fight.fighters=[selectedFighter,selectedRival]
  fight.livePowers=true
  fight.jozielPower=demo&&demoJozielPower||$('joziel-special-choice').value
  if(exhibition&&fight.jozielPower==='auto'&&fight.fighters.includes('joziel'))
    fight.jozielPowerTurn=nextJozielAutoOpening()
  // Real input/CPU/round logic for the explicit 'see this technique' demo.
  // Give Joziel MAX at the opening, but never force the combo or any contact.
  if(demo&&(demoJozielPower||demoAriaTriple)){
    const side=demoAriaTriple?1:0
    fight.players[side].energy=POWER_COST
    fight.demoSpecial={side,variant:demoAriaTriple?'triple-rebote':'charged'}
  }
  fight.costumes=demo&&demoJozielPower==='double-impact'?[0,0]:
    [selectedTone('left',selectedFighter),selectedTone('right',selectedRival)]
  return fight
}
function updateFighterHud(){
  for(const [i,side] of ['left','right'].entries()){
    const id=(match.fighters??DEFAULT_FIGHTERS)[i]
    const portrait=$('hud-'+side+'-portrait')
    const source=fighterPortrait(id,side)
    if(portrait.getAttribute('src')!==source)portrait.src=source
    const tone=match.costumes?.[i]??0
    portrait.style.filter=tone?fighterToneFilter(tone):''
    portrait.classList.toggle('black-portrait',id==='black')
    portrait.classList.toggle('aria-hud-portrait',id==='aria')
    portrait.classList.toggle('beat-hud-portrait',id==='beat')
    hudWear.setFighter(i,id)
    const logo=$('hud-'+side+'-logo')
    const logoSource=fighterLogo(id)
    logo.hidden=!logoSource
    logo.classList.toggle('nayla-wordmark',id==='nayla')
    if(logoSource){
      if(logo.getAttribute('src')!==logoSource)logo.src=logoSource
      logo.alt=fighterNames[id]
    }
    $('hp'+i).setAttribute('aria-label','Vida de '+fighterNames[id])
    $('energy'+i).setAttribute('aria-label','Energía de '+fighterNames[id])
  }
}
const versusMenu=$('versus-menu')
const arenaPicker=$('arena-picker')
const arenaCards=Array.from(arenaPicker.querySelectorAll('[data-match-arena]'))
const arenaBackdrops={bridge:'arena.webp',cloud:'aria-cloud.webp',studio:'nayla-studio.webp'}
let rosterArena=null
const menuMusic=new Audio()
menuMusic.preload='none'
menuMusic.loop=true
gameLevel(menuMusic,.32)
let menuAudio
function syncMenuMusic(){
  if(!LEGACY_FOLEY_ENABLED||versusMenu.hidden||document.hidden){
    menuMusic.pause()
    return
  }
  if(!menuMusic.getAttribute('src'))menuMusic.src='./music/cloud.mp3'
  void menuMusic.play().catch(()=>{})
}
document.addEventListener('visibilitychange',syncMenuMusic)
function menuTick(confirm=false,approved=confirm?'confirm':'move'){
  if(!audio)void primeArenaAudio()
  stageAudio.menu(approved)
  if(!LEGACY_FOLEY_ENABLED||actualGameGain()===0)return
  try {
    menuAudio??=new (window.AudioContext||window.webkitAudioContext)()
    if(menuAudio.state==='suspended')void menuAudio.resume().catch(()=>{})
    const now=menuAudio.currentTime
    const oscillator=menuAudio.createOscillator()
    const envelope=menuAudio.createGain()
    oscillator.type='triangle'
    oscillator.frequency.setValueAtTime(confirm?510:370,now)
    oscillator.frequency.exponentialRampToValueAtTime(confirm?760:115,now+.055)
    envelope.gain.setValueAtTime(Math.max(.001,.085*actualGameGain()),now)
    envelope.gain.exponentialRampToValueAtTime(.001,now+.085)
    oscillator.connect(envelope).connect(menuAudio.destination)
    oscillator.start(now)
    oscillator.stop(now+.09)
  } catch { /* Selection remains available without audio. */ }
}
versusMenu.addEventListener('click',event=>{
  const button=event.target.closest('button')
  if(!button||button.disabled||button.matches('#confirm-versus,#confirm-exhibition'))return
  menuTick(button.matches('#confirm-tournament'),button.matches('#versus-back')?'back':button.matches('#confirm-tournament')?'confirm':'move')
},true)
const menuKnuckles=new Audio('./select-motion/knuckles.mp3')
menuKnuckles.preload='none'
gameLevel(menuKnuckles,.42)
let knuckleTimer=0
function playMenuKnuckles(portrait,image){
  clearTimeout(knuckleTimer)
  if(!LEGACY_FOLEY_ENABLED)return
  knuckleTimer=setTimeout(()=>{
    if(document.hidden||versusMenu.hidden||versusMenu.inert||portrait.getAttribute('src')!==image||reducedSelectionMotion.matches)return
    menuKnuckles.currentTime=0
    void menuKnuckles.play().catch(()=>{})
  },KNUCKLE_BEAT_MS)
}
function showFighterPortrait(side,id){
  const portrait=$('select-'+side+'-portrait')
  const label=$('select-'+side+'-name')
  const logo=$('select-'+side+'-logo')
  const source=fighterLogo(id)
  const still=id==='aria'?ariaArt('select',side):id==='nayla'?naylaSelectArt(side):id==='lore'?'./brand/lore-full-body.webp':fighterPortrait(id,side)
  const motion=preparationArt(id,side,reducedSelectionMotion.matches)
  const image=motion??still
  portrait.onerror=motion?()=>{portrait.onerror=null;portrait.src=still;delete portrait.dataset.preparing}:null
  if(motion)portrait.dataset.preparing='true'
  else delete portrait.dataset.preparing
  if(portrait.getAttribute('src')!==image){
    portrait.src=image
    if(motion&&id==='joziel')playMenuKnuckles(portrait,image)
  }
  portrait.dataset.fighter=id
  logo.dataset.fighter=id
  if(selectingArena())warmConfrontation(side,id)
  portrait.style.filter=id==='beat'?'':fighterToneFilter(selectedTone(side,id))
  portrait.classList.toggle('aria-preview-portrait',['aria','nayla','lore','beat'].includes(id))
  portrait.classList.toggle('black-portrait',id==='black')
  label.textContent=fighterNames[id]
  label.hidden=Boolean(source)
  logo.hidden=!source
  if(source){
    logo.src=source
    logo.alt=fighterNames[id]
  }
}
const reducedSelectionMotion=matchMedia('(prefers-reduced-motion: reduce)')
reducedSelectionMotion.addEventListener?.('change',()=>{if(!versusMenu.hidden&&!versusMenu.inert)showVersus()})
const faceOffPanel=$('face-off')
const faceOffImages=new Map()
let faceOffRaf=0
function warmConfrontation(side,id){
  warmApproach(id,side)
  const url=confrontationArt(id,side)
  if(url&&!faceOffImages.has(url)){
    const image=new Image()
    image.src=url
    faceOffImages.set(url,image)
  }
}
const faceOff=createFaceOff({
  show(pair){
    const lite=reducedSelectionMotion.matches
    for(const [side,id] of Object.entries(pair)){
      const portrait=$('face-off-'+side+'-image')
      const logo=$('face-off-'+side+'-logo')
      const name=$('face-off-'+side+'-name')
      const pose=$('face-off-'+side+'-pose')
      delete pose.dataset.pose
      delete pose.dataset.phase
      pose.hidden=true
      portrait.hidden=false
      const closeup=confrontationArt(id,side)
      portrait.src=closeup??fighterPortrait(id,side)
      portrait.dataset.closeArt=closeup?'true':'false'
      portrait.onerror=closeup?()=>{
        portrait.onerror=null
        delete portrait.dataset.closeArt
        portrait.src=fighterPortrait(id,side)
      }:null
      portrait.dataset.fighter=id
      const tone=selectedTone(side,id)
      pose.style.filter=portrait.style.filter=tone?fighterToneFilter(tone):''
      const brand=fighterLogo(id)
      logo.hidden=!brand
      if(brand){logo.src=brand;logo.alt=fighterNames[id]}
      name.hidden=Boolean(brand);name.textContent=fighterNames[id]
    }
    const stage=arenaBackdrops[rosterArena]
    faceOffPanel.style.setProperty('--face-off-stage',stage?'url("./'+stage+'")':'none')
    faceOffPanel.setAttribute('aria-label',fighterNames[pair.left]+' contra '+fighterNames[pair.right])
    versusMenu.inert=true
    faceOffPanel.dataset.camera=lite?'close':'approach'
    faceOffPanel.hidden=false
    faceOffPanel.focus({preventScroll:true})
    const start=performance.now()
    function animate(now){
      const elapsed=now-start
      if(faceOffPanel.hidden||lite)return
      if(elapsed>=FACE_OFF_CLOSE_MS){
        faceOffPanel.dataset.camera='close'
        for(const side of Object.keys(pair)){
          const portrait=$('face-off-'+side+'-image')
          // Keep the guard as fallback until the close-up has decoded, to
          // avoid a blank flash on a cold or slow mobile connection.
          if(portrait.complete&&portrait.naturalWidth){
            portrait.hidden=false
            $('face-off-'+side+'-pose').hidden=true
          }
        }
      }else{
        for(const [side,id] of Object.entries(pair)){
          const pose=$('face-off-'+side+'-pose')
          if(paintApproach(pose,id,side,elapsed,false)&&pose.hidden){
            pose.hidden=false
            $('face-off-'+side+'-image').hidden=true
          }
        }
      }
      if(elapsed<2050)faceOffRaf=requestAnimationFrame(animate)
    }
    animate(start)
  },
  hide(){
    cancelAnimationFrame(faceOffRaf)
    faceOffPanel.hidden=true
    versusMenu.inert=false
  },
  schedule:(fn,ms)=>setTimeout(fn,ms),
  forget:id=>clearTimeout(id)
})
faceOffPanel.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();faceOff.skip()}
})
const costumeControls={}
for(const side of ['left','right']){
  const range=$('costume-tone-'+side)
  const preset=$('costume-preset-'+side)
  const name=$('costume-name-'+side)
  preset.append(...FUEGO_PALETTES.map(({id,label})=>new Option(label,String(id))))
  const sync=decorateFader(range,name)
  costumeControls[side]={range,preset,name,sync}
  range.addEventListener('input',()=>{
    paletteSlots.adjust(side,range.value)
    showCostume(side)
  })
  range.addEventListener('change',()=>menuTick())
  preset.addEventListener('change',()=>{
    paletteSlots.choose(side,preset.value)
    showCostume(side)
    menuTick()
  })
}
function showCostume(side){
  const portrait=$('select-'+side+'-portrait')
  const value=selectedTone(side,portrait.dataset.fighter)
  const {range,preset,name,sync}=costumeControls[side]
  const choice=paletteChoice(value)
  // Colour presets sit beside the primary manual dark-tone range. Moving the
  // range always returns to the 0–100 tone, without changing the other slot.
  range.value=String(value<=100?value:0)
  preset.value=String(choice.id)
  preset.parentElement.style.setProperty('--swatch',choice.chip)
  sync()
  if(value>100)name.value=choice.label
  portrait.style.filter=fighterToneFilter(value)
}
const gameVolumeControl=$('fuego-volume')
gameVolumeControl.value=String(gameVolume)
decorateFader(gameVolumeControl,$('fuego-volume-value'))
gameVolumeControl.addEventListener('input',()=>{
  gameVolume=volumenGuard(gameVolumeControl.value)
  try{localStorage.setItem('fuego-game-volume-v1',String(gameVolume))}catch{}
  applyLiveGameGain(liveGameGain)
})
const selectingRival=()=>versusMenu.dataset.step==='rival'
const selectingArena=()=>versusMenu.dataset.step==='arena'
function refreshArenaSelection(){
  const ready=selectingArena()&&Boolean(rosterArena)
  for(const button of arenaCards)button.setAttribute('aria-pressed',String(button.dataset.matchArena===rosterArena))
  const inLive=liveAccess&&liveSelection
  $('confirm-versus').disabled=!ready
  $('confirm-exhibition').disabled=!ready
  $('confirm-tournament').hidden=!inLive
  tournament.setAvailable(ready&&inLive)
  versusMenu.style.setProperty('--versus-stage','url("./'+arenaBackdrops[rosterArena??selectedArena.value]+'")')
}
function showVersus(preview=null){
  const rivalStep=selectingRival()
  const arenaStep=selectingArena()
  const ariaFace=ariaArt('hud',rivalStep?'right':'left')
  if(ariaRosterFace.getAttribute('src')!==ariaFace)ariaRosterFace.src=ariaFace
  // Keep J2 visible and editable without locking in an opponent for the player.
  const suggested=selectedFighter==='aria'?'joziel':'aria'
  const rival=arenaStep ? selectedRival : rivalStep ? preview??selectedRival??suggested : null
  const status=$('roster-status')
  const stepLabel=arenaStep?'Elige el escenario':rivalStep?'Elige a tu rival':'Elige tu luchador'
  $('select-heading').textContent=liveSelection?'Modo Live · '+stepLabel:stepLabel
  $('beat-intro-link').hidden=preview!=='beat'
  status.hidden=!preview
  status.textContent=preview?fighterNames[preview]+' · En preparación':''
  $('costume-picker-left').hidden=Boolean(preview&&!rivalStep)
  $('costume-picker-right').hidden=!rival||rival==='beat'
  $('fighter-grid').hidden=arenaStep
  arenaPicker.hidden=!arenaStep
  $('joziel-special-menu').hidden=!arenaStep||![selectedFighter,rival].includes('joziel')
  for(const button of $('fighter-grid').querySelectorAll('[data-fighter],[data-preview-fighter]')){
    const pressed=preview ? button.dataset.previewFighter===preview
      : rivalStep && button.dataset.fighter===selectedRival
    button.setAttribute('aria-pressed',String(pressed))
  }
  showFighterPortrait('left',!rivalStep&&preview?preview:selectedFighter)
  $('rival-preview').hidden=!rival
  if(rival)showFighterPortrait('right',rival)
  else {
    const portrait=$('select-right-portrait')
    portrait.removeAttribute('src')
    delete portrait.dataset.preparing
  }
  for(const side of ['left','right'])if(!$('costume-picker-'+side).hidden)showCostume(side)
  refreshArenaSelection()
}
for(const button of arenaCards)button.onclick=()=>{
  if(!selectingArena())return
  rosterArena=button.dataset.matchArena
  stageAudio.preload(rosterArena)
  stageDepth.select(rosterArena)
  refreshArenaSelection()
}
function openRoster(modeLive=false) {
  if(modeLive&&!liveAccess)return
  if(!audio)void primeArenaAudio()
  liveSelection=modeLive
  paused=true
  resetStageChoice()
  $('intro').hidden=true
  $('result').hidden=true
  versusMenu.hidden=false
  versusMenu.dataset.step='fighter'
  selectedRival=null
  rosterArena=null
  showVersus()
  $('select-heading').focus()
  clear()
  syncActivity()
  menuTick(true)
  syncMenuMusic()
}
$('play').onclick=()=>{
  void fullscreen()
  openRoster()
  if(showcasePreset){
    selectedFighter='joziel'
    selectedRival='aria'
    rosterArena='studio'
    versusMenu.dataset.step='arena'
    showVersus()
    $('confirm-exhibition').focus()
  }
}
if(showcasePreset)$('play').textContent='Preparar PC vs PC · Joziel y Aria'
for(const button of fighterCards){
  button.onclick=()=>{
    const id=button.dataset.fighter
    announceSelection(id)
    if(selectingRival()){
      selectedRival=id
      rosterArena=selectedArena.value
      versusMenu.dataset.step='arena'
    }else if(versusMenu.dataset.step==='fighter'){
      selectedFighter=id
      versusMenu.dataset.step='rival'
    }else return
    showVersus()
    $('select-heading').focus()
  }
}
for(const button of $('fighter-grid').querySelectorAll('[data-preview-fighter]')){
  button.onclick=()=>{
    const id=button.dataset.previewFighter
    announceSelection(id)
    showVersus(id)
  }
}
$('versus-back').onclick=()=>{
  selectionVoice.pause()
  if(selectingArena()){
    versusMenu.dataset.step='rival'
    rosterArena=null
    showVersus()
    $('select-heading').focus()
    return
  }
  if(selectingRival()){
    versusMenu.dataset.step='fighter'
    selectedRival=null
    showVersus()
    $('select-heading').focus()
    return
  }
  liveSelection=false
  versusMenu.hidden=true
  releaseSelectionMotion()
  syncMenuMusic()
  $('intro').hidden=false
  syncApprovedAudio()
  $('play').focus()
}
function startRound(previousWear = null) {
  $('result').dataset.exhibition=String(match.exhibition)
  stageThunderAt=0
  bridgeMotion.clear()
  stopBridgeWood()
  woodAt=-Infinity
  stageDepth.beginRound()
  stageDepth.select(match.arena)
  canvas.setAttribute('aria-label','Arena: '+selectedArena.querySelector('[aria-pressed="true"]').textContent.trim())
  controlHost.dataset.finished=''
  syncDurationChoice()
  updateControlDisplay()
  match.wear=previousWear??createFightWear()
  $('result').hidden=true
  match.hitStop=0
  match.hitBursts=[]
  canvas.dataset.hitAudio='0'
  delete canvas.dataset.legacyVocal
  for(const bank of [...vocalPlayers,...characterFoleyPlayers])for(const clip of bank.values())if(!clip.paused)clip.pause()
  if(match.round===1)Object.assign(camera,makeCamera({stablePortrait:true}))
  stopRoundAnnouncements()
  esVoices.stop(match)
  updateFighterHud()
  hudWear.reset()
  hudWear.sync(match.wear)
  opponent=createOpponent()
  liveOpponent=createOpponent()
  match.breakerBursts=[]
  for(const panel of fightNotices){
    panel.defenseTime=panel.powerTime=0
    setFightNotice(panel.defense,'')
    setFightNotice(panel.power,'')
    panel.combo.hidden=panel.host.hidden=true
  }
  endIdle=0
  warmBattleArt(match.arena,match.fighters,{practiceBlueHook:match.livePowers&&match.fighters.includes('joziel'),
    doubleImpact:match.jozielPower==='double-impact'})
  document.querySelector('main').dataset.arena=match.arena
  clear()
  roundCue=roundAnnouncement(match.round,match.roundLimit)
  countdown=roundCue.fightAt
  roundGreeting=ROUND_GREETING_SECONDS
  counter.dataset.phase='entrada'
  displayGo=0
  fightVoiceHold=0
  tournament?.holdRoundVoice?.(true)
  voicePlaying=false
  roundVoice.pause()
  if(roundCue.file){
    const src=announcerAudioPath(roundCue.file)
    if(roundVoice.getAttribute('src')!==src)roundVoice.src=src
    else roundVoice.currentTime=0
  }else if(roundVoice.hasAttribute('src')){
    roundVoice.removeAttribute('src')
    roundVoice.load()
  }
  counter.textContent=roundGreeting>0?'':roundCue.label
  powerVoice.stop()
  syncRoundVoice()
  syncActivity()
  stageAudio.startRound(match.arena,match.round===1)
}
$('full').onclick=fullscreen
const combatAudioRetry=$('combat-audio-retry'),audioTest=$('fight-audio-test'),audioTestStatus=$('fight-audio-test-status')
let audioResumePending=null
function showCombatAudioState(){
  const active=$('intro').hidden&&versusMenu.hidden
  canvas.dataset.combatAudioState=audio?.state??'unavailable'
  combatAudioRetry.hidden=!active||audio?.state==='running'
}
function resumeCombatAudio(){
  if(!audio)return Promise.resolve(false)
  if(audio.state==='running'){showCombatAudioState();return Promise.resolve(true)}
  if(audioResumePending)return audioResumePending
  try{
    const attempt=audio.resume()
    audioResumePending=Promise.race([attempt,new Promise(resolve=>setTimeout(resolve,900))])
      .catch(()=>{}).then(()=>audio.state==='running').finally(()=>{audioResumePending=null;showCombatAudioState()})
    return audioResumePending
  }catch{showCombatAudioState();return Promise.resolve(false)}
}
function primeArenaAudio(){
  try {
    if(!audio||audio.state==='closed'){
      const Ctor=window.AudioContext||window.webkitAudioContext
      if(!Ctor){showCombatAudioState();return Promise.resolve(false)}
      audio=menuAudio&&menuAudio.state!=='closed' ? menuAudio : new Ctor()
      mix=createFightMix(audio)
      stageAudio.connect(audio,mix.game)
      voiceHitBuffers.connect(audio,mix.voice)
      contactVoice.connect(audio,mix.voice)
      chargeBuffers=null;infernoThunder=null
      const context=audio
      context.addEventListener('statechange',showCombatAudioState)
      loadChargeBuffers()
      void primeModernSounds(context).then(ids=>{if(context===audio)canvas.dataset.foley=String(ids.length)})
      queueInfernoThunder()
      cues=Object.fromEntries([FIGHT_ANNOUNCEMENT.file].map(id=>[id,
        fetch(announcerAudioPath(id))
          .then(r=>r.ok?r.arrayBuffer():Promise.reject())
          .then(bytes=>context.decodeAudioData(bytes)).catch(()=>null)]))
    }
    return resumeCombatAudio()
  } catch {showCombatAudioState();return Promise.resolve(false)}
}
combatAudioRetry.onclick=()=>{void primeArenaAudio();syncArenaMusic(shouldRun())}
audioTest.onclick=async()=>{
  audioTest.disabled=true
  audioTestStatus.hidden=false
  audioTestStatus.textContent='Activando sonido…'
  try{
    if(!await primeArenaAudio()){
      audioTestStatus.textContent='El navegador no activó el sonido. Toca de nuevo.'
      return
    }
    const context=audio
    const ready=await Promise.race([primeModernSounds(context),new Promise(resolve=>setTimeout(resolve,4500))])
    const ids=['hurt-lore','hurt-lore-strong']
    if(ready&&ids.some(id=>!modernSoundReady(context,id)))
      await Promise.race([primeModernSounds(context,{retry:true}),new Promise(resolve=>setTimeout(resolve,3000))])
    if(ids.some(id=>!modernSoundReady(context,id))||context.state!=='running'){
      audioTestStatus.textContent='No se pudieron cargar los dos audios. Toca de nuevo.'
      return
    }
    const started=ids.map((id,i)=>playModernSound(context,mix?.voice,id,{strength:i?.9:.55,delay:i*.92}))
    audioTestStatus.textContent=started.every(Boolean)?'Lore: quejido corto, luego grito fuerte.':'No se pudo reproducir la prueba.'
    if(started.some(Boolean))await new Promise(resolve=>setTimeout(resolve,1600))
  }finally{audioTest.disabled=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&audio)void resumeCombatAudio()})
document.addEventListener('pointerdown',()=>{if(audio&&audio.state!=='running')void resumeCombatAudio()},{capture:true})
document.addEventListener('keydown',()=>{if(audio&&audio.state!=='running')void resumeCombatAudio()},{capture:true})
function releaseSelectionMotion(){
  for(const side of ['left','right']){
    const portrait=$('select-'+side+'-portrait')
    portrait.onerror=null
    if(portrait.dataset.preparing){portrait.removeAttribute('src');delete portrait.dataset.preparing}
  }
}
function confirmFight(exhibition,tour=null,demo=false){
  if(tour?(!liveAccess||!liveSelection):liveSelection)return
  if(!selectedRival||!rosterArena||(!tour&&(versusMenu.hidden||!selectingArena())))return
  // For broadcast rematches, set the chosen scene without dispatching the
  // ordinary settings change, which would start a second, old bout.
  if(tour){
    selectedArena.value=rosterArena
    for(const option of selectedArena.querySelectorAll('button[data-value]'))
      option.setAttribute('aria-pressed',String(option.dataset.value===rosterArena))
  }else selectedArena.querySelector('[data-value="'+rosterArena+'"]').click()
  if(demo){classicForMatch=true;syncDepthChoice()}
  selectionVoice.pause()
  primeArenaAudio()
  match=prepareFight(exhibition,tour,demo)
  $('intro').hidden=true
  versusMenu.hidden=true
  releaseSelectionMotion()
  showCombatAudioState()
  syncMenuMusic()
  menuMusic.currentTime=0
  paused=false
  startRound()
  canvas.focus({preventScroll:true})
  if(!tour&&!demo)void fullscreen()
}
function startRosterFaceOff(exhibition){
  if(faceOff.active()||versusMenu.hidden||!selectingArena()||!selectedRival||!rosterArena)return
  // The selector can launch a local fight even if opened through Modo Live.
  // Only the dedicated tournament button starts the authenticated Live flow.
  liveSelection=false
  const pair={left:selectedFighter,right:selectedRival}
  stageAudio.menu('versus')
  stageAudio.preload(rosterArena)
  selectionVoice.pause()
  void primeArenaAudio()
  void fullscreen()
  warmBattleArt(rosterArena,[pair.left,pair.right],{})
  faceOff.begin(pair,reducedSelectionMotion.matches,()=>confirmFight(exhibition))
}
$('confirm-versus').onclick=()=>startRosterFaceOff(false)
$('confirm-exhibition').onclick=()=>startRosterFaceOff(true)
function startShowcaseDuel(){
  openRoster()
  ;[selectedFighter,selectedRival]=demoPair
  rosterArena=demoArena
  versusMenu.dataset.step='arena'
  showVersus()
  confirmFight(true,null,true)
}
$('preview-duel').onclick=startShowcaseDuel
if(directDuel){
  $('duel-ready').hidden=false
  $('duel-ready').querySelector('strong').textContent=demoPair.map(id=>fighterNames[id]).join(' vs. ')
  if(demoArena==='bridge')$('duel-ready').querySelector('p').textContent='Pelea automática en el puente nocturno con sonido. No necesitas controles.'
  $('preview-duel').textContent=demoAriaTriple?'Ver PC vs PC · Triple Rebote Binario':
    demoJozielPower?'Ver PC vs PC · '+demoJozielNames[demoJozielPower]:'Ver combate con sonido'
  const portraits=$('intro').querySelectorAll('.menu-art img')
  portraits[0].src=fighterPortrait(demoPair[0])
  portraits[1].src=fighterPortrait(demoPair[1])
  portraits[1].classList.remove('black-portrait')
}

const fireButton=document.querySelector('[data-action="fire"]')
const evadeButton=document.querySelector('[data-action="evade"]')
const energyMeters=[0,1].map(index=>{
  const root=$('energy'+index)
  const capsules=Array.from({length:ENERGY_CAPSULES},()=>{
    const capsule=document.createElement('span')
    capsule.className='energy-capsule'
    capsule.setAttribute('aria-hidden','true')
    return capsule
  })
  root.replaceChildren(...capsules)
  return {root,capsules,max:root.nextElementSibling,prev:null}
})
function updateEnergyMeter(index,energy){
  const meter=energyMeters[index]
  // Show partial recovery inside the next capsule; MAX is never rounded up.
  const value=energy>=POWER_COST?POWER_COST:Math.min(99,Math.floor(energy))
  if(meter.prev===value)return
  meter.prev=value
  meter.root.setAttribute('aria-valuenow',String(value))
  const full=value>=POWER_COST
  meter.root.setAttribute('aria-valuetext',full?'MAX · cinco cápsulas llenas':value+' de '+POWER_COST)
  meter.max.hidden=!full
  for(const [slot,capsule] of meter.capsules.entries()){
    const fraction=Math.max(0,Math.min(1,value/ENERGY_PER_CAPSULE-slot))
    capsule.style.setProperty('--fill',fraction*100+'%')
    capsule.dataset.filled=fraction===1?'yes':''
  }
}
const breakerButton=document.querySelector('[data-action="breaker"]')
const powerButton=document.querySelector('[data-action="power"]')
const powerNames={nayla:'Solo de tormenta',joziel:'Flama ascendente',black:'Flama ascendente',lore:'Ráfaga perlada',aria:'Código explosivo'}
const powerPresentations={'flame-ladder':'Escalera de Flama','spiral-super':'Súper Espiral','joziel-overload':'Sobrecarga Azul','double-impact':'Doble Impacto','aria-triple-rebote':'Triple Rebote Binario'}
const showPowerName=beat=>powerPresentations[beat.presentation]??(beat.character==='joziel'&&(beat.variant==='charged'||beat.variant==='blue-inferno')?'Inferno azul':
  beat.character==='aria'&&beat.variant==='charged'?'Código explosivo · Cargado':powerNames[beat.character]??'Poder')
const fightNotices=[0,1].map(i=>{
  const combo=$('combo'+i)
  return {host:$('fight-notices'+i),defense:$('defense-notice'+i),power:$('power-notice'+i),
    combo,hits:combo.querySelector('b'),damage:combo.querySelector('small'),defenseTime:0,powerTime:0}
})
function setFightNotice(node,text){
  if(text){
    node.hidden=false
    setLabel(node,text)
  }else{
    node.hidden=true
    setLabel(node,'')
  }
}
function tickNoticeTimers(dt){
  for(const cue of fightNotices){
    if(cue.defenseTime>0&&(cue.defenseTime=Math.max(0,cue.defenseTime-dt))===0)setFightNotice(cue.defense,'')
    if(cue.powerTime>0&&(cue.powerTime=Math.max(0,cue.powerTime-dt))===0)setFightNotice(cue.power,'')
  }
}
function updateFightNotices(){
  firstNoticeSide=fightNoticeSide(match.players[0].x,match.players[1].x,firstNoticeSide)
  for(const [i,panel] of fightNotices.entries()){
    const side=i===0?firstNoticeSide:firstNoticeSide==='left'?'right':'left'
    if(panel.host.dataset.side!==side)panel.host.dataset.side=side
    const {hits,damage,age}=match.players[i].combo
    const show=match.result===null&&countdown<=0&&hits>=2&&age<1.42
    if(panel.combo.hidden===show)panel.combo.hidden=!show
    if(show){
      setLabel(panel.hits,String(hits))
      setLabel(panel.damage,damage+' DAÑO')
    }
    const empty=!show&&panel.defense.hidden&&panel.power.hidden
    if(panel.host.hidden!==empty)panel.host.hidden=empty
  }
}
const joystick=$('joystick')
let stickPointer=null, stickX=0, stickUp=false, stickDown=false
function resetStick(){
  stickPointer=null;stickX=0;stickUp=false;stickDown=false
  joystick.style.setProperty('--stick-x','0px')
  joystick.style.setProperty('--stick-y','0px')
}
function steer(event){
  if(event.pointerId!==stickPointer)return
  const {left,top,width,height}=joystick.getBoundingClientRect()
  const radius=width*.34
  const x=(event.clientX-left-width/2)/radius,y=(event.clientY-top-height/2)/radius
  const length=Math.max(1,Math.hypot(x,y))
  const dx=x/length,dy=y/length
  stickX=Math.abs(dx)>.18?dx:0
  if(dy<-.55&&!stickUp){
    pressed.add('jump')
    if(Math.abs(dx)>.62)pressed.add('short-hop')
  }
  stickUp=dy<-.55
  stickDown=dy>(stickDown?.27:.36)
  joystick.style.setProperty('--stick-x',dx*radius+'px')
  joystick.style.setProperty('--stick-y',dy*radius+'px')
}
joystick.onpointerdown=event=>{
  if(stickPointer!==null)return
  stickPointer=event.pointerId;joystick.setPointerCapture(event.pointerId);steer(event)
}
joystick.onpointermove=steer
joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=event=>{
  if(event.pointerId===stickPointer)resetStick()
}
function stopCharge(index){
  if(index===undefined){
    fighterAudio.forEach((_,i)=>stopCharge(i))
    return
  }
  chargePlaying[index]=false
  chargeTokens[index]++
  if(chargeSources[index]){
    for(const source of chargeSources[index])source.stop()
    chargeSources[index]=null
  }
  pauseVocalCue(index,'startCharge')
  fighterAudio[index].charge.pause()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCharge()})
function clear(){keys.clear();pressed.clear();keyboardChords.clear();frozenPadInput=null;resetStick();stopCharge();stopDrumstickAudio()}
function input(action,on){if(on){if(!keys.has(action))pressed.add(action);keys.add(action)}else keys.delete(action)}
addEventListener('keydown',e=>{
  const action=actions[e.code]
  if(!action||e.target.matches('button,select,input')||paused)return
  e.preventDefault()
  if(e.repeat||keys.has(action))return
  keyboardChords.down(action,performance.now(),press)
  keys.add(action)
})
addEventListener('keyup',e=>{
  const action=actions[e.code]
  if(!action)return
  keyboardChords.up(action,press)
  keys.delete(action)
})
addEventListener('blur',clear)
for(const button of document.querySelectorAll('[data-action]')){
  const action=button.dataset.action
  let activePointer=null
  button.onpointerdown=e=>{
    if(activePointer!==null && button.hasPointerCapture(activePointer))return
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    activePointer=e.pointerId
    input(action,true)
  }
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=e=>{
    if(e.pointerId!==activePointer)return
    activePointer=null
    input(action,false)
    if(action==='charge')stopCharge(0)
  }
  button.onclick=e=>{if(e.detail===0){pressed.add(action)}}
}
function showOptions(){
  if(tournament.active())return
  syncDurationChoice()
  syncRoundChoice()
  updateControlDisplay()
  const inMenu=!$('intro').hidden
  paused=true
  clear()
  syncActivity()
  $('close-options').textContent=inMenu?'Volver':'Reanudar'
  $('restart').hidden=inMenu
  $('options').showModal()
}
$('menu-options').onclick=showOptions
$('settings').onclick=showOptions
$('options').onclose=()=>{paused=!$('intro').hidden||!versusMenu.hidden;clear();if(!paused&&!isMatchFinished())canvas.focus({preventScroll:true});syncActivity()}
$('next').onclick=()=>{
  if(!isMatchFinished())return
  if(match.demoDuel){startShowcaseDuel();return}
  match=prepareFight(match.exhibition);resetStageChoice();startRound()
}
function leaveResult(toRoster){
  paused=true
  $('result').hidden=true
  selectionVoice.pause()
  roundVoice.pause()
  tournament?.holdRoundVoice?.(false)
  stopRoundAnnouncements()
  clear()
  if(toRoster){openRoster();return}
  versusMenu.hidden=true
  $('intro').hidden=false
  syncActivity()
  syncMenuMusic()
  menuTick(true)
  $('play').focus()
}
$('result-roster').onclick=()=>leaveResult(true)
$('result-menu').onclick=()=>leaveResult(false)
$('restart').onclick=()=>{
  match=prepareFight(inExhibition(),null,match.demoDuel)
  resetStageChoice()
  if(match.demoDuel){classicForMatch=true;syncDepthChoice()}
  startRound()
  $('options').close()
}
$('choose-fighters').onclick=()=>{
  $('options').close()
  openRoster()
}
controlMode.onchange=()=>{
  clear()
  pad=null
  padIndex=null
  padHeld={}
  gamepadCommand=null
  updateControlDisplay()
  syncActivity()
}
updateControlDisplay()
selectedArena.addEventListener('change',()=>{
  if(!$('intro').hidden||!versusMenu.hidden)return
  match=prepareFight(inExhibition())
  resetStageChoice()
  startRound()
})
function loop(now){
  frameRequest=0
  if(!shouldRun())return
  const dt=Math.min(.034,(now-(last||now))/1000);last=now
  pollGamepad()
  let preserveInput=false
  if(!paused&&!document.hidden){
    match.hitBursts=(match.hitBursts??[]).filter(burst=>(burst.age+=dt)<burst.duration)
    elapsed+=dt
    if(match.breakerBursts?.length)match.breakerBursts=match.breakerBursts.filter(b=>(b.age+=dt)<.34)
    bridgeMotion.advance(dt)
    updateBridgeWood()
    tickNoticeTimers(dt)
    updateMusicMix()
    stageAudio.tick(dt)
    const beat=Math.floor((elapsed+1.15)/12)
    const timedThunder=stageThunderAt>0&&elapsed>=stageThunderAt
    if(timedThunder)stageThunderAt=0
    // The classic painter flashes at phase 10.6; its thunder is delayed .48s.
    // The depth renderer uses its actual weather callback instead.
    const classicThunder=!stageDepth.active()&&!reduceCameraMotion.matches&&
      Math.floor((elapsed-11.08)/12)>Math.floor((elapsed-dt-11.08)/12)
    if(match.arena==='bridge'&&(timedThunder||classicThunder))stageAudio.thunder()
    if(LEGACY_FOLEY_ENABLED&&(timedThunder||(beat>stormBeat&&elapsed>10&&!stageDepth.active()))&&!match.flatArena&&$('effects').value!=='off'){
      thunder.currentTime=0
      void thunder.play().catch(()=>{})
    }
    stormBeat=beat
    const currentBatBeat=Math.floor((elapsed+4)/17)
    if(LEGACY_FOLEY_ENABLED&&currentBatBeat>batBeat&&!match.flatArena&&$('effects').value!=='off'){
      batCall.currentTime=0
      void batCall.play().catch(()=>{})
    }
    batBeat=currentBatBeat
    if(fightVoiceHold>0){
      fightVoiceHold=Math.max(0,fightVoiceHold-dt)
      if(fightVoiceHold===0)tournament?.holdRoundVoice?.(false)
    }
    esVoices.maintain(match)
    if(roundGreeting>0){
      esVoices.entry(match)
      roundGreeting=Math.max(0,roundGreeting-dt)
      const gesture=ROUND_GREETING_SECONDS-roundGreeting
      match.players.forEach((p,i)=>Object.assign(p,roundGreetingPose(match.fighters?.[i],match.round,i,gesture)))
    }else if(countdown>0&&esVoices.tail(match,'entry')>0){
      // Keep the sprite on its authored pose while it delivers the full line.
      counter.textContent=''
    }else if(countdown>0){
      if(counter.dataset.phase==='entrada'){
        counter.dataset.phase='anuncio'
        counter.textContent=roundCue.label
        syncRoundVoice()
      }
      const position=voicePlaying&&!roundVoice.ended ? roundVoice.currentTime : roundCue.fightAt-countdown+dt
      countdown=Math.max(0,roundCue.fightAt-position)
      counter.textContent=countdown===0?'FIGHT!':roundCue.label
      match.players.forEach(p=>{
        p.presentationEntry=null
        p.state=countdown>0?'ready':'idle'
        p.frame=countdown>0?roundGuardFrame(position,reduceCameraMotion.matches):0
      })
      if(countdown===0){
        counter.dataset.phase='combate'
        stageDepth.sealRound()
        displayGo=.65
        roundVoice.pause()
        fightVoiceHold=FIGHT_ANNOUNCEMENT.duration
        stageAudio.roundLive(match.arena)
        void announceFight(match)
      }
    }else if(match.hitStop>0){
      // Freeze the combat clock, physics, poses and AI together. Keep input edges for combos.
      match.hitStop=Math.max(0,match.hitStop-dt)
      preserveInput=true
      if(gamepadCommand){
        frozenPadInput={
          jump:Boolean(frozenPadInput?.jump||gamepadCommand.jump),
          fire:Boolean(frozenPadInput?.fire||gamepadCommand.fire),
          attack:Boolean(frozenPadInput?.attack||gamepadCommand.attack),
          strike:gamepadCommand.strike??frozenPadInput?.strike,
          evade:gamepadCommand.evade||frozenPadInput?.evade,
          recover:gamepadCommand.recover||frozenPadInput?.recover,
          breaker:gamepadCommand.breaker||frozenPadInput?.breaker,
          power:gamepadCommand.power||frozenPadInput?.power
        }
      }
    }else{
    if(displayGo>0){
      displayGo=Math.max(0,displayGo-dt)
      if(displayGo===0)counter.textContent=''
    }
    const [p,rival]=match.players
    const wasActive=match.result===null
    const before=match.players.map(({state,frame,hp,x,y,vy,recovery,downed,fall,koLandedFromAir})=>({state,frame,hp,x,y,vy,recovery,downed,fall,koLandedFromAir}))
    keyboardChords.flush(performance.now(),press)
    const specialStrike=['heavy-punch','light-kick','heavy-kick'].find(action=>pressed.has(action))
    const human={
      evade:pressed.has('evade'),recover:pressed.has('recover'),breaker:pressed.has('breaker'),power:pressed.has('power'),
      move:stickX || (Number(keys.has('right')||pressed.has('right'))-Number(keys.has('left')||pressed.has('left')))*(keys.has('walk')?.55:1),
      down:stickDown||keys.has('down'),jump:pressed.has('jump'),shortHop:pressed.has('short-hop'),attack:pressed.has('attack')||Boolean(specialStrike),strike:specialStrike,charge:keys.has('charge'),fire:pressed.has('fire')
    }
    const bufferedPad=gamepadCommand&&frozenPadInput?{
      ...gamepadCommand,
      jump:gamepadCommand.jump||frozenPadInput.jump,
      fire:gamepadCommand.fire||frozenPadInput.fire,
      attack:gamepadCommand.attack||frozenPadInput.attack,
      strike:gamepadCommand.strike??frozenPadInput.strike,
      evade:gamepadCommand.evade||frozenPadInput.evade,
      recover:gamepadCommand.recover||frozenPadInput.recover,
      breaker:gamepadCommand.breaker||frozenPadInput.breaker,
      power:gamepadCommand.power||frozenPadInput.power
    }:gamepadCommand
    frozenPadInput=null
    const exhibition=match.exhibition, automated=bothCpu()
    const remaining=exhibition?match.time:Infinity
    const powerChoices=i=>automated?{
      simple:canStartPower(match,i,'simple'),charged:canStartPower(match,i,'charged'),
      triple:match.fighters[i]==='aria'&&canStartPower(match,i,'triple-rebote'),
      featured:match.fighters[i]==='joziel'&&['auto','ladder','spiral','overload','double-impact'].includes(match.jozielPower)
    }:null
    const playerCommand=bufferedPad??human
    const playerId=match.fighters[0]
    // Down + Power selects the other recipe; Aria adds Charge for Triple Rebote. Down + Fire is the free impulse shot.
    if(!automated&&playerCommand.down){
      if(playerCommand.power&&['joziel','aria'].includes(playerId))
        playerCommand.powerVariant=playerId==='joziel'?'simple':playerCommand.charge?'triple-rebote':'charged'
      if(playerCommand.fire&&playerId==='joziel')playerCommand.shotVariant='impulse'
    }
    const openingCommands=showcaseOpeningCommands(match,(i,variant)=>canStartPower(match,i,variant))
    const cpuRecovery=(cmd,index)=>{
      if(!cmd||cmd.breaker||!canAirRecover(match,index,FLOOR))return cmd
      // Give AI an observable reaction instead of a guaranteed instant escape.
      const p=match.players[index]
      if(p.airRecoveryWindow>.112||p.airRecoveryTraitsDecided)return cmd
      p.airRecoveryTraitsDecided=true
      return {...cmd,recover:Math.random()<.58}
    }
    const selected=openingCommands?null:automated
      ? liveOpponent(rival,p,dt,match.shots,0,playerId,match.flatArena,remaining,match.fighters[1],canStartPower(match,0),Boolean(powerNames[playerId]),powerChoices(0))
      : playerCommand
    const rivalCommand=openingCommands?null:opponent(p,rival,dt,match.shots,1,match.fighters[1],match.flatArena,remaining,playerId,canStartPower(match,1),Boolean(powerNames[match.fighters[1]]),powerChoices(1))
    tick(match,openingCommands??[automated?cpuRecovery(selected,0):selected,cpuRecovery(rivalCommand,1)],dt)
    const laughInterrupted=interruptPowerLaughOnHits(match,esVoices)
    for(const event of match.recoveryEvents??[]){
      const p=match.players[event.fighter],panel=fightNotices[event.fighter]
      panel.defense.dataset.kind='recovery'
      setFightNotice(panel.defense,'RECUPERACIÓN')
      panel.defenseTime=.6
      canvas.dataset.lastRecovery=event.character+':'+(p.facing<0?'left':'right')
      esVoices.play(match,event.fighter,'recovery')
      nextDraw=0
    }
    if(tournament.active()&&wasActive&&match.result===null&&!match.ending)
      tournament.combatTick(dt,{names:match.fighters.map(id=>fighterNames[id]),hp:match.players.map(p=>p.hp),time:match.time,active:true})
    if(wasActive){
      const contacts=match.players.flatMap((fighter,index)=>{
        const contact=bridgeContact(before[index],fighter,match.fighters?.[index],dt)
        return contact?[{...contact,index}]:[]
      })
      if(contacts.length){
        stageAudio.ground(match.arena,contacts)
        if(match.arena==='bridge'){
          bridgeMotion.add(contacts)
          playBridgeWood(contacts)
          nextDraw=0
        }
      }
    }
    for(const event of match.defenseEvents??[]){
      if(!['breaker','combo-breaker','guard-cross'].includes(event.type))continue
      const crossed=event.type==='guard-cross'
      const escaped=event.type==='combo-breaker'
      const panel=fightNotices[event.fighter]
      panel.defense.dataset.kind=escaped?'combo':'guard'
      setFightNotice(panel.defense,crossed?'CRUCE':escaped?'BREAKER':'RECHAZO')
      panel.defenseTime=.86
      if(Number.isFinite(event.x)&&Number.isFinite(event.feet)){
        match.breakerBursts??=[]
        match.breakerBursts.push({...event,age:0})
        nextDraw=0
      }
      if(crossed)esVoices.play(match,event.fighter,'cross')
      playLocalEffect(crossed||escaped?'spinShort':'punchShort',crossed?event.fighter:event.target,crossed?.32:escaped?.56:.48,true)
      if(event.fighter===0)vibrate(.32,.50,95)
    }
    emitSignatureFloor(audio,mix?.effects,match,before,FLOOR,mix?.voice)
    const authoredPower=isVoiceV2Fighter(match.powerSequence?.character)
    const hasPowerVoice=authoredPower?(powerVoice.stop(),true):powerVoice.sync(match.powerSequence)
    // Authored powers only lower music when the playback callback reports a voice.
    if(hasPowerVoice&&!authoredPower)duckMusic(.24)
    if(previewComboAudio){
      for(const cue of previewProjectileVoice(match.shots,match.fighters)){
        if(cue.line)esVoices.playCombo(match,cue.i,cue.line)
        else esVoices.play(match,cue.i,cue.cue)
      }
    }
    stageAudio.projectiles(match.shots,match.fighters)
    stageAudio.impact(match.impactAudioEvents,match.fighters,WORLD_WIDTH)
    const contactEvents=emitCombatImpactSounds(audio,mix?.effects,match,mix?.voice)
    for(const beat of match.powerEvents??[]){
      const overloadStage=overloadVoiceStage(beat)
      if(overloadStage&&previewComboAudio)esVoices.playOverload(match,beat.fighter,overloadStage)
      // Safety release also covers a non-damaging final beat.
      if(beat.kind==='power-end'&&beat.character==='joziel')esVoices.release(match,beat.fighter)
      if(previewComboAudio){
        const cue=comboVoiceCue(beat)
        if(cue){
          const spoken=cue.line&&esVoices.playCombo(match,beat.fighter,cue.line)
          if(!spoken&&cue.effort)esVoices.play(match,beat.fighter,'attack',{strength:cue.effort,state:cue.state})
        }
      }
      if(beat.kind==='power-start'){
        if(esVoices.release(match,beat.fighter))playChargedVoiceEffect(beat.character,beat.fighter)
        esVoices.release(match,1-beat.fighter)
        if(beat.character==='aria'&&beat.cue==='aria-braid-snap')esVoices.play(match,beat.fighter,'cross')
        stopCharge()
        stopDrumstickAudio()
        const panel=fightNotices[beat.fighter]
        panel.power.dataset.character=beat.character
        setFightNotice(panel.power,showPowerName(beat))
        panel.powerTime=1.8
        if(beat.character==='aria'&&beat.cue==='aria-braid-snap')playPowerBeat(beat)
        nextDraw=0
      }else if(beat.kind==='power-beat'&&beat.hit!==false){
        if(beat.character==='joziel'){
          if(beat.cue===(previewComboAudio?'ladder-shot-2':'ladder-shot-3'))esVoices.play(match,beat.fighter,'ladder')
          notePowerLaugh(match.powerSequence,beat)
        }
        playPowerBeat(beat,hasPowerVoice,contactEvents.includes(beat))
        nextDraw=0
      }
    }
    const closingPower=match.powerSequence
    if(closingPower&&takePowerLaugh(closingPower,match.players[closingPower.fighter],laughInterrupted))
      esVoices.play(match,closingPower.fighter,'laugh')
    if(wasActive)for(const ev of match.loreLimbEvents??[])if(ev.kind==='imbue')playPearlCue(audio,mix?.effects,ev.kind)
    if(match.wear)updateFightWear(match.wear,match,before,dt)
    hudWear.sync(match.wear,before,match.players,reduceCameraMotion.matches)
    if(wasActive){
      if(match.seconds-match.time>=2&&match.result===null&&!match.ending&&!match.powerSequence){
        for(const [i,p] of match.players.entries())
          if(p.hp>0&&p.hp<=25&&/^(idle|ready|walk|backstep)$/.test(p.state))esVoices.play(match,i,'danger')
      }
      const newBursts=(match.hitBursts??[]).filter(burst=>burst.age===0)
      if(!reduceCameraMotion.matches)for(const burst of newBursts)cueCameraImpact(camera,burst.strength*.72)
      if(newBursts.length)nextDraw=0
      for(const [index,fighter] of match.players.entries()){
        // Supers use their authored sync cues, not the charge/stance sound transitions.
        if(!match.powerSequence)updateFighterSounds(fighter,before[index],index)
        const damage=before[index].hp-fighter.hp
        if(!reduceCameraMotion.matches && damage>0){
          if(fighter.hp===0)cueCameraImpact(camera,1)
          else if(damage>=15 || match.players[1-index].combo.hits>=2)cueCameraImpact(camera,.75)
        }
      }
      if(p.block>0&&p.state.startsWith('guard-')&&p.state!==before[0].state)vibrate(.14,.24,65)
      if(p.state==='shoot'&&before[0].state!=='shoot')vibrate(.21,.38,85)
      if(p.hp<before[0].hp)vibrate(.62,.34,120)
      if(match.result!==null){
        stopCharge()
        const finishKind=match.time===0?'time':'ko'
        canvas.dataset.finishKind=finishKind
        const champion=matchChampion(match)
        const celebrant=isMatchFinished()?champion:match.result
        if(celebrant===0||celebrant===1){
          const id=match.fighters[celebrant]
          const serial=victoryWins.get(id)??0
          match.players[celebrant].victoryVariant=victoryVariant(serial)
          victoryWins.set(id,serial+1)
        }
        if(tournament.active()){
          const names=match.fighters.map(id=>fighterNames[id]),score=match.players.map(p=>p.wins)
          tournament.roundEnd({round:match.round,winner:match.result,names,score})
          if(isMatchFinished())tournament.matchEnd({winner:champion,names,score})
        }
        stopRoundAnnouncements()
      }
    }
    const complete=isMatchFinished()
    if(complete){
      endIdle+=dt
      if(endIdle>.8&&!match.esVictoryChecked&&esVoices.tail(match)<=0&&!activeAnnouncements.length){
        match.esVictoryChecked=true
        const champion=matchChampion(match)
        if(champion===0||champion===1)esVoices.play(match,champion,'victory')
      }
    }
    if(match.result!==null)counter.dataset.phase=match.players.some(p=>p.state==='victory')?'victoria':'entre-rondas'
    if(match.roundReady&&!complete&&esVoices.tail(match,'ko')<=0){
      const previousWear=match.wear
      clearSignatureVoices(match)
      contactVoice.reset()
      esVoices.stop(match)
      match=nextRound(match)
      bindFightAudio(match)
      startRound(previousWear)
    }
  }
  }
  for(const [i,actor] of match.players.entries()){
    actor.entryMouth=0
    if(countdown<=0||counter.dataset.phase!=='entrada'||esVoices.speakingCue(match,i)!=='entry')continue
    const playback=esVoices.playbackPosition(match,i)
    if(!playback)continue
    const gesture=Math.min(ROUND_GREETING_SECONDS*.77,Math.max(.04,playback.seconds))
    Object.assign(actor,roundGreetingPose(match.fighters[i],match.round,i,gesture))
    actor.entryMouth=mouthFrame(playback.key,playback.seconds)
  }
  syncDrumstickAudio(dt)
  if(!preserveInput)pressed.clear()
  for(const [i,p] of match.players.entries()){
    const hp=$('hp'+i)
    if(hp.value!==p.hp)hp.value=p.hp
    updateEnergyMeter(i,p.energy)
    const legacyWins=$('wins'+i)
    if(legacyWins)setLabel(legacyWins,'●'.repeat(p.wins)+'○'.repeat(Math.max(0,match.winsToFinish-p.wins)))
    updateRoundPips(i)
  }
  updateFightNotices()
  const recReady=countdown<=0&&canAirRecover(match,0,FLOOR)
  const crossReady=recReady?'recovery':match.result===null&&countdown<=0&&availableGuardCross(match.players[0],match.players[1],match.fighters[0])?'cross':''
  if(evadeButton.textContent!==(recReady?'Recuperar':'Esquiva'))evadeButton.textContent=recReady?'Recuperar':'Esquiva'
  if(evadeButton.getAttribute('aria-label')!==(recReady?'Recuperación aérea (R)':'Esquiva rodada o cruce en guardia'))
    evadeButton.setAttribute('aria-label',recReady?'Recuperación aérea (R)':'Esquiva rodada o cruce en guardia')
  if(evadeButton.dataset.ready!==crossReady)evadeButton.dataset.ready=crossReady
  const defensive=match.result===null&&countdown<=0?availableBreaker(match.players[0],match.players[1]):null
  if(breakerButton.dataset.ready!==(defensive??''))breakerButton.dataset.ready=defensive??''
  powerButton.hidden=!powerNames[match.fighters?.[0]]
  const readyPower=!powerButton.hidden&&match.result===null&&countdown<=0&&canStartPower(match,0)?'yes':match.players[0].energy>=POWER_COST?'energy':''
  if(powerButton.dataset.ready!==readyPower)powerButton.dataset.ready=readyPower
  const powerHint=readyPower==='yes'?'Poder listo':readyPower==='energy'?'Poder: acércate a un rival de pie':'Poder: requiere MAX, cinco cápsulas llenas'
  if(powerButton.getAttribute('aria-label')!==powerHint)powerButton.setAttribute('aria-label',powerHint)
  const loreLocalPower=match.fighters?.[0]==='lore'
  const projectileReady=loreLocalPower?match.players[0].energy>=ENERGY_PER_CAPSULE:hasFreeProjectile(match.players[0],match.shots,0)
  const fireLabel=loreLocalPower?'Refuerzo perlado':match.fighters?.[0]==='nayla'?'Lanzar baqueta':'Lanzar proyectil'
  const readiness=projectileReady?fireLabel:loreLocalPower?'Refuerzo perlado: requiere una cápsula':fireLabel+': espera a que termine el lanzamiento'
  if(fireButton.getAttribute('aria-label')!==readiness)fireButton.setAttribute('aria-label',readiness)
  if(fireButton.classList.contains('needs-charge')===projectileReady)fireButton.classList.toggle('needs-charge',!projectileReady)
  setLabel($('clock'),String(Math.ceil(match.time)))
  setLabel($('round'),'Ronda '+match.round+' / '+match.roundLimit)
  canvas.dataset.round=String(match.round)
  canvas.dataset.roundPhase=counter.dataset.phase??''
  canvas.dataset.celebrating=match.players.flatMap((p,i)=>p.state==='victory'?[match.fighters[i]+':'+(p.victoryVariant??0)]:[]).join(',')
  const finished=isMatchFinished()
  const hideResult=!finished||endIdle<VICTORY_BANNER_AT
  if(finished!==Boolean(controlHost.dataset.finished))controlHost.dataset.finished=finished?'yes':''
  if($('result').hidden!==hideResult)$('result').hidden=hideResult
  if(finished){
    const champion=matchChampion(match)
    const winner=champion==='draw'?null:(match.fighters??DEFAULT_FIGHTERS)[champion]
    setLabel($('result-title'),winner?fighterNames[winner]+' gana':'Empate')
    const [home,away]=match.players
    setLabel($('verdict'),home.wins+' · '+away.wins)
    setLabel($('next'),'Otra pelea')
  }
  if(now>=nextDraw || !shouldRun()){
    const drawBegan=performance.now()
    resizeCanvas()
    if(canvas.width&&canvas.height){
      const drawDelta=lastDraw?Math.min(.075,(now-lastDraw)/1000):dt
      renderFrame(ctx,canvas.width,canvas.height,camera,match,elapsed,drawDelta,$('effects').value,0,compact,reduceCameraMotion.matches,showFightWear?match.wear:null,stageDepth)

    }
    lastDraw=now
    drawBudgetMs=drawBudgetMs*.84+(performance.now()-drawBegan)*.16
    const targetRate=jumpCanvasRate({compact,stage3d:stageDepth.active(),reduce:reduceCameraMotion.matches,averageCost:drawBudgetMs,players:match.players})
    nextDraw=targetRate?Math.max(now,nextDraw+1000/targetRate)-1:now
  }
  if(shouldRun()){
    if(!frameRequest)frameRequest=requestAnimationFrame(loop)
  }else syncActivity()
}

const pipNodes=[ $('round-pips-0'),$('round-pips-1') ]
function updateRoundPips(fighterIndex){
  const host=pipNodes[fighterIndex]
  if(!host)return
  const limit=match.roundLimit
  if(host.childElementCount!==limit){
    host.replaceChildren(...Array.from({length:limit},()=>{
      const dot=document.createElement('span')
      dot.setAttribute('aria-hidden','true')
      return dot
    }))
  }
  const tally={win:0,loss:0,draw:0,pending:0}
  for(let index=0;index<limit;index++){
    const result=match.roundResults[index]
    tally[result===undefined?'pending':result==='draw'?'draw':result===fighterIndex?'win':'loss']++
  }
  // Fill from each portrait inward. A defeat or draw never interrupts or
  // clears a win already earned in this series.
  for(const [index,dot] of Array.from(host.children).entries()){
    const state=index<tally.win?'win':index<tally.win+tally.loss?'loss':index<limit-tally.pending?'draw':'pending'
    if(dot.dataset.state!==state)dot.dataset.state=state
  }
  const title=fighterNames[match.fighters?.[fighterIndex]]??(fighterIndex===0?'Jugador 1':'Jugador 2')
  const unplayed=isMatchFinished()?'sin jugar':'pendientes'
  const label=title+': '+tally.win+' ganadas, '+tally.loss+' perdidas, '+tally.draw+' empatadas, '+tally.pending+' '+unplayed
  if(host.getAttribute('aria-label')!==label)host.setAttribute('aria-label',label)
}
function setLabel(element,value){
  if(element.textContent!==value)element.textContent=value
}
const compact=matchMedia('(pointer:coarse)').matches
const flame=document.querySelector('.timer-flame')
let frameRequest=0
let gamepadTimer=0
let lastDraw=0
let nextDraw=0,drawBudgetMs=12
let resizeNeeded=true
function isMatchFinished(){
  return isFightFinished(match)
}
function shouldRun(){
  return !paused && !document.hidden && (!isMatchFinished() || endIdle<VICTORY_FREEZE_AT ||
    endIdle<14&&(esVoices.tail(match)>0||activeAnnouncements.length>0||!match.esVictoryChecked))
}
function resizeCanvas(){
  if(!resizeNeeded)return
  resizeNeeded=false
  const {width:bufferWidth,height:bufferHeight}=fightCanvasResolution(
    canvas.clientWidth,canvas.clientHeight,window.devicePixelRatio,compact,navigator.deviceMemory)
  if(canvas.width!==bufferWidth)canvas.width=bufferWidth
  if(canvas.height!==bufferHeight)canvas.height=bufferHeight
}
function syncApprovedAudio(){
  const setting=$('effects').value
  const owner=document.hidden?null:shouldRun()?match.arena:!$('intro').hidden||!versusMenu.hidden?'menu':null
  stageAudio.sync(LEGACY_FOLEY_ENABLED?null:owner,{weatherOn:setting!=='off',nightOn:setting==='night'})
}
function syncActivity(){
  const running=shouldRun()
  syncApprovedAudio()
  syncArenaMusic(running)
  if(running && !frameRequest){
    last=0
    lastDraw=0
    nextDraw=0
    resizeNeeded=true
    frameRequest=requestAnimationFrame(loop)
  }else if(!running){
    if(frameRequest)cancelAnimationFrame(frameRequest)
    frameRequest=0
    for(const p of match.players)p.entryMouth=0
    stopRoundAnnouncements()
    clearSignatureVoices(match)
    contactVoice.reset()
    esVoices.stop(match)
    powerVoice.stop()
    stopCharge()
    stopDrumstickAudio()
    for(const bank of fighterAudio)for(const clip of Object.values(bank))if(!clip.paused)clip.pause()
    for(const bank of [...vocalPlayers,...characterFoleyPlayers])for(const clip of bank.values())if(!clip.paused)clip.pause()
  }
  const watchPad=!running&&!document.hidden&&!inExhibition()&&controlMode.value==='gamepad'&&$('intro').hidden&&versusMenu.hidden
  if(watchPad&&!gamepadTimer)gamepadTimer=setInterval(pollGamepad,125)
  if(!watchPad&&gamepadTimer){clearInterval(gamepadTimer);gamepadTimer=0}
  const playFlame=running&&!compact&&!matchMedia('(prefers-reduced-motion:reduce)').matches
  controlHost.dataset.flame=playFlame?'motion':'still'
  if(playFlame)void flame.play().catch(()=>{controlHost.dataset.flame='still'})
  else flame.pause()
  syncRoundVoice()
  syncAmbience()
}
new ResizeObserver(()=>{resizeNeeded=true}).observe(canvas)
document.addEventListener('visibilitychange',syncActivity)
window.addEventListener('pagehide',event=>{stageAudio.sync(null);stopBridgeWood();if(!event.persisted)stageDepth.dispose()})
window.addEventListener('pageshow',syncApprovedAudio)
syncDepthChoice()
syncActivity()

tournament=mountTournament({
  canOperate:()=>liveAccess&&liveSelection,
  setGameGain:applyLiveGameGain,
  previewAudio(){primeArenaAudio();return audio},
  audioContext:()=>audio,
  prime(){
    primeArenaAudio()
    void fullscreen()
    controlHost.dataset.tournament='on'
    $('intro').hidden=true
    versusMenu.hidden=true
    paused=true
    syncMenuMusic()
    syncActivity()
  },
  beginFight(event){confirmFight(true,event)},
  pauseFight(value=true){
    paused=Boolean(value)
    clear()
    syncActivity()
  },
  finish(){
    liveSelection=false
    delete controlHost.dataset.tournament
    leaveResult(false)
  },
  getMatchNames:()=>[fighterNames[selectedFighter],fighterNames[selectedRival]],
  getRounds:()=>roundLimit,
})
$('prepare-tournament').onclick=()=>{
  if(!liveAccess)return
  openRoster(true)
}
window.addEventListener('message',event=>{
  if(window.parent===window||event.source!==window.parent||event.origin!==window.location.origin||
    event.data?.type!=='TUNKAY_LIVE_ACCESS')return
  const next=event.data.allowed===true
  $('tunkay-account').hidden=event.data.signedOut!==true
  if(liveAccess===next)return
  liveAccess=next
  $('prepare-tournament').hidden=!liveAccess
  if(!liveAccess&&liveSelection){
    liveSelection=false
    if($('tournament-options').open)$('tournament-options').close()
    if(tournament.active())tournament.stop()
    else leaveResult(false)
  }
  refreshArenaSelection()
})
if(window.parent!==window)window.parent.postMessage({type:'TUNKAY_LIVE_ACCESS_REQUEST'},window.location.origin)

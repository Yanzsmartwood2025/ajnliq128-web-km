import {drawNaylaEyes,flashMoment,flashEnvelope} from './nayla-eyes.mjs'
import {drawStowedBaquetas,drawReturningBaqueta,drawBaquetaFlourish,drawBaquetaDrumroll,loadFlyingBaqueta} from './nayla-baquetas.mjs'
import { readGamepad, rumble } from './gamepad.mjs'
import { countdownAudio } from './countdown-audio.mjs'
import { announcerClips } from './announcer.mjs'
import { createMatch, nextRound, tick, PROJECTILE_COST } from './combat.mjs'
import { createOpponent } from './opponent.mjs'
import { makeCamera, renderFrame, warmBattleArt, fighterToneFilter, previewCostume } from './scene.mjs'
const $ = id => document.getElementById(id)
const canvas=$('arena'), ctx=canvas.getContext('2d',{alpha:false}), camera=makeCamera()
const keys=new Set(), pressed=new Set()
const actions={ShiftLeft:'walk',ShiftRight:'walk',ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'down',KeyX:'attack',KeyV:'heavy-punch',KeyB:'light-kick',KeyN:'heavy-kick',KeyC:'charge',KeyZ:'fire'}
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
let match=createMatch(), paused=true, last=0, elapsed=0
let endIdle=0
let opponent=createOpponent(), audio, cues={}
const roundVoice=new Audio(countdownAudio)
roundVoice.preload='auto'
let pad=null, padIndex=null, padHeld={}, gamepadCommand=null
let liveOpponent=createOpponent()
let liveRematch=0, endEffect=0
const controlMode=$('control-mode')
const controlHost=document.querySelector('main')
const rumbleOption=$('rumble')
rumbleOption.checked=true
rumbleOption.onclick=()=>{
  rumbleOption.checked=!rumbleOption.checked
  rumbleOption.setAttribute('aria-pressed',String(rumbleOption.checked))
  rumbleOption.textContent=rumbleOption.checked?'Vibración activada':'Vibración desactivada'
}
function updateControlDisplay(){
  const mode=controlMode.value
  const active=mode==='gamepad'&&!pad?'touch':mode
  if(controlHost.dataset.control!==active)controlHost.dataset.control=active
  const status=mode==='gamepad'
    ? pad?'Mando conectado · A/✕ saltar · X/□ puño · L1 puño fuerte · R1 patada · R2 patada fuerte · Y/△ recargar · B/○ rayo · Start/Options pausa'
      :'Conecta el mando y pulsa un botón. Los controles táctiles siguen disponibles.'
    : mode==='live'?'Joziel y Black se enfrentan con IA.':''
  if($('pad-status').textContent!==status)$('pad-status').textContent=status
  $('rumble-setting').hidden=mode!=='gamepad'
}
function pollGamepad(){
  if(controlMode.value!=='gamepad')return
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
  if(controlMode.value==='gamepad'&&rumbleOption.checked)rumble(pad,strong,weak,duration)
}
let countdown=0
let displayGo=0
let voicePlaying=false
const GO_TIME=2.982
function syncRoundVoice(){
  if(paused||document.hidden||countdown<=0&&displayGo<=0){
    roundVoice.pause()
    return
  }
  void roundVoice.play().then(()=>{voicePlaying=true}).catch(()=>{voicePlaying=false})
}
document.addEventListener('visibilitychange',syncRoundVoice)
const counter=document.createElement('div')
counter.setAttribute('role','status')
counter.style.cssText='position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;color:#edf7ff;font:700 clamp(54px,14vmin,110px) Georgia;text-shadow:0 3px 24px #398bd5'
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
arenaMusic.volume=0
const musicEntry=12
let musicDuckedUntil=0
let nextMixUpdate=0
let musicSeeking=false
function updateMusicMix(){
  if(elapsed<nextMixUpdate)return
  nextMixUpdate=elapsed+.065
  const target=musicSeeking?0:countdown>0?.12:elapsed<musicDuckedUntil?.24:.48
  arenaMusic.volume+= (target-arenaMusic.volume)*.34
}
function duckMusic(seconds=.4){musicDuckedUntil=Math.max(musicDuckedUntil,elapsed+seconds)}
function cueMusic(){
  if(!Number.isFinite(arenaMusic.duration)||arenaMusic.duration<=0)return
  arenaMusic.currentTime=Math.min(musicEntry,Math.max(0,arenaMusic.duration-1))
}
arenaMusic.addEventListener('loadedmetadata',cueMusic)
arenaMusic.addEventListener('seeked',()=>{musicSeeking=false})
arenaMusic.addEventListener('ended',()=>{
  cueMusic()
  if(shouldRun())void arenaMusic.play().catch(()=>{musicRetry.hidden=false})
})
let musicArena
let musicFromBodega=false
const musicRetry=$('music-retry')
function syncArenaMusic(running){
  if(!running){
    arenaMusic.pause()
    musicRetry.hidden=true
    return
  }
  if(musicArena!==match.arena){
    musicArena=match.arena
    musicSeeking=true
    arenaMusic.volume=0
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
  if(!musicFromBodega&&musicArena&&shouldRun()){
    musicFromBodega=true
    musicSeeking=true
    arenaMusic.volume=0
    arenaMusic.src=musicOrigin+arenaMusicFiles[musicArena]
    syncArenaMusic(true)
  }else if(shouldRun())musicRetry.hidden=false
})
musicRetry.onclick=()=>syncArenaMusic(shouldRun())
const ambienceRoot=new URL('../../ambience/',soundRoot)
const rain=new Audio(new URL('door-i-rain.mp3',ambienceRoot))
rain.loop=true
rain.volume=.30
const thunder=new Audio(new URL('../sfx/thunder_distant.mp3',ambienceRoot))
thunder.volume=.38
const batCall=new Audio(new URL('door-i-bat.mp3',ambienceRoot))
batCall.volume=.24
let batBeat=0
let stormBeat=-1
function syncAmbience(){
  if(!shouldRun() || match.flatArena || $('effects').value==='off'){
    rain.pause()
    thunder.pause()
    batCall.pause()
  } else if(rain.paused) void rain.play().catch(()=>{})
}
document.addEventListener('visibilitychange',syncAmbience)
$('effects').addEventListener('change',syncAmbience)
const fighterAudio=Array.from({length:2},()=>{
  const makeClip=name=>{
    const clip=new Audio()
    clip.preload='none'
    clip.src=name.startsWith('./')?name:soundRoot+name
    return clip
  }
  const bank=Object.fromEntries(Object.entries({
    attack:'attack_voice.mp3',hit:'melee_impact.ogg',hurt:'hurt.mp3',jump:'jump.mp3',
    steps:'pasos-joziel.mp3',charge:'./audio/charge-bed.mp3',impact:'fireball_impact.mp3',
    fire:'fireball_cast.mp3',startCharge:'./audio/charge-voice-held.mp3',release:'./audio/charge-voice-release.mp3'
  }).map(([key,name])=>[key,makeClip(name)]))
  bank.charge.loop=true
  return bank
})
const chargePlaying=[false,false]
const chargeSources=[null,null]
const chargeTokens=[0,0]
let chargeBuffers
let mix
const voiceClips=new Set(['startCharge','release','hurt','attack'])
function createFightMix(context){
  const voice=context.createGain()
  const effects=context.createGain()
  const limiter=context.createDynamicsCompressor()
  limiter.threshold.value=-8
  limiter.knee.value=14
  limiter.ratio.value=5
  voice.connect(limiter)
  effects.connect(limiter)
  limiter.connect(context.destination)
  return {voice,effects}
}
function loadChargeBuffers(){
  if(!audio)return
  chargeBuffers ??= Promise.all(['charge-voice-held.mp3','charge-bed.mp3'].map(name=>
    fetch('./audio/'+name).then(response=>{
      if(!response.ok)throw Error('Charge audio unavailable')
      return response.arrayBuffer()
    }).then(bytes=>audio.decodeAudioData(bytes))
  )).catch(()=>null)
}
function startCharge(index){
  chargePlaying[index]=true
  duckMusic(.6)
  const token=++chargeTokens[index]
  const load=chargeBuffers??Promise.resolve(null)
  void load.then(buffers=>{
    if(chargeTokens[index]!==token||!chargePlaying[index]||!shouldRun())return
    if(!buffers || !audio || audio.state!=='running'){
      fighterAudio[index].startCharge.loop=true
      sound('startCharge',.5,index)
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
  const clip=fighterAudio[index][name]
  if(voiceClips.has(name))duckMusic(name==='startCharge'?.6:.35)
  clip.volume=Math.min(1,volume*(voiceClips.has(name)?1.34:1.12))
  clip.currentTime=0
  void clip.play().catch(()=>{})
}
function updateFighterSounds(fighter,before,index,projectileImpact){
  const changed=fighter.state!==before.state
  if(fighter.state==='charge'){
    if(!chargePlaying[index])startCharge(index)
  }else if(before.state==='charge'||chargePlaying[index]){
    stopCharge(index)
    if(fighter.state==='charge-release'&&before.frame>=.22)sound('release',.4,index)
  }
  if(changed){
    if(fighter.state==='jump'||fighter.state==='double-jump')sound('jump',.45,index)
    if(fighter.state==='shoot')sound('fire',.45,index)
    if(fighter.state==='melee'||fighter.state.startsWith('melee-')||fighter.state==='slide')sound('attack',.45,index)
  }
  if((fighter.state==='run'||fighter.state==='walk'||fighter.state==='backstep')&&Math.floor(fighter.frame*5)!==Math.floor(before.frame*5))sound('steps',.22,index)
  if(fighter.hp<before.hp){
    sound('hurt',.54,index)
    if(!projectileImpact)sound('hit',.5,index)
  }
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
    await screen.orientation?.lock?.('landscape')
  } catch { /* The layout still works when browser controls stay visible. */ }
}
async function announce(first, second) {
  const a=await cues[first]?.catch(()=>null)
  const b=second ? await cues[second]?.catch(()=>null) : null
  if (!audio || !a) return
  duckMusic(a.duration)
  let when=audio.currentTime
  for(const clip of [a,b].filter(Boolean)){
    const source=audio.createBufferSource()
    source.buffer=clip;source.connect(mix?.voice??audio.destination);source.start(when)
    when+=clip.duration+.14
  }
}
const fighterNames={joziel:'Joziel',black:'Black',aria:'Aria',nayla:'Nayla',lore:'Lore'}
const fighterPortrait=id=>id==='aria'?'./brand/aria-digital-portrait.webp':
  './brand/'+(id==='black'?'joziel':id)+'-portrait.webp'
const fighterLogo=id=>id==='black'?null:'./brand/'+id+'.webp'
let selectedFighter='joziel'
const selectedCostumes={}
const defaultTone=fighter=>fighter==='black'?100:0
const selectedTone=fighter=>selectedCostumes[fighter]??defaultTone(fighter)
const rivalFighter=()=>selectedFighter==='joziel'?'black':'joziel'
function prepareFight(){
  const fight=createMatch(Number($('duration').value),selectedArena.value)
  fight.fighters=[selectedFighter,rivalFighter()]
  fight.costumes=[selectedTone(selectedFighter),defaultTone(rivalFighter())]
  return fight
}
function updateFighterHud(){
  for(const [i,side] of ['left','right'].entries()){
    const id=(match.fighters??['joziel','black'])[i]
    const portrait=$('hud-'+side+'-portrait')
    const source=fighterPortrait(id)
    if(portrait.getAttribute('src')!==source)portrait.src=source
    portrait.classList.toggle('black-portrait',id==='black')
    portrait.classList.toggle('aria-hud-portrait',id==='aria')
    const logo=$('hud-'+side+'-logo')
    const logoSource=fighterLogo(id)
    logo.hidden=!logoSource
    if(logoSource){
      if(logo.getAttribute('src')!==logoSource)logo.src=logoSource
      logo.alt=fighterNames[id]
    }
    $('hud-'+side+'-black').hidden=id!=='black'
    $('hp'+i).setAttribute('aria-label','Vida de '+fighterNames[id])
    $('energy'+i).setAttribute('aria-label','Energía de '+fighterNames[id])
  }
}
const versusMenu=$('versus-menu')
const stages=[...$('stage-grid').querySelectorAll('[data-stage]')]
const menuMusic=new Audio()
menuMusic.preload='none'
menuMusic.loop=true
menuMusic.volume=.32
let menuAudio
function syncMenuMusic(){
  if(versusMenu.hidden||document.hidden){
    menuMusic.pause()
    return
  }
  if(!menuMusic.getAttribute('src'))menuMusic.src='./music/cloud.mp3'
  void menuMusic.play().catch(()=>{})
}
document.addEventListener('visibilitychange',syncMenuMusic)
function menuTick(confirm=false){
  try {
    menuAudio??=new (window.AudioContext||window.webkitAudioContext)()
    if(menuAudio.state==='suspended')void menuAudio.resume().catch(()=>{})
    const now=menuAudio.currentTime
    const oscillator=menuAudio.createOscillator()
    const envelope=menuAudio.createGain()
    oscillator.type='triangle'
    oscillator.frequency.setValueAtTime(confirm?510:370,now)
    oscillator.frequency.exponentialRampToValueAtTime(confirm?760:115,now+.055)
    envelope.gain.setValueAtTime(.085,now)
    envelope.gain.exponentialRampToValueAtTime(.001,now+.085)
    oscillator.connect(envelope).connect(menuAudio.destination)
    oscillator.start(now)
    oscillator.stop(now+.09)
  } catch { /* Selection remains available without audio. */ }
}
versusMenu.addEventListener('click',event=>{
  const button=event.target.closest('button')
  if(button&&!button.disabled)menuTick(button.matches('#choose-stage,#confirm-versus,[data-stage]'))
},true)
function showFighterPortrait(side,id){
  const portrait=$('select-'+side+'-portrait')
  const label=$('select-'+side+'-name')
  const logo=$('select-'+side+'-logo')
  const source=fighterLogo(id)
  portrait.src=fighterPortrait(id)
  portrait.dataset.fighter=id
  logo.dataset.fighter=id
  portrait.style.removeProperty('filter')
  portrait.classList.toggle('aria-preview-portrait',['aria','nayla','lore'].includes(id))
  portrait.classList.toggle('black-portrait',id==='black')
  label.textContent=fighterNames[id]
  label.hidden=Boolean(source)
  logo.hidden=!source
  if(source){
    logo.src=source
    logo.alt=fighterNames[id]
  }
}
const toneSlider=$('costume-tone')
function previewTone(){
  const tone=Number(toneSlider.value)
  $('costume-name').textContent=tone+' %'
  toneSlider.style.setProperty('--tone-level',tone+'%')
  const portrait=$('select-left-portrait')
  portrait.style.filter=selectedFighter==='black'&&tone===100?'':fighterToneFilter(tone)
  void previewCostume($('costume-preview'),selectedFighter,tone)
}
toneSlider.oninput=()=>{
  selectedCostumes[selectedFighter]=Number(toneSlider.value)
  previewTone()
}
toneSlider.onchange=()=>menuTick()
function showCostumes(){
  toneSlider.value=selectedTone(selectedFighter)
  previewTone()
}
const naylaPreview=$('nayla-preview')
const naylaCanvas=$('nayla-motion')
const naylaContext=naylaCanvas.getContext('2d')
const naylaMove=$('nayla-move')
const naylaImages=new Map()
const naylaFrameMs={idle:220,run:82,'short-hop':85,jab:78,'heavy-punch':120,'light-kick':90,'heavy-kick':135}
let naylaFrame
let naylaRequest=0
let naylaLeft=false

const naylaFlashPanel=$('nayla-flash-panel')
const naylaRivalPortrait=$('select-right-portrait')
const reducedNaylaMotion=matchMedia('(prefers-reduced-motion: reduce)')

function clearNaylaFlash(){
  naylaFlashPanel.style.opacity='0'
  naylaRivalPortrait.classList.remove('nayla-flash-hit')
  $('nayla-rival-state').hidden=true
}

function stopNaylaPreview(){
  clearNaylaFlash()
  naylaRequest++
  cancelAnimationFrame(naylaFrame)
  naylaPreview.hidden=true
  $('select-left-portrait').hidden=false
}

async function playNaylaPreview(){
  const request=++naylaRequest
  cancelAnimationFrame(naylaFrame)
  clearNaylaFlash()
  const move=naylaMove.value
  const eyeFlash=move==='eye-flash'
  const charging=move==='energy-charge'||eyeFlash
  const sheet=eyeFlash?'energy-charge':move
  if(move==='drumstick-throw'||move==='stick-trick'||move==='drumroll')void loadFlyingBaqueta().catch(()=>{})
  if(!naylaImages.has(sheet)){
    const image=new Image()
    image.src='./sprites/nayla-preview/'+sheet+'.webp'
    naylaImages.set(sheet,image)
  }
  const image=naylaImages.get(sheet)
  try{await image.decode()}catch{
    if(request===naylaRequest){
      stopNaylaPreview()
      $('roster-status').textContent='No se pudo cargar la animación de Nayla.'
    }
    return
  }
  if(request!==naylaRequest)return
  const start=performance.now()
  const frameMs=naylaFrameMs[move]??110
  const throwsBaqueta=move==='drumstick-throw'
  const flourishesBaqueta=move==='stick-trick'
  const rollsBaquetas=move==='drumroll'
  const duration=throwsBaqueta?1100:flourishesBaqueta?1200:rollsBaquetas?1320:eyeFlash?1740:charging?1280:frameMs*4
  let flashTriggered=false
  const draw=now=>{
    const elapsed=Math.max(0,now-start)
    const frame=throwsBaqueta
      ? elapsed<120?0:elapsed<240?1:elapsed<990?2:0
      : rollsBaquetas?elapsed<130?0:elapsed<220?1:elapsed<850?2:3
      : charging?Math.min(3,Math.floor(elapsed/180))
      : Math.min(3,Math.floor(elapsed/(flourishesBaqueta?255:frameMs)))
    naylaContext.clearRect(0,0,192,192)
    naylaContext.drawImage(image,frame*192,naylaLeft?192:0,192,192,0,0,192,192)
    if(throwsBaqueta)drawReturningBaqueta(naylaContext,elapsed,naylaLeft)
    else if(flourishesBaqueta)drawBaquetaFlourish(naylaContext,elapsed,naylaLeft)
    else if(rollsBaquetas&&frame>0)drawBaquetaDrumroll(naylaContext,elapsed,naylaLeft)
    else drawStowedBaquetas(naylaContext,move,frame,naylaLeft)
    if(charging)drawNaylaEyes(naylaContext,frame,naylaLeft,elapsed,eyeFlash&&!reducedNaylaMotion.matches)
    if(eyeFlash&&elapsed>=flashMoment&&!flashTriggered){
      flashTriggered=true
      naylaRivalPortrait.classList.add('nayla-flash-hit')
      $('nayla-rival-state').hidden=false
    }
    if(eyeFlash&&!reducedNaylaMotion.matches)naylaFlashPanel.style.opacity=String(.42*flashEnvelope(elapsed))
    if(elapsed<duration)naylaFrame=requestAnimationFrame(draw)
    else clearNaylaFlash()
  }
  naylaFrame=requestAnimationFrame(draw)
}
naylaMove.onchange=playNaylaPreview
$('nayla-replay').onclick=playNaylaPreview
$('nayla-direction').onclick=()=>{
  naylaLeft=!naylaLeft
  $('nayla-direction').textContent=naylaLeft?'Mirando a la izquierda':'Mirando a la derecha'
  void playNaylaPreview()
}

function showVersus(step){
  stopNaylaPreview()
  const isFighter=step==='fighters'
  const isStage=step==='stages'
  versusMenu.dataset.step=step
  $('fighter-grid').hidden=!isFighter
  $('stage-grid').hidden=!isStage
  $('costume-picker').hidden=false
  $('choose-stage').hidden=!isFighter
  $('confirm-versus').hidden=step!=='ready'
  $('select-heading').textContent=isFighter?'Elige tu luchador':isStage?'¿En qué arena?':'VS'
  $('roster-status').hidden=true
  for(const card of $('fighter-grid').querySelectorAll('[data-fighter],[data-preview-fighter]')){
    card.setAttribute('aria-pressed',String(card.dataset.fighter===selectedFighter))
  }
  showFighterPortrait('left',selectedFighter)
  showFighterPortrait('right',rivalFighter())
  showCostumes()
  const stage=stages.find(b=>b.dataset.stage===selectedArena.value)
  if(stage)versusMenu.style.setProperty('--versus-stage','url("'+stage.dataset.backdrop+'")')
  const active=isFighter?$('fighter-grid').querySelector('[data-fighter="'+selectedFighter+'"]'):
    isStage?stage:$('confirm-versus')
  active?.focus()
}
$('play').onclick=()=>{
  void fullscreen()
  $('intro').hidden=true
  versusMenu.hidden=false
  showVersus('fighters')
  menuTick(true)
  syncMenuMusic()
}
$('choose-stage').onclick=()=>showVersus('stages')
for(const button of $('fighter-grid').querySelectorAll('[data-fighter]')){
  button.onclick=()=>{
    selectedFighter=button.dataset.fighter
    if(selectedFighter==='aria')selectedArena.querySelector('[data-value="cloud"]').click()
    showVersus('fighters')
  }
}
for(const button of $('fighter-grid').querySelectorAll('[data-preview-fighter]')){
  button.onclick=()=>{
    const id=button.dataset.previewFighter
    $('fighter-grid').querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false')
    button.setAttribute('aria-pressed','true')
    stopNaylaPreview()
    showFighterPortrait('left',id)
    if(id==='nayla'){
      naylaPreview.hidden=false
      $('select-left-portrait').hidden=true
      void playNaylaPreview()
    }
    $('costume-picker').hidden=true
    $('choose-stage').hidden=true
    const status=$('roster-status')
    status.textContent=id==='nayla'?'Nayla · Vista previa de movimientos':fighterNames[id]+' · En preparación'
    status.hidden=false
  }
}
for(const button of stages){
  button.onpointerenter=()=>versusMenu.style.setProperty('--versus-stage','url("'+button.dataset.backdrop+'")')
  button.onfocus=button.onpointerenter
  button.onclick=()=>{
    selectedArena.querySelector('[data-value="'+button.dataset.stage+'"]').click()
    showVersus('ready')
  }
}
$('versus-back').onclick=()=>{
  if(versusMenu.dataset.step==='ready')showVersus('stages')
  else if(versusMenu.dataset.step==='stages')showVersus('fighters')
  else {
    stopNaylaPreview()
    versusMenu.hidden=true
    syncMenuMusic()
    $('intro').hidden=false
    $('play').focus()
  }
}
function startRound() {
  updateFighterHud()
  opponent=createOpponent()
  liveOpponent=createOpponent()
  liveRematch=0
  endEffect=0
  endIdle=0
  warmBattleArt(match.arena)
  document.querySelector('main').dataset.arena=match.arena
  clear()
  countdown=GO_TIME
  displayGo=0
  voicePlaying=false
  roundVoice.currentTime=0
  counter.textContent='1'
  syncRoundVoice()
  syncActivity()
}
$('full').onclick=fullscreen
$('confirm-versus').onclick=()=>{
  try {
    audio=menuAudio??new (window.AudioContext || window.webkitAudioContext)()
    mix=createFightMix(audio)
    void audio.resume().catch(()=>{})
    loadChargeBuffers()
    cues=Object.fromEntries(['ko','time'].map(id=>[id,
      fetch(announcerClips[id]).then(r=>r.arrayBuffer()).then(bytes=>audio.decodeAudioData(bytes)).catch(()=>null)]))
  } catch { /* Audio failure must not block play. */ }
  match=prepareFight()
  $('intro').hidden=true
  versusMenu.hidden=true
  syncMenuMusic()
  menuMusic.currentTime=0
  paused=false
  startRound()
  void fullscreen()
}
const fireButton=document.querySelector('[data-action="fire"]')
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
  fighterAudio[index].startCharge.pause()
  fighterAudio[index].charge.pause()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCharge()})
function clear(){keys.clear();pressed.clear();resetStick();stopCharge()}
function input(action,on){if(on){if(!keys.has(action))pressed.add(action);keys.add(action)}else keys.delete(action)}
addEventListener('keydown',e=>{if(actions[e.code] && !e.target.matches('button,select,input')){e.preventDefault();input(actions[e.code],true)}})
addEventListener('keyup',e=>input(actions[e.code],false))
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
$('options').onclose=()=>{paused=!$('intro').hidden||!versusMenu.hidden;clear();syncActivity()}
$('next').onclick=()=>{match=nextRound(match);startRound()}
$('restart').onclick=()=>{match=prepareFight();startRound();$('options').close()}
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
  match=prepareFight()
  startRound()
})
$('duration').onchange=()=>{match.seconds=Number($('duration').value)}
function loop(now){
  frameRequest=0
  if(!shouldRun())return
  const dt=Math.min(.034,(now-(last||now))/1000);last=now
  pollGamepad()
  if(!paused&&!document.hidden){
    elapsed+=dt
    updateMusicMix()
    const beat=Math.floor((elapsed+1.15)/12)
    if(beat>stormBeat&&elapsed>10&&!match.flatArena&&$('effects').value!=='off'){
      thunder.currentTime=0
      void thunder.play().catch(()=>{})
    }
    stormBeat=beat
    const currentBatBeat=Math.floor((elapsed+4)/17)
    if(currentBatBeat>batBeat&&!match.flatArena&&$('effects').value!=='off'){
      batCall.currentTime=0
      void batCall.play().catch(()=>{})
    }
    batBeat=currentBatBeat
    if(countdown>0){
      const position=voicePlaying&&!roundVoice.ended ? roundVoice.currentTime : GO_TIME-countdown+dt
      countdown=Math.max(0,GO_TIME-position)
      counter.textContent=position>=GO_TIME?'GO':position>=1.90?'3':position>=1.10?'2':'1'
      match.players.forEach((p,i)=>{
        if(!['aria','joziel'].includes(match.fighters?.[i]))return
        p.state=countdown===0?'idle':countdown>.52?'intro':'ready'
        p.frame=countdown===0?0:countdown>.52?position:.52-countdown
      })
      if(countdown===0)displayGo=.65
    }else{
    if(displayGo>0){
      displayGo=Math.max(0,displayGo-dt)
      if(displayGo===0)counter.textContent=''
    }
    const [p,rival]=match.players
    const wasActive=match.result===null
    const before=match.players.map(({state,frame,hp})=>({state,frame,hp}))
    const impacts=match.impacts
    const specialStrike=['heavy-punch','light-kick','heavy-kick'].find(action=>pressed.has(action))
    const human={
      move:stickX || (Number(keys.has('right')||pressed.has('right'))-Number(keys.has('left')||pressed.has('left')))*(keys.has('walk')?.55:1),
      down:stickDown||keys.has('down'),jump:pressed.has('jump'),shortHop:pressed.has('short-hop'),attack:pressed.has('attack')||Boolean(specialStrike),strike:specialStrike,charge:keys.has('charge'),fire:pressed.has('fire')
    }
    const selected=controlMode.value==='live'?liveOpponent(rival,p,dt,match.shots,0):gamepadCommand??human
    tick(match,[selected,opponent(p,rival,dt,match.shots,1)],dt)
    if(wasActive){
      const projectileImpact=match.impacts>impacts
      for(const [index,fighter] of match.players.entries()){
        updateFighterSounds(fighter,before[index],index,projectileImpact)
      }
      if(projectileImpact)sound('impact',.5)
      if(p.block>0&&p.state.startsWith('guard-')&&p.state!==before[0].state)vibrate(.14,.24,65)
      if(p.state==='shoot'&&before[0].state!=='shoot')vibrate(.21,.38,85)
      if(p.hp<before[0].hp)vibrate(.62,.34,120)
      if(match.result!==null){stopCharge();void announce(match.time===0?'time':'ko')}
    }
    if(isMatchFinished()){
      endIdle+=dt
      if(match.arena==='cloud')endEffect=Math.min(1,endEffect+dt/1.2)
    }
    if(controlMode.value==='live'&&match.result!==null&&match.players.some(p=>p.wins>=2))liveRematch+=dt
    else liveRematch=0
    if(match.roundReady||liveRematch>=3.2){
      match=nextRound(match)
      startRound()
    }
  }
  }
  pressed.clear()
  for(const [i,p] of match.players.entries()){
    const hp=$('hp'+i),energy=$('energy'+i)
    if(hp.value!==p.hp)hp.value=p.hp
    if(energy.value!==p.energy)energy.value=p.energy
    setLabel($('wins'+i),'●'.repeat(p.wins)+'○'.repeat(2-p.wins))
  }
  const projectileReady=match.players[0].energy>=PROJECTILE_COST
  const readiness=projectileReady?'Lanzar proyectil':'Lanzar proyectil: mantén Recargar para recuperar energía'
  if(fireButton.getAttribute('aria-label')!==readiness)fireButton.setAttribute('aria-label',readiness)
  if(fireButton.classList.contains('needs-charge')===projectileReady)fireButton.classList.toggle('needs-charge',!projectileReady)
  setLabel($('clock'),String(Math.ceil(match.time)))
  setLabel($('round'),'Ronda '+match.round)
  const finished=isMatchFinished()
  const hideResult=!finished || match.arena==='cloud' && endEffect<1
  if($('result').hidden!==hideResult)$('result').hidden=hideResult
  if(finished){
    setLabel($('verdict'),match.result==='draw'?'Empate':fighterNames[(match.fighters??['joziel','black'])[match.result]]+' gana')
    setLabel($('next'),'Otra pelea')
  }
  if(now>=nextDraw || !shouldRun()){
    resizeCanvas()
    if(canvas.width&&canvas.height){
      const drawDelta=lastDraw?Math.min(.075,(now-lastDraw)/1000):dt
      renderFrame(ctx,canvas.width,canvas.height,camera,match,elapsed,drawDelta,$('effects').value,endEffect,compact)
    }
    lastDraw=now
    nextDraw=compact?Math.max(now,nextDraw+1000/30)-1:now
  }
  if(shouldRun()){
    if(!frameRequest)frameRequest=requestAnimationFrame(loop)
  }else syncActivity()
}

function setLabel(element,value){
  if(element.textContent!==value)element.textContent=value
}
const compact=matchMedia('(pointer:coarse)').matches
const flame=document.querySelector('.timer-flame')
let frameRequest=0
let gamepadTimer=0
let lastDraw=0
let nextDraw=0
let resizeNeeded=true
function isMatchFinished(){
  return match.result!==null && match.players.some(p=>p.wins>=2)
}
function shouldRun(){
  return !paused && !document.hidden && (controlMode.value==='live' || !isMatchFinished() || endIdle<1.6)
}
function resizeCanvas(){
  if(!resizeNeeded)return
  resizeNeeded=false
  const width=canvas.clientWidth,height=canvas.clientHeight
  const density=compact?Math.min(.86,1100/Math.max(width,1),640/Math.max(height,1)):1
  const bufferWidth=Math.max(1,Math.round(width*density))
  const bufferHeight=Math.max(1,Math.round(height*density))
  if(canvas.width!==bufferWidth)canvas.width=bufferWidth
  if(canvas.height!==bufferHeight)canvas.height=bufferHeight
}
function syncActivity(){
  const running=shouldRun()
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
    stopCharge()
    for(const bank of fighterAudio)for(const clip of Object.values(bank))if(!clip.paused)clip.pause()
  }
  const watchPad=!running&&!document.hidden&&controlMode.value==='gamepad'&&$('intro').hidden&&versusMenu.hidden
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
syncActivity()

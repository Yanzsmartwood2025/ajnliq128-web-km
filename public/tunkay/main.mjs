import { readGamepad, rumble } from './gamepad.mjs'
import { countdownAudio } from './countdown-audio.mjs'
import { announcerClips } from './announcer.mjs'
import { createMatch, nextRound, tick, PROJECTILE_COST } from './combat.mjs'
import { createOpponent } from './opponent.mjs'
import { makeCamera, renderFrame } from './scene.mjs'
const $ = id => document.getElementById(id)
const canvas=$('arena'), ctx=canvas.getContext('2d',{alpha:false}), camera=makeCamera()
const keys=new Set(), pressed=new Set()
const actions={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'down',KeyX:'attack',KeyC:'charge',KeyZ:'fire'}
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
    ? pad?'Mando conectado · A/✕ saltar · X/□ golpear · Y/△ recargar · B/○ rayo · Start/Options pausa'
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
  if(sample.pause&&$('intro').hidden){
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
  if(paused || document.hidden || match.flatArena || $('effects').value==='off'){
    rain.pause()
    thunder.pause()
    batCall.pause()
  } else if(rain.paused) void rain.play().catch(()=>{})
}
document.addEventListener('visibilitychange',syncAmbience)
$('effects').addEventListener('change',syncAmbience)
const fighterAudio=Array.from({length:2},()=>{
  const bank=Object.fromEntries(Object.entries({
    attack:'attack_voice.mp3',hit:'melee_impact.ogg',hurt:'hurt.mp3',jump:'jump.mp3',
    steps:'pasos-joziel.mp3',charge:'charge.mp3',impact:'fireball_impact.mp3',
    fire:'fireball_cast.mp3',startCharge:'charge-voice-held.ogg',release:'charge-voice-release.ogg'
  }).map(([key,name])=>[key,new Audio(soundRoot+name)]))
  bank.charge.loop=true
  return bank
})
const chargePlaying=[false,false]
function sound(name, volume=.45, index=0) {
  const clip=fighterAudio[index][name]
  clip.volume=volume
  clip.currentTime=0
  void clip.play().catch(()=>{})
}
function updateFighterSounds(fighter,before,index,projectileImpact){
  const changed=fighter.state!==before.state
  if(fighter.state==='charge'){
    if(!chargePlaying[index]){
      chargePlaying[index]=true
      sound('startCharge',.5,index)
      sound('charge',.25,index)
    }
    const voice=fighterAudio[index].startCharge
    if(voice.currentTime>=2.0106875)voice.currentTime=1.56
  }else if(before.state==='charge'||chargePlaying[index]){
    stopCharge(index)
    if(fighter.state==='charge-release'&&before.frame>=.22)sound('release',.4,index)
  }
  if(changed){
    if(fighter.state==='jump'||fighter.state==='double-jump')sound('jump',.45,index)
    if(fighter.state==='shoot')sound('fire',.45,index)
    if(fighter.state==='melee'||fighter.state==='slide')sound('attack',.45,index)
  }
  if(fighter.state==='run'&&Math.floor(fighter.frame*5)!==Math.floor(before.frame*5))sound('steps',.22,index)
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
  let when=audio.currentTime
  for(const clip of [a,b].filter(Boolean)){
    const source=audio.createBufferSource()
    source.buffer=clip;source.connect(audio.destination);source.start(when)
    when+=clip.duration+.14
  }
}
const fighterNames={joziel:'Joziel',black:'Black'}
let selectedFighter='joziel'
const rivalFighter=()=>selectedFighter==='joziel'?'black':'joziel'
function prepareFight(){
  const fight=createMatch(Number($('duration').value),selectedArena.value)
  fight.fighters=[selectedFighter,rivalFighter()]
  return fight
}
function updateFighterHud(){
  for(const [i,side] of ['left','right'].entries()){
    const id=(match.fighters??['joziel','black'])[i]
    $('hud-'+side+'-portrait').classList.toggle('black-portrait',id==='black')
    $('hud-'+side+'-logo').hidden=id!=='joziel'
    $('hud-'+side+'-black').hidden=id!=='black'
    $('hp'+i).setAttribute('aria-label','Vida de '+fighterNames[id])
    $('energy'+i).setAttribute('aria-label','Energía de '+fighterNames[id])
  }
}
const versusMenu=$('versus-menu')
const stages=[...$('stage-grid').querySelectorAll('[data-stage]')]
function showVersus(step){
  const isFighter=step==='fighters'
  const isStage=step==='stages'
  versusMenu.dataset.step=step
  $('fighter-grid').hidden=!isFighter
  $('stage-grid').hidden=!isStage
  $('confirm-versus').hidden=step!=='ready'
  $('select-heading').textContent=isFighter?'Elige tu luchador':isStage?'¿En qué arena?':'VS'
  $('select-left-name').textContent=fighterNames[selectedFighter]
  $('select-right-name').textContent=fighterNames[rivalFighter()]
  $('select-left-portrait').classList.toggle('black-portrait',selectedFighter==='black')
  $('select-right-portrait').classList.toggle('black-portrait',rivalFighter()==='black')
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
}
for(const button of $('fighter-grid').querySelectorAll('[data-fighter]')){
  button.onclick=()=>{
    selectedFighter=button.dataset.fighter
    showVersus('stages')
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
    versusMenu.hidden=true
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
  document.querySelector('main').dataset.arena=match.arena
  clear()
  countdown=GO_TIME
  displayGo=0
  voicePlaying=false
  roundVoice.currentTime=0
  counter.textContent='1'
  syncRoundVoice()
  syncAmbience()
}
$('full').onclick=fullscreen
$('confirm-versus').onclick=()=>{
  void fullscreen()
  try {
    audio=new (window.AudioContext || window.webkitAudioContext)()
    void audio.resume().catch(()=>{})
    cues=Object.fromEntries(['round','one','two','three','fight','ko','time'].map(id=>[id,
      fetch(announcerClips[id]).then(r=>r.arrayBuffer()).then(bytes=>audio.decodeAudioData(bytes)).catch(()=>null)]))
  } catch { /* Audio failure must not block play. */ }
  match=prepareFight()
  $('intro').hidden=true
  $('versus-menu').hidden=true
  paused=false
  startRound()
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
  if(dy<-.55&&!stickUp)pressed.add('jump')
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
  syncRoundVoice()
  syncAmbience()
  $('close-options').textContent=inMenu?'Volver':'Reanudar'
  $('restart').hidden=inMenu
  $('options').showModal()
}
$('menu-options').onclick=showOptions
$('settings').onclick=showOptions
$('options').onclose=()=>{paused=!$('intro').hidden||!versusMenu.hidden;clear();syncRoundVoice();syncAmbience()}
$('next').onclick=()=>{match=nextRound(match);startRound()}
$('restart').onclick=()=>{match=prepareFight();startRound();$('options').close()}
controlMode.onchange=()=>{
  clear()
  pad=null
  padIndex=null
  padHeld={}
  gamepadCommand=null
  updateControlDisplay()
}
updateControlDisplay()
selectedArena.addEventListener('change',()=>{
  if(!$('intro').hidden||!versusMenu.hidden)return
  match=prepareFight()
  startRound()
})
$('duration').onchange=()=>{match.seconds=Number($('duration').value)}
function loop(now){
  const dt=Math.min(.034,(now-(last||now))/1000);last=now
  pollGamepad()
  if(canvas.width!==canvas.clientWidth||canvas.height!==canvas.clientHeight){
    canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight
  }
  if(!paused&&!document.hidden){
    elapsed+=dt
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
    const human={
      move:stickX || Number(keys.has('right')||pressed.has('right'))-Number(keys.has('left')||pressed.has('left')),
      down:stickDown||keys.has('down'),jump:pressed.has('jump'),attack:pressed.has('attack'),charge:keys.has('charge'),fire:pressed.has('fire')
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
    if(match.arena==='cloud'&&match.result!==null&&match.players.some(p=>p.wins>=2))endEffect=Math.min(1,endEffect+dt/1.2)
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
    $('hp'+i).value=p.hp
    $('energy'+i).value=p.energy
    $('wins'+i).textContent='●'.repeat(p.wins)+'○'.repeat(2-p.wins)
  }
  const projectileReady=match.players[0].energy>=PROJECTILE_COST
  const readiness=projectileReady?'Lanzar proyectil':'Lanzar proyectil: mantén Recargar para recuperar energía'
  if(fireButton.getAttribute('aria-label')!==readiness)fireButton.setAttribute('aria-label',readiness)
  fireButton.classList.toggle('needs-charge',!projectileReady)
  $('clock').textContent=Math.ceil(match.time)
  $('round').textContent='Ronda '+match.round
  const finished=match.result!==null&&match.players.some(p=>p.wins>=2)
  $('result').hidden=!finished || match.arena==='cloud' && endEffect<1
  if(finished){
    $('verdict').textContent=match.result==='draw'?'Empate':fighterNames[(match.fighters??['joziel','black'])[match.result]]+' gana'
    $('next').textContent='Otra pelea'
  }
  if(canvas.width&&canvas.height) renderFrame(ctx,canvas.width,canvas.height,camera,match,elapsed,dt,$('effects').value,endEffect)
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

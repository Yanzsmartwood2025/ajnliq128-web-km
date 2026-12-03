import { announcerClips } from './announcer.mjs'
import { createMatch, nextRound, tick } from './combat.mjs'
import { createOpponent } from './opponent.mjs'
import { makeCamera, renderFrame } from './scene.mjs'
const $ = id => document.getElementById(id)
const canvas=$('arena'), ctx=canvas.getContext('2d',{alpha:false}), camera=makeCamera()
const keys=new Set(), pressed=new Set()
const actions={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'down',KeyX:'attack',KeyC:'charge',KeyZ:'fire'}
let match=createMatch(), paused=true, last=0, elapsed=0
let opponent=createOpponent(), audio, cues={}
const soundRoot='https://lumen-fall-official.vercel.app/Lumenfall-juego/assets/audio/characters/joziel/'
const effects = Object.fromEntries(Object.entries({
  attack:'attack_voice.mp3', hit:'melee_impact.ogg', jump:'jump.mp3',
  fire:'fireball_cast.mp3', startCharge:'charge-voice-held.ogg', release:'charge-voice-release.ogg',
}).map(([key,name])=>[key,new Audio(soundRoot+name)]))
effects.startCharge.loop=true
function sound(name, volume=.45) {
  const clip=effects[name]
  clip.volume=volume
  clip.currentTime=0
  void clip.play().catch(()=>{})
}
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
function startRound() {
  opponent=createOpponent()
  clear()
  void announce(['one','two','three'][match.round-1] || 'round','fight')
}
$('full').onclick=fullscreen
$('play').onclick=()=>{
  void fullscreen()
  try {
    audio=new (window.AudioContext || window.webkitAudioContext)()
    void audio.resume().catch(()=>{})
    cues=Object.fromEntries(['round','one','two','three','fight','ko','time'].map(id=>[id,
      fetch(announcerClips[id]).then(r=>r.arrayBuffer()).then(bytes=>audio.decodeAudioData(bytes)).catch(()=>null)]))
  } catch { /* Audio failure must not block play. */ }
  $('intro').hidden=true
  paused=false
  startRound()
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
  if(dy<-.55&&!stickUp)pressed.add('jump')
  stickUp=dy<-.55
  stickDown=dy>.44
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
function clear(){keys.clear();pressed.clear();resetStick();effects.startCharge.pause()}
function input(action,on){if(on){if(!keys.has(action))pressed.add(action);keys.add(action)}else keys.delete(action)}
addEventListener('keydown',e=>{if(actions[e.code] && !e.target.matches('button,select,input')){e.preventDefault();input(actions[e.code],true)}})
addEventListener('keyup',e=>input(actions[e.code],false))
addEventListener('blur',clear)
for(const button of document.querySelectorAll('[data-action]')){
  const action=button.dataset.action
  button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);input(action,true)}
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=()=>input(action,false)
  button.onclick=e=>{if(e.detail===0){pressed.add(action)}}
}
$('settings').onclick=()=>{paused=true;clear();$('options').showModal()}
$('options').onclose=()=>{paused=false;clear()}
$('next').onclick=()=>{match=nextRound(match);startRound()}
$('restart').onclick=()=>{match=createMatch(Number($('duration').value));startRound();$('options').close()}
$('duration').onchange=()=>{match.seconds=Number($('duration').value)}
function loop(now){
  const dt=Math.min(.034,(now-(last||now))/1000);last=now
  if(canvas.width!==canvas.clientWidth||canvas.height!==canvas.clientHeight){
    canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight
  }
  if(!paused&&!document.hidden){
    elapsed+=dt
    const [p,rival]=match.players
    const wasActive=match.result===null
    const oldState=p.state, hp=p.hp+rival.hp, shots=match.shots.length
    tick(match,[{
      move:stickX || Number(keys.has('right')||pressed.has('right'))-Number(keys.has('left')||pressed.has('left')),
      down:stickDown||keys.has('down'),jump:pressed.has('jump'),attack:pressed.has('attack'),charge:keys.has('charge'),fire:pressed.has('fire')
    },opponent(p,rival,dt)],dt)
    if(wasActive){
      if(p.state==='charge' && oldState!=='charge')sound('startCharge',.5)
      if(oldState==='charge' && p.state!=='charge'){effects.startCharge.pause();sound('release',.4)}
      if(p.state==='jump' && oldState!=='jump')sound('jump')
      if(match.shots.length>shots)sound('fire')
      else if(p.state==='melee' && oldState!=='melee')sound('attack')
      if(p.hp+rival.hp<hp)sound('hit',.5)
      if(match.result!==null){effects.startCharge.pause();void announce(match.time===0?'time':'ko')}
    }
  }
  pressed.clear()
  for(const [i,p] of match.players.entries()){
    $('hp'+i).value=p.hp
    $('energy'+i).value=p.energy
    $('wins'+i).textContent='●'.repeat(p.wins)+'○'.repeat(2-p.wins)
  }
  $('clock').textContent=Math.ceil(match.time)
  $('round').textContent='Ronda '+match.round
  $('result').hidden=match.result===null
  if(match.result!==null){
    $('verdict').textContent=match.result==='draw'?'Empate':(match.result===0?'Joziel':'Sombra de Joziel')+' gana'
    $('next').textContent=match.players.some(p=>p.wins===2)?'Nueva pelea':'Siguiente ronda'
  }
  if(canvas.width&&canvas.height) renderFrame(ctx,canvas.width,canvas.height,camera,match,elapsed,dt,$('effects').value)
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

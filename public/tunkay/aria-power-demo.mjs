// This rehearsal uses the same power command, recipe, contacts, sprites, and
// renderer as the normal game. Only the starting positions and rival inputs
// are scripted; no test state or training privilege leaks into regular play.
import {createMatch,tick,FLOOR} from './combat.mjs?v=flama-20261212-r2'
import {makeCamera} from './fight-camera.mjs?v=flama-20261212-r2'
import {renderFrame,warmBattleArt} from './scene.mjs?v=flama-20261212-r2'
import {fightCanvasResolution} from './fighter-clarity.mjs'

const arena=document.getElementById('arena')
const ctx=arena.getContext('2d',{alpha:false})
const play=document.getElementById('play')
const slow=document.getElementById('slow')
const status=document.getElementById('status')
const situation=document.getElementById('situation')
const situationLabel=document.getElementById('situation-label')
const hits=document.getElementById('hits')
const portalCount=document.getElementById('portal-count')
const subtitle=document.getElementById('power-subtitle')
const variantButtons=Array.from(document.querySelectorAll('[data-variant]'))
function requestedVariant(){
  const url=new URL(location.href)
  if(url.searchParams.get('poder')==='cargado')return 'charged'
  try{
    if(new URL(window.parent.location.href).searchParams.get('poder')==='cargado')return 'charged'
  }catch{}
  return 'simple'
}
let variant=requestedVariant()
const compact=matchMedia('(pointer:coarse)')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const HOLD={move:0}, GUARD={move:0,down:true}
const QUANTUM=1/60
const caption={
  confirm:'Primer golpe confirmado',
  'aria-power-windup':'Pose de carga · manos iluminadas',
  'aria-jab':'Puño corto',
  'aria-kick':'Patada rápida',
  'aria-heavy-kick':'Patada fuerte',
  'aria-punch':'Puño fuerte',
  'aria-braid-snap':'Trenza · golpe alto',
  'aria-braid-recoil':'Trenza · latigazo bajo',
  'aria-binary-gather':'Carga de ceros y unos',
  'aria-binary-bomb':'Estallido binario',
}
const clips={
  hit:new Audio('./audio/sfx-candidates/universfield-punch-04-383965.mp3'),
  kick:new Audio('./audio/sfx-candidates/khoamthanh-kick-bright-medium-504170.mp3'),
  effort:new Audio('./audio/charge-voice-held.mp3'),
  braid:new Audio('./audio/sfx-candidates/freesound_community-whips01-94043.mp3'),
}
for(const a of Object.values(clips))a.preload='auto'
let voiceStop=0
function stopEffort(){clearTimeout(voiceStop);clips.effort.pause()}
let match,camera,request=0,previous=0,drawTime=0,accumulator=0,startRequested=false,
  demoTime=0,endedAt=null,celebrateAt=null,hadPower=false,slowOn=false,audio
function scene(){
  const m=createMatch(99,'studio',false,1)
  m.fighters=['aria','joziel']
  if(variant==='charged')m.practiceAriaVariant='charged'
  m.costumes=[0,0]
  const [a,b]=m.players
  a.x=575;b.x=variant==='charged'&&situation.value==='far'?695:631
  a.energy=100;b.energy=0
  return m
}
function reset(){
  stopEffort()
  match=scene()
  camera=makeCamera({ariaCinematic:variant==='charged'})
  previous=0
  drawTime=0
  accumulator=0
  demoTime=0
  endedAt=null
  celebrateAt=null
  hadPower=false
  hits.textContent='0'
  hits.parentElement.hidden=true
  portalCount.textContent=''
  portalCount.hidden=true
}
function paint(dt){
  const size=fightCanvasResolution(arena.clientWidth,arena.clientHeight,devicePixelRatio,compact.matches,navigator.deviceMemory)
  if(arena.width!==size.width)arena.width=size.width
  if(arena.height!==size.height)arena.height=size.height
  // The charged rehearsal uses the original celebration as a presentation
  // pose only. It never triggers a win or changes the dummy's real landing.
  const visible=celebrateAt===null?match:{...match,
    players:[{...match.players[0],state:'victory',frame:Math.max(0,demoTime-celebrateAt)},match.players[1]]}
  renderFrame(ctx,arena.width,arena.height,camera,visible,demoTime,dt,'off',0,compact.matches,reduced.matches)
}
function note(event){
  if(event.cue==='aria-power-windup'){
    status.textContent=variant==='charged'?'Aria · campo de fuerza':caption[event.cue]
    if(variant==='charged'){
      clips.effort.volume=.85
      try{clips.effort.currentTime=0}catch{}
      void clips.effort.play().catch(()=>{})
      voiceStop=setTimeout(stopEffort,slowOn?1020:760)
    }
    if(variant==='charged'&&audio?.state==='running'){
      const at=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
      o.type='sine';o.frequency.setValueAtTime(125,at);o.frequency.exponentialRampToValueAtTime(390,at+.28)
      g.gain.setValueAtTime(.001,at);g.gain.exponentialRampToValueAtTime(.115,at+.025);g.gain.exponentialRampToValueAtTime(.001,at+.40)
      o.connect(g);g.connect(audio.destination);o.onended=()=>{o.disconnect();g.disconnect()}
      o.start(at);o.stop(at+.42)
    }
  }
  const burst=event.cue==='aria-portal-burst'
  const cast=event.cue==='aria-portal-cast'
  const ordinal=(event.index??0)+1
  if(event.kind==='power-start')hadPower=true
  if(event.kind==='power-start'||event.kind==='power-beat'||event.kind==='power-cast'){
    status.textContent=variant==='simple'&&event.cue.startsWith('aria-braid-')?'Latigazo '+String(match.players[0].combo.hits)+' de 3':cast?'Lanzamiento '+ordinal+' de 3'
      :burst?'Portal '+ordinal+' de 3 · impacto':event.cue==='aria-braid-aerial'?'Trenza '+ordinal+' / 6 · '+({face:'Cara',body:'Abdomen',low:'Piernas'}[event.contact?.zone]??'Aire'):event.cue==='confirm'&&variant==='charged'?'Agarre corto confirmado':caption[event.cue]??status.textContent
    if(burst&&event.hit){
      portalCount.textContent='PORTAL '+ordinal+' / 3'
      portalCount.hidden=false
    }
    if(event.hit){
      hits.parentElement.hidden=false
      hits.textContent=String(match.players[0].combo.hits)
      const clip=/aria-(heavy-)?kick/.test(event.cue)?clips.kick:event.cue.startsWith('aria-braid-')?clips.braid:clips.hit
      clip.volume=.45
      try{clip.currentTime=0}catch{}
      void clip.play().catch(()=>{})
    }
    if((event.cue==='aria-binary-bomb'||burst&&event.hit&&ordinal<3)&&audio?.state==='running'){
      const at=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
      const strength=burst?ordinal:0
      o.type='triangle'
      o.frequency.setValueAtTime(232-22*strength,at)
      o.frequency.exponentialRampToValueAtTime(53-5*strength,at+.26)
      g.gain.setValueAtTime(.20+.045*strength,at)
      g.gain.exponentialRampToValueAtTime(.001,at+.29)
      o.connect(g);g.connect(audio.destination);o.onended=()=>{o.disconnect();g.disconnect()}
      o.start(at);o.stop(at+.30)
    }
  }
  if(event.kind==='power-end')endedAt=demoTime
}
function step(){
  demoTime+=QUANTUM
  match.hitBursts=(match.hitBursts??[]).filter(b=>(b.age+=QUANTUM)<b.duration)
  if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-QUANTUM);return}
  tick(match,[startRequested?{move:0,power:true}:HOLD,variant==='charged'&&situation.value==='guard'?GUARD:HOLD],QUANTUM)
  startRequested=false
  for(const e of match.powerEvents??[])note(e)
  if(variant==='charged'&&endedAt!==null&&celebrateAt===null&&match.players[1].y>=FLOOR-.01){
    celebrateAt=demoTime
    status.textContent='Aria celebra el remate.'
  }
}
function finish(text){
  paint(.033)
  status.textContent=text
  play.removeAttribute('data-running')
  play.textContent='Repetir poder'
}
function loop(now){
  request=0
  if(document.hidden)return
  const dt=Math.max(0,Math.min(.05,(now-(previous||now))/1000))
  previous=now
  accumulator+=dt*(slowOn?.5:1)
  while(accumulator>=QUANTUM){step();accumulator-=QUANTUM}
  if(!hadPower&&variant==='charged'){
    if(situation.value==='far'&&demoTime>.20){finish('Fuera de alcance. No hubo agarre ni gasto de energía.');return}
    if(situation.value==='guard'&&(match.hitBursts??[]).some(e=>e.blocked)&&match.hitStop===0){
      finish('Entrada bloqueada. Aria conserva toda su energía.');return
    }
  }
  if(!hadPower&&demoTime>1.8){finish('El poder no se inició. Pulsa «Repetir poder» para volver a probar.');return}
  if(endedAt!==null&&(variant==='simple'?demoTime-endedAt>1.25
      :celebrateAt!==null?demoTime-celebrateAt>1.38:demoTime-endedAt>3.25)){
    finish('Listo. Puedes repetirlo o verlo en cámara lenta.');return
  }
  if(!drawTime||now-drawTime>=1000/(compact.matches?30:60)-1){
    paint(dt);drawTime=now
  }
  request=requestAnimationFrame(loop)
}
function begin(){
  if(request)cancelAnimationFrame(request)
  try{ audio??=new (window.AudioContext||window.webkitAudioContext)();void audio.resume().catch(()=>{}) }catch{}
  reset()
  startRequested=true
  status.textContent='Preparando el primer golpe…'
  play.dataset.running=''
  play.textContent='Volver a empezar'
  request=requestAnimationFrame(loop)
}
function syncVariantUi(){
  document.querySelector('main').dataset.variant=variant
  situationLabel.hidden=variant!=='charged'
  for(const button of variantButtons)button.setAttribute('aria-pressed',String(button.dataset.variant===variant))
  subtitle.textContent=variant==='charged'?'Explosive Code · carga blanca':'Explosive Code · tres latigazos'
}
for(const button of variantButtons)button.addEventListener('click',()=>{
  if(variant===button.dataset.variant)return
  if(request)cancelAnimationFrame(request)
  request=0
  play.removeAttribute('data-running')
  play.textContent='Ver poder'
  variant=button.dataset.variant
  syncVariantUi()
  reset()
  status.textContent=variant==='charged'?'Pulsa «Ver poder» para ver el remate y los tres portales.':'Pulsa «Ver poder» para ver los tres latigazos.'
  paint(.033)
})
situation.addEventListener('change',()=>{
  if(request)cancelAnimationFrame(request)
  request=0
  reset()
  play.removeAttribute('data-running')
  play.textContent='Ver poder'
  const messages={near:'Joziel está a distancia de agarre.',guard:'Joziel se cubrirá al intentar el agarre.',far:'Joziel está fuera del alcance. Aria no avanzará.'}
  status.textContent=messages[situation.value]
  paint(.033)
})
play.addEventListener('click',begin)
slow.addEventListener('click',()=>{
  slowOn=!slowOn
  slow.setAttribute('aria-pressed',String(slowOn))
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&request){stopEffort();cancelAnimationFrame(request);request=0}
  else if(!document.hidden&&play.hasAttribute('data-running')&&!request){previous=0;request=requestAnimationFrame(loop)}
})
const observer=new ResizeObserver(()=>paint(.033))
observer.observe(arena)
warmBattleArt('studio',['aria','joziel'])
syncVariantUi()
reset()
paint(.033)
// Decode the initial neutral sprites without requiring a user gesture.
setTimeout(()=>{if(!play.hasAttribute('data-running'))paint(.033)},500)

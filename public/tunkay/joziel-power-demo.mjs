import {createPowerVoice} from './power-voice.mjs?v=1'
import {createMatch,tick,FLOOR,POWER_COST,availableBreaker} from './combat.mjs?v=flama-20261212-r2'
import {makeCamera} from './fight-camera.mjs?v=flama-20261212-r2'
import {renderFrame,warmBattleArt} from './scene.mjs?v=flama-integral-r4'
import {fightCanvasResolution} from './fighter-clarity.mjs'

import {JOZIEL_HOOK_TAKEOFF,JOZIEL_HOOK_LOW,JOZIEL_HOOK_HIT,JOZIEL_HOOK_EXTENSION} from './joziel-rising-hook.mjs?v=3'

const $=id=>document.getElementById(id)
const canvas=$('arena'),ctx=canvas.getContext('2d',{alpha:false})
const play=$('play'),mode=$('situation'),status=$('status'),hits=$('hits')
const small=matchMedia('(max-width:700px)'), reduced=matchMedia('(prefers-reduced-motion:reduce)')
const variants=[...document.querySelectorAll('[data-variant]')]
const releaseVoice=new Audio('./audio/charge-voice-release.mp3')
releaseVoice.volume=.70
const idle={move:0}
const shotMode=()=>mode.value==='shot'||mode.value==='impulse'
const receiverMode=()=>mode.value==='receive'
const strikeMode=()=>mode.value==='hook'?'uppercut':mode.value==='kick'?'heavy-kick':null
const labels={shot:'Ver proyectil',impulse:'Ver disparo con impulso',hook:'Ver gancho',kick:'Ver patada',receive:'Ver impacto en Joziel'}
const params=new URLSearchParams(location.search)
const hookFacingRight=params.get('lado')==='derecha'
const choices={proyectil:'shot',impulso:'impulse',gancho:'hook',patada:'kick',recepcion:'receive'}
let soundContext,thunderBuffer,thunderSource,flameBuffer,heldVoice
const chargeBytes=fetch('./audio/charge-voice-held.mp3').then(res=>res.ok?res.arrayBuffer():null).catch(()=>null)
const powerVoice=createPowerVoice({context:()=>soundContext,buffer:()=>heldVoice,destination:()=>soundContext.destination})
function armEffectsAudio(){
  try{
    const AudioEngine=window.AudioContext??window.webkitAudioContext
    if(!AudioEngine)return
    if(!soundContext){
      soundContext=new AudioEngine()
      void chargeBytes.then(bytes=>bytes&&soundContext.decodeAudioData(bytes)).then(buffer=>{heldVoice=buffer}).catch(()=>{})
      flameBuffer=soundContext.createBuffer(1,Math.round(soundContext.sampleRate*.09),soundContext.sampleRate)
      const wave=flameBuffer.getChannelData(0)
      for(let i=0;i<wave.length;i++)wave[i]=(Math.random()*2-1)*(1-i/wave.length)**3
      thunderBuffer=fetch('./audio/bridge-3d/thunder.mp3')
        .then(res=>{if(!res.ok)throw Error('Thunder unavailable');return res.arrayBuffer()})
        .then(bytes=>soundContext.decodeAudioData(bytes)).catch(()=>null)
    }
    void soundContext.resume().catch(()=>{})
  }catch{}
}
function flameSound(index){
  if(soundContext?.state!=='running'||!flameBuffer)return
  const source=soundContext.createBufferSource(), tone=soundContext.createBiquadFilter(),volume=soundContext.createGain()
  tone.type='bandpass';tone.frequency.value=820+(index%4)*200
  source.buffer=flameBuffer;volume.gain.value=.22
  source.connect(tone).connect(volume).connect(soundContext.destination)
  source.start()
}
function thunderSound(){
  const session=match
  void thunderBuffer?.then(buffer=>{
    if(!buffer||match!==session||soundContext.state!=='running')return
    const source=soundContext.createBufferSource(),volume=soundContext.createGain()
    source.buffer=buffer
    const now=soundContext.currentTime
    volume.gain.setValueAtTime(.42,now)
    volume.gain.exponentialRampToValueAtTime(.015,now+2.5)
    source.connect(volume).connect(soundContext.destination)
    thunderSource=source
    source.start(now+.07,0,2.5)
  })
}
const step=1/120
let shotPhase='',hookPhase='',variant='charged',match,camera,request=0,time=0,previous=0,acc=0,launched=false,done=null,armed=false,rejected=false
function paint(dt){
  const size=fightCanvasResolution(canvas.clientWidth,canvas.clientHeight,devicePixelRatio,small.matches,navigator.deviceMemory)
  if(canvas.width!==size.width)canvas.width=size.width
  if(canvas.height!==size.height)canvas.height=size.height
  renderFrame(ctx,canvas.width,canvas.height,camera,match,time,dt,'off',0,small.matches,reduced.matches)
}
function reset(){
  cancelAnimationFrame(request)
  shotPhase='';hookPhase='';request=0;time=0;previous=0;acc=0;launched=false;done=null;armed=false;rejected=false
  powerVoice.stop()
  releaseVoice.pause()
  if(thunderSource){try{thunderSource.stop()}catch{} thunderSource=null}
  match=createMatch(99,'studio',false,1)
  match.fighters=['joziel','aria']
  match.practiceJozielVariant=variant
  match.practiceBlueShot=mode.value==='impulse'?'impulse':shotMode()
  match.practiceBlueStrike=strikeMode()
  match.practiceReceiverFx=true
  const [a,b]=match.players
  const positions=shotMode()||receiverMode()?[495,803]:mode.value==='hook'?(hookFacingRight?[590,640]:[640,590]):mode.value==='kick'?[554,654]:[575,631]
  ;[a.x,b.x]=positions
  canvas.setAttribute('aria-label',mode.value==='hook'&&!hookFacingRight?'Joziel a la derecha y Aria a la izquierda':'Joziel a la izquierda y Aria a la derecha')
  a.y=b.y=FLOOR
  a.energy=shotMode()||strikeMode()?0:POWER_COST
  match.costumes=[0,0]
  camera=makeCamera()
  hits.textContent='0';hits.parentElement.hidden=true
  play.textContent=labels[mode.value]??'Ver poder'
  status.textContent=receiverMode()?'Aria dispara. Mira cómo responde Joziel al impacto.':mode.value==='impulse'?'Paso de impulso y flama azul más grande.':mode.value==='hook'?'Agache, despegue explosivo y barrido de flama azul.':mode.value==='kick'?'Solo esta patada alta lleva fuego azul.':mode.value==='shot'?'Joziel empieza con la barra vacía.':mode.value==='guard'?'Comprueba que el bloqueo no consume MAX.':mode.value==='reject'?'El rival usa Rechazo antes del contacto.':'Pulsa «Ver poder» para iniciar la prueba.'
  paint(.02)
}
function sound(clip){
  clip.currentTime=0
  void clip.play().catch(()=>{})
}
function simulate(){
  time+=step
  match.hitBursts=(match.hitBursts??[]).filter(b=>(b.age+=step)<b.duration)
  if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-step);return}
  const reverse=receiverMode(),shot=shotMode()||reverse,strike=strikeMode()
  const [fighter,rival]=match.players
  const reject=mode.value==='reject'&&!rejected&&fighter.frame>=.13&&availableBreaker(rival,fighter)==='breaker'
  const command=strike?{move:0,attack:true,strike}:shot?{move:0,fire:true}:{move:0,power:true}
  const inputs=reverse?[idle,armed?command:idle]:
    [armed?command:idle,mode.value==='guard'?{move:1}:reject?{move:0,breaker:true}:idle]
  tick(match,inputs,step)
  if(reject&&match.defenseEvents.some(event=>event.type==='breaker'&&event.fighter===1)){
    rejected=true
    done=time
    status.textContent='Rechazo a tiempo · el agarre no conectó'
  }
  armed=false
  const hasPowerVoice=powerVoice.sync(document.hidden?null:match.powerSequence)
  for(const event of match.powerEvents??[]){
    if(event.kind==='power-start'){
      launched=true
      status.textContent=variant==='charged'?'Agarre confirmado · Joziel crea la esfera azul':'Flama ascendente'
    }
    if(event.cue==='blue-inferno-rain'&&event.hit){
      status.textContent='Llamarada '+((event.index??0)+1)+' de 10 · dentro de la esfera'
      flameSound(event.index??0)
    }
    if(event.cue==='final-cry'&&!hasPowerVoice)sound(releaseVoice)
    if(event.cue==='blue-inferno-launch'){
      if(!hasPowerVoice)sound(releaseVoice)
      thunderSound()
      status.textContent='Trueno final · expulsión'
    }
    if(event.hit){
      hits.parentElement.hidden=false
      hits.textContent=String(match.players[0].combo.hits)
    }
    if(event.kind==='power-end')done=time
  }
  if(shot){
    const flying=match.shots.find(s=>reverse?s.binary:s.layered)
    const impact=match.blueShotFx?.some(e=>e.kind==='impact')
    const phase=impact?(reverse?'Impacto · fuego y humo en Joziel':'Impacto · Aria se deshace en 0 y 1'):flying?
      (reverse?'Vuelo · proyectil de Aria':flying.age<.105?'Salida · la llama se abre':'Vuelo · el fuego se alarga'):
      (reverse?rival:fighter).state==='shoot'&&!shotPhase?'Carga · nace en la mano':null
    if(phase&&phase!==shotPhase){
      shotPhase=phase
      status.textContent=phase
    }
    if(impact&&done===null){
      hits.textContent=String((reverse?rival:fighter).combo.hits)
      hits.parentElement.hidden=false
      done=time
    }
  }
  if(strike==='uppercut'&&fighter.state==='melee-uppercut'){
    const phase=fighter.y===FLOOR&&fighter.frame<JOZIEL_HOOK_TAKEOFF?
      (fighter.frame<JOZIEL_HOOK_LOW?'Carga · flexiona las rodillas':'Impulso · casi al piso'):
      fighter.y<FLOOR&&fighter.vy<0?(fighter.frame<JOZIEL_HOOK_HIT?'Despegue · sube el puño':
        fighter.frame>JOZIEL_HOOK_EXTENSION?'Extensión · brazo arriba':''):null
    if(phase&&phase!==hookPhase){hookPhase=phase;status.textContent=phase}
  }
  if(strike&&done===null&&match.hitBursts.some(b=>b.move===strike&&!b.blocked)){
    status.textContent=strike==='uppercut'?'Impacto · gancho ascendente de fuego':'Impacto de la bota · patada azul'
    hits.textContent=String(fighter.combo.hits)
    hits.parentElement.hidden=false
    flameSound(strike==='uppercut'?1:2)
    done=time
  }
  if(!shot&&!launched&&mode.value==='guard'&&match.hitBursts.some(b=>b.blocked)&&done===null)done=time
}
function loop(now){
  const dt=Math.min(.04,(now-(previous||now))/1000)
  previous=now;acc+=dt
  while(acc>=step){simulate();acc-=step}
  paint(dt)
  if(done!==null&&time>done+.95||time>6){
    const text=rejected?'Entrada rechazada; Joziel conservó MAX.':receiverMode()?'Listo. Puedes repetir el impacto en Joziel.':shotMode()?'Proyectil lanzado sin gastar energía.':strikeMode()?(done===null?'El golpe no conectó.':'Listo. Puedes repetir el golpe.'):launched?'Listo. Puedes repetir el poder.':match.players[0].energy===POWER_COST?'Entrada bloqueada; Joziel conservó MAX.':'No se confirmó la entrada.'
    status.textContent=text
    play.textContent='Repetir'
    request=0
    powerVoice.stop()
    return
  }
  request=requestAnimationFrame(loop)
}
for(const button of variants)button.onclick=()=>{
  variant=button.dataset.variant
  const rejectOption=mode.querySelector('[value=reject]')
  rejectOption.disabled=variant!=='charged'
  if(rejectOption.disabled&&mode.value==='reject')mode.value='near'
  for(const candidate of variants)candidate.setAttribute('aria-pressed',String(candidate===button))
  reset()
}
mode.onchange=reset
play.onclick=()=>{
  armEffectsAudio()
  reset()
  armed=true
  play.textContent='Volver a empezar'
  request=requestAnimationFrame(loop)
}
const requested=params.get('modo')
if(Object.hasOwn(choices,requested))mode.value=choices[requested]
warmBattleArt('studio',['joziel','aria'],{practiceBlueHook:true})
reset()
addEventListener('resize',()=>paint(.02))

document.addEventListener('visibilitychange',()=>{if(document.hidden)powerVoice.stop()})

import {openingPresentation} from './gesture-art.mjs?v=flama-20261212-r2'
import {primeModernSounds,playModernSound} from './modern-sound.mjs?v=voice-catalog-12'
import {fighterEntry,ENTRY_SECONDS} from './fighter-entry.mjs?v=flama-20261212-r2'
import {clearSignatureVoices,emitCombatImpactSounds,emitSignatureFloor} from './signature-routing.mjs?v=flama-20261212-r2'
import {createMatch,tick,POWER_COST,canStartPower,canAirRecover,FLOOR} from './combat.mjs?v=flama-20261212-r2'
import {makeCamera} from './fight-camera.mjs?v=flama-20261212-r2'
import {renderFrame,warmBattleArt} from './scene.mjs?v=flama-integral-r4'
import {samplePowerCue} from './power-cue.mjs?v=cue-1'
import {VICTORY_FREEZE_AT} from './victory-motion.mjs?v=flama-20261212-r2'
const by=id=>document.getElementById(id)
const canvas=by('stage'), ctx=canvas.getContext('2d'), reduced=matchMedia('(prefers-reduced-motion: reduce)')
const quiet={move:0}, dt=1/60, buttons=['jump-demo','entrada','entrada2','first','second']
const powers={'simple':['joziel','simple'],'charged':['joziel','charged'],'aria-simple':['aria','simple'],'aria-charged':['aria','charged']}
const params=new URLSearchParams(location.search)
const requestedFighter=params.get('luchadora')
if(['aria','lore','nayla','joziel'].includes(requestedFighter))by('fighter').value=requestedFighter
if(params.get('lado')==='izquierda')by('celebration-facing').value='left'
let preferredVictory=params.get('victoria')==='2'?'second':'first'
const checks=['receive-light','receive-medium','receive-heavy','receive-block','hit-lore','hit-nayla','power-lore','power-nayla','baqueta','baqueta-block','fall','lore-fall-front','lore-fall-back','selected-down','selected-up','recover-demo']
let active=null, raf=0, audio=null, mix=null
async function unlock(){
  try{
    if(!audio){
      audio=new (window.AudioContext??window.webkitAudioContext)()
      const voice=audio.createGain(), effects=audio.createGain(), master=audio.createDynamicsCompressor()
      voice.gain.value=1.45; voice.connect(master); effects.connect(master); master.connect(audio.destination)
      mix={voice,effects}
    }
    const resumed=audio.resume()
    await Promise.race([Promise.all([resumed,primeModernSounds(audio)]),new Promise(r=>setTimeout(r,5000))])
    return audio.state==='running'
  }catch{return false}
}
for(const b of document.querySelectorAll('[data-sample]'))b.addEventListener('click',async()=>{
  const ready=await unlock()
  const played=ready&&playModernSound(audio,/^(hurt-|voice-)/.test(b.dataset.sample)?mix.voice:mix.effects,b.dataset.sample,{strength:.87})
  by('sample-status').textContent=played?'Reproduciendo: '+b.textContent:'No se pudo reproducir la muestra.'
})
for(const id of [...checks,...Object.keys(powers),'air-hit-demo'])by(id).addEventListener('click',async()=>{
  if(await unlock())start(id)
  else by('impact-status').textContent='El navegador no activó el audio. Toca de nuevo.'
})
const name=id=>id[0].toUpperCase()+id.slice(1)
for(const button of buttons)by(button).addEventListener('click',()=>start(button))
by('fighter').addEventListener('change',()=>start(preferredVictory))
by('celebration-facing').addEventListener('change',()=>start(preferredVictory))
function start(button){
  if(active)clearSignatureVoices(active.match)
  cancelAnimationFrame(raf)
  const jumpDemo=button==='jump-demo',airDemo=button==='air-hit-demo',entry=button.startsWith('entrada'), celebration=button==='first'||button==='second'
  const loreFall=button.startsWith('lore-fall-')
  const recover=button==='recover-demo', selectedFall=button.startsWith('selected-')
  const impactDemo=checks.includes(button), isStick=button.startsWith('baqueta'), isFall=button==='fall'||loreFall||selectedFall
  const fallFront=button==='selected-down'||button==='lore-fall-front'
  const power=powers[button], audible=impactDemo||airDemo||Boolean(power)
  const left=by('celebration-facing').value==='left'
  const selected=loreFall?'lore':by('fighter').value, receive=button.startsWith('receive-')
  const fighter=power?.[0]??(receive?(selected==='joziel'?'nayla':'joziel'):celebration||entry||jumpDemo||airDemo?selected:impactDemo?(isFall?(selected==='nayla'?'lore':'nayla'):isStick||button.endsWith('nayla')?'nayla':'lore'):'joziel')
  const rival=airDemo?(fighter==='aria'?'joziel':'aria'):receive||recover||selectedFall?selected:isFall?(selected==='nayla'?'nayla':'lore'):fighter==='nayla'?'lore':'nayla'
  const match=createMatch(45,'studio',false,selectedFall?3:1)
  canvas.dataset.receiverVoice=''
  canvas.dataset.lastImpact=''
  match.onHurtVocal=(who,_slot,sample)=>{canvas.dataset.receiverVoice=who+':'+sample}
  match.onImpactSound=({kind,mode})=>{canvas.dataset.lastImpact=kind+':'+mode}
  match.fighters=[fighter,rival]
  match.livePowers=true
  const [p,q]=match.players
  p.x=570;q.x=625
  if((loreFall||selectedFall||recover)&&left){p.x=625;q.x=570;p.facing=-1;q.facing=1}
  if(loreFall)by('fighter').value='lore'
  if(celebration||entry||jumpDemo||airDemo){
    p.facing=left?-1:1;q.facing=-p.facing
  }
  if(celebration){
    preferredVictory=button
    p.x=600;q.x=left?514:686
    match.result=0;p.wins=1;q.hp=0;q.downed=true;q.finalKO=true
    p.victoryVariant=Number(button==='second')
    q.state='ko'
  }else if(jumpDemo){p.x=left?710:490;q.x=left?300:900
  }else if(entry){p.x=left?678:522;q.x=left?519:681
  }else if(airDemo){
    const facing=left?-1:1
    p.x=600-facing*28;q.x=600+facing*28
    for(const [actor,direction] of [[p,facing],[q,-facing]]){
      Object.assign(actor,{y:FLOOR-75,vy:-120,state:'jump',facing:direction,takeoffFacing:direction})
    }
  }else if(impactDemo){
    if(recover){p.x=left?628:572;q.x=left?572:628}
    if(isStick)q.x=p.x+195
    if(button.startsWith('power-'))p.energy=POWER_COST
    if(isFall)q.hp=1
  }else if(power){
    p.energy=POWER_COST
    const variant=power[1]
    if(!canStartPower(match,0,variant))throw new Error('No se puede preparar el poder de muestra')
    tick(match,[{move:0,power:true,powerVariant:variant},quiet],dt)
  }
  for(const id of [...buttons,...checks,...Object.keys(powers),'air-hit-demo'])by(id).setAttribute('aria-pressed',String(id===button))
  by('impact-status').textContent=audible?'Reproduciendo '+by(button).textContent.toLowerCase()+'…':'Toca un botón para activar el sonido de esta prueba.'
  by('beat').textContent=jumpDemo?name(fighter)+' · Doble salto y voltereta':airDemo?name(fighter)+' · Impacto en el aire':entry?name(fighter)+' · Entrada '+(button==='entrada2'?2:1):impactDemo?(isFall?name(rival)+' · '+(fallFront?'Boca abajo':'Boca arriba'):recover?name(rival)+' · Recuperación aérea':name(fighter)+' vs. '+name(rival)):celebration?name(fighter)+' · Victoria '+(button==='first'?1:2):name(fighter)+' · Poder '+(power?.[1]==='simple'?'simple':'fuerte')
  canvas.dataset.demo=button
  canvas.dataset.facing=p.facing<0?'left':'right'
  canvas.dataset.phase='preparando'
  canvas.dataset.contacts='0';canvas.dataset.floor='0';canvas.dataset.entryPhases=''
  const command=jumpDemo?{move:0,jump:true}:!impactDemo?quiet:isStick?{move:0,fire:true}:button.startsWith('power-')?{move:0,power:true}:{move:0,attack:true,strike:fallFront?'jab':isFall||recover?'uppercut':button==='receive-heavy'?'heavy-punch':button==='receive-medium'?'light-kick':'jab'}
  active={match,camera:makeCamera({stablePortrait:true}),celebration,impactDemo,command,pending:impactDemo||jumpDemo||airDemo,
    entry,entryVariant:button==='entrada2'?1:0,jumpDemo,airDemo,recover,audible,superDemo:Boolean(power),guard:button==='baqueta-block'||button==='receive-block'?{move:1}:quiet,played:0,then:0,delay:.24,sawGather:false,sawRelease:false,heard:0,floorSounds:0}
  warmBattleArt(match.arena,match.fighters)
  raf=requestAnimationFrame(draw)
}
function draw(now){
  const a=active
  if(!a)return
  const sec=a.then?Math.min(.06,(now-a.then)/1000):0
  a.then=now
  const dpr=Math.min(1.5,devicePixelRatio||1)
  const width=Math.round(canvas.clientWidth*dpr), height=Math.round(canvas.clientHeight*dpr)
  if(width&&height&&(canvas.width!==width||canvas.height!==height)){canvas.width=width;canvas.height=height}
  if(a.delay>0)a.delay-=sec
  else{
    a.played+=sec
    a.acc=(a.acc??0)+sec
    while(a.acc>=dt){
      a.acc-=dt
      a.match.hitBursts=(a.match.hitBursts??[]).filter(b=>(b.age+=dt)<b.duration)
      if(a.match.hitStop>0){a.match.hitStop=Math.max(0,a.match.hitStop-dt);for(const e of a.match.powerEffects??[])e.age+=dt}
      else if(a.entry){
        a.match.players.forEach((p,i)=>Object.assign(p,fighterEntry(a.match.fighters[i],a.played,ENTRY_SECONDS),{presentationEntry:openingPresentation(a.played,ENTRY_SECONDS,(i+a.entryVariant)%2)}))
        const seen=new Set(canvas.dataset.entryPhases.split(' ').filter(Boolean));seen.add(a.match.players[0].state);canvas.dataset.entryPhases=[...seen].join(' ')
      }else{
        const before=a.match.players.map(p=>({...p}))
        const secondJump=a.jumpDemo&&!a.secondJump&&!a.pending&&a.played>=.37&&a.match.players[0].y<FLOOR
        if(secondJump)a.secondJump=true
        const recovery=a.recover&&canAirRecover(a.match,1,FLOOR)
        tick(a.match,a.airDemo?[quiet,a.pending?{move:0,attack:true,strike:'heavy-kick'}:quiet]:
          [a.pending||secondJump?a.command:quiet,recovery?{move:1,recover:true}:a.guard],dt)
        a.pending=false
        if(a.jumpDemo){
          const seen=new Set(canvas.dataset.entryPhases.split(' ').filter(Boolean));seen.add(a.match.players[0].state)
          canvas.dataset.entryPhases=[...seen].join(' ')
        }
        if(a.audible){
          a.heard+=emitCombatImpactSounds(audio,mix?.effects,a.match,mix?.voice).length
          a.floorSounds+=emitSignatureFloor(audio,mix?.effects,a.match,before,FLOOR)
          canvas.dataset.contacts=String(a.heard)
          canvas.dataset.floor=String(a.floorSounds)
          if(a.heard||a.floorSounds)by('impact-status').textContent=
            'Contactos sonoros: '+a.heard+' · Sonidos de suelo: '+a.floorSounds
        }
      }
      if(!a.celebration){
        const phase=samplePowerCue(a.match)?.phase
        a.sawGather||=phase==='gather'
        a.sawRelease||=phase==='release'
      }
    }
    canvas.dataset.phase=a.celebration||a.entry?a.match.players[0].state:(a.sawRelease?'descarga':a.sawGather?'preparación':'inicio')
  }
  renderFrame(ctx,canvas.width,canvas.height,a.camera,a.match,a.played,sec,'on',0,canvas.clientWidth<520,reduced.matches)
  if(a.played<(a.entry||a.jumpDemo||a.airDemo?2.2:a.celebration?VICTORY_FREEZE_AT:a.superDemo?8:5))raf=requestAnimationFrame(draw)
}
start(preferredVictory)

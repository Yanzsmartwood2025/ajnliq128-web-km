import {openingPresentation} from './gesture-art.mjs?v=vercel-rehearsal'
import {primeModernSounds,playModernSound} from './modern-sound.mjs?v=voice-catalog-12'
import {fighterEntry,ENTRY_SECONDS} from './fighter-entry.mjs?v=1'
import {clearSignatureVoices,emitSignatureContact,emitSignatureFloor} from './signature-routing.mjs?v=voice-catalog-12'
import {createMatch,tick,POWER_COST,canStartPower,FLOOR} from './combat.mjs?v=impact-11'
import {makeCamera} from './fight-camera.mjs'
import {renderFrame,warmBattleArt} from './scene.mjs?v=vercel-rehearsal'
import {samplePowerCue} from './power-cue.mjs?v=cue-1'
import {VICTORY_FREEZE_AT} from './victory-motion.mjs?v=vercel-rehearsal'
const by=id=>document.getElementById(id)
const canvas=by('stage'), ctx=canvas.getContext('2d'), reduced=matchMedia('(prefers-reduced-motion: reduce)')
const quiet={move:0}, dt=1/60, buttons=['jump-demo','entrada','first','second','simple','charged']
const checks=['receive-light','receive-medium','receive-heavy','receive-block','hit-lore','hit-nayla','power-lore','power-nayla','baqueta','baqueta-block','fall']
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
for(const id of checks)by(id).addEventListener('click',async()=>{
  if(await unlock())start(id)
  else by('impact-status').textContent='El navegador no activó el audio. Toca de nuevo.'
})
const name=id=>id[0].toUpperCase()+id.slice(1)
for(const button of buttons)by(button).addEventListener('click',()=>start(button))
by('fighter').addEventListener('change',()=>start('first'))
function start(button){
  if(active)clearSignatureVoices(active.match)
  cancelAnimationFrame(raf)
  const jumpDemo=button==='jump-demo',entry=button==='entrada', celebration=button==='first'||button==='second'
  const impactDemo=checks.includes(button), isStick=button.startsWith('baqueta'), isFall=button==='fall'
  const selected=by('fighter').value, receive=button.startsWith('receive-')
  const fighter=receive?(selected==='joziel'?'nayla':'joziel'):celebration||entry||jumpDemo?selected:impactDemo?(isFall?(selected==='nayla'?'lore':'nayla'):isStick||button.endsWith('nayla')?'nayla':'lore'):'joziel'
  const rival=receive?selected:isFall?(selected==='nayla'?'nayla':'lore'):fighter==='nayla'?'lore':'nayla'
  const match=createMatch(45,'studio',false,1)
  canvas.dataset.receiverVoice=''
  canvas.dataset.lastImpact=''
  match.onHurtVocal=(who,_slot,sample)=>{canvas.dataset.receiverVoice=who+':'+sample}
  match.onImpactSound=({kind,mode})=>{canvas.dataset.lastImpact=kind+':'+mode}
  match.fighters=[fighter,rival]
  match.livePowers=true
  const [p,q]=match.players
  p.x=570;q.x=625
  if(celebration){
    match.result=0;p.wins=1;q.hp=0;q.downed=true;q.finalKO=true
    p.victoryVariant=Number(button==='second')
    q.state='ko'
  }else if(entry||jumpDemo){p.x=522;q.x=681
  }else if(impactDemo){
    if(isStick)q.x=p.x+195
    if(button.startsWith('power-'))p.energy=POWER_COST
    if(isFall)q.hp=1
  }else{
    p.energy=POWER_COST
    if(!canStartPower(match,0,button))throw new Error('No se puede preparar el poder de muestra')
    tick(match,[{move:0,power:true,powerVariant:button},quiet],dt)
  }
  for(const id of [...buttons,...checks])by(id).setAttribute('aria-pressed',String(id===button))
  by('impact-status').textContent=impactDemo?'Reproduciendo '+by(button).textContent.toLowerCase()+'…':'Toca un botón para activar el sonido de esta prueba.'
  by('beat').textContent=jumpDemo?name(fighter)+' · Salto y aterrizaje':entry?name(fighter)+' · Gesto antes de pelear':impactDemo?name(fighter)+' vs. '+name(rival):celebration?name(fighter)+' · Victoria '+(button==='first'?1:2):'Joziel · Poder '+(button==='simple'?'simple':'fuerte')
  canvas.dataset.demo=button
  canvas.dataset.phase='preparando'
  canvas.dataset.contacts='0';canvas.dataset.floor='0';canvas.dataset.entryPhases=''
  const command=jumpDemo?{move:0,jump:true}:!impactDemo?quiet:isStick?{move:0,fire:true}:button.startsWith('power-')?{move:0,power:true}:{move:0,attack:true,strike:isFall?'uppercut':button==='receive-heavy'?'heavy-punch':button==='receive-medium'?'light-kick':'jab'}
  active={match,camera:makeCamera({stablePortrait:true}),celebration,impactDemo,command,pending:impactDemo||jumpDemo,
    entry,jumpDemo,guard:button==='baqueta-block'||button==='receive-block'?{move:1}:quiet,played:0,then:0,delay:.24,sawGather:false,sawRelease:false,heard:0,floorSounds:0}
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
        a.match.players.forEach((p,i)=>Object.assign(p,fighterEntry(a.match.fighters[i],a.played,ENTRY_SECONDS),{presentationEntry:openingPresentation(a.played,ENTRY_SECONDS,i%2)}))
        const seen=new Set(canvas.dataset.entryPhases.split(' ').filter(Boolean));seen.add(a.match.players[0].state);canvas.dataset.entryPhases=[...seen].join(' ')
      }else{
        const before=a.match.players.map(p=>({...p}))
        tick(a.match,[a.pending?a.command:quiet,a.guard],dt)
        a.pending=false
        if(a.jumpDemo){
          const seen=new Set(canvas.dataset.entryPhases.split(' ').filter(Boolean));seen.add(a.match.players[0].state)
          canvas.dataset.entryPhases=[...seen].join(' ')
        }
        if(a.impactDemo){
          for(const b of [...(a.match.hitBursts??[]).filter(b=>b.age===0),...a.match.extraAudioContacts??[]])
            if(emitSignatureContact(audio,mix?.effects,a.match,b,false,mix?.voice))a.heard++
          for(const b of a.match.powerEvents??[])if(emitSignatureContact(audio,mix?.effects,a.match,b,true,mix?.voice))a.heard++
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
  if(a.played<(a.entry||a.jumpDemo?1.8:a.celebration?VICTORY_FREEZE_AT:5))raf=requestAnimationFrame(draw)
}
start('first')

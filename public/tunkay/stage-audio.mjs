import {playBodyContact} from './contact-sound.mjs?v=fuego-impacto-mezcla-1'

// Approved Fuego pack v1. A private object store can sit behind this same-origin
// playback route. No legacy effects, credentials, or external synthesis at runtime.
const numbered=(prefix,count)=>Array.from({length:count},(_,i)=>prefix+String(i+1).padStart(2,'0')+'.mp3')
const ARENAS=Object.freeze({
  bridge:{music:'musica/puente.mp3',bed:'puente/ambiente/lluvia-y-cascada.mp3',bedLevel:.83,
    steps:numbered('puente/pisadas/madera-',4),land:'puente/aterrizaje.mp3',gain:.94},
  cloud:{music:'musica/cielo.mp3',bed:'cielo/ambiente/digital.mp3',bedLevel:2.20,
    steps:numbered('cielo/pisadas/plataforma-',3),land:'cielo/aterrizaje.mp3',open:'cielo/encendido.mp3',gain:.60},
  studio:{music:'musica/estudio.mp3',bed:'estudio/ambiente/amplificador.mp3',bedLevel:6.20,
    steps:numbered('estudio/pisadas/suelo-',3),land:'estudio/aterrizaje.mp3',round:'estudio/entrada/acople-de-guitarra.mp3',gain:.62}
})
const MENU=Object.freeze({move:'menu/mover.mp3',confirm:'menu/confirmar.mp3',back:'menu/volver.mp3',versus:'menu/entrada-versus.mp3'})
const THUNDER=numbered('puente/tormenta/trueno-',2)
// Integrated measured bed targets approximately -19.4/-23/-24.5 LUFS before master protection.
// Music, ambience and transient gains are independent; the user master still controls all.
// Preserve ordinary ambience preferences. Only a bat cue briefly clears room
// for its much quieter approved recording; music remains independently audible.
const BRIDGE_BATS=[
  'puente/pesadilla/murcielagos.mp3',
  'puente/pesadilla/murcielagos-02.mp3',
]
const BRIDGE_NIGHT=Object.freeze([
  ['puente/pesadilla/pasos-detras.mp3',.45,4],
  ['puente/pesadilla/presencia-nocturna.mp3',.80,8],
  ['puente/pesadilla/lamento-lejano.mp3',.66,6],
])
const BRIDGE_BAT_FIRST_AT=2.2 // elapsed stage time, only when Web Audio is running
const BRIDGE_BAT_FOLLOW_DELAY=27
const BRIDGE_BAT_FIRST_GAIN=4.9
const BRIDGE_BAT_REPEAT_GAIN=4.1
const BRIDGE_BAT_MUSIC_FACTOR=.67
const BRIDGE_BAT_RAIN_FACTOR=.46
const BRIDGE_NIGHT_FIRST_AT=12
const BRIDGE_NIGHT_FOLLOW_DELAYS=[19,24,30]
const IMPACT=Object.freeze({aria:'impactos/aria/digital.mp3',joziel:'impactos/joziel/flama-azul.mp3',
  nayla:'impactos/nayla/baqueta.mp3',lore:'impactos/lore/brasas.mp3'})
const menuMusic='musica/menu.mp3'
// Calibrated to the actual playback windows below (not silent lead-ins or tails).
// The quiet studio surfaces need more gain, not different recordings. The
// exceptionally bright third digital step and the loud blue flame need less.
const GROUND_LEVEL=Object.freeze({
  'puente/pisadas/madera-01.mp3':.23,'puente/pisadas/madera-02.mp3':.28,
  'puente/pisadas/madera-03.mp3':.30,'puente/pisadas/madera-04.mp3':.21,
  'cielo/pisadas/plataforma-01.mp3':.37,'cielo/pisadas/plataforma-02.mp3':.32,
  'cielo/pisadas/plataforma-03.mp3':.145,'estudio/pisadas/suelo-01.mp3':1.40,
  'estudio/pisadas/suelo-02.mp3':1.13,'estudio/pisadas/suelo-03.mp3':.63,
  'puente/aterrizaje.mp3':.40,'cielo/aterrizaje.mp3':.26,'estudio/aterrizaje.mp3':.36,
})
const IMPACT_LEVEL=Object.freeze({
  [IMPACT.aria]:.53,[IMPACT.joziel]:.31,[IMPACT.nayla]:.66,[IMPACT.lore]:.50,
})
// First useful onset in each approved one-shot. Keep the original objects;
// only playback windows change with the timing of the actual event.
const WINDOWS=Object.freeze({
  'cielo/aterrizaje.mp3':[.01,.43],'cielo/pisadas/plataforma-03.mp3':[.025,.30],
  'estudio/aterrizaje.mp3':[.60,.47],'estudio/pisadas/suelo-01.mp3':[.362,.27],
  'estudio/pisadas/suelo-02.mp3':[0,.245],'estudio/pisadas/suelo-03.mp3':[.224,.27],
  'estudio/entrada/acople-de-guitarra.mp3':[.012,.43],
  [BRIDGE_BATS[0]]:[.42,1.40],[BRIDGE_BATS[1]]:[.42,1.40],
  'puente/aterrizaje.mp3':[.165,.75],'puente/pisadas/madera-01.mp3':[.013,.32],
  'puente/pisadas/madera-02.mp3':[.082,.33],'puente/pisadas/madera-03.mp3':[.083,.31],
  'puente/pisadas/madera-04.mp3':[.083,.31],
  'puente/tormenta/trueno-01.mp3':[.123,2.65],'puente/tormenta/trueno-02.mp3':[.28,2.37],
  'impactos/aria/digital.mp3':[0,.38],'impactos/joziel/flama-azul.mp3':[.044,.49],
  'impactos/nayla/baqueta.mp3':[0,.36],'impactos/lore/brasas.mp3':[.013,.42],
  'menu/mover.mp3':[.01,.22],'menu/confirmar.mp3':[.011,.39],
  'menu/volver.mp3':[0,.37],'menu/entrada-versus.mp3':[.012,.86],
})
export const approvedSfxWindow=key=>WINDOWS[key]??[0,Infinity]
const value=(v,low,high)=>Math.min(high,Math.max(low,v))
export const FUEGO_AUDIO_KEYS=Object.freeze([menuMusic,...Object.values(MENU),...Object.values(IMPACT),...THUNDER,
  ...BRIDGE_BATS,...BRIDGE_NIGHT.map(([k])=>k),...Object.values(ARENAS).flatMap(x=>[x.music,x.bed,...x.steps,x.land,x.open,x.round].filter(Boolean))])

// The engine emits impactAudioEvents only after collision/guard resolution, but
// some authored beats carry audio-only placeholders. Do not treat them as hits.
export function approvedImpactKey(event,fighters=[]){
  const contact=event?.contact
  if(contact?.kind!=='hit'||event.blocked||event.audioOnly||event.hit===false)return null
  const char=event.character??fighters[event.source??event.fighter]
  const move=event.move??contact.move??''
  const authored=String(event.kind??'').startsWith('power-')
  const special=event.powered||authored||
    (char==='joziel'&&(event.blueFire||event.blueFlame||/flame-shot|blue-flame|^projectile$/.test(move)))||
    (char==='nayla'&&(event.baqueta||/baqueta/.test(move)))||
    (char==='aria'&&/portal|binary|^projectile$/.test(move))||
    (char==='lore'&&/lore-fire|ember/.test(move))
  return special?IMPACT[char]??null:null
}

export function createFuegoStageAudio({base,makeMedia=()=>new Audio(),load=globalThis.fetch,onCue,onMusic,onError}={}){
  const root=new URL((base||'/api/tunkay/audio/').replace(/\/?$/,'/'),globalThis.location?.href??'https://localhost/')
  const url=key=>new URL(key,root).href
  let ac,out,background,music,musicGain,musicNode,loop,scene=null,generation=0,duckUntil=0,weather=true,night=false,musicPending=null
  let bedState=null,bedGain=null,lastBedLevel=-1,lastMusicLevel=-1,bridgeTime=0,bridgeEpoch=0,thunderIndex=0
  let bridgeBatCount=0,batPending=false,batFailures=0,nextBat=BRIDGE_BAT_FIRST_AT,batDuckUntil=0
  let bridgeNightIndex=0,nextNight=BRIDGE_NIGHT_FIRST_AT
  const variations=new Map(),buffers=new Map(),failures=new Map(),oneShots=new Set(),gates=new Map()
  let contacts=new WeakSet(),throws=new WeakSet()
  const get=(key)=>{
    if(!key||!ac||!load)return Promise.resolve(null)
    if((failures.get(key)??0)>Date.now())return Promise.resolve(null)
    if(!buffers.has(key)){
      const context=ac
      buffers.set(key,Promise.resolve(load(url(key))).then(async r=>{
        if(!r.ok)throw Error('No hay audio '+key)
        return context.decodeAudioData(await r.arrayBuffer())
      }).catch(()=>{if(context===ac){buffers.delete(key);failures.set(key,Date.now()+15000);onError?.(key)}return null}))
    }
    return buffers.get(key)
  }
  function stopNode(node){try{node.stop()}catch{}}
  function stopShots(){for(const n of oneShots)stopNode(n);oneShots.clear()}
  function emit(key,{group=key,level=.19,pan=0,span=Infinity,stale=.14,gap=.1,onStart,onMiss,permitted}={}){
    if(!ac||!out||ac.state==='closed'||!scene||!key)return
    const now=ac.currentTime, wall=Date.now(), epoch=generation, context=ac
    if(now-(gates.get(group)??-Infinity)<gap)return false
    gates.set(group,now)
    void get(key).then(buffer=>{
      if(!buffer||context!==ac||generation!==epoch||ac.state!=='running'||Date.now()-wall>stale*1000||permitted?.()===false){
        onMiss?.(generation!==epoch||context!==ac||ac.state!=='running')
        return
      }
      const t=ac.currentTime,src=ac.createBufferSource(),g=ac.createGain()
      const [from,window]=approvedSfxWindow(key),len=Math.min(buffer.duration-from,span,window)
      if(len<=0){onMiss?.(false);return}
      src.buffer=buffer
      g.gain.setValueAtTime(level,t)
      if(from+len<buffer.duration){
        g.gain.setValueAtTime(level,t+Math.max(0,len-.048))
        g.gain.linearRampToValueAtTime(0,t+len)
      }
      const p=ac.createStereoPanner?.()
      if(p){p.pan.value=value(pan,-.65,.65);src.connect(g).connect(p).connect(out)}
      else src.connect(g).connect(out)
      oneShots.add(src)
      src.onended=()=>{oneShots.delete(src);src.disconnect();g.disconnect();p?.disconnect()}
      src.start(t,from,len)
      onStart?.(t,len)
      onCue?.(key)
    })
    return true
  }
  const musicLevel=()=>scene==='menu'?.55:scene?(ARENAS[scene]?.gain??0)*Math.min(
    ac.currentTime<duckUntil?.76:1,scene==='bridge'&&ac.currentTime<batDuckUntil?BRIDGE_BAT_MUSIC_FACTOR:1):0
  function updateMusic(){
    if(!musicGain||!ac)return
    const target=musicLevel()
    if(target!==lastMusicLevel){lastMusicLevel=target;musicGain.gain.cancelScheduledValues(ac.currentTime);musicGain.gain.setTargetAtTime(target,ac.currentTime,ac.currentTime<Math.max(duckUntil,batDuckUntil)?.085:.12)}
  }
  function updateBed(){
    if(!bedGain||!ac||!ARENAS[scene])return
    const bat=scene==='bridge'&&ac.currentTime<batDuckUntil
    const target=ARENAS[scene].bedLevel*(bat?BRIDGE_BAT_RAIN_FACTOR:1)
    if(target===lastBedLevel)return
    lastBedLevel=target
    bedGain.gain.cancelScheduledValues(ac.currentTime)
    bedGain.gain.setTargetAtTime(target,ac.currentTime,bat?.065:.22)
  }
  function playMusic(){
    if(!music)return
    const key=scene==='menu'?menuMusic:ARENAS[scene]?.music
    if(!key){music.pause();onMusic?.('', 'stopped');return}
    if(music.dataset.stageTrack!==key){musicPending=null;music.dataset.stageTrack=key;music.src=url(key);onMusic?.(key,'loading')}
    if(music.paused&&!musicPending){
      const media=music
      const pending=Promise.resolve(media.play())
      musicPending=pending
      void pending.then(()=>{
        if(music===media&&media.dataset.stageTrack===key&&!media.paused)onMusic?.(key,'playing')
      }).catch(error=>{
        if(music===media&&media.dataset.stageTrack===key&&media.paused&&error?.name!=='AbortError')onMusic?.(key,'blocked')
      }).finally(()=>{if(musicPending===pending)musicPending=null})
    }
    updateMusic()
  }
  function syncBed(){
    const def=ARENAS[scene], key=def?.bed??null
    if(bedState===key)return
    bedState=key
    if(loop)stopNode(loop)
    loop=null;bedGain=null;lastBedLevel=-1
    if(!ac||!out||!key)return
    if((failures.get(key)??0)>Date.now()){bedState=undefined;return}
    const epoch=generation, context=ac
    void get(key).then(buffer=>{
      if(context!==ac||generation!==epoch||bedState!==key)return
      if(!buffer){bedState=undefined;return}
      const n=ac.createBufferSource(),g=ac.createGain()
      const bat=scene==='bridge'&&ac.currentTime<batDuckUntil
      n.buffer=buffer;n.loop=true;bedGain=g;g.gain.value=lastBedLevel=def.bedLevel*(bat?BRIDGE_BAT_RAIN_FACTOR:1)
      n.connect(g).connect(background??out)
      n.onended=()=>{n.disconnect();g.disconnect()}
      loop=n;n.start();onCue?.(key)
    })
  }
  function preload(next){
    if(next==='menu')return void Object.values(MENU).forEach(get)
    const row=ARENAS[next]
    if(!row)return
    ;[row.bed,...row.steps,row.land,row.round,row.open,...Object.values(IMPACT),...(next==='bridge'?[...THUNDER,...BRIDGE_BATS,...BRIDGE_NIGHT.map(([k])=>k)]:[])].forEach(get)
  }
  function connect(context,destination){
    if(ac===context&&out===destination)return
    stopShots()
    if(loop)stopNode(loop)
    loop=null;bedState=undefined;bedGain=null;lastBedLevel=-1
    if(music)music.pause()
    musicNode?.disconnect();musicGain?.disconnect();background?.disconnect();background=null
    buffers.clear();failures.clear();gates.clear()
    ac=context;out=destination;musicPending=null;music=null;musicNode=null;musicGain=null;lastMusicLevel=-1
    if(ac&&out){
      // Music and continuous ambience share a peak guard; hits, UI and voices
      // still go through their original routing and the player's master.
      if(ac.createDynamicsCompressor){
        background=ac.createDynamicsCompressor()
        background.threshold.value=-8
        background.knee.value=6
        background.ratio.value=4
        background.attack.value=.004
        background.release.value=.19
        background.connect(out)
      }
      try{
        music=makeMedia();music.crossOrigin='anonymous';music.loop=true;music.preload='none'
        music.addEventListener?.('error',()=>{
          const key=music?.dataset.stageTrack
          if(key){onMusic?.(key,'error');onError?.(key)}
        })
        musicGain=ac.createGain();musicGain.gain.value=0;musicNode=ac.createMediaElementSource(music)
        musicNode.connect(musicGain).connect(background??out)
      }catch {music=null}
      preload(scene)
      playMusic();syncBed()
    }
  }
  function sync(next,{weatherOn=true,nightOn=false}={}){
    weather=weatherOn;night=nightOn
    const nextScene=next==='menu'||ARENAS[next]?next:null
    if(nextScene!==scene){
      generation++;scene=nextScene;stopShots();gates.clear();duckUntil=0;batDuckUntil=0
      preload(scene)
    }
    playMusic();syncBed()
  }
  function menu(kind){
    if(scene!=='menu')return
    playMusic()
    emit(MENU[kind],{group:'menu',level:kind==='versus'?.31:.24,stale:.38,gap:.062})
  }
  function startRound(arena,first=false){
    contacts=new WeakSet();throws=new WeakSet()
    if(first){
      bridgeEpoch++
      bridgeTime=0;thunderIndex=0
      bridgeBatCount=0;batPending=false;batFailures=0;nextBat=BRIDGE_BAT_FIRST_AT;batDuckUntil=0
      bridgeNightIndex=0;nextNight=BRIDGE_NIGHT_FIRST_AT
    }
    if(scene===arena&&first){
      const key=ARENAS[arena]?.open
      if(key)emit(key,{group:'entrance',level:.23,stale:1.3})
    }
  }
  function roundLive(arena){
    if(scene===arena)emit(ARENAS[arena]?.round,{group:'round',level:.17,stale:.55})
  }
  function ground(arena,contacts=[]){
    const profile=ARENAS[scene]
    if(!profile||arena!==scene||!contacts.length)return
    for(const event of contacts){
      const land=event.kind==='landing'
      const last=variations.get(scene)??0
      const key=land?profile.land:profile.steps[last%profile.steps.length]
      if(!land)variations.set(scene,last+1)
      emit(key,{group:'ground:'+Number(land)+':'+(event.index??0),pan:2*event.x-1,
        level:(GROUND_LEVEL[key]??(land?.29:.23))*value(.7+(event.amount??0),.7,1.22),span:land?.69:.39,gap:land?.24:.17})
    }
  }
  function track(node){
    oneShots.add(node)
    node.addEventListener?.('ended',()=>oneShots.delete(node),{once:true})
  }
  function impact(events=[],fighters=[],worldWidth=1200){
    if(!ARENAS[scene]||ac?.state!=='running')return
    for(const event of events){
      const c=event?.contact
      if(!['hit','block'].includes(c?.kind)||event.audioOnly||contacts.has(event))continue
      const blocked=c.kind==='block'||event.blocked
      if(!blocked&&(event.hit===false||event.damage===0))continue
      contacts.add(event)
      const key=approvedImpactKey(event,fighters)
      const step=event.presentation==='joziel-overload'?Number(/^overload-energy-([123])$/.exec(event.cue??'')?.[1]):0
      const scale=step?[.82,1,1.20][step-1]:event.cue==='overload-expel'?1.31:event.knockout?1.22:1
      const hasColor=key&&emit(key,{group:'impact:'+key,gap:.11,level:IMPACT_LEVEL[key]*scale,span:.85,pan:2*(c.x??worldWidth/2)/worldWidth-1})
      const heavy=!blocked&&(event.knockout||event.powered||event.strength>=.66||/heavy|uppercut|throw/.test(event.move??c.move??''))
      const group='contact:'+String(event.target??'any'),now=ac.currentTime
      if(now-(gates.get(group)??-Infinity)<.042)continue
      gates.set(group,now)
      if(playBodyContact(ac,out,{zone:blocked?'block':heavy?'body':c.zone??event.zone,blocked,
        strength:blocked?.34:heavy?.89:.39,layer:hasColor?.57:1,onStart:track}))onCue?.(blocked?'cue/block':heavy?'cue/hit-heavy':'cue/hit-light')
    }
  }
  function sweep(group,{from,to,volume,duration,type='sine'}){
    if(!ARENAS[scene]||!out||ac?.state!=='running'||!ac.createOscillator)return
    const t=ac.currentTime
    if(t-(gates.get(group)??-Infinity)<.12)return
    gates.set(group,t)
    const node=ac.createOscillator(),gain=ac.createGain()
    node.type=type
    node.frequency.setValueAtTime(from,t)
    node.frequency.exponentialRampToValueAtTime(to,t+duration)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+.016)
    gain.gain.exponentialRampToValueAtTime(.001,t+duration)
    node.connect(gain).connect(out)
    track(node);node.onended=()=>{node.disconnect();gain.disconnect()}
    node.start(t);node.stop(t+duration+.01)
    onCue?.('cue/'+group.split(':')[0])
  }
  function projectiles(shots=[],fighters=[]){
    for(const shot of shots){
      if(!shot||shot.drop||throws.has(shot))continue
      throws.add(shot)
      const id=fighters[shot.owner]
      const pitch=shot.binary||id==='aria'?790:shot.baqueta?355:240
      sweep('throw:'+String(shot.owner),{from:pitch,to:pitch*(id==='aria'?1.24:.57),duration:.133,volume:.083,
        type:shot.baqueta?'triangle':'sine'})
    }
  }
  function release(id,index){
    if(!['aria','joziel'].includes(id))return
    sweep('release:'+index,{from:id==='aria'?530:178,to:id==='aria'?850:92,duration:.16,volume:.10,
      type:id==='aria'?'sine':'triangle'})
  }
  function thunder(){
    if(scene!=='bridge'||!weather)return
    emit(THUNDER[thunderIndex++%THUNDER.length],{group:'thunder',level:thunderIndex%2?.43:.35,gap:5,stale:.38})
  }
  function bridgeBat(){
    // The ordinary bridge has one audible arrival cue even when animated
    // weather is off. Repeats are sparse and belong to weather-on modes.
    const allowed=()=>bridgeBatCount===0||weather
    if(!allowed()||batPending||bridgeTime<nextBat)return
    const epoch=bridgeEpoch,key=BRIDGE_BATS[batFailures%BRIDGE_BATS.length]
    const launch=emit(key,{group:'bridge-bat',level:bridgeBatCount===0?BRIDGE_BAT_FIRST_GAIN:BRIDGE_BAT_REPEAT_GAIN,
      pan:bridgeBatCount%2?.32:-.32,stale:3,gap:.58,permitted:()=>epoch===bridgeEpoch&&allowed(),
      onStart(t,len){
        if(epoch!==bridgeEpoch)return
        batPending=false;batFailures=0;bridgeBatCount++
        nextBat=bridgeTime+(night?BRIDGE_BAT_FOLLOW_DELAY:BRIDGE_BAT_FOLLOW_DELAY+8)
        batDuckUntil=Math.max(batDuckUntil,t+len+.05)
        updateMusic()
        updateBed()
      },
      onMiss(interrupted){
        if(epoch!==bridgeEpoch)return
        batPending=false
        if(!interrupted)batFailures++
        nextBat=bridgeTime+(interrupted?.28:batFailures<2?.65:15.5)
      }
    })
    batPending=launch===true
  }
  function tick(dt){
    updateMusic();syncBed();updateBed()
    if(scene!=='bridge'||ac?.state!=='running')return
    bridgeTime+=Math.max(0,dt)
    bridgeBat()
    if(!weather||!night||bridgeTime<nextNight)return
    const index=bridgeNightIndex++%BRIDGE_NIGHT.length
    const [key,level,span]=BRIDGE_NIGHT[index],epoch=bridgeEpoch
    nextNight=bridgeTime+BRIDGE_NIGHT_FOLLOW_DELAYS[index]
    emit(key,{group:'night',level,span,pan:index%2?.44:-.44,gap:10,stale:.75,
      permitted:()=>epoch===bridgeEpoch&&weather&&night})
  }
  function retryMusic(){if(music?.error)music.load();playMusic()}
  function duck(seconds=.4){if(ac){duckUntil=Math.max(duckUntil,ac.currentTime+seconds);updateMusic()}}
  return {connect,sync,preload,startRound,roundLive,ground,impact,projectiles,release,thunder,tick,duck,menu,retryMusic}
}

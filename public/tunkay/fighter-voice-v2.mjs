import {comboVoiceKey,comboVoiceDuration,COMBO_V3_BASE} from './combo-voice-v3.mjs?v=fuego-voices-v3-1'
import {VOICE_V2_CATALOG as catalog} from './fighter-voice-catalog-v2.mjs'
export const FIGHTER_VOICE_V2_BASE='https://pub-a13328795bd948f88f03c7671a60d6c7.r2.dev/fuego/audios/combate/v2/'
const overloadVoiceBase=new URL('./audio/joziel-overload/',import.meta.url).href
const overloadChargeKey='joziel/und/charge.mp3'
const overloadCues=Object.freeze({'overload-energy-1':1,'overload-energy-2':2,'overload-energy-3':3,'overload-expel':4})
export function overloadVoiceStage(e){
  if(e?.character!=='joziel'||e.presentation!=='joziel-overload'||e.kind!=='power-beat'||e.blocked||!(e.confirmedOverloadContact||(e.contact?.kind==='hit'&&e.hit===true)))return 0
  return Object.hasOwn(overloadCues,e.cue)?overloadCues[e.cue]:0
}
const fighters=new Set(['aria','joziel'])
export const isVoiceV2Fighter=id=>fighters.has(id)
const localized=new Set(['intro','air-recover','ko','trouble','victory','uppercut','ladder-finish','phase-cross','floor-portal','vortex'])
// Cut the measured silence at both ends of the sustain loop, not from the source MP3.
const chargeLoop={aria:[.11,2.56],joziel:[.24,1.96]}
// [asset start, duration] from 30 ms RMS analysis of the approved MP3s.
// The bank includes several takes per file. Combat never plays the second take.
const trims=Object.freeze({
  aria:{'effort-light':[.112,.257],'effort-heavy':[.234,.318],'pain-light':[.052,.30],
    'pain-heavy':[.138,.41],'pain-launch':[.188,.51]},
  joziel:{'effort-light':[.052,.26],'effort-heavy':[.129,.405],'pain-light':[.378,.275],
    'pain-heavy':[.050,.42],'pain-launch':[.084,.50],laugh:[3.91,.64]}
})
export function voiceReactionSlice(key){
  const [id,lang,name]=String(key).split('/')
  return lang==='und'?trims[id]?.[name?.replace(/\.mp3$/,'')]:undefined
}
function reactionRank(event){return event==='pain-launch'?3:event==='pain-heavy'?2:1}
export function createVoiceHitBuffers({base=FIGHTER_VOICE_V2_BASE,load=globalThis.fetch}={}){
  let ctx,bus
  const ready=new Map()
  function connect(context,destination){
    if(ctx===context&&bus===destination)return
    ctx=context;bus=destination;ready.clear()
    if(!ctx||!bus||!load)return
    const items=Object.entries(trims).flatMap(([id,names])=>Object.keys(names).map(name=>id+'/und/'+name+'.mp3')).concat(overloadChargeKey)
    for(const key of items){
      const local=key===overloadChargeKey||key==='joziel/und/effort-light.mp3'||key==='joziel/und/effort-heavy.mp3'
      void load((local&&base===FIGHTER_VOICE_V2_BASE?overloadVoiceBase:base)+key).then(async r=>r.ok?context.decodeAudioData(await r.arrayBuffer()):null)
        .then(buffer=>{if(ctx===context&&buffer)ready.set(key,buffer)}).catch(()=>{})
    }
  }
  function play(key,amp,pan=0,{sustain=false}={}){
    const buffer=ready.get(key),slice=sustain&&key===overloadChargeKey?[chargeLoop.joziel[0],chargeLoop.joziel[1]-chargeLoop.joziel[0]]:voiceReactionSlice(key)
    if(!buffer||!slice||ctx?.state!=='running'||!bus)return null
    const [start,max]=slice,len=Math.min(max,buffer.duration-start)
    if(len<=.05)return null
    const node=ctx.createBufferSource(), gain=ctx.createGain(), now=ctx.currentTime
    const p=ctx.createStereoPanner?.()
    node.buffer=buffer
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(amp,now+.009)
    if(sustain){node.loop=true;node.loopStart=start;node.loopEnd=start+len}
    else{gain.gain.setValueAtTime(amp,now+len-.033);gain.gain.linearRampToValueAtTime(0,now+len)}
    if(p){p.pan.value=pan;node.connect(gain).connect(p).connect(bus)}
    else node.connect(gain).connect(bus)
    node.onended=()=>{node.disconnect();gain.disconnect();p?.disconnect()}
    if(sustain)node.start(now,start)
    else node.start(now,start,len)
    return {span:sustain?Infinity:len,loopSpan:sustain?len:0,release(){
      if(!sustain)return
      const t=ctx.currentTime;gain.gain.cancelScheduledValues(t)
      gain.gain.setValueAtTime(amp,t+RELEASE_HOLD)
      gain.gain.linearRampToValueAtTime(0,t+RELEASE_HOLD+RELEASE_FADE)
      node.stop(t+RELEASE_HOLD+RELEASE_FADE+.012)
    },stop(){
      try{
        const t=ctx.currentTime
        gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.004)
        node.stop(t+.017)
      }catch{}
    }}
  }
  return {connect,play}
}
const priority={'overload-effort':4,combo:4,entry:5,recovery:6,ko:10,charge:5,floor:2,hurt:3,attack:1,shot:2,cross:3,portal:3,ladder:6,laugh:6,danger:4,victory:7}
const languageCode=value=>String(value??'').toLowerCase().trim().split(/[-_]/,1)[0]
const supportedLanguage=value=>['es','en','ja'].includes(value)
export function voiceV2Language(value){
  const x=languageCode(value)
  return supportedLanguage(x)?x:'es'
}
export function resolveVoiceV2Language(fromLink,fromDevice){
  const x=languageCode(fromLink)
  return supportedLanguage(x)?x:voiceV2Language(fromDevice)
}
export function voiceV2Key(id,locale,event){
  const lang=localized.has(event)||event.startsWith('vs-')?locale:'und'
  const key=[id,lang,event+'.mp3'].join('/')
  return Object.hasOwn(catalog,key)?key:null
}
export function voiceV2Event(id,cue,{state='',strength=.5,launched=false}={}){
  if(cue==='hurt')return (launched||/^(air-hit|front-air|back-air)$/.test(state))?'pain-launch':strength>=.67?'pain-heavy':'pain-light'
  if(cue==='attack')return id==='joziel'&&state==='melee-uppercut'?'uppercut':strength>=.67?'effort-heavy':'effort-light'
  if(cue==='cross'||cue==='portal'||cue==='shot')return id==='aria'?{cross:'phase-cross',portal:'floor-portal',shot:'vortex'}[cue]:null
  return {entry:'intro',recovery:'air-recover',ko:'ko',charge:'charge',floor:'pain-launch',fall:'pain-launch',danger:'trouble',victory:'victory',ladder:'ladder-finish',laugh:'laugh'}[cue]??null
}
// Release keeps the ongoing growl audible, then fades into the effect.
export const RELEASE_HOLD=.16
export const RELEASE_FADE=.36
export function chargeReleaseLevel(elapsed){return Math.max(0,Math.min(1,1-(elapsed-RELEASE_HOLD)/RELEASE_FADE))}
export function createFighterVoiceV2({language='es',level=(a,n)=>a.volume=n,forget,active=()=>true,
  create=()=>new Audio(),clock=()=>performance.now()/1000,base=FIGHTER_VOICE_V2_BASE,transient,comboCatalog}={}){
  let locale=voiceV2Language(language)
  const slots=[null,null],entries=new WeakMap(),used=new WeakMap(),last=[null,null],lastPain=[null,null],chargeAttempt=[null,null]
  const setLanguage=value=>{locale=voiceV2Language(value)}
  const encounters=new Map(), sampleTimes=new WeakMap(), chargeCycles=[null,null]
  function stopFor(index){
    const x=slots[index];if(!x)return
    slots[index]=null
    x.hit?.stop()
    if(x.audio){x.audio.pause();forget?.(x.audio)}
    x.resolve()
  }
  function interruptOnContact(match,index){
    const voice=slots[index]
    if(voice?.match!==match||!['laugh','charge','attack','overload-effort','combo','hurt','floor'].includes(voice.cue))return false
    stopFor(index)
    return true
  }
  function interruptLaugh(match,index){
    const voice=slots[index]
    if(voice?.match!==match||voice.cue!=='laugh')return false
    stopFor(index)
    return true
  }
  // The round may wait for its own defeated fighter, never an idle winner,
  // a muted source or a request held indefinitely by the browser.
  function knockoutPending(match,index){
    const x=slots[index],now=clock()
    return Boolean(x?.match===match&&x.cue==='ko'&&now<x.until&&now<x.koDeadline&&
      x.audio&&!x.audio.ended&&!x.audio.muted&&x.audio.volume>.01)
  }
  function playbackPosition(match,index){
    const voice=slots[index]
    if(!match||voice?.match!==match)return null
    if(voice.hit){
      const now=clock()
      const elapsed=Math.max(0,now-voice.start), sampleTime=voice.hit.loopSpan?elapsed%voice.hit.loopSpan:elapsed
      return now<voice.until?{key:voice.key,seconds:voice.offset+sampleTime}:null
    }
    if(!voice.started||voice.audio.paused||voice.audio.ended||voice.audio.seeking||voice.audio.readyState<2||voice.audio.muted||voice.audio.volume<=.01)return null
    return {key:voice.key,seconds:voice.audio.currentTime}
  }
  function speakingCue(match,index){
    const voice=slots[index]
    return voice?.match===match&&(!voice.audio||!voice.audio.paused)?voice.cue:null
  }
  function has(match,index,cue,opts){const id=match?.fighters?.[index];return Boolean(isVoiceV2Fighter(id)&&voiceV2Key(id,locale,voiceV2Event(id,cue,opts)??''))}
  function run(match,index,cue,key,opts={}){
    const id=match.fighters[index],now=clock(),old=slots[index],slice=voiceReactionSlice(key)
    const pain=cue==='hurt'?reactionRank(key.split('/').at(-1).slice(0,-4)):0
    const rank=pain?pain+2:priority[cue]??2
    if(!active(match))return false
    // Same recording can arrive from a move transition and its contact cue.
    // Rate-limit the recording itself, not just the name of the event.
    let samples=sampleTimes.get(match)
    if(!samples)sampleTimes.set(match,samples=[new Map(),new Map()])
    const gap=cue==='attack'&&(slice?.[1]??1)<.5 ? .68 : cue==='hurt'||cue==='fall' ? 1.05 :
      ['combo','cross','portal','shot','recovery','ladder'].includes(cue)?2.8:0
    if(gap&&now-(samples[index].get(key)??-Infinity)<gap)return false
    const previousPain=lastPain[index]
    const escalates=pain&&previousPain?.match===match&&pain>previousPain.rank&&now-previousPain.at>=.18
    const interruptsCharge=pain&&old?.cue==='charge'&&opts.state!=='charge'
    if(old?.match===match&&(old.cue==='ko'||old.rank>=rank)&&!interruptsCharge&&!(escalates&&old.cue==='hurt'))return false
    if(pain&&previousPain?.match===match&&now-previousPain.at<.49&&!escalates)return false
    if(cue==='fall'&&previousPain?.match===match&&now-previousPain.at<.6)return false
    const prev=last[index], interval=cue==='overload-effort'?.24:cue==='attack'&&slice ? .32:.72
    if(prev?.match===match&&now-prev.at<interval&&rank<=prev.rank&&cue!=='charge'&&!pain)return false
    stopFor(index)
    const amp=opts.amp??(cue==='combo'?.72:cue==='charge'?.77:cue==='attack'?.54:cue==='hurt'?(pain===1?.66:.73):.91)
    function reported(at){
      samples[index].set(key,at)
      last[index]={match,at,rank}
      if(pain)lastPain[index]={match,at,rank:pain}
      if(pain||cue==='ko')match.onHurtVocal?.(id,index,key)
      match.onFighterVocal?.(id,index,key,cue)
    }
    const hit=(slice||opts.sustain)&&transient?.play(key,amp,opts.pan,{sustain:opts.sustain})
    if(hit){
      const x={match,hit,cue,key,start:now,offset:slice?.[0]??chargeLoop.joziel[0],rank,until:now+hit.span,release:null}
      slots[index]=x;x.finished=new Promise(ok=>x.resolve=ok)
      reported(now)
      return true
    }
    const a=create(),span=slice?.[1]??(opts.durationMs??catalog[key]??1200)/1000
    const x={match,audio:a,cue,key,rank,amp,begins:now,until:now+span+.28,koDeadline:cue==='ko'?now+6.4:0,release:null,slice}
    slots[index]=x
    x.finished=new Promise(ok=>x.resolve=ok)
    a.preload='auto'
    a.loop=cue==='charge'
    x.loop=cue==='charge'?chargeLoop[id]:null
    a.src=(opts.audioBase??(cue==='ko'&&base===FIGHTER_VOICE_V2_BASE?overloadVoiceBase:base))+key
    const start=x.loop?.[0]??slice?.[0]
    if(start!==undefined){
      const seek=()=>{if(slots[index]===x&&a.currentTime<start)try{a.currentTime=start}catch{}}
      seek()
      a.addEventListener('loadedmetadata',seek,{once:true})
    }
    level(a,amp)
    function end(){if(slots[index]===x)stopFor(index)}
    a.addEventListener('ended',end,{once:true})
    a.addEventListener('error',end,{once:true})
    try{
      Promise.resolve(a.play()).then(()=>{
        if(slots[index]!==x)return
        if(!active(match)){end();return}
        x.started=true
        x.begins=clock()
        x.until=x.begins+(slice?span:Number.isFinite(a.duration)?a.duration:span)+(slice ? .10:.25)
        reported(x.begins)
      }).catch(end)
    }catch{end()}
    return slots[index]===x
  }
  function play(match,i,cue,opts={}){
    const id=match?.fighters?.[i]
    if(!isVoiceV2Fighter(id))return undefined
    const ev=voiceV2Event(id,cue,opts),key=ev&&voiceV2Key(id,locale,ev)
    if(!key)return false
    let seen=used.get(match)
    if(!seen)used.set(match,seen=new Set())
    const once=['ko','danger','victory','laugh'].includes(cue), token=i+':'+cue
    if(once&&seen.has(token))return false
    if(!run(match,i,cue,key,opts))return false
    if(once)seen.add(token)
    return true
  }
  function playCombo(match,i,line,opts={}){
    const id=match?.fighters?.[i],key=comboVoiceKey(id,locale,line,comboCatalog)
    if(!key||slots[i]?.cue==='laugh'||slots[i]?.cue==='victory')return false
    return run(match,i,'combo',key,{...opts,audioBase:COMBO_V3_BASE,durationMs:comboVoiceDuration(key,comboCatalog)})
  }
  function playOverload(match,index,stage){
    if(match.fighters?.[index]!=='joziel')return false
    if(stage===4)return release(match,index)
    if(stage===3)return run(match,index,'charge',overloadChargeKey,{sustain:true,amp:1.13,audioBase:overloadVoiceBase})
    if(stage===1||stage===2){
      const key='joziel/und/effort-'+(stage===1?'light':'heavy')+'.mp3'
      return run(match,index,'overload-effort',key,{amp:stage===1?.91:1.10,audioBase:overloadVoiceBase})
    }
    return false
  }
  function entry(match){
    if(entries.has(match)||match.round!==1||!active(match))return
    const ids=match.fighters, mark={until:clock()}
    entries.set(match,mark)
    const pair=ids.slice().sort().join('/')
    const n=encounters.get(pair)??0
    encounters.set(pair,n+1)
    const variant=['a','b','c'][n%3]
    const dual=pair==='aria/joziel'
    const order=dual?[ids.indexOf(variant==='b'?'joziel':'aria'),ids.indexOf(variant==='b'?'aria':'joziel')]:[0,1]
    const lines=order.flatMap(i=>{
      const id=ids[i],other=ids[1-i]
      if(!isVoiceV2Fighter(id))return []
      const vs=dual?'vs-'+other+'-'+variant:['nayla','lore'].includes(other)?'vs-'+other:'intro'
      return [[i,voiceV2Key(id,locale,vs)??voiceV2Key(id,locale,'intro')]]
    })
    mark.until=clock()+lines.reduce((t,[,key])=>t+catalog[key]/1000+.5,0)
    void (async()=>{
      for(const [i,key] of lines){
        if(entries.get(match)!==mark||mark.cancelled||!active(match))break
        if(run(match,i,'entry',key))await slots[i]?.finished
      }
      mark.until=clock()
    })()
  }
  function ensureCharge(match,index){
    if(slots[index]?.match===match&&slots[index].cue==='charge'&&slots[index].release===null)return true
    if(chargeCycles[index]===match)return false
    const prev=chargeAttempt[index],now=clock()
    if(prev?.match===match&&now-prev.at<.31)return false
    chargeAttempt[index]={match,at:now}
    const started=play(match,index,'charge')
    if(started)chargeCycles[index]=match
    return started
  }
  function release(match,index){
    if(chargeCycles[index]===match)chargeCycles[index]=null
    const x=slots[index]
    if(x?.match!==match||x.cue!=='charge'||x.release!==null)return false
    x.release=clock()
    if(x.hit){x.until=x.release+RELEASE_HOLD+RELEASE_FADE;x.hit.release?.()}
    // Keep looping during the short roll-off; don't cut at an asset boundary.
    return true
  }
  function maintain(match){
    const now=clock()
    for(const [i,x] of slots.entries()){
      if(x?.match!==match)continue
      if(x.hit){if(now>=x.until)stopFor(i);continue}
      if(x.slice){
        const remaining=x.slice[0]+x.slice[1]-x.audio.currentTime
        if(remaining<=0||now>x.until){stopFor(i);continue}
        if(remaining<.04)level(x.audio,x.amp*Math.max(0,remaining/.04))
      }
      if(x.loop&&x.audio.currentTime>=x.loop[1]&&!x.audio.seeking)x.audio.currentTime=x.loop[0]
      if(x.release!==null){
        const k=chargeReleaseLevel(now-x.release)
        if(k===0)stopFor(i)
        else level(x.audio,x.amp*k)
      }else if(x.cue==='ko'&&!knockoutPending(match,i))stopFor(i)
      else if(x.cue!=='charge'&&now>x.until)stopFor(i)
      else if(x.cue==='charge'&&x.audio.paused&&now>x.until)stopFor(i)
    }
  }
  function tail(match,cue){
    const now=clock()
    const waiting=!cue||cue==='entry'?(entries.get(match)?.until??0)-now:0
    return Math.max(0,waiting,...slots.filter(x=>x?.match===match&&x.cue!=='charge'&&(!cue||x.cue===cue)).map(x=>x.until-now))
  }
  function stop(match){
    if(match){const e=entries.get(match);if(e){e.until=clock();e.cancelled=true}}
    stopFor(0);stopFor(1)
    chargeCycles.fill(null)
    chargeAttempt.fill(null)
  }
  return {play,playCombo,playOverload,entry,has,interruptLaugh,interruptOnContact,speakingCue,playbackPosition,knockoutPending,maintain,release,ensureCharge,tail,stop,setLanguage}
}

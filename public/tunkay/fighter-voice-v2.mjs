import {VOICE_V2_CATALOG as catalog} from './fighter-voice-catalog-v2.mjs'
export const FIGHTER_VOICE_V2_BASE='https://pub-a13328795bd948f88f03c7671a60d6c7.r2.dev/fuego/audios/combate/v2/'
const fighters=new Set(['aria','joziel'])
export const isVoiceV2Fighter=id=>fighters.has(id)
const localized=new Set(['intro','air-recover','ko','trouble','victory','uppercut','ladder-finish','phase-cross','floor-portal','vortex'])
// Cut the measured silence at both ends of the sustain loop, not from the source MP3.
const chargeLoop={aria:[.11,2.56],joziel:[.24,1.96]}
const priority={entry:5,recovery:6,ko:10,charge:5,floor:2,hurt:3,attack:1,shot:2,cross:3,portal:3,ladder:6,laugh:5,danger:4,victory:7}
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
  create=()=>new Audio(),clock=()=>performance.now()/1000,base=FIGHTER_VOICE_V2_BASE}={}){
  let locale=voiceV2Language(language)
  const slots=[null,null],entries=new WeakMap(),used=new WeakMap(),last=[null,null]
  const setLanguage=value=>{locale=voiceV2Language(value)}
  const encounters=new Map()
  function stopFor(index){
    const x=slots[index];if(!x)return
    slots[index]=null
    x.audio.pause()
    forget?.(x.audio)
    x.resolve()
  }
  function has(match,index,cue,opts){const id=match?.fighters?.[index];return Boolean(isVoiceV2Fighter(id)&&voiceV2Key(id,locale,voiceV2Event(id,cue,opts)??''))}
  function run(match,index,cue,key){
    const id=match.fighters[index],now=clock(),old=slots[index],rank=priority[cue]??2
    if(!active(match))return false
    if(old?.match===match&&(old.cue==='ko'||old.rank>=rank))return false
    const prev=last[index]
    if(prev?.match===match&&now-prev.at<.72&&rank<=prev.rank&&cue!=='charge')return false
    stopFor(index)
    const a=create(),amp=cue==='charge'?.77:cue==='attack'?.67:cue==='hurt'?.74:.91
    const span=(catalog[key]??1200)/1000, x={match,audio:a,cue,rank,amp,begins:now,until:now+span+.32,release:null}
    slots[index]=x
    x.finished=new Promise(ok=>x.resolve=ok)
    a.preload='auto'
    a.loop=cue==='charge'
    x.loop=cue==='charge'?chargeLoop[id]:null
    a.src=base+key
    if(x.loop)a.addEventListener('loadedmetadata',()=>{
      if(slots[index]===x&&a.currentTime<x.loop[0])a.currentTime=x.loop[0]
    },{once:true})
    level(a,amp)
    function end(){if(slots[index]===x)stopFor(index)}
    a.addEventListener('ended',end,{once:true})
    a.addEventListener('error',end,{once:true})
    try{
      Promise.resolve(a.play()).then(()=>{
        if(slots[index]!==x)return
        if(!active(match)){end();return}
        x.begins=clock()
        x.until=x.begins+(Number.isFinite(a.duration)?a.duration:span)+.25
        last[index]={match,at:x.begins,rank}
        match.onFighterVocal?.(id,index,key,cue)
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
    const once=['ko','danger','victory'].includes(cue), token=i+':'+cue
    if(once&&seen.has(token))return false
    if(!run(match,i,cue,key))return false
    if(once)seen.add(token)
    return true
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
        if(entries.get(match)!==mark||!active(match))break
        if(run(match,i,'entry',key))await slots[i]?.finished
      }
      mark.until=clock()
    })()
  }
  function release(match,index){
    const x=slots[index]
    if(x?.match!==match||x.cue!=='charge'||x.release!==null)return false
    x.release=clock()
    // Keep looping during the short roll-off; don't cut at an asset boundary.
    return true
  }
  function maintain(match){
    const now=clock()
    for(const [i,x] of slots.entries()){
      if(x?.match!==match)continue
      if(x.loop&&x.audio.currentTime>=x.loop[1]&&!x.audio.seeking)x.audio.currentTime=x.loop[0]
      if(x.release!==null){
        const k=chargeReleaseLevel(now-x.release)
        if(k===0)stopFor(i)
        else level(x.audio,x.amp*k)
      }else if(x.cue!=='charge'&&now>x.until)stopFor(i)
      else if(x.cue==='charge'&&x.audio.paused&&now>x.until)stopFor(i)
    }
  }
  function tail(match,cue){
    const now=clock()
    const waiting=!cue||cue==='entry'?(entries.get(match)?.until??0)-now:0
    return Math.max(0,waiting,...slots.filter(x=>x?.match===match&&x.cue!=='charge'&&(!cue||x.cue===cue)).map(x=>x.until-now))
  }
  function stop(match){
    if(match){const e=entries.get(match);if(e)e.until=clock();entries.delete(match)}
    stopFor(0);stopFor(1)
  }
  return {play,entry,has,maintain,release,tail,stop,setLanguage}
}

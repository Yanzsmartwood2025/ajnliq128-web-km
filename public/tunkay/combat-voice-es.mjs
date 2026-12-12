// The media filenames are shared by the build fallback and optional CDN.
const fighters=new Set([]) // Private visual review excludes trial exports.
export const hasSpanishCombatVoice=id=>fighters.has(id)
const strong=/heavy|uppercut|spin|throw|combo|counter/
const priority={attack:0,guard:0,hurt:1,shot:1,cross:2,fall:2,rise:2,charge:2,entry:2,power:3,recovery:4,victory:4,ko:5}
const seconds={'01':2.7,'02':1.12,'03':2.1,'04':1,'05':1.3,'06':1.15,'07':2,'08':2.25,'09':1.4,'10':2.4,'11':.45,'12':.6,'13':2.6,'14':4.4,'15':2.75,'16':.55,'17':1,'18':.59,'19':.72,'22':.56,recovery:1.85}
export function mediaRoot(input){
  try{
    const u=new URL(input)
    return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?u.href.replace(/\/+$/,'')+'/':null
  }catch{return null}
}
export function spanishCombatSample(cue,state='',strength=.5){
  if(cue==='hurt')return strength>=.92?'13':strength>=.66?'12':'11'
  if(cue==='attack'){
    if(state==='melee-uppercut')return '02'
    if(state==='melee-combo')return '03'
    if(state==='melee-counter')return '04'
    if(state==='melee-throw')return '06'
    if(state.includes('air-'))return '18'
    if(/kick|sweep|spin|slide/.test(state))return '17'
    return '16'
  }
  return ({entry:'01',cross:'05',danger:'07',rise:'08',power:'09',victory:'10',ko:'14',charge:'15',guard:'19',recovery:'recovery',shot:'22'})[cue]??null
}
export function createSpanishCombatVoice({remoteBase,level,forget,active,clock=()=>performance.now()/1000,create=()=>new Audio()}={}){
  const remote=mediaRoot(remoteBase)
  const local='./audio/combat-es/'
  const voices=[null,null]
  // Preload the two time-sensitive positive cues, but not 44 other files.
  const initial=new Map([...fighters].map(id=>{
    const a=create()
    a.preload='auto'
    a.src=(remote??local)+id+'/recovery.m4a'
    return [id,a]
  }))
  function stop(index){
    const slot=voices[index]
    if(slot?.audio){slot.audio.pause();forget?.(slot.audio)}
    voices[index]=null
  }
  function play(match,index,cue,{state='',strength=.5}={}){
    const who=match?.fighters?.[index]
    if(!fighters.has(who))return undefined // Preserve the ordinary bank for other fighters.
    if(!active?.(match))return false
    const sample=spanishCombatSample(cue,state,strength)
    if(!sample)return false
    const at=clock()
    let slot=voices[index]
    if(slot?.match!==match)stop(index),slot=null
    const rank=priority[cue]??0
    const prev=slot?.last
    if(prev&&cue!=='recovery'&&cue!=='ko'&&(at-prev.at)<(cue==='attack'&&!strong.test(state)?1.18:.55)&&rank<=prev.rank)return false
    if(slot&&slot.until>at&&rank<=slot.rank&&cue!=='recovery'&&cue!=='ko')return false
    if(slot&&slot.rank===5&&slot.until>at)return false
    stop(index)
    const rel=who+'/'+sample+'.m4a'
    const playable=cue==='recovery'&&initial.has(who)?initial.get(who):create()
    initial.delete(cue==='recovery'?who:'')
    playable.preload='auto'
    level?.(playable,cue==='attack'?.68:cue==='hurt'?.74:.91)
    const item={match,audio:playable,until:at+(seconds[sample]??1.3),rank,last:{at,rank}}
    voices[index]=item
    const launch=(base)=>{
      if(voices[index]!==item||!active?.(match))return
      const url=base+rel
      if(!playable.src?.endsWith('/'+rel)||base===local&&remote)playable.src=url
      try{playable.currentTime=0}catch{}
      void Promise.resolve(playable.play()).then(()=>{
        if(voices[index]!==item)return
        if(Number.isFinite(playable.duration))item.until=clock()+playable.duration
        match.onFighterVocal?.(who,index,sample,cue)
      }).catch(error=>{
        if(error?.name!=='AbortError'&&base!==local)launch(local)
        else if(voices[index]===item){item.until=clock();item.rank=-1}
      })
    }
    launch(remote??local)
    return true
  }
  return {
    play,
    stop(){stop(0);stop(1)},
    stopFor(match,index){if(voices[index]?.match===match)stop(index)},
    tail(match){return Math.max(0,...voices.filter(s=>s?.match===match).map(s=>s.until-clock()))}
  }
}

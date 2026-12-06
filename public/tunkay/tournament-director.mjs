// Browser-neutral tournament rundown. The renderer drives timers and supplies
// authoritative match results. Nothing here connects to a streaming service.
const DEFAULTS=Object.freeze({
  introSeconds:12, roundSeconds:60, rounds:3, adEveryMatches:0,
  adEveryMinutes:6, adSeconds:30, transitionSeconds:6,
  resultHoldSeconds:3.6, adUrl:'', maxMatches:0,
})
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const bounded=(value,fallback,min,max,integer=false)=>{
  if(!['string','number'].includes(typeof value)||(typeof value==='string'&&!value.trim()))return fallback
  const n=Number(value)
  return Number.isFinite(n)?clamp(integer?Math.round(n):n,min,max):fallback
}

export function tournamentSettings(settings={}){
  if(!settings||typeof settings!=='object')settings={}
  const d=DEFAULTS
  return Object.freeze({
    introSeconds:bounded(settings.introSeconds,d.introSeconds,0,180),
    roundSeconds:bounded(settings.roundSeconds,d.roundSeconds,15,600,true),
    rounds:bounded(settings.rounds,d.rounds,1,6,true),
    adEveryMatches:bounded(settings.adEveryMatches,d.adEveryMatches,0,50,true),
    adEveryMinutes:bounded(settings.adEveryMinutes,d.adEveryMinutes,0,240),
    adSeconds:bounded(settings.adSeconds,d.adSeconds,1,600),
    transitionSeconds:bounded(settings.transitionSeconds,d.transitionSeconds,0,60),
    resultHoldSeconds:bounded(settings.resultHoldSeconds,d.resultHoldSeconds,0,30),
    adUrl:typeof settings.adUrl==='string'?settings.adUrl.trim().slice(0,2048):'',
    maxMatches:bounded(settings.maxMatches,d.maxMatches,0,500,true),
  })
}

const timed=new Set(['intro','result','ad','transition'])
const epsilon=1e-7
const finiteTime=n=>Number.isFinite(n)&&n>0?n:0
const displaySeconds=n=>Math.max(0,Math.ceil(n-epsilon))
const safeNames=input=>Object.freeze([0,1].map((i)=>{
  const name=input?.[i]
  return typeof name==='string'&&name.trim()?name.trim().slice(0,60):'Luchador '+(i+1)
}))
const safeScore=input=>Object.freeze([0,1].map(i=>Number.isInteger(input?.[i])?clamp(input[i],0,6):0))
const safeWinner=w=>w===0||w===1?w:w==='draw'?'draw':null
const safeHP=input=>Array.isArray(input)&&input.length>=2&&input.slice(0,2).every(Number.isFinite)?
  input.slice(0,2).map(v=>clamp(v,0,100)):null
function resetObservations(){
  return {hp:null,loss:[0,0],lastCall:-Infinity,lead:null,nextLead:null,leadFor:0,favoriteHint:false}
}

export function createTournamentDirector({onEvent=()=>{}}={}){
  let phase='idle',remaining=0,settings=DEFAULTS,elapsedCombat=0,combatSinceAd=0
  let completedMatches=0,matchesSinceAd=0,matchId=null,serial=0,tournamentId=0,adId=null
  let lastCountdown=null,roundsSeen=new Set(),observation=resetObservations()
  const isActive=()=>phase!=='idle'&&phase!=='closed'
  const adDue=()=>Boolean((settings.adEveryMatches&&matchesSinceAd>=settings.adEveryMatches)||
    (settings.adEveryMinutes&&combatSinceAd+epsilon>=settings.adEveryMinutes*60))
  const getState=()=>Object.freeze({phase,remaining,active:isActive(),settings,matchId,tournamentId,adId,
    completedMatches,adPending:adDue(),elapsedCombat,combatSinceAd,matchesSinceAd})
  function emit(type,detail={}){
    onEvent(Object.freeze({type,phase,tournamentId,matchId,completedMatches,...detail}))
  }
  function enter(next,seconds=0){
    phase=next
    remaining=seconds
    lastCountdown=null
  }
  function announceCountdown(){
    if(phase!=='intro'&&phase!=='transition')return
    const seconds=displaySeconds(remaining)
    if(seconds===lastCountdown||seconds===0)return
    lastCountdown=seconds
    emit('countdown',{seconds})
  }
  function fight(){
    enter('fight')
    roundsSeen=new Set()
    observation=resetObservations()
    matchId=++serial
    emit('fight-start',{number:completedMatches+1,roundSeconds:settings.roundSeconds,rounds:settings.rounds})
  }
  function transition(){
    enter('transition',settings.transitionSeconds)
    const previous=tournamentId
    announceCountdown()
    if(phase==='transition'&&previous===tournamentId&&remaining<=epsilon)fight()
  }
  function close(reason){
    enter('closed')
    adId=null
    emit('closed',{reason})
  }
  function beginAd(){
    enter('ad',settings.adSeconds)
    adId=++serial
    emit('ad-start',{adId,adUrl:settings.adUrl,seconds:settings.adSeconds,
      matchesSinceAd,combatSinceAd})
  }
  function afterResult(){
    if(settings.maxMatches>0&&completedMatches>=settings.maxMatches)close('complete')
    else if(adDue())beginAd()
    else transition()
  }
  function endAd(reason,expectedId){
    if(phase!=='ad'||(expectedId!==undefined&&expectedId!==adId))return false
    const oldAd=adId
    adId=null
    combatSinceAd=0
    matchesSinceAd=0
    // Leave the ad phase before notifying a synchronous media/UI callback.
    enter('transition',settings.transitionSeconds)
    const previous=tournamentId
    emit('ad-end',{adId:oldAd,reason})
    if(phase==='transition'&&previous===tournamentId){
      announceCountdown()
      if(phase==='transition'&&previous===tournamentId&&remaining<=epsilon)fight()
    }
    return true
  }

  function start(options={}){
    if(isActive())return false
    settings=tournamentSettings(options)
    elapsedCombat=combatSinceAd=matchesSinceAd=completedMatches=0
    matchId=adId=null
    tournamentId++
    const previous=tournamentId
    enter('intro',settings.introSeconds)
    emit('intro',{seconds:settings.introSeconds,settings})
    if(phase==='intro'&&previous===tournamentId){
      announceCountdown()
      if(phase==='intro'&&remaining<=epsilon&&previous===tournamentId)fight()
    }
    return true
  }

  function advance(seconds){
    let left=finiteTime(seconds)
    const previous=tournamentId
    while(timed.has(phase)&&left>0&&previous===tournamentId){
      const step=Math.min(left,remaining)
      remaining=Math.max(0,remaining-step)
      left-=step
      if(remaining>epsilon){announceCountdown();break}
      if(phase==='intro'||phase==='transition')fight()
      else if(phase==='result')afterResult()
      else if(phase==='ad')endAd('timeout',adId)
    }
    return getState()
  }

  function validMatch(input){return phase==='fight'&&(input?.matchId===undefined||input.matchId===matchId)}
  function roundEnd(input={}){
    if(!validMatch(input)||!Number.isInteger(input.round)||input.round<1||input.round>settings.rounds||
      roundsSeen.has(input.round))return false
    roundsSeen.add(input.round)
    observation=resetObservations()
    emit('round-end',{round:input.round,winner:safeWinner(input.winner),names:safeNames(input.names),score:safeScore(input.score)})
    return true
  }
  function matchEnd(input={}){
    if(!validMatch(input))return false
    completedMatches++
    matchesSinceAd++
    enter('result',settings.resultHoldSeconds)
    const previous=tournamentId
    emit('match-end',{winner:safeWinner(input.winner),names:safeNames(input.names),score:safeScore(input.score),
      seconds:settings.resultHoldSeconds,adPending:adDue()})
    if(phase==='result'&&remaining<=epsilon&&previous===tournamentId)afterResult()
    return true
  }

  function combatTick(seconds,input={}){
    if(!validMatch(input)||input.active!==true)return false
    const delta=finiteTime(seconds)
    if(!delta)return false
    elapsedCombat+=delta
    combatSinceAd+=delta
    const current=safeHP(input.hp)
    if(!current)return true
    const o=observation, names=safeNames(input.names)
    if(o.hp){
      for(const i of [0,1]){
        if(current[i]>o.hp[i])o.loss[i]=0
        else o.loss[i]+=o.hp[i]-current[i]
      }
    }
    o.hp=current
    const diff=current[0]-current[1]
    const leader=Math.abs(diff)>=9?(diff>0?0:1):null
    if(leader===null||leader!==o.nextLead){o.nextLead=leader;o.leadFor=0}
    else o.leadFor+=delta
    // One shared commentary budget: a flurry of hits cannot fill the voice queue.
    if(elapsedCombat-o.lastCall<8)return true
    const victim=o.loss[0]>=o.loss[1]?0:1
    if(o.loss[victim]>=12&&current[victim]>0){
      const amount=o.loss[victim]
      o.lastCall=elapsedCombat
      o.loss=[0,0]
      emit('damage',{fighter:victim,attacker:1-victim,amount,hp:Object.freeze(current),names})
    }else if(leader!==null&&o.lead!==leader&&o.leadFor>=1.2){
      o.lead=leader
      o.lastCall=elapsedCombat
      emit('lead',{fighter:leader,margin:Math.abs(diff),hp:Object.freeze(current),names})
    }else if(!o.favoriteHint&&input.favorite!==undefined&&input.favorite===leader&&leader!==null){
      o.favoriteHint=true
      o.lastCall=elapsedCombat
      emit('favorite',{fighter:leader,hp:Object.freeze(current),names})
    }
    return true
  }

  return Object.freeze({start,advance,combatTick,roundEnd,matchEnd,getState,
    adEnded:(id)=>endAd('media-ended',id),skipAd:(id)=>endAd('skipped',id),
    stop:()=>{if(!isActive())return false;close('operator');return true},
  })
}

// Local-only event prototype. No account credentials, HTTP, SDKs, or playback side effects.
const TYPES=Object.freeze({tiktok:'gift',youtube:'superchat',facebook:'stars'})
const ID=/^[a-zA-Z0-9_.:-]{1,120}$/
const MINUTE=60_000
const goodId=value=>typeof value==='string'&&ID.test(value)
const sponsorCopy=value=>typeof value==='string'&&value.length<=120&&/^\p{L}[\p{L}\p{N}\p{M} .,'’¡!¿?&-]*$/u.test(value)
const positive=(value,fallback)=>Number.isSafeInteger(value)&&value>0?value:fallback

export function safeSupporterName(value){
  if(typeof value!=='string'||value.length>120||/(?:https?:|www\.)/i.test(value))return ''
  const safe=value.normalize('NFKC').replace(/[^\p{L}\p{N}\p{M} .'’_-]/gu,' ').replace(/\s+/g,' ').trim()
  return /^\p{L}/u.test(safe)?Array.from(safe).slice(0,28).join('').trim():''
}

export function createFuegoLiveQueue({
  now=Date.now, sponsors=[], giftLimit=24, dedupeLimit=1200, lineGapMs=2500, giftTtlMs=60_000
}={}){
  const allowed=new Map()
  for(const sponsor of sponsors){
    if(!goodId(sponsor?.id)||!sponsorCopy(sponsor?.name)||!sponsorCopy(sponsor?.line))continue
    allowed.set(sponsor.id,Object.freeze({id:sponsor.id,name:sponsor.name,line:sponsor.line}))
  }
  const giftCap=Math.min(100,positive(giftLimit,24)), seenCap=Math.min(5000,positive(dedupeLimit,1200))
  const lineGap=Number.isSafeInteger(lineGapMs)&&lineGapMs>=0?Math.max(0,lineGapMs):2500
  const giftTtl=Math.min(10*MINUTE, positive(giftTtlMs, MINUTE))
  const seen=new Map(), matchAds=new Map(), gifts=[]
  let lastLine=-Infinity, serial=0, highWater=0
  const clock=()=>{
    const t=now()
    if(!Number.isFinite(t))throw new TypeError('Invalid simulation clock')
    highWater=Math.max(highWater,t)
    return highWater
  }
  const cleanup=t=>{
    for(const [key,expires] of seen)if(t>=expires)seen.delete(key)
    for(const [key,task] of matchAds)if(t>=task.expires)matchAds.delete(key)
    while(gifts.length&&gifts[0].expires<=t)gifts.shift()
  }
  const mark=(key,t,ttl)=>{
    if(seen.has(key))return false
    // Fail closed when saturated. Evicting recent IDs would allow replay floods.
    if(seen.size>=seenCap)return false
    seen.set(key,t+ttl)
    return true
  }

  return Object.freeze({
    acceptSimulatedGift(event){
      const t=clock();cleanup(t)
      if(event?.source!=='simulation')return {status:'rejected-source'}
      if(typeof event.platform!=='string'||!Object.hasOwn(TYPES,event.platform)||TYPES[event.platform]!==event.type||
         !goodId(event.streamId)||!goodId(event.id))return {status:'invalid'}
      const {streak}=event
      if(streak!=null&&(!goodId(streak.id)||!['pending','final'].includes(streak.phase)))return {status:'invalid'}
      // Some platforms reuse the same transport ID for an entire streak. Only
      // remember a finalized receipt, so pending updates cannot swallow finals.
      if(streak?.phase==='pending')return {status:'pending'}
      const key=JSON.stringify([event.platform,event.streamId,streak?'streak':'event',streak?.id??event.id])
      if(seen.has(key))return {status:'duplicate'}
      if(!mark(key,t,15*MINUTE))return {status:'capacity'}
      if(gifts.length>=giftCap)return {status:'capacity'}
      const name=safeSupporterName(event.displayName)
      // Fixed copy: raw live chat, gift text, amounts and URLs never get voiced.
      const text=name?'¡Gracias, '+name+', por apoyar El Fuego!':'¡Gracias por apoyar El Fuego!'
      gifts.push({expires:t+giftTtl,task:Object.freeze({
        id:'gracias-'+(++serial),kind:'thanks',priority:'audience',source:'simulation',platform:event.platform,
        text,displayName:name||null
      })})
      return {status:'queued'}
    },

    acceptSimulatedGame(event){
      const t=clock();cleanup(t)
      if(event?.source!=='simulation')return {status:'rejected-source'}
      if(!goodId(event.matchId)||!['round-ended','match-ended'].includes(event.type))return {status:'invalid'}
      if(event.type==='round-ended')return {status:'round-not-eligible'}
      const key='match:'+event.matchId
      if(seen.has(key))return {status:'duplicate'}
      if(!mark(key,t,60*MINUTE))return {status:'capacity'}
      const sponsor=allowed.get(event.sponsorId)
      if(!sponsor)return {status:'no-approved-sponsor'}
      if(matchAds.size>=8)return {status:'capacity'}
      matchAds.set(event.matchId,{expires:t+45_000,task:Object.freeze({
        id:'pausa-'+(++serial),kind:'sponsor',priority:'scheduled',source:'simulation',
        matchId:event.matchId,sponsorId:sponsor.id,text:'Pausa de patrocinio: '+sponsor.name+'. '+sponsor.line
      })})
      return {status:'queued'}
    },

    next({phase,busy=false,matchId}={}){
      const t=clock();cleanup(t)
      // Only caller-declared quiet windows are eligible. Announcer and fight
      // audio take precedence; no task can change the match or trigger a call.
      if(busy||!['quiet-round','between-rounds','match-break'].includes(phase)||t-lastLine<lineGap)return null
      let task=gifts.shift()?.task
      if(!task&&phase==='match-break'&&goodId(matchId)){
        task=matchAds.get(matchId)?.task
        if(task)matchAds.delete(matchId)
      }
      if(task)lastLine=t
      return task??null
    },

    counts(){
      cleanup(clock())
      return Object.freeze({thanks:gifts.length,sponsors:matchAds.size})
    }
  })
}

export function fallbackAudioPlan(task,{voiceAvailable=false,audioEnabled=true}={}){
  if(task?.source!=='simulation'||!['thanks','sponsor'].includes(task.kind)||typeof task.text!=='string')return null
  const caption=task.text
  if(!audioEnabled)return {mode:'caption',caption}
  // Consumers may simulate missing/failed voice by passing false. Use no paid
  // TTS on fallback. A sponsor is never replaced by an unrelated sound.
  if(voiceAvailable)return {mode:'synthetic-preview',caption}
  if(task.kind==='thanks')return {mode:'local-cue',cue:'soft-thanks',caption}
  return {mode:'caption',caption}
}


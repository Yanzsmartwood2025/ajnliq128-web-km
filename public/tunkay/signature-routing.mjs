import {playBodyContact} from './contact-sound.mjs?v=each-impact-1'
import {signatureImpact,playSignatureSound,signatureLanding} from './signature-sound.mjs?v=each-impact-1'
import {playModernSound,modernSoundReady} from './modern-sound.mjs?v=voice-catalog-12'
import {isVoiceV2Fighter} from './fighter-voice-v2.mjs?v=fuego-sfx-timing-2'
import {fighterHurtId,fighterCuePool,voiceBank} from './fighter-voice-bank.mjs?v=voice-catalog-12'

const panAt=x=>Number.isFinite(x)?Math.max(-.64,Math.min(.64,(x-600)/650)):0
const heavy=new Set(['heavy-punch','uppercut','heavy-kick','air-kick','spin','low-spin','throw','counter','combo','braid'])

const announced=new WeakMap()
const floorEmitted=new WeakMap()
const voiceTimes=new WeakMap()

function seen(reg,ctx,e){return reg.get(ctx)?.has(e)??false}

function remember(reg,ctx,e){
  let contacts=reg.get(ctx)
  if(!contacts)reg.set(ctx,contacts=new WeakSet())
  if(contacts.has(e))return false
  contacts.add(e)
  return true
}
const blockedContact=e=>e.blocked||e.contact?.kind==='block'
const confirmedContact=e=>Boolean(e?.contact&&e.hit!==false&&(e.damage!==0||e.audioOnly||blockedContact(e)))
export function modernContactSample(event,power=false){
  // Only contacts confirmed by combat; intangible attacks and launch are silent here.
  if(!confirmedContact(event))return null
  const blocked=Boolean(event.blocked||event.contact.kind==='block')
  const baqueta=Boolean(event.baqueta||event.cue==='baqueta-burst')
  if(baqueta)return 'stick-hit'
  if(blocked)return null
  if(event.move==='eye-flash')return 'hit-light'
  if(event.move==='projectile')return 'hit-heavy'
  return (power&&event.kind!=='power-start')||event.powered||event.knockout||(event.strength??0)>=.66||
    heavy.has(event.move??event.contact.move)?'hit-heavy':'hit-light'
}
export const hurtSample=fighterHurtId
export function signatureOwnsHurt(fighter){return Boolean(voiceBank(fighter))}
const priority=(cue,strength)=>cue==='attack'?0:cue==='fall'?3:cue==='ko'?4:strength>=.67?3:strength>=.55?2:1
function voiceRecord(match,index,who){
  let slots=voiceTimes.get(match)
  if(!slots)voiceTimes.set(match,slots=new Map())
  let rec=slots.get(index)
  if(rec?.who!==who){
    rec={who,until:-Infinity,level:-1,bySample:new Map(),turn:new Map()}
    slots.set(index,rec)
  }
  return rec
}
export function emitSignatureVoice(audio,bus,match,index,cue,{strength=.5,pan=0,allowEscalation=false,fallback=null}={}){
  const authored=match?.spanishCombatVoice?.(index,cue,{strength,pan,state:match.players?.[index]?.state})
  if(authored!==undefined)return authored
  const who=match?.fighters?.[index],bank=voiceBank(who)
  if(!audio||audio.state!=='running'||!bus||!Number.isInteger(index)||!bank)return false
  const rec=voiceRecord(match,index,who)
  const t=Number.isFinite(audio.currentTime)?audio.currentTime:0
  const level=priority(cue,strength)
  const escalation=allowEscalation&&level>rec.level
  if(t<rec.until&&!escalation)return false
  const groups=fighterCuePool(who,cue,strength)
  const ready=groups.map(g=>g.filter(id=>modernSoundReady(audio,id))).find(g=>g.length)??[]
  const key=ready.join('|'),turn=ready.length?(rec.turn.get(key)??0)%ready.length:0
  const ordered=ready.slice(turn).concat(ready.slice(0,turn))
  const sample=ordered.find(id=>t-(rec.bySample.get(id)??-Infinity)>=bank.repeat)
  if(!sample){
    if(ready.length||typeof fallback!=='function'||cue!=='attack')return false
    const started=fallback()
    if(!started)return false
    rec.until=t+(started.duration??.35)
    rec.level=level;rec.stop=started.stop
    return true
  }
  const previous=t<rec.until&&escalation?rec.stop:null
  let stop, span
  if(!playModernSound(audio,bus,sample,{strength,pan,delay:previous?.025:0,onStart:(fn,duration)=>{stop=fn;span=duration}}))return false
  previous?.()
  rec.level=level;rec.stop=stop
  rec.until=t+Math.max(bank.hold,Number.isFinite(span)?span:0)
  rec.bySample.set(sample,t)
  rec.turn.set(key,ready.indexOf(sample)+1)
  if(cue==='hurt'||cue==='ko')match.onHurtVocal?.(who,index,sample)
  match.onFighterVocal?.(who,index,sample,cue)
  return true
}
export function signatureVoiceTail(audio,match){
  const authored=match?.spanishVoiceTail?.()??0
  if(!audio)return authored
  const slots=voiceTimes.get(match)
  return slots?Math.max(authored,...Array.from(slots.values(),rec=>rec.until-audio.currentTime)):authored
}
export function clearSignatureVoices(match){
  const slots=voiceTimes.get(match)
  if(!slots)return
  for(const rec of slots.values())rec.stop?.()
  voiceTimes.delete(match)
}
export function emitSignatureHurt(audio,bus,match,index,opts={}){
  return emitSignatureVoice(audio,bus,match,index,'hurt',opts)
}
export function emitSignatureContact(audio,bus,match,event,power=false,voiceBus=bus,delay=0){
  if(!audio||audio.state!=='running'||!bus||!confirmedContact(event))return false
  if(!remember(announced,audio,event))return true
  const attacker=event.character??match.fighters?.[event.source??event.fighter]
  const defender=event.defender??match.fighters?.[event.target]
  const baqueta=Boolean(event.baqueta||event.cue==='baqueta-burst')
  const blocked=Boolean(blockedContact(event))
  const strength=event.knockout?1:event.powered?.91:power?event.kind==='power-start'?.47:Math.min(.96,.61+(event.damage??0)*.045):event.strength??.5
  const move=event.move??event.contact.move
  const zone=event.contact.zone??event.zone??'body'
  const pan=panAt(event.contact.x)
  const modern=modernContactSample(event,power)
  // Each physical contact gets one immediate attack transient. Voice and
  // character accents are separate; neither can swallow the next contact.
  let mode=modern
  let played=playModernSound(audio,bus,modern,{strength:blocked?.27:strength,pan,delay})
  if(!played&&!blocked){
    const kind=signatureImpact({attacker,defender,move,blocked,knockout:event.knockout,strength,loreLimb:event.loreLimb??(event.powered?event.contact.limb:null),baqueta})
    played=playSignatureSound(audio,bus,kind,{strength,pan,delay})
    if(played)mode=kind
  }
  if(!played){
    played=playBodyContact(audio,bus,{blocked,zone,strength,delay})
    if(played)mode=blocked?'guard':zone+'-contact'
  }
  if(attacker==='lore'&&!blocked&&event.contact.kind==='hit')playModernSound(audio,bus,'lore-fire',{strength:event.powered||power?.90:.34,pan,delay})
  if(played)match.onImpactSound?.({target:event.target,move:move??event.cue,zone,kind:blocked?'block':'hit',mode})
  if(!blocked&&!(event.audioOnly&&isVoiceV2Fighter(defender)&&!event.confirmedOverloadContact)){
    const heavyReaction=event.knockout||event.powered||move==='projectile'||(!power&&modern==='hit-heavy')||(power&&event.kind!=='power-start'&&((event.damage??0)>=7||strength>=.83))
    const ko=event.knockout??(match.players?.[event.target]?.hp===0)
    const heard=!ko&&match.emitContactHurt?.(event,event.target,defender,{pan})
    if(!heard)emitSignatureVoice(audio,voiceBus,match,event.target,ko?'ko':'hurt',{strength:ko?1:heavyReaction?Math.max(.73,strength):Math.min(.64,strength),pan,allowEscalation:heavyReaction||ko})
  }
  return played
}

// Call after tick(). Never read aged visual bursts or infer hits from an HP
// or animation change: several contacts (or a guard) can share those values.
export function emitCombatImpactSounds(audio,bus,match,voiceBus=bus){
  if(!audio||audio.state!=='running'||!bus)return []
  const played=[]
  for(const event of match.impactAudioEvents??[]){
    if(seen(announced,audio,event))continue
    const limb=(match.loreLimbEvents??[]).find(e=>e.kind==='hit'&&e.target===event.target&&e.move===event.move)
    if(limb)event.loreLimb=limb.limb
    const power=event.kind?.startsWith('power-')??false
    // If two contacts arrive in one update, space their attack transients
    // slightly so a hit-trade or tight authored combo doesn't sound like one.
    if(emitSignatureContact(audio,bus,match,event,power,voiceBus,Math.min(.06,played.length*.02)))played.push(event)
  }
  return played
}

export function emitSignatureFloor(audio,bus,match,before,floor,voiceBus=bus){
  if(!audio||audio.state!=='running')return 0
  let n=0
  for(const [i,p] of match.players.entries()){
    // Ground contact isn't a character effect; extend it to the full roster.
    const raw=match.fighters?.[i]
    const tag=signatureLanding(before[i],p,raw,floor,{common:true})
    if(!tag)continue
    const opts={strength:tag==='fall'?.84:.41,pan:panAt(p.x)}
    if(playModernSound(audio,bus,tag,opts)||playSignatureSound(audio,bus,tag,opts)){
      n++
      match.onFloorSound?.(tag,i)
    }
    if(tag==='fall'&&p.hp>0)emitSignatureVoice(audio,voiceBus,match,i,'fall',opts)
  }
  for(const b of match.baquetaEvents??[]){
    if(!remember(floorEmitted,audio,b))continue
    const opts={strength:.61,pan:panAt(b.x)}
    if(playModernSound(audio,bus,'stick-floor',opts)||playSignatureSound(audio,bus,'baqueta-floor',opts))n++
  }
  return n
}

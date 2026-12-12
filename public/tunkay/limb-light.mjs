import {fighterSpriteScale} from './fighter-scale.mjs?v=flama-20261212-r2'
import {grippingStickCenter,NAYLA_STICK_ART_LENGTH} from './nayla-baquetas.mjs?v=flama-20261212-r2'
import {authoredMeleeTip} from './melee-contact.mjs?v=flama-20261212-r2'

// Atlas-space landmarks, stored per facing: source sheets are not mirrors.
const DRUM_HANDS=[
  [[[111,65],[68,96]],[[79,69],[123,89]],[[149,60],[119,91]],[[124,70],[95,80]]],
  [[[79,61],[123,88]],[[80,57],[113,88]],[[38,57],[102,90]],[[71,63],[104,86]]],
]
const CHARGE_HANDS={
  joziel:[[[121,145],[124,145],[121,151],[130,157],[135,161],[139,144],[146,140],[119,147]],[[61,144],[63,139],[75,165],[56,157],[58,164],[61,149],[49,143],[67,149]]],
}
const ANGLES=[[-.95,.52],[-1.43,.25],[-.62,-.37],[-1.03,-.15]]
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))

export function naylaDrumSticks(frame,left){
  const index=(Math.max(0,Math.floor(frame*24)))%4
  return DRUM_HANDS[Number(left)][index].map(([x,y],i)=>{
    const angle=left?Math.PI-ANGLES[index][i]:ANGLES[index][i]
    return {...grippingStickCenter(x,y,angle),angle,length:NAYLA_STICK_ART_LENGTH}
  })
}
function locate(actor,fighter,stem,x,y,offset){
  const scale=fighterSpriteScale(fighter,stem)
  return {x:actor.x+(x-96)*scale.x,y:actor.y+offset+(y-scale.soleRow)*scale.y}
}

// The original charge atlas shows two fists; only the existing cast's leading
// hand is lit. Left artwork is authored separately; these are not mirrored.
const ARIA_CHARGE=[
  [[[112,120],[79,119]],[[116,116],[77,115]],[[118,105],[81,108]],[[126,102],[68,103]]],
  [[[80,121],[110,121]],[[77,114],[112,112]],[[74,105],[109,107]],[[66,103],[118,103]]],
]
const ARIA_CAST=[
  [[73,119],[84,99],[137,79],[88,92]],
  [[77,117],[76,93],[48,79],[89,95]],
]
export const ariaCastCell=frame=>frame<.06?0:frame<.17?1:frame<.36?2:3

export function ariaPowerHands(actor,feetOffset,forceCast=false){
  if(!actor||![actor.x,actor.y,actor.frame].every(Number.isFinite))return []
  const left=actor.facing<0?1:0
  const offset=feetOffset?.(actor.x)??0
  const cast=forceCast||actor.state==='shoot'||actor.state==='aria-portal-cast'
  const charge=/^(charge|charge-release|aria-power-windup)$/.test(actor.state)
  if(!cast&&!charge)return []
  const points=cast?[ARIA_CAST[left][forceCast?2:ariaCastCell(actor.frame)]]
    :ARIA_CHARGE[left][clamp(Math.round((actor.chargePose??0)/2),0,3)]
  return points.map(([x,y],i)=>({...locate(actor,'aria',cast?'cast':'charge',x,y,offset),side:left?-1:1,hand:i}))
}

export function powerLimbPoints(match,feetOffset){
  const sequence=match.powerSequence
  const i=sequence?.fighter??match.players?.findIndex(p=>p.strike?.powerSpec||p.state==='aria-power-windup')??-1
  const actor=match.players?.[i]
  if(!actor||![actor.x,actor.y,actor.frame].every(Number.isFinite))return []
  const fighter=match.fighters?.[i]??sequence?.character
  const char=fighter==='black'?'joziel':fighter
  const state=actor.state??''
  const direction=actor.facing<0?-1:1,left=direction<0
  const offset=feetOffset?.(actor.x)??0
  const beat=sequence?.recipe?.beats?.[sequence.step]
  const lead=beat?beat.at-sequence.time:0
  if(char==='aria'&&state==='aria-power-windup'){
    const strength=.40+.50*clamp(actor.frame/.18)
    return ariaPowerHands(actor,feetOffset).map(p=>({...p,char,strength,variant:sequence?.variant??actor.powerVariant??actor.ariaPowerVariant??match.practiceAriaVariant??match.powerEffects?.findLast(e=>e.cue==='aria-power-windup')?.variant}))
  }
  if(char==='aria'&&state==='aria-portal-cast'){
    const strength=.39+.48*clamp(actor.frame/.20)
    return ariaPowerHands(actor,feetOffset).map(p=>({...p,char,strength,variant:sequence?.variant??actor.powerVariant??actor.ariaPowerVariant??match.practiceAriaVariant??match.powerEffects?.findLast(e=>e.cue==='aria-power-windup')?.variant}))
  }
  const preConfirm=!sequence&&actor.strike?.powerSpec
  if(!preConfirm&&(!beat||lead<0||lead>.19))return []
  const strength=preConfirm ? .57:clamp(1-lead/.19)*.8+.13
  const finish=(points)=>points.map(p=>({...p,char,strength,variant:sequence?.variant??match.practiceAriaVariant}))
  if(char==='nayla'&&state==='power-drum-roll'){
    return finish(naylaDrumSticks(actor.frame,left).map((s,i)=>({...locate(actor,fighter,'drumroll',s.x+Math.cos(s.angle)*s.length*.5,s.y+Math.sin(s.angle)*s.length*.5,offset),warm:i===1})))
  }
  if(char==='aria'&&/^(charge|charge-release|shoot)$/.test(state))return finish(ariaPowerHands(actor,feetOffset))
  if(/^(charge|charge-release)$/.test(state)&&CHARGE_HANDS[char]){
    const poses=CHARGE_HANDS[char][Number(left)]
    const frame=actor.chargePose??0
    const [x,y]=poses[clamp(frame,0,poses.length-1)]
    return finish([locate(actor,fighter,'charge',x,y,offset)])
  }
  if(state==='shoot'&&char==='nayla'){
    const thrown=actor.frame>=.09
    return finish([locate(actor,fighter,'shoot',96+direction*(thrown?52:23),66,offset)])
  }
  if(!state.startsWith('melee-'))return []
  const move=state.slice(6)
  const foot=/kick|spin|sweep/.test(move)
  if(move==='braid')return []
  const tip=authoredMeleeTip(fighter,move==='spin'?'heavy-kick':move,direction)
  if(!tip)return []
  const q=clamp(actor.frame/(foot ? .19 : .115))
  const rest=foot?locate(actor,fighter,move,96+direction*17,154,offset):locate(actor,fighter,move,96+direction*22,char==='joziel'?111:79,offset)
  return finish([{x:rest.x+(actor.x+tip.x-rest.x)*q,y:rest.y+(actor.y+offset+tip.y-rest.y)*q}])
}

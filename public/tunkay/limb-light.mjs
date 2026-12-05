import {fighterSpriteScale} from './fighter-scale.mjs'
import {authoredMeleeTip} from './melee-contact.mjs'

// Atlas-space landmarks, stored per facing: source sheets are not mirrors.
const DRUM_HANDS=[
  [[[111,65],[68,96]],[[79,69],[123,89]],[[149,60],[119,91]],[[124,70],[95,80]]],
  [[[79,61],[123,88]],[[80,57],[113,88]],[[38,57],[102,90]],[[71,63],[104,86]]],
]
const CHARGE_HANDS={
  aria:[[[109,114],[117,116],[121,105],[127,105]],[[81,117],[80,116],[72,106],[64,109]]],
  joziel:[[[121,145],[124,145],[121,151],[130,157],[135,161],[139,144],[146,140],[119,147]],[[61,144],[63,139],[75,165],[56,157],[58,164],[61,149],[49,143],[67,149]]],
}
const ANGLES=[[-.95,.52],[-1.43,.25],[-.62,-.37],[-1.03,-.15]]
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))

export function naylaDrumSticks(frame,left){
  const index=(Math.max(0,Math.floor(frame*24)))%4
  return DRUM_HANDS[Number(left)][index].map(([x,y],i)=>({
    x,y,angle:left?Math.PI-ANGLES[index][i]:ANGLES[index][i],length:22,
  }))
}
function locate(actor,fighter,stem,x,y,offset){
  const scale=fighterSpriteScale(fighter,stem)
  return {x:actor.x+(x-96)*scale.x,y:actor.y+offset+(y-scale.soleRow)*scale.y}
}

export function powerLimbPoints(match,feetOffset){
  const sequence=match.powerSequence
  const i=sequence?.fighter??match.players?.findIndex(p=>p.strike?.powerSpec)??-1
  const actor=match.players?.[i]
  if(!actor||![actor.x,actor.y,actor.frame].every(Number.isFinite))return []
  const fighter=match.fighters?.[i]??sequence?.character
  const char=fighter==='black'?'joziel':fighter
  const state=actor.state??''
  const direction=actor.facing<0?-1:1,left=direction<0
  const offset=feetOffset?.(actor.x)??0
  const beat=sequence?.recipe?.beats?.[sequence.step]
  const lead=beat?beat.at-sequence.time:0
  const preConfirm=!sequence&&actor.strike?.powerSpec
  if(!preConfirm&&(!beat||lead<0||lead>.19))return []
  const strength=preConfirm ? .57:clamp(1-lead/.19)*.8+.13
  const finish=(points)=>points.map(p=>({...p,char,strength}))
  if(char==='nayla'&&state==='power-drum-roll'){
    return finish(naylaDrumSticks(actor.frame,left).map((s,i)=>({...locate(actor,fighter,'drumroll',s.x+Math.cos(s.angle)*s.length*.5,s.y+Math.sin(s.angle)*s.length*.5,offset),warm:i===1})))
  }
  if(/^(charge|charge-release)$/.test(state)&&CHARGE_HANDS[char]){
    const poses=CHARGE_HANDS[char][Number(left)]
    const frame=char==='aria'?Math.round((actor.chargePose??0)/2):(actor.chargePose??0)
    const [x,y]=poses[clamp(frame,0,poses.length-1)]
    return finish([locate(actor,fighter,'charge',x,y,offset)])
  }
  if(state==='shoot'&&(char==='aria'||char==='nayla')){
    const thrown=char==='nayla'?(actor.frame>=.09):(actor.frame>=.06)
    return finish([locate(actor,fighter,'shoot',96+direction*(thrown?52:23),char==='nayla'?66:82,offset)])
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

import {createMatch,WORLD_WIDTH,FLOOR} from './combat.mjs'
import {frameCombat} from './combo-review.mjs'
import {overloadPhase} from './joziel-overload.mjs'

export function overloadMatch(d=1,variant='hit'){
 const m=createMatch(99,'studio',false)
 m.fighters=['joziel','aria']
 m.practiceJozielOverload=true
 const a=d>0?350:WORLD_WIDTH-350
 m.players[0].x=a;m.players[1].x=a+d*(variant==='miss'?165:58)
 m.players[0].energy=variant==='empty'?80:100
 if(variant==='low')m.players[1].hp=8
 m.players[0].facing=d;m.players[1].facing=-d
 m.demo={variant,d,f:0,hits:[],blocks:[],phase:'Poder listo',done:false,furthest:0}
 return m
}
export function overloadStep(m){
 const q=m.demo;q.f++
 frameCombat(m,{move:0,power:q.f===23},{move:q.variant==='block'&&q.f>=24?q.d:0})
 for(const e of m.impactAudioEvents){
   if(e.blocked){q.blocks.push({move:'block',f:q.f});continue}
   if(!e.cue?.startsWith('overload-')||!e.contact)continue
   q.hits.push({cue:e.cue,damage:e.damage??0,f:q.f,x:m.players.map(p=>p.x),y:m.players.map(p=>p.y),
     contact:e.contact,blocked:false,kind:e.kind})
 }
 if(m.players[0].state==='spiral-laugh'&&!q.laugh)q.laugh={f:q.f,feet:m.players[0].y}
 q.furthest=Math.max(q.furthest,q.d>0?m.players[1].x:WORLD_WIDTH-m.players[1].x)
 if(m.powerSequence)q.phase=overloadPhase(m.powerSequence.time)
 else if(q.hits.length){q.phase='Fin del súper';q.done=true}
 else if(q.blocks.length)q.phase='Aria bloquea · se conserva la carga'
}

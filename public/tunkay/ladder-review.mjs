import {createMatch} from './combat.mjs'
import {frameCombat} from './combo-review.mjs'
export function ladderMatch(d=1,variant='hit'){
 const m=createMatch(99,'studio',false);m.fighters=['joziel','aria'];m.practiceFlameLadder=true
 m.players[0].energy=variant==='empty'?80:100
 m.players[0].x=600-d*120;m.players[1].x=m.players[0].x+d*(variant==='miss'?192:59)
 m.players[0].facing=d;m.players[1].facing=-d
 m.demo={d,variant,hits:[],blocks:[],f:0,phase:'En guardia',fired:[],paths:{},doors:[]}
 return m
}
export function ladderStep(m){
 const q=m.demo;q.f++
 frameCombat(m,{move:0,power:q.f===24},{move:q.variant==='block'&&q.f>25?q.d:0})
 const s=m.powerSequence,t=s?.time??0
 for(const shot of s?.ladder?.shots??[]){
  q.paths[shot.index]??=[]
  const path=q.paths[shot.index],c=path.at(-1)
  if(c?.age!==shot.age)path.push({x:shot.x,y:shot.y,age:shot.age,from:shot.from})
 }
 for(const e of m.impactAudioEvents){
  if(e.kind?.startsWith('power-')&&e.damage>0&&!e.blocked)
   q.hits.push({f:q.f,cue:e.cue,damage:e.damage,source:[m.players[0].x,m.players[0].y],target:[m.players[1].x,m.players[1].y],contact:e.contact})
  if(e.blocked)q.blocks.push(e.move)
 }
 if(s?.ladder?.capture){
   q.capture??={f:q.f,x:m.players[1].x,y:m.players[1].y}
   q.captureLast={f:q.f,x:m.players[1].x,y:m.players[1].y}
 }
 if(s?.ladder?.burst&&!q.release)
   q.release={f:q.f,x:m.players[1].x,y:m.players[1].y,vy:m.players[1].vy}
 q.phase=s?.ladder?.capture?'La flama envuelve a Aria':s?.ladder?.burst&&t-s.ladder.burst.time<.46?'Expulsión':t>=2.77?'Caída y recuperación':t>=1.84?'3 · Las dos manos':t>=1.34?'2 · Mano derecha':t>=.86?'1 · Mano izquierda':t>=.56?'Gancho Espiral':t>=.43?'Planta la bota':t>=.11?'Patada descendente':s||m.players[0].state==='melee-spin'?'Patada con giro':q.hits.length?'Fin del poder':q.blocks.length?'Aria bloqueó':'En guardia'
}

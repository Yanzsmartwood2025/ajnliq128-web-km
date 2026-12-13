import {createMatch,FLOOR} from './combat.mjs'
import {frameCombat} from './combo-review.mjs'
export function superMatch(d=1,variant='hit'){
 const m=createMatch(99,'studio',false);m.fighters=['joziel','aria'];m.practiceSpiralSuper=true
 m.players[0].energy=variant==='empty'?80:100
 m.players[0].x=600-d*60;m.players[1].x=m.players[0].x+d*(variant==='miss'?175:60)
 m.players[0].facing=d;m.players[1].facing=-d
 m.demo={d,variant,hits:[],blocks:[],f:0,phase:'Poder listo'}
 return m
}
export function superStep(m){
 const q=m.demo
 q.f++
 frameCombat(m,{move:0,power:q.f===24},{move:q.variant==='block'&&q.f>25?q.d:0})
 for(const e of m.impactAudioEvents){
   if(e.kind==='power-beat'&&!e.blocked&&e.damage>0){
     const [p,o]=m.players
     q.hits.push({cue:e.cue,damage:e.damage,f:q.f,x:[p.x,o.x],y:[p.y,o.y],contact:e.contact})
   }
 }
 const a=m.players[0],s=m.powerSequence,t=s?.time??0
 q.phase=t>=1.41?'Risa final':t>=1.02?'3 · Estallido final':t>=.65?'2 · Agarre por la espalda':t>=.27?'Cruce por detrás':t>=.22?'1 · Impulso en el aire':s?'Ascenso con flama':q.hits.length?'Fin del súper':q.f>=24&&a.state==='melee-uppercut'?'Gancho · flama azul':'Poder listo'
 if(a.state==='spiral-laugh'&&!q.laugh)q.laugh={f:q.f,grounded:a.y===FLOOR}
}

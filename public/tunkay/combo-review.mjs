import {createMatch,tick,WALK_EDGE,WORLD_WIDTH} from './combat.mjs'
import {reviewMatch,reviewStep,beginDoubleImpactReview} from './double-impact-review.mjs'
export const STEP=1/60
export const base=()=>({move:0})
export function comboMatch(direction=1,variant='hit',edge=false){
 const m=createMatch(99,'studio',false,3,false)
 m.fighters=['joziel','aria']
 m.jozielComboLab=true
 m.practiceBlueStrike='uppercut'
 if(variant.startsWith('infinite'))m.jozielComboMode='infinite'
 if(variant.startsWith('infinite-locked'))m.practiceLockedInfinite=true
 if(variant.startsWith('projectile'))m.jozielComboMode='projectile'
 if(m.jozielComboMode==='projectile')m.practiceBlueShot='normal'
 if(m.jozielComboMode==='infinite')m.players[1].energy=100
 m.players[0].x=edge?(direction>0?WORLD_WIDTH-WALK_EDGE-115:WALK_EDGE+115):600-34*direction
 m.players[1].x=m.players[0].x+direction*(variant==='miss'?225:56)
 if(m.jozielComboMode==='infinite'&&variant!=='infinite-center'){
   m.players[1].x=direction>0?WORLD_WIDTH-WALK_EDGE-3:WALK_EDGE+3
   m.players[0].x=m.players[1].x-direction*56
 }
 m.players[0].facing=direction;m.players[1].facing=-direction
 m.demo={f:0,hits:[],blocks:[],phase:'Guardia',direction,variant,waiting:null}
 return m
}
export function frameCombat(m,attack,defense=base()){
 if(m.hitStop>0){
   m.hitStop=Math.max(0,m.hitStop-STEP)
   m.impactAudioEvents=[]
   m.hitBursts=m.hitBursts.filter(e=>(e.age+=STEP)<e.duration)
   return
 }
 tick(m,[attack,defense],STEP)
}
export function comboStep(m,manual){
 const q=m.demo,p=m.players[0],other=m.players[1];q.f++
 if(m.reviewSequence||m.reviewLaunchX!==undefined){
   reviewStep(m,false,STEP)
   q.phase=m.reviewPhase
   return
 }
 let c=base()
 if(manual)c={...c,...manual}
 else if(!m.hitStop){
  if(q.f===23)c.attack=true,c.strike='jab'
  else if(p.cancelFrom==='jab'&&p.cancelTime>0)c.attack=true,c.strike='heavy-punch'
  else if(p.cancelFrom==='heavy-punch'&&p.cancelTime>0){
   if(q.variant==='grab')c.doubleImpact=true
   else if(m.jozielComboMode==='projectile')c.comboFire=true
   else c.attack=true,c.strike='heavy-punch',c.down=true
  }
  else if(p.cancelFrom==='flame-shot'&&p.cancelTime>0)c.attack=true,c.strike='heavy-punch',c.down=true
  else if(m.jozielComboMode==='infinite'&&p.cancelFrom==='air-kick'&&p.cancelTime>0&&other.comboCaught&&p.y>=380)c.attack=true,c.strike='jab'
  else if(q.variant!=='no-knee'&&p.risingBlueHook&&p.cancelFrom==='uppercut'&&p.frame>=.40&&q.kneeRequested!==q.hits.length){c.flameKnee=true;q.kneeRequested=q.hits.length}
 }
 if(manual&&m.hitStop>0&&(c.attack||c.flameKnee||c.doubleImpact||c.comboFire))q.queued=c
 if(!m.hitStop&&q.queued){c={...c,...q.queued};q.queued=null}
 frameCombat(m,c,{move:(q.variant==='block'||q.variant==='projectile-block'||q.variant==='infinite-block'||q.variant==='infinite-locked-block')&&q.f>=28?q.direction:0,recover:q.recoverRequested===true,breaker:(q.variant==='breaker'||q.variant==='infinite-breaker'||q.breakRequested)&&q.hits.length>=2})
 for(const event of m.impactAudioEvents){
  if(event.source!==0)continue
  const o={f:q.f,move:event.move,hp:other.hp,x:event.contact?.x,y:event.contact?.y,feet:[p.y,other.y],gap:Math.abs(p.x-other.x),combo:p.combo.hits,flame:!!event.blueFire||event.move==='flame-shot'}
  ;(event.blocked?q.blocks:q.hits).push(o)
  if(event.move==='throw'&&!event.blocked&&q.hits.length===3&&q.hits[1].move==='heavy-punch')beginDoubleImpactReview(m,event)
 }
 q.phase=({'melee-jab':'Puño ligero','melee-heavy-punch':'Puño fuerte','melee-uppercut':'Gancho Espiral','melee-air-kick':'Rodilla de Flama','melee-throw':'Doble Impacto','shoot':'Proyectil de Flama'})[p.state]??(other.downed?'Aria cae':q.hits.length?'Vuelve a guardia':q.blocks.length?'Aria bloquea':'Guardia')
}
export function grabMatch(direction,miss=false){const m=reviewMatch(direction,miss);m.demo={f:0,hits:[],blocks:[],direction};return m}
export function grabStep(m){const q=m.demo;q.f++;reviewStep(m,q.f===33,STEP);q.phase=m.reviewPhase??'Las dos de pie'}

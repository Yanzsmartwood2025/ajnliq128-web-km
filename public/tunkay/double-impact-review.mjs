import {createMatch,tick,FLOOR,WALK_EDGE,WORLD_WIDTH} from './combat.mjs'
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const STAGES=[.13,.27,.425,.55,.65,.77]
const active=.75
const FIRST=.69
const firstCels=[.12,.32,.53,.69]
export function reviewMatch(direction,miss=false){
 const m=createMatch(99,'studio',false,3,false)
 m.fighters=['joziel','aria']
 m.players[0].x=600-36*direction
 m.players[1].x=m.players[0].x+(miss?182:68)*direction
 m.players[0].facing=direction
 m.players[1].facing=-direction
 return m
}
const set=(p,key,frame)=>{p.state=key;p.frame=frame}
export function reviewStep(m,trigger,dt){
 const a=m.players[0],b=m.players[1]
 const seq=m.reviewSequence
 if(seq){
  seq.t+=dt
  m.time=Math.max(0,m.time-dt)
  if(seq.t<FIRST){
   const i=Math.max(0,firstCels.findIndex(x=>seq.t<x))
   // Keep the same ground anchor. Flight here is drawn in the original
   // pose sequence; Aria's physical launch remains after the second contact.
   m.reviewArt={frame:i,direction:seq.direction,x:seq.x,first:true,
     flame:i===3?{age:seq.t-firstCels[2],impact:1}:i===2&&seq.t>.45?{age:seq.t-.45,priming:true,intensity:.79}:null}
   m.reviewPhase=['Primer agarre · de pie','Primer agarre · Aria en el aire','Primer agarre · Aria cae','Primer impacto · Aria contra el piso'][i]
   set(a,'melee-throw',Math.min(.45,.29+seq.t*.5))
   set(b,'front-fall',Math.min(.35,seq.t))
   m.hitBursts=m.hitBursts.filter(e=>(e.age+=dt)<e.duration)
  }else if(seq.t<FIRST+active){
   const t=seq.t-FIRST
   const i=Math.max(0,STAGES.findIndex(x=>t<x))
   m.reviewArt={frame:i,direction:seq.direction,x:seq.x,
     flame:i>=4?{age:t-STAGES[3],impact:2}:i===3?{age:t-STAGES[2],priming:true,intensity:1}:null}
   m.reviewPhase=i<2?'Segundo agarre':i===2?'Segundo agarre · levanta la cabeza':i<4?'Se ríe al bajar':i===4?'Segundo impacto':'Suelta'
  }else{
   m.reviewArt=null;m.reviewSequence=null
   m.reviewExitFire={age:seq.t-FIRST-STAGES[3],impact:2,x:seq.x,direction:seq.direction}
   m.hitStop=0;m.hitBursts=[];m.impactAudioEvents=[]
   set(a,'idle',0);a.strike=null
   b.x=clamp(seq.x+seq.direction*162,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
   b.y=FLOOR-4;b.vy=-410;b.knockback=seq.direction*485
   b.downed=true;b.fall='back';b.recovery=0;b.hurt=0;b.frame=0
   b.state='air-hit'
   m.reviewPhase='Aria sale volando'
   m.reviewLaunchX=b.x
  }
  return
 }
 if(m.reviewExitFire&&(m.reviewExitFire.age+=dt)>.36)m.reviewExitFire=null
 const old=b.hp
 tick(m,[{move:0,charge:trigger,attack:trigger,strike:trigger?'heavy-punch':undefined},{move:0}],dt)
 const hit=m.impactAudioEvents.find(e=>e.move==='throw'&&!e.blocked&&e.source===0&&e.target===1)
 if(hit&&b.hp<old){
  beginDoubleImpactReview(m,hit)
 }else if(m.reviewLaunchX!==undefined&&b.y>=FLOOR&&b.vy===0){
  m.reviewPhase='Caída lejos'
 }
}

export function beginDoubleImpactReview(m,hit){
 const [a,b]=m.players
  const d=hit.direction
  m.reviewSequence={t:0,direction:d,x:a.x}
  m.reviewPhase='Primer agarre · de pie';m.reviewConfirmed=(m.reviewConfirmed??0)+1
  set(b,'front-fall',0);b.y=FLOOR;b.vy=0;b.knockback=0
}

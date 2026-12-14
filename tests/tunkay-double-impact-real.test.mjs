import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createMatch,tick,FLOOR,POWER_COST,canStartPower,availableBreaker} from '../public/tunkay/combat.mjs'
import {doubleImpactCel,DOUBLE_IMPACT_FIRST_BEAT,DOUBLE_IMPACT_SECOND_BEAT,JOZIEL_DOUBLE_IMPACT} from '../public/tunkay/joziel-double-impact.mjs'
const frame=1/120,hold={move:0}
function trial(direction,plan='hit',arena='studio'){
 const m=createMatch(60,arena,false,3,false);m.fighters=['joziel','aria'];m.jozielPower='double-impact';m.livePowers=true
 const [a,b]=m.players;a.x=612-direction*34;b.x=a.x+direction*(plan==='miss'?144:68);a.facing=direction;b.facing=-direction;a.energy=100;b.energy=45
 if(plan==='wrong')m.fighters[1]='lore'
 if(plan==='palette')m.costumes=[100,0]
 if(plan==='lowhp')b.hp=1
 const phases=[],events=[],impacts=[],defenses=[];let first=null,last=null,previous=false,landed=false,spentAt=-1,exit=null
 for(let i=0;i<600;i++){
   const ready=availableBreaker(b,a)==='breaker'
   const defend=plan==='block'?{move:0,down:true}:plan==='breaker'&&ready?{move:direction,breaker:true}:hold
   tick(m,[i===0?{move:0,power:true,powerVariant:'charged'}:hold,defend],frame)
   phases.push([a.state,b.state,m.result]);events.push(...m.powerEvents);impacts.push(...m.impactAudioEvents);defenses.push(...m.defenseEvents)
   if(m.powerSequence){
     const t=m.powerSequence.time
     const pose=doubleImpactCel(t,direction)
     assert.ok(pose)
     first??=pose;last=pose
   }
   if(a.energy<100&&spentAt<0)spentAt=i
   if(previous&&!m.powerSequence){exit={x:b.x,y:b.y,vy:b.vy,fall:b.fall};}
   previous=Boolean(m.powerSequence)
   if(exit&&b.y===FLOOR)landed=true
   if(landed)break
 }
 return {m,events,impacts,defenses,first,last,exit,landed,spentAt}
}
test('real two-hit sequence uses one confirmed grab, both canonical facing cels and normal flight',()=>{
 for(const arena of ['studio','bridge','cloud'])for(const d of [1,-1]){
   const r=trial(d,'hit',arena)
   assert.equal(r.events.filter(x=>x.kind==='power-start').length,1)
   assert.equal(r.events.find(x=>x.kind==='power-start').damage,0)
   const hits=r.impacts.filter(x=>x.hit&&x.contact?.kind==='hit')
   assert.deepEqual(hits.map(x=>x.cue),['double-impact-palm-1','double-impact-palm-2'])
   assert.deepEqual(hits.map(x=>x.damage),[12,18])
   assert.equal(r.m.players[1].hp,70)
   assert.ok(r.spentAt>0)
   assert.equal(r.first.first,true)
   assert.equal(r.last.first,false)
   assert.equal(r.first.right,d>0)
   assert.notEqual(r.first.sheet,r.last.sheet)
   assert.ok(r.exit.vy<0&&r.exit.y<FLOOR&&r.landed)
 }
 assert.equal(doubleImpactCel(DOUBLE_IMPACT_FIRST_BEAT,1).frame,3)
 assert.equal(doubleImpactCel(DOUBLE_IMPACT_SECOND_BEAT,-1).frame,4)
 assert.equal(doubleImpactCel(JOZIEL_DOUBLE_IMPACT.total,-1),null)
})
test('blocked, missed, broken, unsupported rival, and custom palette never spend MAX or stage the pair',()=>{
 for(const name of ['block','miss','breaker','wrong','palette']){
  const r=trial(1,name)
  assert.equal(r.events.some(x=>x.kind==='power-start'),false,name)
  assert.equal(r.m.players[0].energy,POWER_COST,name)
  assert.equal(r.m.players[1].hp,100,name)
  if(name==='block')assert.ok(r.impacts.some(x=>x.blocked),name)
  if(name==='breaker')assert.ok(r.defenses.some(x=>x.type==='breaker'),name)
 }
})
test('on 1HP the normal victory/KO system is triggered only on the second impact',()=>{
 const r=trial(-1,'lowhp')
 assert.equal(r.events.find(x=>x.cue==='double-impact-palm-1').damage,0)
 assert.equal(r.events.find(x=>x.cue==='double-impact-palm-2').damage,1)
 assert.ok(r.impacts.find(x=>x.cue==='double-impact-palm-2').knockout)
})

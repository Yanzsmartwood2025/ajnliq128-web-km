import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,canFlameKneeFollowup,canStartPower} from '../public/tunkay/combat.mjs'
import {createOpponent} from '../public/tunkay/opponent.mjs'
import {receiverImpacts,drawReceiverImpact} from '../public/tunkay/receiver-impact.mjs'

function bout(dx=56,fighters=['joziel','aria']) {
 const m=createMatch(60,'studio',true,2)
 m.fighters=fighters;m.livePowers=true
 const [a,b]=m.players;a.x=600;b.x=600+dx;a.facing=Math.sign(dx);b.facing=-a.facing
 return m
}
function simulate(m,input,steps=150){
 const events=[],appearances=new Set(),effects=[];
 for(let i=0;i<steps;i++){
  if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-1/60);continue}
  tick(m,input(i),1/60)
  events.push(...m.impactAudioEvents)
  effects.push(...m.powerEvents)
  receiverImpacts(m).filter(Boolean).forEach(e=>appearances.add(e.material))
 }
 return {events,appearances,effects}
}
for(const side of [1,-1]){
 test('CPU Joziel: confirmed blue hook and knee, direction '+side,()=>{
  const m=bout(side*56),[a,b]=m.players,bot=createOpponent(()=>.35)
  assert(!canFlameKneeFollowup(a,b))
  let knee=false
  const r=simulate(m,i=>{
   const active=canFlameKneeFollowup(a,b)
   const c=i===0?{move:0,attack:true,strike:'heavy-punch',down:true}:bot(b,a,1/60,m.shots,0,'joziel',true,60,'aria',false,true,{});
   if(c.flameKnee){assert(active);knee=true}
   return [c,{move:0}]
  },60)
  assert(knee)
  assert.deepEqual(r.events.filter(e=>e.blueFire).map(e=>[e.move,e.contact.kind]),[['uppercut','hit'],['air-kick','hit']])
  assert.deepEqual([...r.appearances],['flame'])
 })
 test('Aria: confirmed jab marks binary impact, not fire, direction '+side,()=>{
  const m=bout(side*43,['aria','joziel'])
  const r=simulate(m,i=>[{move:0,attack:i===0,strike:'jab'},{move:0}],26)
  assert(r.events.some(e=>e.contact.kind==='hit'&&e.binary))
  assert.deepEqual([...r.appearances],['bits'])
 })
}
test('misses and guards do not spawn a fake signature contact',()=>{
 const m=bout(180,['aria','joziel'])
 assert(!simulate(m,i=>[{move:0,attack:i===0,strike:'jab'},{move:0}],32).appearances.size)
 const guard=bout(40,['aria','joziel'])
 const r=simulate(guard,i=>[{move:0,attack:i===0,strike:'jab'},{move:1}],24)
 assert(r.events.some(e=>e.contact.kind==='block'))
 assert(!r.appearances.size)
})
test('the CPU uses the three confirmed portal phases in an ordinary bout',()=>{
 const m=bout(45,['aria','joziel']);const [a,b]=m.players;a.energy=100
 const cpu=createOpponent(()=>.1)
 const cmd=cpu(b,a,1/60,[],0,'aria',true,60,'joziel',true,true,{charged:canStartPower(m,0,'charged'),simple:canStartPower(m,0,'simple'),featured:true});
 assert.equal(cmd.powerVariant,'charged')
 const r=simulate(m,i=>[i===0?cmd:{move:0},{move:0}],650)
 const strikes=r.effects.filter(e=>e.cue==='aria-portal-burst'&&e.hit&&e.contact)
 assert.deepEqual(strikes.map(e=>e.index),[0,1,2])
})
test('binary effect emits glyphs; blue-fire effect never emits glyphs',()=>{
 const digits=[]
 const no=()=>{}
 const gradient={addColorStop:no}
 const ctx=new Proxy({fillText:x=>digits.push(x),createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},{get:(o,k)=>o[k]??no})
 drawReceiverImpact(ctx,{x:0,y:0,life:.12,material:'flame'},true)
 assert.equal(digits.length,0)
 drawReceiverImpact(ctx,{x:0,y:0,life:.12,material:'bits'},true)
 assert.deepEqual([...new Set(digits)],['0','1'])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {canStartPower,createMatch,isFightFinished,nextRound,tick} from '../public/tunkay/combat.mjs'
for(const [chosen,presentation,finish] of [
 ['ladder','flame-ladder','ladder-shot-3'],
 ['spiral','spiral-super','spiral-air-finish'],
 ['overload','joziel-overload','overload-expel'],
])test(chosen+' works on both directions and survives the round reset',()=>{
 for(const dir of [1,-1]){
  const m=createMatch(90,'studio',false)
  m.fighters=['joziel','aria'];m.livePowers=true;m.jozielPower=chosen
  const [a,b]=m.players;a.x=600;b.x=600+50*dir;a.facing=dir;b.facing=-dir;a.energy=100
  assert.ok(canStartPower(m,0))
  const events=[]
  for(let i=0;i<780;i++){
   if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-1/60);continue}
   tick(m,[{move:0,power:i===0},{move:0}],1/60)
   events.push(...m.powerEvents)
   if(events.some(x=>x.kind==='power-end'))break
  }
  const start=events.find(x=>x.kind==='power-start')
  assert.equal(start?.presentation,presentation)
  assert.equal(start.direction,dir)
  assert.ok(events.some(x=>x.cue===finish&&x.hit&&x.contact),JSON.stringify(events.map(x=>x.cue)))
  assert.ok(events.some(x=>x.kind==='power-end'))
  assert.equal(a.energy,0)
  assert.equal(nextRound(m).jozielPower,chosen)
 }
})

import {createOpponent} from '../public/tunkay/opponent.mjs'
function rng(initial){
 let x=initial;
 return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
}
test('actual PC vs PC inputs expose the featured moves; rotation advances only on real contacts',()=>{
 const presentations=new Set(), traces=[], consecutive=[]
 for(const seed of [1,2,4,8,11,17,30,51]){
  let m=createMatch(60,'studio',true,2,true)
  m.livePowers=true;m.fighters=['joziel','aria'];m.jozielPower='auto'
  const bots=m.fighters.map((_,i)=>createOpponent(rng(seed+i*619)))
  const series=[]
  let prevTurn=0
  for(let n=0;n<16000&&!isFightFinished(m);n++){
   if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-1/60);continue}
   const cmd=m.players.map((p,i)=>bots[i](m.players[1-i],p,1/60,m.shots,i,m.fighters[i],true,m.time,m.fighters[1-i],canStartPower(m,i),true,{
    simple:canStartPower(m,i,'simple'),charged:canStartPower(m,i,'charged'),featured:i===0
   }))
   tick(m,cmd,1/60)
   const newTurn=m.jozielPowerTurn?.[0]??0
   if(newTurn!==prevTurn){
    const e=m.powerEvents.find(x=>x.kind==='power-start'&&x.character==='joziel')
    assert.ok(e&&m.powerSequence?.character==='joziel'&&m.players[0].energy===0,'rotation happens only after a confirmed power consumes MAX')
    presentations.add(e.presentation);series.push(e.presentation);prevTurn=newTurn
   }
   if(m.roundReady&&m.round===1)m=nextRound(m)
  }
  traces.push(series)
  if(series.length>=3)consecutive.push(series)
 }
 assert.deepEqual([...presentations].sort(),['flame-ladder','joziel-overload','spiral-super'],JSON.stringify(traces))
 for(const [a,b,c] of consecutive)assert.deepEqual([a,b,c],['flame-ladder','spiral-super','joziel-overload'])
 console.log('PC vs PC, specials confirmed per seed',JSON.stringify(traces))
})

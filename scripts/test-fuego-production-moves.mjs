import test from 'node:test'
import assert from 'node:assert/strict'
import {canStartPower,createMatch,nextRound,tick} from '../public/tunkay/combat.mjs'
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

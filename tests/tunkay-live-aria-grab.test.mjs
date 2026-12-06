import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,canStartPower,FLOOR,POWER_COST} from '../public/tunkay/combat.mjs'

const idle={move:0}
function fixture(direction,side,live=true){
  const m=createMatch(60,'studio',true,1,true)
  m.fighters=side===0?['aria','joziel']:['joziel','aria']
  if(live)m.livePowers=true
  else m.practiceAriaVariant='charged'
  const a=m.players[side],b=m.players[1-side]
  Object.assign(a,{x:600,y:FLOOR,facing:direction,energy:POWER_COST})
  Object.assign(b,{x:600+direction*54,y:FLOOR,facing:-direction,energy:0})
  return {m,a,b,step:(attack,idleDefender,dt)=>tick(m,side===0?[attack,idleDefender]:[idleDefender,attack],dt)}
}
test('a live charged Aria confirms promptly on either side, then plays all three portals',()=>{
  for(const dt of [1/60,1/30])for(const direction of [-1,1])for(const side of [0,1]){
    const {m,a,b,step}=fixture(direction,side)
    assert.ok(canStartPower(m,side,'charged'))
    let begin,grip,finish,portals=[]
    for(let i=0;i<Math.ceil(9/dt);i++){
      if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
      step(i===0?{...idle,power:true,powerVariant:'charged'}:idle,idle,dt)
      for(const e of m.powerEvents){
        if(e.kind==='power-windup')begin=i*dt
        if(e.kind==='power-start'){
          grip=i*dt
          assert.equal(e.contact.limb,'grab')
          assert.equal(a.energy,0)
          assert.ok(b.hp<100)
        }
        if(e.cue==='aria-portal-burst'&&e.hit)portals.push(e.index)
        if(e.kind==='power-end')finish=true
      }
    }
    assert.ok(grip-begin>=.30&&grip-begin<.40)
    assert.deepEqual(portals,[0,1,2])
    assert.equal(finish,true)
  }
})

test('live Aria charge still cannot pull in a distant or defending opponent',()=>{
  for(const situation of ['far','step-out','guard','jump']){
    const dt=1/60,{m,a,b,step}=fixture(1,0)
    if(situation==='far')b.x=a.x+59
    step({...idle,power:true,powerVariant:'charged'},idle,dt)
    if(situation==='step-out')b.x+=32
    for(let i=0;i<34;i++){
      if(m.hitStop>0){m.hitStop-=dt;continue}
      step(idle,situation==='guard'?{move:1}:situation==='jump'&&i===1?{move:0,jump:true}:idle,dt)
      assert.equal(m.powerEvents.some(e=>e.kind==='power-start'),false)
    }
    assert.equal(a.energy,POWER_COST)
    assert.equal(b.hp,100)
    assert.equal(a.x,600)
  }
})

test('the standalone rehearsal retains the longer visible windup',()=>{
  const dt=1/60,{m,step}=fixture(1,0,false)
  let confirmed
  for(let i=0;i<70&&confirmed===undefined;i++){
    step(i===0?{...idle,power:true}:idle,idle,dt)
    if(m.powerEvents.some(e=>e.kind==='power-start'))confirmed=i*dt
  }
  assert.ok(confirmed>=.60)
})

test('in autonomous Aria vs Joziel rounds the charged grab is not starved at mobile cadence',async()=>{
  const [{createOpponent},{isFightFinished}]=await Promise.all([
    import('../public/tunkay/opponent.mjs'),import('../public/tunkay/combat.mjs'),
  ])
  const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
  let rounds=0,confirmations=0
  for(const dt of [1/60,1/30])for(const pair of [['aria','joziel'],['joziel','aria']])for(let i=1;i<=20;i++){
    const m=createMatch(60,'studio',true,1,true)
    m.fighters=pair;m.livePowers=true
    const bots=[createOpponent(random(i)),createOpponent(random(i+619))]
    let finished=false
    for(let step=0;step<4400&&!isFightFinished(m);step++){
      if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
      tick(m,bots.map((bot,k)=>bot(m.players[1-k],m.players[k],dt,m.shots,k,pair[k],m.flatArena,m.time,pair[1-k],
        canStartPower(m,k),true,{simple:canStartPower(m,k,'simple'),charged:canStartPower(m,k,'charged')})),dt)
      if(m.powerEvents.some(e=>e.character==='aria'&&e.cue==='aria-portal-burst'&&e.index===2&&e.hit))finished=true
    }
    rounds++
    if(finished)confirmations++
  }
  assert.ok(confirmations/rounds>=.48, `${confirmations}/${rounds} completed charged Aria powers`)
})

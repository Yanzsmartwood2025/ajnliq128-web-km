import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,FLOOR} from '../public/tunkay/combat.mjs'
import {receiverImpacts} from '../public/tunkay/receiver-impact.mjs'

test('receiver based material appears only after a real projectile hit and not on guard',()=>{
  for(const source of [0,1])for(const blocked of [false,true]){
    const m=createMatch(99,'studio',false,1)
    m.fighters=['joziel','aria']
    m.practiceBlueShot=source===0
    m.practiceReceiverFx=true
    const [a,b]=m.players
    Object.assign(a,{x:495,y:FLOOR,energy:0})
    Object.assign(b,{x:803,y:FLOOR,energy:0})
    const idle={move:0},defend=blocked?{move:source===0?1:-1}:idle,dt=1/120
    const start=[idle,idle],follow=[idle,idle]
    start[source]={move:0,fire:true}
    follow[1-source]=defend
    tick(m,start,dt)
    for(let i=0;i<140&&!m.impacts;i++)tick(m,follow,dt)
    assert.equal(m.impacts,1)
    const fx=receiverImpacts(m)[1-source]
    if(blocked){
      assert.equal(m.players[1-source].hp,100)
      assert.equal(fx,undefined)
    }else{
      assert.equal(m.players[1-source].hp,87)
      assert.equal(fx.material,source===0?'digital':'flame')
      assert.ok(Math.abs(fx.x-m.players[1-source].x)<=19)
      assert.equal(m.shots.length,0)
    }
  }
})

test('ten-flame sequence chooses the defender material at the actual contact height',()=>{
  const m={players:[{x:500,y:FLOOR},{x:555,y:FLOOR}],fighters:['joziel','aria'],practiceReceiverFx:true}
  m.powerEffects=[{target:1,cue:'blue-inferno-rain',hit:true,x:555,age:.06,contact:{x:545,y:264,kind:'hit',direction:1}}]
  const fx=receiverImpacts(m)[1]
  assert.equal(fx.material,'digital')
  assert.equal(fx.y,264)
  assert.equal(fx.x,545)
  m.practiceReceiverFx=false
  assert.deepEqual(receiverImpacts(m),[])
})

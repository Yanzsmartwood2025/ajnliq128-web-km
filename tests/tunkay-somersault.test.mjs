import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,FLOOR} from '../public/tunkay/combat.mjs'
import {firstJumpSomersault,jumpFacing} from '../public/tunkay/jump-motion.mjs'

const idle={move:0,down:false,jump:false,attack:false,charge:false,fire:false}
const dt=1/60
for(const fighter of ['joziel','black','aria','nayla','lore']){
  test(fighter+' uses intact directional artwork for forward jumps only',()=>{
    for(const facing of [-1,1])for(const kind of ['forward','vertical','back','short']){
      const match=createMatch(99,'studio'); match.fighters=[fighter,'nayla']
      const [a,b]=match.players
      a.x=600;b.x=600+facing*460;a.facing=facing
      const input={...idle,move:kind==='vertical'?0:kind==='back'?-facing:facing}
      tick(match,[{...input,jump:true,shortHop:kind==='short'},idle],dt)
      const seen=new Set()
      let flippedFrames=0, airborne=0
      for(let i=0;i<70;i++){
        tick(match,[input,idle],dt)
        const pose=firstJumpSomersault(a,fighter)
        if(pose){
          assert.equal(jumpFacing(a),facing)
          assert.ok(a.y<FLOOR)
          assert.ok(Math.abs(pose.rotation)<=Math.PI+1e-7)
          seen.add(pose.stem+':'+pose.frame);flippedFrames++
        }
        airborne+=a.y<FLOOR
      }
      if(kind==='forward'){
        assert.ok(airborne>30 && flippedFrames>30)
        assert.equal(seen.size,fighter==='joziel'||fighter==='black'?8:fighter==='nayla'?4:fighter==='aria'?5:6)
      }else assert.equal(flippedFrames,0)
      assert.equal(a.y,FLOOR)
      assert.equal(firstJumpSomersault(a,fighter),null)
    }
  })
}

test('an aerial button can still interrupt the somersault without waiting to land',()=>{
  const m=createMatch();m.fighters=['aria','nayla'];const [a,b]=m.players
  a.x=400;b.x=800
  tick(m,[{...idle,move:1,jump:true},idle],dt)
  for(let i=0;i<13;i++)tick(m,[{...idle,move:1},idle],dt)
  assert.ok(firstJumpSomersault(a,'aria'))
  tick(m,[{...idle,attack:true,strike:'heavy-kick'},idle],dt)
  assert.equal(a.state,'melee-air-kick')
  assert.equal(firstJumpSomersault(a,'aria'),null)
})

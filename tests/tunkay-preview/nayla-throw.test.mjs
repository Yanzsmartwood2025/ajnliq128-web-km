import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,FLOOR} from '../../public/tunkay/combat.mjs'
import {NAYLA_THROW_RELEASE,naylaThrowFrame,naylaThrowHand,naylaThrownStickPoint} from '../../public/tunkay/nayla-throw.mjs'
import {gestureFrame} from '../../public/tunkay/gesture-art.mjs'
import {victoryMotion} from '../../public/tunkay/victory-motion.mjs'

test('Nayla winds up, then releases at her palms and returns to the approved game trajectory',()=>{
 assert.equal(naylaThrowFrame(.1),1)
 assert.equal(naylaThrowFrame(NAYLA_THROW_RELEASE-.001),1)
 assert.equal(naylaThrowFrame(NAYLA_THROW_RELEASE),2)
 const dt=1/120
 for(const facing of [-1,1]){
  const m=createMatch(60,'studio')
  m.fighters=['nayla','lore']
  const [p,q]=m.players
  p.x=600;q.x=600+270*facing;p.facing=facing;q.facing=-facing
  tick(m,[{move:0,fire:true},{move:0}],dt)
  for(let i=0;i<30;i++)tick(m,[{move:0},{move:0}],dt)
  assert.equal(m.shots.length,0)
  while(m.shots.length===0)tick(m,[{move:0},{move:0}],dt)
  const shot=m.shots[0],hand=naylaThrowHand(p,FLOOR)
  const sprite=naylaThrownStickPoint(shot)
  assert.ok(Math.abs(sprite.x-hand.x)<6&&Math.abs(sprite.y-hand.y)<1)
  assert.equal(p.energy,35);assert.equal(q.hp,100)
  assert.equal(shot.y,FLOOR-95)
  assert.deepEqual(naylaThrownStickPoint({...shot,age:.25}),{x:shot.x,y:shot.y})
 }
})

test('Lore dance keeps her body animated without sliding her boot over the arena',()=>{
 const beats=[.02,.20,.40,.60,.74,.96,1.16,1.40,1.63]
 for(const facing of [-1,1]){
   const poses=beats.map(frame=>gestureFrame('lore',{facing,state:'victory',frame,victoryVariant:1}))
   assert.ok(new Set(poses.map(p=>[p.side,p.row,p.col].join(':'))).size>=6)
 }
 for(const time of beats){
   assert.equal(victoryMotion('lore',time,1).offsetY,0)
   assert.equal(victoryMotion('lore',time,1).offsetX,0)
 }
 const movement=beats.map(time=>victoryMotion('lore',time,1).upperShear)
 assert(movement.some(n=>n>.035)&&movement.some(n=>n<-.035))
 assert.equal(victoryMotion('lore',.62,1,true).upperShear,0)
})

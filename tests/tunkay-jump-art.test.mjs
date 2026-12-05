import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,FLOOR} from '../public/tunkay/combat.mjs'
import {airJumpKey,firstJumpSomersault,jumpFollowThrough,landingKey} from '../public/tunkay/jump-motion.mjs'

const roster=['aria','nayla','joziel','black','lore']
const idle={move:0,down:false}
for(const fighter of roster){
 test(fighter+' reuses takeoff, crouched air key, open descent and planted recovery on both sides',()=>{
  for(const direction of [-1,1])for(const short of [false,true]){
   const m=createMatch(90,'studio');m.fighters=[fighter,'nayla']
   const [a,b]=m.players
   a.x=600;b.x=600+direction*435;a.facing=direction
   const dt=1/120
   tick(m,[{...idle,jump:true,shortHop:short},idle],dt)
   const keys=new Map(),landings=new Set()
   for(let i=0;i<180;i++){
    tick(m,[idle,idle],dt)
    const key=airJumpKey(a,fighter)
    if(key){
     assert.equal(a.takeoffFacing,direction)
     keys.set(key.phase,key.stem+':'+key.frame)
     assert.ok(Math.abs(jumpFollowThrough(a))<.06)
    }
    if(a.state==='landing'){
     assert.equal(a.y,FLOOR)
     landings.add(landingKey(a.frame,fighter))
    }
   }
   assert.equal(keys.size,5)
   assert.notEqual(keys.get(0),keys.get(2))
   assert.notEqual(keys.get(2),keys.get(4))
   assert.ok(landings.size>=3)
  }
 })
}

test('forward somersault plays its own poses and releases to the authored landing approach',()=>{
 const a={state:'jump',groundFlipDirection:1,takeoffFacing:1,frame:.32,vy:-5}
 for(const f of roster){
  assert.ok(firstJumpSomersault(a,f))
  const late={...a,frame:.61,vy:360}
  assert.equal(firstJumpSomersault(late,f),null)
  assert.equal(airJumpKey(late,f).phase,4)
 }
})

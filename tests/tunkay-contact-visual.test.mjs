import test from 'node:test'
import assert from 'node:assert/strict'
import {strikeSparkPoint} from '../public/tunkay/contact-visual.mjs'

test('a calibrated point takes precedence over the generic target midpoint',()=>{
 for(const facing of [-1,1])assert.deepEqual(
  strikeSparkPoint({x:666,feet:380,zone:'body',direction:facing,contactX:611,contactY:295},'aria'),
  {x:611,y:295}
 )
})

test('legacy hit visuals still put a low strike below body and face sparks',()=>{
 const b={x:672,feet:367}
 const low=strikeSparkPoint({...b,zone:'low'},'joziel')
 const body=strikeSparkPoint({...b,zone:'body',contactX:623},'joziel')
 const face=strikeSparkPoint({...b,zone:'face'},'joziel')
 assert.equal(low.x,672)
 assert.ok(low.y>body.y&&body.y>face.y)
})

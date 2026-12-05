import test from 'node:test'
import assert from 'node:assert/strict'
import {naylaDrumSticks,powerLimbPoints} from '../public/tunkay/limb-light.mjs'
import {drawPairedContact} from '../public/tunkay/power-vfx.mjs'

test('drum-roll projects both matched authored atlas sticks without mirroring hands',()=>{
  const match={players:[{x:200,y:380,frame:0,state:'power-drum-roll',facing:1}],fighters:['nayla'],powerSequence:{fighter:0,time:0,step:0,recipe:{beats:[{at:.12}]}}}
  const right=powerLimbPoints(match,x=>x/100)
  assert.equal(right.length,2)
  assert.equal(right[1].warm,true)
  assert.equal(right[0].y-powerLimbPoints(match)[0].y,2)
  match.players[0].facing=-1
  const left=powerLimbPoints(match)
  assert.equal(left.length,2)
  assert.notDeepEqual(naylaDrumSticks(0,false),naylaDrumSticks(0,true))
  assert.ok(right[0].x>200 && left[0].x<200)
  match.players[0].state='ready'
  assert.deepEqual(powerLimbPoints(match),[])
  match.players[0].state='power-drum-roll'
  match.powerSequence.recipe.beats[0].at=.29
  assert.deepEqual(powerLimbPoints(match),[])
})

test('impact pin already has a core at zero age; reduced motion removes guard arc',()=>{
  const calls=[]
  const ctx=new Proxy({}, {get:(o,k)=>k in o?o[k]:(...args)=>{
    calls.push([k,...args])
    if(k==='createRadialGradient')return {addColorStop(){}}
  }})
  const hit={x:200,y:298,direction:-1,sourceMode:'atlas',sourceX:214,sourceY:298,kind:'block'}
  drawPairedContact(ctx,hit,0,.15,{power:true,compact:true})
  assert.ok(calls.some(([method,x,y])=>method==='translate'&&x===200&&y===298))
  assert.ok(calls.some(([method,x,y])=>method==='createRadialGradient'&&x===214&&y===298))
  assert.ok(calls.some(([method])=>method==='arc'))
  calls.length=0
  drawPairedContact(ctx,hit,0,.15,{power:true,reducedMotion:true})
  assert.ok(calls.some(([method])=>method==='fill'))
  assert.ok(!calls.some(([method])=>method==='arc'))
  calls.length=0
  drawPairedContact(ctx,hit,.15,.15,{})
  assert.equal(calls.length,0)
})

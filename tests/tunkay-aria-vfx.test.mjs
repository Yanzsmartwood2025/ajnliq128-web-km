import test from 'node:test'
import assert from 'node:assert/strict'
import {ariaPowerHands,powerLimbPoints} from '../public/tunkay/limb-light.mjs'
import {drawAriaStageLight,drawPowerVfx} from '../public/tunkay/power-vfx.mjs'

function canvas(){
  const calls=[]
  const ctx=new Proxy({}, {get:(target,name)=>target[name]??((...args)=>{
    calls.push([name,...args])
    if(name==='createRadialGradient')return {addColorStop:(...stop)=>calls.push(['stop',...stop])}
  })})
  return {calls,ctx}
}

test('actual Aria charge uses both authored hands before contact, cast chooses forward hand',()=>{
  const actor={x:600,y:380,frame:.13,chargePose:6,state:'aria-power-windup',facing:1,powerVariant:'charged'}
  const match={players:[actor],fighters:['aria']}
  const hands=powerLimbPoints(match,()=>4)
  assert.equal(hands.length,2)
  assert.equal(hands[0].variant,'charged')
  assert.ok(hands[0].x>600&&hands[1].x<600)
  assert.equal(hands[0].y-ariaPowerHands(actor)[0].y,4)
  actor.facing=-1
  actor.state='shoot'
  actor.frame=.18
  assert.ok(ariaPowerHands(actor)[0].x<560)
  actor.state='idle'
  assert.deepEqual(powerLimbPoints(match),[])
})

test('each charged portal is grounded on given air-space coordinate with greater radius, red even in reduced mode',()=>{
  const {calls,ctx}=canvas()
  for(let index=0;index<3;index++){
    drawPowerVfx(ctx,{powerEffects:[{kind:'power-beat',cue:'aria-portal-cast',character:'aria',index,variant:'charged',
      age:.08,duration:.16,portalX:720+index*6,portalY:249-index*15}]},{pass:'back',compact:true,reducedMotion:true})
  }
  assert.deepEqual(calls.filter(c=>c[0]==='translate').map(c=>c.slice(1)),[[720,249],[726,234],[732,219]])
  const rings=calls.filter(c=>c[0]==='ellipse').map(c=>c[3])
  assert.ok(rings[0]<rings[2]&&rings[2]<rings[4])
  assert.ok(calls.filter(c=>c[0]==='fillText').length===12)
  assert.ok(calls.some(c=>c[0]==='stop'&&c[2]==='#fa486878'))
})

test('startup edge light uses different colors and does not add light to scene center',()=>{
  const {calls,ctx}=canvas()
  for(const powerVariant of ['simple','charged']){
    drawAriaStageLight(ctx,{players:[{state:'aria-power-windup',frame:.14,powerVariant}]},390,844,653,true)
  }
  assert.ok(calls.some(c=>c[0]==='stop'&&c[2]==='#56cfffbe'))
  assert.ok(calls.some(c=>c[0]==='stop'&&c[2]==='#fa4868be'))
  const rects=calls.filter(c=>c[0]==='fillRect')
  assert.equal(rects.length,4)
  assert.ok(rects.every(([,x,,w])=>x<0?x+w<195:x>195))
})

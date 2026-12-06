import test from 'node:test'
import assert from 'node:assert/strict'
import {ariaPowerHands,powerLimbPoints} from '../public/tunkay/limb-light.mjs'
import {powerTumbleRotation} from '../public/tunkay/scene.mjs'
import {FLOOR} from '../public/tunkay/combat.mjs'
import {drawAriaStageLight,drawPowerVfx} from '../public/tunkay/power-vfx.mjs'

function canvas(){
  const calls=[]
  const ctx=new Proxy({}, {get:(target,name)=>target[name]??((...args)=>{
    calls.push([name,...args])
    if(name==='createRadialGradient'||name==='createLinearGradient')return {addColorStop:(...stop)=>calls.push(['stop',...stop])}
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

test('each charged portal is grounded on given air-space coordinate with greater radius, white even in reduced mode',()=>{
  const {calls,ctx}=canvas()
  for(let index=0;index<3;index++){
    drawPowerVfx(ctx,{powerEffects:[{kind:'power-beat',cue:'aria-portal-cast',character:'aria',index,variant:'charged',
      age:.08,duration:.16,portalX:720+index*6,portalY:249-index*15}]},{pass:'back',compact:true,reducedMotion:true})
  }
  assert.deepEqual(calls.filter(c=>c[0]==='translate').map(c=>c.slice(1)),[[720,249],[726,234],[732,219]])
  const rings=calls.filter(c=>c[0]==='ellipse').map(c=>c[3])
  assert.ok(rings[0]<rings[2]&&rings[2]<rings[4])
  assert.ok(calls.filter(c=>c[0]==='fillText').length===12)
  assert.ok(calls.some(c=>c[0]==='stop'&&c[2]==='#c5c5c578'))
})

test('startup edge light uses different colors and does not add light to scene center',()=>{
  const {calls,ctx}=canvas()
  for(const powerVariant of ['simple','charged']){
    drawAriaStageLight(ctx,{players:[{state:'aria-power-windup',frame:.14,powerVariant}]},390,844,653,true)
  }
  assert.ok(calls.some(c=>c[0]==='stop'&&c[2]==='#56cfffbe'))
  assert.ok(calls.some(c=>c[0]==='stop'&&c[2]==='#c5c5c5be'))
  const rects=calls.filter(c=>c[0]==='fillRect')
  assert.equal(rects.length,4)
  assert.ok(rects.every(([,x,,w])=>x<0?x+w<195:x>195))
})

test('third confirmed rift adds an expanding white burst with 0 and 1; first two are unchanged',()=>{
  const witness=(index,age,reducedMotion=false,hit=true)=>{
    const {calls,ctx}=canvas()
    drawPowerVfx(ctx,{powerEffects:[{kind:'power-beat',cue:'aria-portal-burst',character:'aria',index,variant:'charged',
      age,duration:.60,portalX:700,portalY:240,hit,contact:{x:709,y:192}}]},
      {pass:'back',compact:true,reducedMotion})
    return calls
  }
  const first=witness(0,.10),second=witness(1,.10),third=witness(2,.10)
  assert.ok(first.every(call=>call[0]!=='createLinearGradient'))
  assert.ok(second.every(call=>call[0]!=='createLinearGradient'))
  assert.ok(third.some(call=>call[0]==='stop'&&call[2]==='#d1d1d1'))
  const hasSmoke=calls=>calls.some(call=>call[0]==='stop'&&call[2]==='rgba(89,89,94,.66)')
  assert.ok(!hasSmoke(first)&&!hasSmoke(second)&&hasSmoke(third))
  assert.ok(!hasSmoke(witness(2,0)))
  assert.ok(third.some(call=>call[0]==='strokeText'&&call[1]==='1'))
  const digits=calls=>calls.filter(call=>call[0]==='fillText')
  const thirdBurst=digits(third).slice(-8)
  assert.equal(thirdBurst.length,8)
  assert.deepEqual(new Set(thirdBurst.map(d=>d[1])),new Set(['0','1']))
  assert.ok(digits(third).length>digits(second).length)
  const span=calls=>Math.max(...digits(calls).slice(-8).map(d=>Math.abs(d[2])))
  assert.ok(span(witness(2,.24))>span(witness(2,.10)))
  const reduced=witness(2,.10,true)
  assert.ok(reduced.every(call=>call[0]!=='createLinearGradient'))
  assert.ok(!hasSmoke(reduced))
  assert.equal(digits(reduced).length,8)
  assert.ok(witness(2,.10,false,false).every(call=>call[0]!=='createLinearGradient'))
})


test('a power tumble only turns an airborne body when motion is enabled',()=>{
  assert.equal(powerTumbleRotation({y:FLOOR-35,powerTumbleAngle:1.32}),1.32)
  assert.equal(powerTumbleRotation({y:FLOOR-35,powerTumbleAngle:-1.4}),-1.4)
  assert.equal(powerTumbleRotation({y:FLOOR,powerTumbleAngle:1.32}),0)
  assert.equal(powerTumbleRotation({y:FLOOR-55,powerTumbleAngle:3},true),0)
  assert.equal(powerTumbleRotation({y:FLOOR-55,powerTumbleAngle:NaN}),0)
})

test('only the confirmed charged presentation gets a full-view wash with reduced-motion-safe light',()=>{
  const render=(variant,reducedMotion,age=.25)=>{
    const {ctx,calls}=canvas()
    const actor={x:575,y:FLOOR,frame:age,chargePose:4,state:'aria-power-windup'}
    const windup={cue:'aria-power-windup',character:'aria',variant,age,duration:.53,sourceX:575,sourceY:FLOOR-92}
    drawAriaStageLight(ctx,{players:[actor],powerEffects:[windup]},390,844,653,reducedMotion,{cameraX:620,scale:1.7,floor:FLOOR})
    return calls
  }
  const covers=calls=>calls.some(c=>c[0]==='fillRect'&&c.slice(1).join(',')==='0,0,390,844')
  assert.ok(covers(render('charged',false)))
  assert.ok(covers(render('charged',true)))
  assert.ok(!covers(render('simple',false)))
  assert.ok(render('charged',false).some(c=>c[0]==='quadraticCurveTo'))
  assert.ok(render('charged',true).every(c=>c[0]!=='quadraticCurveTo'))
})

test('charged field is centered on Aria, with a reduced-motion shell but no streaming trails',()=>{
  const actor={x:590,y:FLOOR,frame:.28,chargePose:5,state:'aria-power-windup'}
  const effect={cue:'aria-power-windup',character:'aria',variant:'charged',fighter:0,age:.29,duration:.65}
  const render=(variant,reducedMotion)=>{
    const {ctx,calls}=canvas()
    drawPowerVfx(ctx,{players:[actor],powerEffects:[{...effect,variant}]},{pass:'back',compact:true,reducedMotion,feetOffset:()=>5})
    return calls
  }
  const reduced=render('charged',true),normal=render('charged',false)
  assert.ok(normal.some(c=>c[0]==='translate'&&c[1]===590&&c[2]===FLOOR-74))
  assert.ok(normal.some(c=>c[0]==='quadraticCurveTo'))
  assert.ok(reduced.some(c=>c[0]==='bezierCurveTo'))
  assert.ok(!reduced.some(c=>c[0]==='quadraticCurveTo'))
  assert.ok(!render('simple',false).some(c=>c[0]==='bezierCurveTo'))
})

test('held braid spans out from the temple to each hit and Joziel uses three distinct original poses',async()=>{
  const {ariaBraidCurve}=await import('../public/tunkay/aria-braid.mjs')
  const {ariaLashReaction}=await import('../public/tunkay/scene.mjs')
  for(const facing of [-1,1]){
    const root={x:600,y:229}
    for(const [zone,y,stem] of [['face',201,'hurt-face'],['body',242,'hurt-body'],['low',285,'airhit']]){
      const to={aerial:true,pulse:0,zone,x:root.x+facing*103,y}
      const line=ariaBraidCurve(root,facing,.14,null,to)
      assert.deepEqual(line[0],root)
      assert.ok(Math.abs(line.at(-1).x-to.x)<.01&&Math.abs(line.at(-1).y-to.y)<.01)
      assert.ok((line[7].x-root.x)*facing>14)
      assert.ok((line[13].x-root.x)*facing>35)
      const idle=ariaBraidCurve(root,facing,.14,null,{...to,pulse:.46})
      assert.ok(Math.abs(idle.at(-1).x-root.x)<72)
      const react=ariaLashReaction(zone,.04,facing)
      assert.equal(react.stem,stem)
      assert.notEqual(react.rotation,0)
      assert.equal(Math.abs(ariaLashReaction(zone,.04,facing,true).rotation),0)
    }
  }
})

test('charged windup has a single expanding foot-level pressure ring, disabled in reduced motion',()=>{
  const actor={x:575,y:FLOOR,frame:.29,chargePose:4,state:'aria-power-windup'}
  const measure=(variant,reducedMotion,age)=>{
    const {ctx,calls}=canvas()
    drawPowerVfx(ctx,{players:[actor],powerEffects:[{cue:'aria-power-windup',character:'aria',variant,
      fighter:0,age,duration:.65}]},{compact:true,reducedMotion})
    return calls.find(c=>c[0]==='ellipse'&&c[1]===actor.x&&c[2]===FLOOR-2)?.[3]
  }
  assert.ok(measure('charged',false,.38)>measure('charged',false,.24))
  assert.equal(measure('charged',false,.01),undefined)
  assert.equal(measure('charged',false,.60),undefined)
  assert.equal(measure('charged',true,.29),undefined)
  assert.equal(measure('simple',false,.29),undefined)
})

test('Joziel’s round electric field surrounds both fighters and ten individual flames land inside',async()=>{
  const {blueCapsuleFrame,blueCapsuleRain,drawBlueCapsule,BLUE_CAPSULE_BREAK}=await import('../public/tunkay/blue-capsule.mjs')
  const {JOZIEL_BLUE_INFERNO}=await import('../public/tunkay/power-combos.mjs')
  for(const direction of [-1,1]){
    const seq={character:'joziel',variant:'blue-inferno',fighter:0,target:1,direction,recipe:JOZIEL_BLUE_INFERNO,time:0}
    const match={players:[{x:575,y:FLOOR,facing:direction},{x:575+direction*56,y:FLOOR}],fighters:['joziel','aria'],powerSequence:seq}
    assert.equal(blueCapsuleFrame(match),null)
    const waves=seq.recipe.beats.filter(beat=>beat.cue==='blue-inferno-rain')
    assert.equal(waves.length,10)
    const approaches=new Set()
    for(const wave of waves){
      let previous
      for(const elapsed of [.178,.093,.0001]){
        seq.time=wave.at-elapsed
        const frame=blueCapsuleFrame(match)
        assert.ok(frame.x0<Math.min(frame.a.x,frame.b.x)-50)
        assert.ok(frame.x1>Math.max(frame.a.x,frame.b.x)+50)
        assert.ok(frame.roof<FLOOR-190&&frame.ground>FLOOR)
        const streams=blueCapsuleRain(frame)
        assert.equal(streams.length,1)
        assert.ok(streams.every(stream=>stream.x>frame.x0&&stream.x<frame.x1&&stream.y>frame.roof&&stream.y<FLOOR))
        const central=streams.find(s=>s.primary)
        assert.ok(Number.isFinite(central.angle))
        if(elapsed>.17){
          if((central.x-frame.b.x)*direction>28)approaches.add('behind')
          if((central.x-frame.b.x)*direction< -28)approaches.add('ahead')
          if(central.y<frame.targetFeet-frame.targetHeight)approaches.add('overhead')
          if(central.y>frame.targetFeet-frame.targetHeight*.32)approaches.add('low')
        }
        if(previous!==undefined)assert.ok(central.t>previous)
        previous=central.t
        const radius=((central.x-frame.center)/frame.rx)**2+((central.y-frame.cy)/frame.ry)**2
        assert.ok(radius<1)
        if(elapsed<.01)assert.ok(Math.abs(central.x-(frame.b.x-direction*frame.targetHeight*.145*.44))<1)
        const {ctx,calls}=canvas()
        drawBlueCapsule(ctx,match,{front:true,reducedMotion:true})
        assert.equal(calls.filter(c=>c[0]==='clip').length,1)
      }
    }
    assert.deepEqual([...approaches].sort(),['ahead','behind','low','overhead'])
    const {ctx,calls}=canvas()
    drawBlueCapsule(ctx,match,{front:false})
    assert.equal(calls.filter(c=>c[0]==='stroke').length,0,'no solid outline around the fog')
    assert.ok(calls.filter(c=>c[0]==='createRadialGradient').length>10)
    seq.time=BLUE_CAPSULE_BREAK+.29
    assert.equal(blueCapsuleFrame(match),null)
  }
})

test('Joziel’s incoming plasma bursts at contact rather than opening a pillar at the feet',()=>{
  const {ctx,calls}=canvas()
  const contact={kind:'hit',x:608,y:289,sourceX:619,sourceY:426,sourceMode:'effect'}
  drawPowerVfx(ctx,{powerEffects:[{kind:'power-beat',cue:'blue-inferno-rain',character:'joziel',
    variant:'blue-inferno',index:4,age:.04,duration:.215,hit:true,contact}]})
  assert.deepEqual(calls.filter(c=>c[0]==='translate'),[['translate',608,289]])
  assert.equal(calls.filter(c=>c[0]==='createRadialGradient').length,1)
})

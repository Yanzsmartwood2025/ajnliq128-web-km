import test from 'node:test'
import assert from 'node:assert/strict'
import {availableBreaker,canStartPower,createMatch,FLOOR,POWER_COST,tick,isFightFinished,WALK_EDGE,WORLD_WIDTH,deckOffset} from '../public/tunkay/combat.mjs'
import {powerComboFor} from '../public/tunkay/power-combos.mjs'

const idle={move:0}
function fixture(character,direction=1,targetCharacter='aria',distance=55){
  const match=createMatch(99,'studio',false,3)
  match.fighters=[character,targetCharacter]
  const [a,b]=match.players
  a.x=600;b.x=600+distance*direction
  a.facing=direction;b.facing=-direction
  a.energy=100
  const events=[]
  const sample=(p={},q={})=>{
    if(match.hitStop>0){
      match.hitStop=Math.max(0,match.hitStop-1/60)
      return
    }
    tick(match,[{...idle,...p},{...idle,...q}],1/60)
    events.push(...match.powerEvents)
  }
  return {match,a,b,events,sample}
}

function enter(f,q={}){
  f.sample({power:true},q)
  assert.equal(f.a.energy,100,'do not spend until a clean contact')
  for(let i=0;i<100&&!f.match.powerSequence;i++)f.sample({},q)
}
for(const [character,expected] of [
  ['nayla',['drum-roll','drum-roll','drum-roll','drum-kick','baqueta-burst','baqueta-burst','baqueta-burst']],
  ['joziel',['uppercut','blue-pillar','final-cry']],
  ['black',['uppercut','blue-pillar','final-cry']],
  ['lore',['roundhouse','low-kick','sky-kick','sky-kick']],
]){
  test(character+' confirms the real grounded starter, stages ordered original poses and exits its power on both sides',()=>{
    for(const direction of [-1,1]){
      const f=fixture(character,direction)
      assert.ok(canStartPower(f.match,0))
      enter(f)
      assert.ok(f.match.powerSequence)
      assert.equal(f.a.energy,100-POWER_COST)
      assert.equal(f.events[0].kind,'power-start')
      assert.equal(f.events[0].direction,direction)
      assert.equal(f.events[0].character,character)
      assert.equal(f.match.shots.length,0)
      const time=f.match.time
      const state=f.a.state
      for(let i=0;i<300&&f.match.powerSequence;i++){
        // These ordinary and special inputs cannot unlock either fighter
        // after a clean cinematic start.
        assert.equal(f.match.time,time)
        assert.equal(canStartPower(f.match,0),false)
        const beforeY=f.b.y
        f.sample({power:true,move:-direction,evade:true,jump:true,fire:true},
          {breaker:true,evade:true,power:true,attack:true,strike:'heavy-punch',move:direction})
        assert.ok(Math.abs(f.b.y-beforeY)<11,'no vertical teleport between beats')
      }
      assert.ok(!f.match.powerSequence)
      assert.equal(f.a.hp,100)
      assert.equal(f.a.energy,100-POWER_COST)
      assert.equal(f.events.at(-1).kind,'power-end')
      assert.equal(f.events.filter(e=>e.kind==='power-start').length,1)
      const beats=f.events.filter(e=>e.kind==='power-beat')
      assert.deepEqual(beats.map(e=>e.cue),expected)
      assert.ok(beats.every(e=>e.hit&&e.damage>0&&Number.isFinite(e.x)&&Number.isFinite(e.y)))
      assert.ok(f.b.hp<76&&f.b.hp>=60)
      assert.ok(f.b.downed)
      assert.notEqual(state,'idle')
      if(character==='nayla'){
        const baquetas=beats.filter(e=>e.cue==='baqueta-burst')
        assert.deepEqual(baquetas.map(e=>e.index),[0,1,2])
        assert.ok(baquetas.every(e=>e.feet<FLOOR),'swings burst against the airborne rival, not the room floor')
        const centerTravel=baquetas.map(e=>(e.x-baquetas[0].x)*direction)
        assert.ok(centerTravel[1]>9)
        assert.ok(centerTravel[2]-centerTravel[1]>centerTravel[1]+4)
        assert.ok((f.b.x-baquetas[2].x)*direction>26,'last burst adds the largest physical displacement')
      }
      for(let i=0;i<180;i++)f.sample()
      assert.equal(f.b.y,FLOOR)
      assert.equal(f.b.downed,false)
      assert.ok(f.match.time<time)
    }
  })
}

test('whiff, high guard, air, low bar, and intermission do not consume a power',()=>{
  const block=fixture('nayla')
  enter(block,{move:1})
  assert.equal(block.b.hp,100)
  assert.equal(block.a.energy,100)
  assert.ok(block.match.hitBursts.some(e=>e.blocked))
  assert.equal(block.events.length,0)
  const far=fixture('joziel',1,'aria',240)
  assert.equal(canStartPower(far.match,0),false)
  far.sample({power:true})
  assert.equal(far.a.energy,100)
  assert.equal(far.a.strike??null,null)
  const vulnerable=fixture('lore')
  vulnerable.a.energy=POWER_COST-1
  assert.equal(canStartPower(vulnerable.match,0),false)
  vulnerable.a.energy=100
  vulnerable.b.y=FLOOR-27
  assert.equal(canStartPower(vulnerable.match,0),false)
  vulnerable.b.y=FLOOR
  vulnerable.match.result=0
  assert.equal(canStartPower(vulnerable.match,0),false)
})

test('a cinematic KO never settles or shows a winner before the authored final beat',()=>{
  const f=fixture('joziel')
  f.b.hp=6
  f.a.wins=1
  f.match.round=2
  enter(f)
  assert.ok(f.match.powerSequence)
  for(let i=0;i<280&&f.match.powerSequence;i++)f.sample()
  const damage=f.events.filter(e=>e.damage>0)
  assert.equal(damage.at(-1).cue,'final-cry')
  assert.equal(f.b.hp,0)
  assert.equal(f.match.result,null)
  assert.equal(isFightFinished(f.match),false)
  for(let i=0;i<240&&!isFightFinished(f.match);i++)f.sample()
  assert.equal(isFightFinished(f.match),true)
  assert.equal(f.match.result,0)
  assert.equal(f.a.wins,2)
})

test('power assets contain only a short, chronological recipe with a release',()=>{
  for(const character of ['nayla','joziel','lore']){
    const kit=powerComboFor(character)
    assert.ok(kit.total>1&&kit.total<3)
    assert.equal(kit.poses.at(0).at,0)
    assert.ok(kit.poses.every((p,i)=>i===0||p.at>kit.poses[i-1].at))
    assert.ok(kit.beats.every((b,i)=>b.at<kit.total&&(i===0||b.at>kit.beats[i-1].at)))
  }
})

test('Aria’s simple MAX power confirms three braid contacts, without portals or filler attacks',()=>{
  for(const direction of [-1,1]){
    const f=fixture('aria',direction,'nayla')
    enter(f)
    assert.equal(f.match.powerSequence?.character,'aria')
    for(let i=0;i<300&&f.match.powerSequence;i++)f.sample()
    const lashes=f.events.filter(e=>e.hit)
    assert.deepEqual(lashes.map(e=>e.cue),['aria-braid-snap','aria-braid-recoil','aria-braid-snap'])
    assert.ok(lashes.every(e=>e.contact.limb==='braid'))
    assert.equal(f.a.combo.hits,3)
    assert.equal(f.b.hp,71)
    assert.equal(f.a.energy,0)
  }
})

test('every playable fighter needs a literal MAX, not a rounded up fifth capsule',()=>{
  for(const character of ['aria','joziel','black','nayla','lore']){
    const f=fixture(character)
    f.a.energy=99.9999
    for(let i=0;i<50;i++)f.sample({power:true})
    assert.equal(f.a.energy,99.9999)
    assert.equal(f.b.hp,100)
    f.a.energy=100
    assert.equal(canStartPower(f.match,0),true)
    enter(f)
    assert.equal(f.a.energy,0)
  }
})

test('Nayla still gets three real airborne hits near either wall without overlapping or teleporting fighters',()=>{
  for(const direction of [-1,1]){
    const f=fixture('nayla',direction)
    f.b.x=direction>0?WORLD_WIDTH-WALK_EDGE-16:WALK_EDGE+16
    f.a.x=f.b.x-55*direction
    enter(f)
    assert.ok(f.match.powerSequence)
    for(let i=0;i<300&&f.match.powerSequence;i++){
      const before=f.b.x
      f.sample()
      assert.ok(Math.abs(f.b.x-before)<7)
      assert.ok((f.b.x-f.a.x)*direction>=52)
      assert.ok(f.b.x>=WALK_EDGE+2&&f.b.x<=WORLD_WIDTH-WALK_EDGE-2)
    }
    assert.equal(f.events.filter(e=>e.cue==='baqueta-burst'&&e.hit).length,3)
  }
})

test('confirmed power sparks carry a bounded body stop and stable authored contact on both sides',()=>{
  for(const direction of [-1,1]){
    const f=fixture('nayla',direction,'lore')
    f.match.flatArena=false
    enter(f)
    assert.ok(f.match.powerSequence)
    const initial=f.events[0]
    assert.equal(initial.contact.kind,'hit')
    assert.equal(initial.contact.limb,'fist')
    assert.equal(initial.contact.sourceMode,'atlas')
    assert.equal(initial.contact.sourceState,'melee-jab')
    assert.equal(initial.contact.direction,direction)
    assert.ok(initial.hitStop>0 && initial.hitStop<=.080)
    assert.ok(initial.contact.feet<FLOOR,'bridge deck offset is already included')
    assert.equal(f.match.hitStop,initial.hitStop)
    const coordsAtContact=f.match.players.map(p=>[p.x,p.y,p.state,p.frame])
    const elapsedAtContact=f.match.powerSequence.time
    const countAtContact=f.events.length
    while(f.match.hitStop>0)f.sample({power:true,move:-direction},{breaker:true,move:direction})
    assert.deepEqual(f.match.players.map(p=>[p.x,p.y,p.state,p.frame]),coordsAtContact)
    assert.equal(f.match.powerSequence.time,elapsedAtContact)
    assert.equal(f.events.length,countAtContact)
    const froze=[]
    for(let i=0;i<400&&f.match.powerSequence;i++){
      const n=f.events.length
      f.sample()
      if(f.events.length===n)continue
      const e=f.events.at(-1)
      if(e.kind!=='power-beat')continue
      assert.equal(e.contact.kind,'hit')
      assert.equal(e.contact.targetAirborne,e.feet < FLOOR + deckOffset(f.b.x) - 1)
      assert.ok(e.contact.y<e.contact.feet-20)
      assert.ok(Math.abs(e.contact.x-e.x)<35)
      assert.ok(e.hitStop>0&&e.hitStop<=.080)
      assert.equal(f.match.hitStop,e.hitStop)
      froze.push(e.cue)
    }
    assert.ok(froze.includes('drum-kick'))
    assert.equal(froze.filter(cue=>cue==='baqueta-burst').length,3)
  }
})

test('a blocked opener is ordinary guard contact and a pure binary gather is not a hit or pause',()=>{
  const g=fixture('joziel')
  enter(g,{move:1})
  assert.equal(g.match.powerSequence,undefined)
  const blocked=g.match.hitBursts.find(e=>e.blocked)
  assert.equal(blocked.contact.kind,'block')
  assert.equal(blocked.contact.x,blocked.contactX)
  assert.equal(blocked.contact.y,blocked.contactY)
  assert.equal(blocked.contact.limb,'fist')
  assert.equal(blocked.contact.hitStop,.025)
  const f=fixture('aria')
  f.match.practiceAriaVariant='charged'
  enter(f)
  let gather
  for(let i=0;i<350&&f.match.powerSequence;i++){
    const before=f.events.length
    f.sample()
    if(f.events.length===before)continue
    const event=f.events.at(-1)
    if(event.cue==='aria-binary-gather'){
      gather=event
      assert.equal(f.match.hitStop,0)
    }
  }
  assert.ok(gather)
  assert.equal(gather.contact,null)
  assert.equal(gather.hitStop,0)
})

test('Aria spends nothing during her visible directional windup, which can be guarded or interrupted',()=>{
  for(const direction of [-1,1]){
    const guarded=fixture('aria',direction,'nayla')
    guarded.sample({power:true},{move:direction})
    assert.equal(guarded.a.state,'aria-power-windup')
    assert.equal(guarded.a.chargePose,2)
    for(let i=0;i<9;i++){
      guarded.sample({},{move:direction})
      assert.equal(guarded.b.hp,100)
      assert.equal(guarded.a.energy,100)
    }
    for(let i=0;i<45;i++)guarded.sample({},{move:direction})
    assert.equal(guarded.match.powerSequence??null,null)
    assert.equal(guarded.b.hp,100)
    assert.equal(guarded.a.energy,100)
    assert.ok(guarded.match.hitBursts.some(e=>e.blocked))
    const interrupted=fixture('aria',direction,'nayla')
    interrupted.sample({power:true},{attack:true,strike:'jab'})
    for(let i=0;i<45;i++)interrupted.sample()
    assert.ok(interrupted.a.hp<100)
    assert.equal(interrupted.a.energy,100)
    assert.equal(interrupted.match.powerSequence??null,null)
    assert.deepEqual(interrupted.events.map(e=>e.cue),['aria-power-windup'])
  }
})

test('Only explicitly opted-in charged Aria casts and connects exactly three sequential portals against a descending rival',()=>{
  for(const direction of [-1,1]){
    for(const variant of [undefined,'simple','charged']){
      const f=fixture('aria',direction,'nayla')
      f.match.practiceAriaVariant=variant
      enter(f)
      assert.equal(f.a.energy,100-POWER_COST)
      const samples=[],aerial=[]
      for(let i=0;i<400&&f.match.powerSequence;i++){
        const priorX=f.b.x
        const priorY=f.b.y
        const eventCount=f.events.length
        f.sample()
        assert.ok(Math.abs(f.b.x-priorX)<16,'push is integrated, not a teleport')
        assert.ok(Math.abs(f.b.y-priorY)<10,'relaunch escalates velocity, not position')
        for(const event of f.events.slice(eventCount)){
          if(event.cue==='aria-portal-cast')assert.equal(f.a.state,'shoot')
          if(event.cue==='aria-portal-burst')samples.push({event,vy:f.b.vy})
          if(event.cue==='aria-braid-aerial')aerial.push({event,y:f.b.y,time:f.match.powerSequence.time})
        }
      }
      const casts=f.events.filter(e=>e.kind==='power-cast')
      const damaging=f.events.filter(e=>e.hit).map(e=>e.cue)
      if(variant!=='charged'){
        assert.deepEqual(damaging,['aria-braid-snap','aria-braid-recoil','aria-braid-snap'])
        assert.equal(f.b.hp,71)
        assert.equal(damaging.length,3)
        assert.equal(casts.length,0)
        assert.equal(samples.length,0)
        continue
      }
      assert.deepEqual(damaging,[
        'confirm','aria-jab','aria-kick','aria-heavy-kick','aria-punch','aria-braid-snap',
        'aria-braid-recoil','aria-binary-bomb',...Array(6).fill('aria-braid-aerial'),'aria-portal-burst','aria-portal-burst','aria-portal-burst',
      ])
      assert.equal(f.b.hp,40,'more beats do not change total combo damage')
      const addedKick=f.events.find(e=>e.cue==='aria-heavy-kick')
      assert.equal(addedKick.contact.sourceState,'melee-heavy-kick')
      assert.equal(addedKick.contact.limb,'foot')
      assert.equal(f.events.find(e=>e.cue==='aria-braid-recoil').contact.limb,'braid')
      assert.deepEqual(casts.map(e=>e.index),[0,1,2])
      assert.deepEqual(samples.map(p=>p.event.index),[0,1,2])
      for(const [i,{event,vy}] of samples.entries()){
        assert.ok(casts[i].descending&&event.descending)
        assert.ok(f.events.indexOf(casts[i])<f.events.indexOf(event))
        assert.equal(casts[i].hit,false)
        assert.equal(casts[i].contact,null)
        assert.ok(event.hit&&event.contact&&event.contact.targetAirborne)
        assert.ok(event.portalY>event.feet&&event.feet<FLOOR-10)
        assert.ok(event.contact.y<event.feet&&event.contact.sourceY===event.portalY)
        assert.equal(event.direction,direction)
        assert.ok(vy<0)
        if(i>0)assert.ok(vy<samples[i-1].vy)
      }
      assert.deepEqual(aerial.map(s=>s.event.index),[0,1,2,3,4,5])
      assert.ok(aerial.every(s=>s.event.hit&&s.event.contact.targetAirborne&&s.event.contact.limb==='braid'&&s.y<FLOOR-30))
      assert.ok(Math.max(...aerial.map(s=>s.y))-Math.min(...aerial.map(s=>s.y))<9,'the rival remains suspended between actual impacts')
      assert.ok(aerial.at(-1).time-aerial[0].time>.80&&aerial.at(-1).time-aerial[0].time<.90)
      assert.deepEqual(aerial.map(s=>s.event.contact.zone),['face','low','face','body','low','face'])
      assert.ok(aerial.every(s=>s.event.contact.hitStop>=.04))
      const height=s=>s.event.contact.feet-s.event.contact.y
      assert.ok(height(aerial[0])>height(aerial[3])+30&&height(aerial[3])>height(aerial[1])+30)
      assert.ok(aerial.every(s=>(s.event.contact.x-f.a.x)*direction>80))
      assert.ok(f.events.indexOf(aerial[0].event)>f.events.indexOf(casts[0]))
      assert.ok(f.events.indexOf(aerial.at(-1).event)<f.events.indexOf(samples[0].event))
      const [x0,x1,x2]=samples.map(p=>p.event.portalX*direction)
      assert.ok(x1-x0>14&&x2-x1>x1-x0)
      assert.ok((f.b.x-samples[2].event.x)*direction>94,'the third blast sustains the much longer knockback')
    }
  }
})

test('the charged Aria finale cannot push the airborne rival through either wall',()=>{
  for(const direction of [-1,1]){
    const f=fixture('aria',direction,'joziel')
    f.match.practiceAriaVariant='charged'
    const edge=direction===1?WORLD_WIDTH-WALK_EDGE:WALK_EDGE
    f.b.x=edge-20*direction
    f.a.x=f.b.x-55*direction
    enter(f)
    assert.ok(f.match.powerSequence)
    for(let i=0;i<420;i++){
      f.sample()
      assert.ok(f.b.x>=WALK_EDGE&&f.b.x<=WORLD_WIDTH-WALK_EDGE)
    }
    assert.equal(f.events.filter(e=>e.cue==='aria-portal-burst'&&e.hit).length,3)
    assert.equal(f.b.y,FLOOR)
  }
})


test('charged Aria plays the full original recharge gesture, holds the final cast, and rolls the rival exactly twice in flight',()=>{
  for(const direction of [-1,1]){
    const simple=fixture('aria',direction,'nayla')
    const charged=fixture('aria',direction,'nayla')
    charged.match.practiceAriaVariant='charged'
    const initialPoses=(f,expected)=>{
      const frames=[f.a.chargePose]
      let ticks=0
      for(;f.a.state==='aria-power-windup'&&ticks<60;ticks++){
        f.sample()
        if(f.a.state==='aria-power-windup')frames.push(f.a.chargePose)
      }
      assert.deepEqual([...new Set(frames)],expected)
      return ticks
    }
    simple.sample({power:true})
    charged.sample({power:true})
    assert.ok(initialPoses(charged,[0,1,2,3,4,5,6])>initialPoses(simple,[2,4,6])+5)
    for(let i=0;i<300;i++)simple.sample()
    assert.ok(!simple.b.powerTumbleAngle)
    assert.equal(simple.events.filter(e=>e.kind==='power-cast').length,0)

    let finalX,peakAngle=0,advancedIntoOrdinaryFall=false,held=0,lowered=false
    let lastAngle=0
    for(let i=0;i<440;i++){
      const count=charged.events.length
      const wasX=charged.b.x
      charged.sample()
      const latest=charged.events.slice(count)
      const burst=latest.find(e=>e.cue==='aria-portal-burst'&&e.index===2)
      if(burst){
        assert.ok(Math.abs(charged.b.x-wasX)<.2,'final impact adds velocity without a positional jump')
        assert.equal(charged.b.vy,-520)
        finalX=charged.b.x
      }
      const angle=(charged.b.powerTumbleAngle??0)*direction||0
      if(finalX===undefined)assert.equal(angle,0)
      else{
        assert.ok((charged.b.x-wasX)*direction>=-1e-8)
        assert.ok(Math.abs(charged.b.x-wasX)<16)
        if(charged.b.y<FLOOR){
          assert.ok(angle>=lastAngle-1e-8)
          peakAngle=Math.max(angle,peakAngle)
          if(!charged.match.powerSequence&&angle>lastAngle)advancedIntoOrdinaryFall=true
        }else{
          assert.equal(angle,0)
          assert.equal(charged.b.powerTumble,null)
          break
        }
        if(charged.a.state==='shoot'&&charged.a.frame===.25)held++
        if(held>0&&charged.a.state==='shoot'&&charged.a.frame>.25)lowered=true
      }
      lastAngle=angle
    }
    assert.ok((charged.b.x-finalX)*direction>149)
    assert.ok(held>=9&&lowered)
    assert.ok(advancedIntoOrdinaryFall)
    assert.equal(peakAngle,4*Math.PI)
    assert.equal(charged.events.filter(e=>e.cue==='aria-portal-burst').length,3)
  }
})

test('charged Aria reaches at most 58, uses the original grab pose, and never advances to connect',()=>{
  for(const direction of [-1,1]){
    const close=fixture('aria',direction,'joziel',58)
    close.match.practiceAriaVariant='charged'
    const x=close.a.x
    assert.ok(canStartPower(close.match,0))
    enter(close)
    const event=close.events.find(e=>e.kind==='power-start')
    assert.ok(event?.hit)
    assert.equal(event.contact.sourceState,'melee-throw')
    assert.equal(event.contact.limb,'grab')
    assert.equal(close.a.x,x)
    assert.equal(close.b.x,x+direction*58)
    assert.equal(close.a.energy,100-POWER_COST)
    assert.equal(close.a.state,'melee-throw')
    assert.equal(close.a.frame,.145)
    const far=fixture('aria',direction,'joziel',58.1)
    far.match.practiceAriaVariant='charged'
    assert.equal(canStartPower(far.match,0),false)
    far.sample({power:true})
    for(let i=0;i<65;i++)far.sample()
    assert.equal(far.b.hp,100)
    assert.equal(far.a.energy,100)
    assert.equal(far.events.length,0)
    assert.equal(far.a.x,x)
    const escape=fixture('aria',direction,'joziel',55)
    escape.match.practiceAriaVariant='charged'
    escape.sample({power:true})
    escape.b.x+=direction*12
    for(let i=0;i<65;i++)escape.sample()
    assert.equal(escape.b.hp,100)
    assert.equal(escape.a.energy,100)
    assert.deepEqual(escape.events.map(e=>e.cue),['aria-power-windup'])
  }
})

test('charged Aria grip can be covered from standing or crouching without damage or power consumption',()=>{
  for(const direction of [-1,1]){
    for(const input of [{move:direction},{move:0,down:true}]){
      const f=fixture('aria',direction,'joziel',55)
      f.match.practiceAriaVariant='charged'
      const x=f.a.x
      enter(f,input)
      assert.ok(!f.match.powerSequence)
      assert.equal(f.b.hp,100)
      assert.equal(f.a.energy,100)
      assert.equal(f.a.x,x)
      assert.ok(f.match.hitBursts.some(e=>e.blocked&&e.contact.limb==='grab'))
      assert.ok(!f.events.some(e=>e.kind==='power-start'))
    }
  }
})

test('projectile fighters launch a free shot at zero energy without stacking; Lore uses imbue',()=>{
  for(const character of ['joziel','black','aria','nayla']){
    const f=fixture(character,1,'aria',440)
    f.a.energy=0
    let launched=false
    for(let i=0;i<90;i++){
      f.sample({fire:i===0})
      const shots=f.match.shots.filter(s=>s.owner===0)
      assert.ok(shots.length<=1)
      if(shots.length){
        launched=true
        if(['joziel','black'].includes(character))assert.ok(shots[0].blueFire)
      }
    }
    assert.ok(launched,character)
    assert.equal(f.a.energy,0)
  }
  const lore=fixture('lore',1,'aria',440)
  lore.a.energy=0;lore.sample({fire:true})
  assert.equal(lore.match.shots.length,0)
  assert.equal(lore.a.loreImbueTime??0,0)
  lore.a.energy=20;lore.sample();lore.sample({fire:true})
  assert.equal(lore.match.shots.length,0)
  assert.ok(lore.a.loreImbueTime>0)
  const eye=fixture('nayla',1,'aria',180)
  eye.a.energy=0
  eye.sample({charge:true,fire:true})
  assert.notEqual(eye.a.state,'eye-flash','the stun is not a free projectile')
  assert.equal(eye.match.shots.length,0)
  const max=fixture('joziel',1,'aria',440)
  max.sample({fire:true})
  assert.equal(max.a.energy,100,'free projectiles also preserve MAX')
})

test('charged Joziel is opt-in, holds the original charge pose, and expels only after confirmed blue fire',()=>{
  for(const dir of [-1,1]){
    const f=fixture('joziel',dir,'aria',56)
    f.match.practiceJozielVariant='charged'
    enter(f)
    assert.equal(f.match.powerSequence.variant,'blue-inferno')
    assert.equal(f.a.energy,0)
    let holding=0,launched=false
    for(let i=0;i<350&&f.match.powerSequence;i++){
      f.sample()
      if(f.a.state==='charge'&&f.a.chargePose===6&&f.a.y===FLOOR)holding++
      if(f.b.vy<0)launched=true
    }
    assert.ok(holding>=72)
    assert.ok(launched)
    assert.deepEqual(f.events.filter(e=>e.hit).map(e=>e.cue),
      ['confirm',...Array(10).fill('blue-inferno-rain'),'blue-inferno-launch'])
    assert.equal(f.events.filter(e=>e.hit).reduce((sum,e)=>sum+e.damage,0),41)
    const guarded=fixture('joziel',dir,'aria',56)
    guarded.match.practiceJozielVariant='charged'
    enter(guarded,{move:dir})
    assert.equal(guarded.a.energy,100)
    assert.equal(guarded.b.hp,100)
    assert.equal(guarded.match.powerSequence,undefined)
  }
  assert.equal(powerComboFor('joziel').presentation,undefined)
  assert.equal(powerComboFor('black',null,'charged').presentation,undefined)
})


test('the blue sphere’s grab can be rejected only during its telegraph, without consuming Joziel’s MAX',()=>{
  for(const direction of [-1,1]){
    const f=fixture('joziel',direction,'aria',56)
    f.match.practiceJozielVariant='charged'
    const reserve=f.b.energy
    assert.equal(availableBreaker(f.b,f.a),null)
    f.sample({power:true},{breaker:true})
    assert.equal(f.b.energy,reserve)
    for(let i=0;i<12&&!availableBreaker(f.b,f.a);i++)f.sample()
    assert.equal(availableBreaker(f.b,f.a),'breaker')
    f.sample({},{breaker:true})
    assert.ok(f.match.defenseEvents.some(e=>e.type==='breaker'&&e.fighter===1))
    assert.equal(f.b.energy,reserve-20)
    assert.equal(f.a.energy,100)
    for(let i=0;i<90;i++)f.sample()
    assert.equal(f.events.filter(e=>e.hit).length,0)
    assert.equal(f.match.powerSequence,undefined)
    const low=fixture('joziel',direction,'aria',56)
    low.match.practiceJozielVariant='charged'
    enter(low,{down:true,move:direction})
    assert.equal(low.a.energy,100)
    assert.equal(low.b.hp,100)
    assert.equal(low.match.powerSequence,undefined)
    const clean=fixture('joziel',direction,'aria',56)
    clean.match.practiceJozielVariant='charged'
    clean.b.energy=19
    enter(clean,{breaker:true})
    assert.ok(clean.match.powerSequence)
    assert.equal(clean.b.energy,19)
    // Once caught, attempts do not interrupt the sequence or buy a rewind.
    clean.b.energy=40
    for(let i=0;i<95;i++)clean.sample({},{breaker:true})
    assert.ok(clean.match.powerSequence)
    assert.equal(clean.b.energy,40)
  }
})

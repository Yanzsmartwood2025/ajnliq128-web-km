import test from 'node:test'
import assert from 'node:assert/strict'
import {canStartPower,createMatch,FLOOR,POWER_COST,tick,isFightFinished,WALK_EDGE,WORLD_WIDTH,deckOffset} from '../public/tunkay/combat.mjs'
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
      assert.equal(f.match.powerSequence,null)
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

test('Aria closes her true grounded sequence through braid and gathered binary without dealing fake gather damage',()=>{
  const f=fixture('aria',-1,'nayla')
  enter(f)
  assert.equal(f.match.powerSequence?.character,'aria')
  for(let i=0;i<300&&f.match.powerSequence;i++)f.sample()
  const e=f.events.find(e=>e.cue==='aria-binary-gather')
  assert.ok(e)
  assert.equal(e.damage,0)
  assert.equal(e.hit,false)
  assert.equal(f.events.find(e=>e.cue==='aria-binary-bomb').hit,true)
  assert.ok(f.events.find(e=>e.cue==='aria-braid-snap').hit)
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

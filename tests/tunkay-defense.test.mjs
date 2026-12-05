import test from 'node:test'
import assert from 'node:assert/strict'
import {BREAKER_COST,COMBO_BREAKER_COST,GUARD_CROSS_COST,availableGuardCross,availableBreaker,nextRound,createMatch,FLOOR,tick,WORLD_WIDTH,WALK_EDGE} from '../public/tunkay/combat.mjs'
import {readGamepad} from '../public/tunkay/gamepad.mjs'

const blank={move:0,down:false,attack:false,jump:false,fire:false,charge:false}
function fight(face=1,index=0,distance=60,anchor=600,dt=1/60){
  const match=createMatch(60,'studio')
  match.fighters=['joziel','aria']
  const fighter=match.players[index],rival=match.players[1-index]
  fighter.x=anchor
  fighter.facing=face
  rival.x=anchor+face*distance
  rival.facing=-face
  return {match,fighter,rival,tick(a={},b={}){
    const cmd=[{...blank,...b},{...blank,...b}]
    cmd[index]={...blank,...a}
    tick(match,cmd,dt)
  }}
}

test('directionless X+B / evade crosses through a close rival and turns on recovery',()=>{
  for(const dt of [1/120,1/60,1/30])for(const face of [-1,1])for(const index of [0,1]){
    const f=fight(face,index,60,600,dt)
    const energy=f.fighter.energy
    f.tick({evade:true})
    assert.equal(f.fighter.state,'roll-forward')
    let crossed=false
    for(let i=0;i<Math.ceil(.41/dt);i++){
      f.tick()
      if((f.fighter.x-f.rival.x)*face>0&&f.fighter.state==='roll-forward'){
        crossed=true
        assert.equal(f.fighter.facing,face,'roll faces its actual direction until recovery')
      }
    }
    assert(crossed)
    assert((f.fighter.x-f.rival.x)*face>=51.999 || f.fighter.x===WORLD_WIDTH-WALK_EDGE || f.fighter.x===WALK_EDGE)
    assert.equal(f.fighter.facing,-face)
    assert.equal(f.fighter.energy,energy)
    f.tick({evade:true})
    assert.notEqual(f.fighter.state,'roll-forward','cooldown prevents an immediate new roll')
  }
})

test('back roll and legacy neutral down + fire stay available; boundaries stay solid',()=>{
  const a=fight(1)
  a.tick({evade:true,move:-1})
  assert.equal(a.fighter.state,'roll-back')
  assert(a.fighter.x<600)
  const b=fight(1)
  b.tick({down:true,fire:true})
  assert.equal(b.fighter.state,'dodge')
  assert.equal(b.match.shots.length,0)
  assert.equal(b.fighter.energy,35)
  for(const face of [1,-1]){
    const edge=face>0?WORLD_WIDTH-WALK_EDGE-53:WALK_EDGE+53
    const c=fight(face,0,52,edge)
    c.tick({evade:true})
    for(let i=0;i<30;i++)c.tick()
    assert(c.fighter.x>=WALK_EDGE&&c.fighter.x<=WORLD_WIDTH-WALK_EDGE)
    assert(c.rival.x>=WALK_EDGE&&c.rival.x<=WORLD_WIDTH-WALK_EDGE)
    assert(Math.abs(c.fighter.x-c.rival.x)>=51.99)
  }
})

test('visible recovery is vulnerable and a throw can catch invulnerable dodge',()=>{
  const a=fight()
  a.tick({down:true,fire:true})
  for(let i=0;i<9;i++)a.tick()
  a.tick({},{attack:true,strike:'jab'})
  for(let i=0;i<12;i++)a.tick()
  assert(a.fighter.hp<100,'the tail of the dodge can be punished')
  const b=fight()
  b.tick({},{attack:true,strike:'heavy-punch',charge:true})
  for(let i=0;i<15;i++)b.tick()
  b.tick({evade:true})
  for(let i=0;i<6;i++)b.tick()
  assert(b.fighter.hp<100,'throws are not blocked by the invulnerability window')
})

function block(f,face){ 
  f.tick({move:-face},{attack:true,strike:'jab'})
  for(let i=0;i<30&&!f.fighter.block;i++)f.tick({move:-face})
  assert.equal(f.fighter.hp,100)
  assert(f.fighter.block>0)
  assert.equal(f.match.hitBursts.at(-1)?.blocked,true)
}
test('breaker only spends energy on a close melee block and pushes with zero HP damage',()=>{
  for(const dt of [1/120,1/60,1/30])for(const face of [-1,1])for(const index of [0,1]){
    const f=fight(face,index,60,600,dt)
    f.tick({breaker:true})
    assert.equal(f.fighter.energy,35)
    block(f,face)
    const x=f.rival.x
    f.tick({breaker:true})
    assert.deepEqual(f.match.defenseEvents,[{type:'breaker',fighter:index,target:1-index,direction:face,x:(f.fighter.x+f.rival.x)/2,feet:FLOOR}])
    assert.equal(f.fighter.energy,35-BREAKER_COST)
    assert(f.rival.breakerRecoil>0)
    assert.ok(f.fighter.frame>=2/14,'the guard reject displays its original thrust immediately')
    f.tick()
    assert.ok(f.fighter.frame>=2/14&&f.fighter.frame<3/14,'the contact pose is held briefly')
    for(let i=0;i<Math.ceil(.28/dt);i++)f.tick()
    assert((f.rival.x-x)*face>56,'clear separation without taking HP')
    assert.equal(f.fighter.hp,100)
    assert.equal(f.rival.hp,100)
    assert.deepEqual(f.match.defenseEvents,[])
  }
})

test('breaker does nothing on low energy, after the block expires, or on a projectile block',()=>{
  const poor=fight()
  poor.fighter.energy=10
  block(poor,1)
  poor.tick({breaker:true})
  assert.deepEqual(poor.match.defenseEvents,[])
  assert.equal(poor.fighter.energy,10)
  const late=fight()
  block(late,1)
  for(let i=0;i<15;i++)late.tick()
  late.tick({breaker:true})
  assert.deepEqual(late.match.defenseEvents,[])
  assert.equal(late.fighter.energy,35)
  const shot=fight()
  shot.match.shots.push({x:shot.fighter.x+30,y:FLOOR-73,direction:-1,owner:1})
  shot.tick({move:-1})
  assert(shot.fighter.block>0)
  shot.tick({breaker:true})
  assert.deepEqual(shot.match.defenseEvents,[])
  assert.equal(shot.fighter.energy,35)
})

function pad(...pressed){return {buttons:Array.from({length:17},(_,i)=>({pressed:pressed.includes(i)})),axes:[0,0]}}
test('controller chords are edges and never emit their constituent attacks',()=>{
  let r=readGamepad(pad(2,5))
  assert(r.command.evade && !r.command.breaker && !r.command.attack)
  assert(!readGamepad(pad(2,5),r.held).command.evade)
  r=readGamepad(pad(4,7))
  assert(r.command.breaker && !r.command.evade && !r.command.attack)
  assert(!readGamepad(pad(4,7),r.held).command.breaker)
  r=readGamepad(pad(2,4,5,7))
  assert(r.command.breaker && !r.command.evade)
  assert.equal(readGamepad(pad(5)).command.strike,'light-kick')
  assert.equal(readGamepad(pad(4)).command.strike,'heavy-punch')
})


test('a staggered light chord still rolls, without revoking a confirmed normal',()=>{
  const f=fight()
  let sample=readGamepad(pad(2))
  f.tick(sample.command)
  assert.equal(f.fighter.state,'melee-jab')
  sample=readGamepad(pad(2,5),sample.held)
  f.tick(sample.command)
  assert.equal(f.fighter.state,'roll-forward')
  assert.equal(f.rival.hp,100)
  const late=fight()
  late.tick({attack:true})
  for(let i=0;i<10;i++)late.tick()
  assert(late.rival.hp<100)
  late.tick({evade:true})
  assert.equal(late.fighter.state,'melee-jab')
})

test('genuine combo escape spends meter once, cancels both queued attacks, and leaves HP unchanged',()=>{
  for(const dt of [1/120,1/60,1/30])for(const face of [-1,1])for(const index of [0,1]){
    const f=fight(face,index,60,600,dt)
    f.tick({},{attack:true,strike:'jab'})
    for(let i=0;i<100&&f.fighter.hp===100;i++)f.tick()
    assert.equal(f.rival.combo.hits,1)
    assert.equal(availableBreaker(f.fighter,f.rival),null)
    let hp=f.fighter.hp
    f.tick({breaker:true},{attack:true,strike:'heavy-punch'})
    for(let i=0;i<100&&f.fighter.hp===hp;i++)f.tick()
    assert.equal(f.fighter.energy,35,'not available after only one confirmed hit')
    assert.equal(f.rival.combo.hits,2)
    assert.equal(availableBreaker(f.fighter,f.rival),'combo-breaker')
    hp=f.fighter.hp
    const rivalHp=f.rival.hp,x=f.rival.x
    f.tick({breaker:true},{attack:true,strike:'light-kick'})
    assert.equal(f.fighter.state,'melee-counter')
    assert.equal(f.fighter.energy,35-COMBO_BREAKER_COST)
    assert.equal(f.fighter.comboBreakerUsed,true)
    assert.deepEqual(f.match.defenseEvents,[{type:'combo-breaker',fighter:index,target:1-index,direction:face,x:(f.fighter.x+f.rival.x)/2,feet:FLOOR}])
    assert.equal(f.rival.combo.hits,0)
    assert.equal(f.rival.chainBufferTime,0)
    assert.equal(f.rival.strike,null)
    for(let i=0;i<Math.ceil(.4/dt);i++)f.tick({breaker:true})
    assert.equal(f.fighter.hp,hp)
    assert.equal(f.rival.hp,rivalHp)
    assert.ok((f.rival.x-x)*face>35)
    assert.deepEqual(f.match.defenseEvents,[])
    Object.assign(f.fighter,{energy:100,breakerCooldown:0,meleeImpact:true,hurt:.2})
    Object.assign(f.rival,{x:f.fighter.x+face*70,combo:{hits:2,age:0,damage:20}})
    assert.equal(availableBreaker(f.fighter,f.rival),null,'recharging cannot restore the round escape')
    assert.equal(nextRound(f.match).players[index].comboBreakerUsed,false)
  }
})

test('air combo escape uses gravity without teleporting or inheriting downed lock',()=>{
  for(const face of [-1,1]){
    const f=fight(face)
    f.tick({},{attack:true,strike:'heavy-punch',down:true})
    for(let i=0;i<100&&f.fighter.hp===100;i++)f.tick()
    f.tick({},{jump:true,attack:true,strike:'heavy-kick'})
    for(let i=0;i<100&&f.rival.combo.hits<2;i++)f.tick()
    assert.equal(f.rival.combo.hits,2)
    assert.equal(availableBreaker(f.fighter,f.rival),'combo-breaker')
    const hp=f.fighter.hp,y=f.fighter.y
    assert.ok(y<FLOOR)
    f.tick({breaker:true},{attack:true,strike:'jab'})
    assert.equal(f.fighter.y,y)
    assert.equal(f.fighter.downed,false)
    assert.equal(f.fighter.state,'melee-counter')
    for(let i=0;i<150&&(f.fighter.y<FLOOR||f.rival.y<FLOOR);i++)f.tick()
    assert.equal(f.fighter.y,FLOOR)
    assert.equal(f.rival.y,FLOOR)
    assert.equal(f.fighter.hp,hp)
  }
})

test('combos outside legal reach, projectile-only stun, and insufficient energy fail without spending',()=>{
  const f=fight()
  Object.assign(f.fighter,{hurt:.3,energy:COMBO_BREAKER_COST-1,meleeImpact:true})
  Object.assign(f.rival,{combo:{hits:2,age:0,damage:20}})
  assert.equal(availableBreaker(f.fighter,f.rival),null)
  f.fighter.energy=100
  f.fighter.meleeImpact=false
  assert.equal(availableBreaker(f.fighter,f.rival),null)
  f.fighter.meleeImpact=true
  f.rival.x=f.fighter.x+165
  f.tick({breaker:true})
  assert.equal(f.fighter.energy,100)
  assert.deepEqual(f.match.defenseEvents,[])
})

test('R3 fires one power command without repeating or triggering a normal strike',()=>{
  const pad={buttons:Array.from({length:17},()=>({pressed:false})),axes:[0,0]}
  pad.buttons[11].pressed=true
  const first=readGamepad(pad)
  assert.equal(first.command.power,true)
  assert.equal(first.command.attack,false)
  assert.equal(first.command.breaker,false)
  assert.equal(readGamepad(pad,first.held).command.power,false)
  pad.buttons[11].pressed=false
  const released=readGamepad(pad,first.held)
  pad.buttons[11].pressed=true
  assert.equal(readGamepad(pad,released.held).command.power,true)
})

test('one capsule buys a fast guard cross for every playable fighter on either side; rival keeps swinging',()=>{
  for(const character of ['aria','joziel','black','nayla','lore'])
    for(const face of [-1,1])for(const index of [0,1])for(const dt of [1/120,1/60,1/30]){
      const f=fight(face,index,60,600,dt)
      f.match.fighters[index]=character
      f.fighter.energy=100
      // Block an actual attack, then cross while the opponent recovers.
      f.tick({move:-face},{attack:true,strike:'heavy-punch'})
      for(let i=0;i<45&&!f.fighter.block;i++)f.tick({move:-face})
      assert.equal(f.fighter.hp,100)
      assert.ok(availableGuardCross(f.fighter,f.rival,character))
      const beforeSwing=f.rival.swing
      f.tick({evade:true,move:-face})
      assert.equal(f.fighter.energy,80)
      assert.equal(f.match.defenseEvents[0].type,'guard-cross')
      assert.ok(f.rival.swing>0&&f.rival.swing<beforeSwing)
      for(let i=0;i<Math.ceil(.18/dt)&&f.fighter.guardCross;i++)f.tick()
      assert.equal(f.fighter.guardCross,null)
      assert.ok((f.fighter.x-f.rival.x)*face>=52)
      assert.equal(f.fighter.facing,-face)
      assert.equal(f.rival.facing,-face)
      assert.equal(f.fighter.hp,100)
      assert.equal(f.rival.hp,100)
      f.tick({attack:true,strike:'jab'})
      assert.equal(f.fighter.state,'melee-jab','can retaliate immediately without automatic damage')
      for(let i=0;i<Math.ceil(.2/dt)&&f.rival.hp===100;i++)f.tick()
      assert.ok(f.rival.hp<100,'counterattack can connect from behind')
    }
})

test('guard cross requires energy, close melee pressure and clear space, and does not spend on failure',()=>{
  assert.equal(GUARD_CROSS_COST,20)
  assert.equal(BREAKER_COST,20)
  assert.equal(COMBO_BREAKER_COST,20)
  for(const setup of ['empty','corner','projectile','no-swing','far']){
    const f=fight()
    Object.assign(f.fighter,{block:.15,blockedMelee:true,state:'guard-high',energy:60})
    f.rival.swing=.29
    if(setup==='empty')f.fighter.energy=19.99
    if(setup==='corner'){f.rival.x=WORLD_WIDTH-WALK_EDGE-10;f.fighter.x=f.rival.x-60}
    if(setup==='projectile')f.fighter.blockedMelee=false
    if(setup==='no-swing')f.rival.swing=0
    if(setup==='far')f.rival.x=f.fighter.x+140
    const energy=f.fighter.energy
    assert.equal(availableGuardCross(f.fighter,f.rival,'joziel'),false)
    f.tick({evade:true})
    assert.equal(f.fighter.energy,energy)
    assert.deepEqual(f.match.defenseEvents,[])
  }
})

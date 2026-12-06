import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,isFightFinished,tick,canStartPower,POWER_COST,FLOOR} from '../public/tunkay/combat.mjs'
import {createOpponent} from '../public/tunkay/opponent.mjs'

const dt=1/60
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const cpuCommand=(bot,m,i)=>bot(
  m.players[1-i],m.players[i],dt,m.shots,i,m.fighters[i],m.flatArena,m.time,m.fighters[1-i],
  canStartPower(m,i),true,{simple:canStartPower(m,i,'simple'),charged:canStartPower(m,i,'charged')})

test('live PC opponents choose and confirm both updated powers and the roster powers without scripted inputs',()=>{
  const confirmed=new Set(), rain=new Set(), portals=new Set(), projectileVariants=new Set()
  const sides=new Set()
  for(const seed of [1,2,4,8,11,17,29,42])for(const pair of [['aria','joziel'],['lore','nayla'],['black','aria']]){
    const m=createMatch(60,'studio',true,1,true)
    m.fighters=pair
    m.livePowers=true
    const bots=[createOpponent(seeded(seed)),createOpponent(seeded(seed+619))]
    for(let step=0;step<7000&&!isFightFinished(m);step++){
      if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
      const commands=bots.map((bot,i)=>cpuCommand(bot,m,i))
      commands.forEach((c,i)=>{
        if(!c.power)return
        assert.equal(m.players[i].energy,POWER_COST)
        assert.ok(canStartPower(m,i,c.powerVariant))
      })
      tick(m,commands,dt)
      for(const event of m.powerEvents??[]){
        if(event.kind==='power-start'){
          confirmed.add(event.character+':'+(event.variant??'simple'))
          sides.add(event.fighter)
          assert.equal(m.players[event.fighter].energy,0)
        }
        if(event.hit&&event.cue==='blue-inferno-rain')rain.add(event.index)
        if(event.hit&&event.cue==='aria-portal-burst')portals.add(event.index)
      }
      for(const shot of m.shots){
        if(shot.layered&&pair[shot.owner]==='joziel')projectileVariants.add(Boolean(shot.impulse))
      }
      for(const i of [0,1])assert.ok(m.shots.filter(s=>s.owner===i).length<=1)
    }
    assert.ok(isFightFinished(m),pair.join('/')+' '+seed)
  }
  for(const id of ['aria:charged','aria:simple','joziel:charged','joziel:simple','lore:simple','nayla:simple','black:simple']){
    assert.ok(confirmed.has(id),`missing ${id} from ${[...confirmed]}`)
  }
  assert.deepEqual([...sides].sort(),[0,1])
  assert.equal(rain.size,10)
  assert.equal(portals.size,3)
  assert.deepEqual([...projectileVariants].sort(),[false,true])
})

test('Joziel’s impulse shot is attempted by the PC at zero meter and obeys cooldown',()=>{
  const m=createMatch(60,'studio',true,1)
  m.fighters=['joziel','aria']
  m.livePowers=true
  const [a,b]=m.players
  const bot=createOpponent(()=>0)
  a.x=460;b.x=740;a.energy=0
  let fired=0, impulseSeen=false
  for(let step=0;step<520&&!impulseSeen;step++){
    if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
    // Hold a legal ranged target stationary and keep it healthy; the action
    // and projectile still run through the real opponent and combat loop.
    a.x=460;b.x=740;b.hp=100
    b.y=FLOOR;b.vy=0;b.hurt=0;b.downed=false;b.state='idle'
    const c=bot(b,a,dt,m.shots,0,"joziel",m.flatArena,m.time,"aria",false,false,{simple:false,charged:false})
    if(c.fire){
      assert.equal(a.energy,0)
      assert.ok(!a.projectileCooldown)
      assert.equal(m.shots.filter(s=>s.owner===0).length,0)
      fired++
    }
    tick(m,[c,{move:0}],dt)
    assert.equal(a.energy,0)
    impulseSeen=m.shots.some(s=>s.owner===0&&s.impulse)
  }
  assert.ok(impulseSeen)
  assert.ok(fired>=2)
})

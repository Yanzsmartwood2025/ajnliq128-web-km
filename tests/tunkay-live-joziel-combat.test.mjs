import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,nextRound,FLOOR,POWER_COST,availableBreaker,canStartPower,tick} from '../public/tunkay/combat.mjs'

const dt=1/120,idle={move:0}
function setup(fighter='joziel',other='aria',gap=50,facing=1){
  const match=createMatch(99,'studio',false,4)
  match.livePowers=true
  match.fighters=[fighter,other]
  match.players[0].x=550
  match.players[1].x=550+gap*facing
  match.players[0].facing=facing
  match.players[1].facing=-facing
  return match
}
function run(match,command,frames,response=()=>idle){
  const events=[]
  for(let i=0;i<frames;i++){
    if(match.hitStop>0)match.hitStop=Math.max(0,match.hitStop-dt)
    else {
      tick(match,[i===0?command:idle,response(match,i)],dt)
      events.push(...match.powerEvents)
    }
  }
  return events
}
test('regular Joziel hooks and strong strikes carry receiver contact only on confirmed body impact',()=>{
  for(const facing of [-1,1])for(const [move,gap] of [['uppercut',50],['heavy-punch',55],['heavy-kick',91]]){
    const match=setup('joziel','aria',gap,facing),[a,b]=match.players
    tick(match,[{move:0,attack:true,strike:move},idle],dt)
    assert.equal(a.blueStrike,move)
    assert.equal(a.risingBlueHook,move==='uppercut')
    assert.equal(a.blueStrikeContact,null)
    for(let i=0;i<70&&b.hp===100;i++)tick(match,[idle,idle],dt)
    assert.ok(b.hp<100)
    assert.ok(match.hitBursts.some(x=>x.move===move&&x.contact.kind==='hit'&&x.blueFire&&x.source===0&&x.target===1))
    assert.deepEqual(a.blueStrikeContact,{move,frame:a.frame,hitAt:a.frame})
    if(move==='uppercut')assert.ok(a.y<FLOOR-10)
    run(match,idle,150)
    assert.equal(a.blueStrike,null)
    assert.equal(a.blueStrikeContact,null)
    assert.equal(a.y,FLOOR)
  }
})
test('blocking or missing a flame strike never starts defender dissolution',()=>{
  for(const blocked of [false,true]){
    const match=setup('joziel','aria',blocked?52:280),[a,b]=match.players
    run(match,{attack:true,strike:'uppercut',move:0},66,()=>blocked?{move:1}:idle)
    assert.equal(b.hp,100)
    assert.equal(a.blueStrikeContact,null)
    assert.equal(match.hitBursts.some(x=>x.blueFire),false)
    assert.equal(match.hitBursts.some(x=>x.contact?.kind==='block'),blocked)
  }
})
test('blue projectiles release from the hand, stay free, and fade on genuine hits only',()=>{
  for(const impulse of [false,true])for(const blocked of [false,true]){
    const match=setup('joziel','aria',260),[a,b]=match.players
    a.energy=0
    tick(match,[{move:0,fire:true,shotVariant:impulse?'impulse':undefined},idle],dt)
    assert.equal(a.blueShotMode,impulse?'impulse':'normal')
    assert.deepEqual(match.shots,[])
    let projectile,impact
    for(let i=0;i<120;i++){
      tick(match,[idle,blocked?{move:1}:idle],dt)
      projectile??=match.shots.find(s=>s.layered)
      impact??=match.blueShotFx.find(e=>e.kind==='impact')
    }
    assert.equal(projectile?.impulse,impulse)
    assert.equal(a.energy,0)
    assert.equal(a.blueShotMode,null)
    assert.equal(Boolean(impact),!blocked)
    if(!blocked){
      assert.equal(b.hp,87)
      assert.equal(impact.source,0)
      assert.equal(impact.target,1)
      assert.equal(impact.blueFire,true)
    }else assert.equal(b.hp,100)
    assert.equal(match.blueShotFx.length,0)
  }
})
test('live variant choice selects both recipes, spends MAX on contact only, and survives the next round',()=>{
  for(const fighter of ['joziel','aria'])for(const variant of ['simple','charged']){
    const match=setup(fighter,fighter==='joziel'?'aria':'joziel'),[a]=match.players
    a.energy=POWER_COST-1
    assert.equal(canStartPower(match,0,variant),false)
    a.energy=POWER_COST
    assert.equal(canStartPower(match,0,variant),true)
    const events=run(match,{move:0,power:true,powerVariant:variant},920)
    assert.ok(events.some(e=>e.kind==='power-start'&&e.variant===variant))
    assert.ok(events.some(e=>e.kind==='power-end'&&e.variant===variant))
    assert.equal(a.energy,0)
    if(fighter==='joziel')assert.equal(events.filter(e=>e.cue==='blue-inferno-rain'&&e.hit).length,variant==='charged'?10:0)
    if(fighter==='aria')assert.equal(events.filter(e=>e.cue==='aria-portal-burst'&&e.hit).length,variant==='charged'?3:0)
    assert.equal(nextRound(match).livePowers,true)
  }
})
test('the charged grab can be rejected before contact without draining Joziel',()=>{
  const match=setup(),[a,b]=match.players
  a.energy=POWER_COST
  const events=run(match,{move:0,power:true,powerVariant:'charged'},130,m=>m.players[0].frame>.14&&availableBreaker(b,a)==='breaker'?{move:0,breaker:true}:idle)
  assert.equal(events.some(e=>e.kind==='power-start'),false)
  assert.equal(a.energy,POWER_COST)
  assert.equal(b.energy,15)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {BLUE_SHOT_RELEASE,blueShotPose} from '../public/tunkay/joziel-shot-pose.mjs'
import {createMatch,tick,FLOOR} from '../public/tunkay/combat.mjs'

test('web projectile preview charges in the original hand pose, flies once and burns at actual contact',()=>{
  for(const direction of [-1,1]){
    const match=createMatch(99,'studio',false,1)
    match.fighters=['joziel','aria']
    match.practiceBlueShot=true
    const [fighter,target]=match.players
    Object.assign(fighter,{x:600,y:FLOOR,energy:0})
    Object.assign(target,{x:600+direction*285,y:FLOOR})
    const dt=1/120,idle={move:0}
    tick(match,[{fire:true,move:0},idle],dt)
    assert.equal(fighter.state,'shoot')
    assert.equal(match.shots.length,0)
    const hand=blueShotPose(fighter, fighter.y, BLUE_SHOT_RELEASE)
    assert.equal(hand.cell,direction===1?5:2)
    assert.ok((hand.x-fighter.x)*direction>39)
    while(!match.shots.length&&fighter.frame<.43)tick(match,[idle,idle],dt)
    assert.equal(match.shots.length,1)
    assert.ok(fighter.frame>=BLUE_SHOT_RELEASE-1e-8)
    assert.equal(match.shots[0].x,hand.x)
    const release=match.blueShotFx.find(e=>e.kind==='release')
    assert.equal(release.x,match.shots[0].x)
    assert.equal(release.y,match.shots[0].y)
    let impact
    for(let i=0;i<100&&!impact;i++){
      tick(match,[idle,idle],dt)
      impact=match.blueShotFx.find(e=>e.kind==='impact')
    }
    assert.ok(impact)
    assert.equal(match.shots.length,0)
    assert.ok(Math.abs(impact.x-(600+direction*285))<30)
    assert.equal(impact.y,release.y)
    assert.equal(target.hp,87)
    assert.equal(fighter.energy,0)
  }
})

test('impulse adds a windup step and speed without replacing the original blue projectile',()=>{
  const play=practice=>{
    const match=createMatch(99,'studio',false,1)
    match.fighters=['joziel','aria']
    match.practiceBlueShot=practice
    match.players[0].x=475
    match.players[1].x=825
    const idle={move:0},dt=1/120
    tick(match,[{move:0,fire:true},idle],dt)
    for(let i=0;!match.shots.length&&i<40;i++)tick(match,[idle,idle],dt)
    const start=match.shots[0].x
    tick(match,[idle,idle],dt)
    return [match.players[0].x,match.shots[0].x-start,match.shots[0].impulse]
  }
  const regular=play(true),boost=play('impulse')
  assert.equal(regular[0],475)
  assert.ok(boost[0]-regular[0]>40)
  assert.ok(boost[1]>regular[1]*1.25)
  assert.equal(boost[2],true)
})

test('Joziel’s showcase gancho and high kick hit through existing authored contact',async()=>{
  const {blueStrikePoint}=await import('../public/tunkay/joziel-strike-fire.mjs')
  for(const [strike,positions,contactIndex] of [['uppercut',[632,590],2],['heavy-kick',[554,654],1]]){
    const match=createMatch(99,'studio',false,1)
    match.fighters=['joziel','aria']
    const [a,b]=match.players
    ;[a.x,b.x]=positions
    const body=blueStrikePoint({...a,facing:Math.sign(b.x-a.x)},FLOOR,strike,contactIndex)
    assert.ok(body && body.y<FLOOR-50)
    const dt=1/120,idle={move:0}
    tick(match,[{move:0,attack:true,strike},idle],dt)
    for(let i=0;i<55&&!match.hitBursts.length;i++)tick(match,[idle,idle],dt)
    assert.equal(match.hitBursts[0]?.move,strike)
    assert.equal(match.hitBursts[0]?.contact?.kind,'hit')
    assert.ok(b.hp<100)
  }
})

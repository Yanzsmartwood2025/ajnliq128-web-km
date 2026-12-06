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

test('preview uppercut crouches, connects off the floor and extends through apex in both directions',async()=>{
  const {risingHookPose,JOZIEL_HOOK_ATLAS,JOZIEL_HOOK_HIT,JOZIEL_HOOK_TAKEOFF}=await import('../public/tunkay/joziel-rising-hook.mjs')
  const {blueStrikePoint}=await import('../public/tunkay/joziel-strike-fire.mjs')
  assert.deepEqual([0,.03,.06,.09].map(risingHookPose),[0,1,2,3].map(cell=>({stem:'crouch',cell})))
  assert.deepEqual([.13,JOZIEL_HOOK_TAKEOFF,JOZIEL_HOOK_HIT,.42].map(risingHookPose),
    [0,1,2,3].map(cell=>({stem:JOZIEL_HOOK_ATLAS,cell})))
  assert.deepEqual(risingHookPose(.70),{stem:'uppercut',cell:3})
  for(const facing of [-1,1]){
    const path=[1,2,3].map(cell=>blueStrikePoint({x:600,facing},FLOOR,'uppercut',cell,JOZIEL_HOOK_ATLAS))
    assert.ok(path[0].y>path[1].y&&path[1].y>path[2].y)
    assert.ok(path.slice(1).every(hand=>(hand.x-600)*facing>20))
  }
  for(const direction of [-1,1])for(const practice of [false,true]){
    const match=createMatch(99,'studio',false,1)
    match.fighters=['joziel','aria']
    if(practice)match.practiceBlueStrike='uppercut'
    const [a,b]=match.players
    a.x=600;b.x=600+direction*50
    const idle={move:0},dt=1/120
    tick(match,[{strike:'uppercut',attack:true,move:0},idle],dt)
    let apex=FLOOR,atHit=null,lowestFrames=0
    for(let i=0;i<146;i++){
      tick(match,[idle,idle],dt)
      if(practice&&a.state==='melee-uppercut'&&a.frame<JOZIEL_HOOK_TAKEOFF-1e-8){
        assert.equal(a.y,FLOOR)
        assert.equal(a.vy,0)
        if(risingHookPose(a.frame).stem===JOZIEL_HOOK_ATLAS&&risingHookPose(a.frame).cell===0)lowestFrames++
      }
      apex=Math.min(apex,a.y)
      if(atHit===null&&b.hp<100)atHit=a.y
    }
    assert.equal(b.hp,85)
    assert.ok(atHit!==null)
    assert.equal(a.y,FLOOR)
    if(practice){
      assert.ok(lowestFrames>=10)
      assert.ok(atHit<FLOOR-18)
      assert.ok(apex<FLOOR-47)
      assert.ok((a.x-600)*direction>=8)
    }else{
      assert.equal(atHit,FLOOR)
      assert.equal(apex,FLOOR)
    }
  }
})

test('the demo flame wraps the authored arm and trails nearly to the moving boots',async()=>{
  const {hookFlameSpine}=await import('../public/tunkay/joziel-strike-fire.mjs')
  for(const facing of [-1,1]){
    const fighter={x:600,facing}
    assert.equal(hookFlameSpine(fighter,FLOOR,0),null)
    for(const cell of [1,2,3]){
      const feet=FLOOR-55
      const {fist,elbow,behind,tip}=hookFlameSpine(fighter,feet,cell)
      assert.ok(fist.y<elbow.y||cell===1)
      assert.ok(elbow.y<behind.y&&behind.y<tip.y)
      assert.ok(feet-tip.y>=7&&feet-tip.y<=16)
      assert.ok((tip.x-fighter.x)*facing<-30)
      const shifted=hookFlameSpine({...fighter,x:625},feet-20,cell)
      assert.deepEqual(shifted.tip,{x:tip.x+25,y:tip.y-20})
    }
  }
})

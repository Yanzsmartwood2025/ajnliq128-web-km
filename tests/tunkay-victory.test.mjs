import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,FLOOR,isFightFinished,matchChampion,tick} from '../public/tunkay/combat.mjs'
import {VICTORY_BANNER_AT,VICTORY_FREEZE_AT,victoryPoseIndex} from '../public/tunkay/victory-motion.mjs'
import {lorePose} from '../public/tunkay/lore-fighter.mjs'

const roster=['joziel','black','aria','nayla','lore']
const arenas=['bridge','cloud','studio']
const neutral={move:0}
const dt=1/60

function finish(match,commands=[neutral,neutral]){
  tick(match,commands,dt)
  for(let f=0;f<190&&!isFightFinished(match);f++){
    if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-dt);continue}
    tick(match,[neutral,neutral],dt)
  }
  assert(isFightFinished(match))
  for(let f=0;f<85;f++)tick(match,[neutral,neutral],dt)
}
test('each victory sequence keeps its approved gesture before the banner',()=>{
  for(const fighter of roster){
    const frames=[...new Set(Array.from({length:Math.floor(VICTORY_BANNER_AT*120)},(_,i)=>victoryPoseIndex(fighter,i/120)))]
    assert.deepEqual(frames,fighter==='lore'?[0,1,2]:fighter==='aria'?[1]:[0,1,2,3])
    assert.equal(victoryPoseIndex(fighter,VICTORY_FREEZE_AT),frames.at(-1))
  }
  assert.equal(victoryPoseIndex('beat',1),null)
  assert.equal(lorePose({state:'victory',frame:.1}),0)
  assert.equal(lorePose({state:'victory',frame:.45}),29)
  assert.equal(lorePose({state:'victory',frame:1}),7)
})
test('all playable fighters celebrate after actual KO in each arena, both sides and formats',()=>{
  for(const arena of arenas)for(const [i,fighter] of roster.entries())for(const winner of [0,1])for(const exhibition of [false,true]){
    const match=createMatch(60,arena,exhibition,3)
    match.fighters=[roster[(i+1)%roster.length],roster[(i+1)%roster.length]]
    match.fighters[winner]=fighter
    match.round=2;match.players[winner].wins=1
    const [a,b]=match.players
    a.x=570;b.x=630
    match.players[1-winner].hp=1
    finish(match,[0,1].map(j=>j===winner?{...neutral,attack:true,strike:'jab'}:neutral))
    assert.equal(matchChampion(match),winner)
    assert.equal(match.players[winner].state,'victory')
    assert.equal(match.players[winner].y,FLOOR)
    assert.equal(match.players[1-winner].state,'ko')
    assert.equal(match.players[1-winner].y,FLOOR)
  }
})
test('score leader still celebrates if the last round is drawn; a match draw has no winner pose',()=>{
  for(const arena of arenas){
    const leader=createMatch(dt/2,arena,false,3)
    leader.fighters=['lore','aria']
    leader.round=3;leader.players[0].wins=1
    finish(leader)
    assert.equal(leader.result,'draw')
    assert.equal(matchChampion(leader),0)
    assert.equal(leader.players[0].state,'victory')
    for(const exhibition of [false,true]){
      const match=createMatch(dt/2,arena,exhibition,1)
      match.fighters=['nayla','joziel'];match.players[0].hp=83
      finish(match)
      assert.equal(matchChampion(match),1)
      assert.equal(match.players[1].state,'victory')
      const draw=createMatch(dt/2,arena,exhibition,1)
      draw.fighters=['nayla','joziel']
      finish(draw)
      assert.equal(matchChampion(draw),'draw')
      assert(draw.players.every(p=>p.state!=='victory'))
    }
  }
})


import {gestureFrame} from '../public/tunkay/gesture-art.mjs'
import {victoryMotion,victoryVariant} from '../public/tunkay/victory-motion.mjs'
test('ordinary winning rounds render each Aria and Lore choreography with the rival on either side',()=>{
  for(const fighter of ['aria','lore'])for(const winner of [0,1])for(const serial of [0,1]){
    const match=createMatch(45,'bridge',false,5)
    const loser=1-winner
    match.fighters=[winner===0?fighter:'joziel',winner===1?fighter:'joziel']
    match.players[0].x=575;match.players[1].x=625
    match.players[loser].hp=1
    tick(match,[0,1].map(j=>j===winner?{...neutral,attack:true,strike:'jab'}:neutral),dt)
    const samples=new Map()
    let assigned=false
    for(let i=0;i<350;i++){
      if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-dt);continue}
      tick(match,[neutral,neutral],dt)
      assert(!isFightFinished(match))
      const actor=match.players[winner]
      // Mirrors the arena's one-time alternate assignment on the round result.
      if(match.result===winner&&!assigned){actor.victoryVariant=victoryVariant(serial);assigned=true}
      if(actor.state==='victory'){
        const frame=gestureFrame(fighter,actor)
        assert(frame)
        assert.equal(actor.y,FLOOR)
        assert.equal(actor.facing,winner===0?1:-1)
        assert.equal(victoryMotion(fighter,actor.frame,actor.victoryVariant).offsetY,0)
        assert.equal(victoryMotion(fighter,actor.frame,actor.victoryVariant).offsetX,0)
        const key=[frame.side,frame.row,frame.col].join(':')
        samples.set(key,frame)
      }
      if(match.resetPositions)break
    }
    assert(assigned)
    if(fighter==='aria'&&serial===0){
      assert.equal(samples.size,4)
      for(const f of samples.values())assert.equal(f.side,winner===0?'right':'left')
      for(const t of [0,.25,.7,1.5]) {
        const motion=victoryMotion(fighter,t,serial)
        assert.equal(motion.id,'serena')
        assert.equal(motion.upperShear,0)
        assert.equal(motion.offsetY,0)
      }
    }else{
      assert(samples.size>=7)
      assert([...samples.values()].some(f=>f.row===2+serial&&f.side==='right'))
    }
    assert.equal([...samples.values()].at(-1).side,winner===0?'right':'left')
  }
})

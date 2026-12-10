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
test('each original victory sequence holds its own gesture before the banner',()=>{
  for(const fighter of roster){
    const frames=[...new Set(Array.from({length:Math.floor(VICTORY_BANNER_AT*120)},(_,i)=>victoryPoseIndex(fighter,i/120)))]
    assert.deepEqual(frames,fighter==='lore'?[0,1,2]:fighter==='aria'?[1,0,2,3]:[0,1,2,3])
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


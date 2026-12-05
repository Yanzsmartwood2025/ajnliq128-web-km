import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, nextRound, tick, isFightFinished, matchChampion } from '../public/tunkay/combat.mjs'
import { fightRoundMarkers } from '../public/tunkay/round-markers.mjs'

function playTimeout(match,winner) {
  match.players.forEach((p,i)=>{p.hp=winner==='draw'||i===winner?100:76})
  match.time=1/120
  for(let frame=0;frame<240&&!match.roundReady&&!isFightFinished(match);frame++)tick(match,[{move:0},{move:0}],1/60)
  assert.equal(match.result,winner)
  return match
}

test('four and six scheduled marks in both modes; current dot is not a win',()=>{
  for(const mode of [false,true])for(const limit of [1,2,3,4,5,6]) {
    const match=createMatch(45,'studio',mode,limit)
    for(const side of [0,1])assert.deepEqual(fightRoundMarkers(match,side),['current',...Array(limit-1).fill('pending')])
  }
})

test('each round lights one side in the same position; six can finish 3–3',()=>{
  let match=createMatch(60,'studio',true,6)
  for(const [i,winner] of [0,1,1,0,0,1].entries()){
    playTimeout(match,winner)
    for(const side of [0,1])assert.equal(fightRoundMarkers(match,side)[i],side===winner?'won':'lost')
    if(i<5){assert.equal(isFightFinished(match),false);match=nextRound(match)}
  }
  assert.deepEqual(fightRoundMarkers(match,0,true),['won','lost','lost','won','won','lost'])
  assert.deepEqual(fightRoundMarkers(match,1,true),['lost','won','won','lost','lost','won'])
  assert.equal(matchChampion(match),'draw')
  assert.deepEqual(nextRound(match).roundResults,[])
})

test('a draw gives neither a win; when a lead cannot be caught, remaining slots are unplayed',()=>{
  let match=createMatch(60,'studio',false,4)
  for(const winner of [0,'draw'])match=nextRound(playTimeout(match,winner))
  playTimeout(match,0)
  assert.equal(isFightFinished(match),true)
  assert.deepEqual(fightRoundMarkers(match,0,true),['won','draw','won','unplayed'])
  assert.deepEqual(fightRoundMarkers(match,1,true),['lost','draw','lost','unplayed'])
})

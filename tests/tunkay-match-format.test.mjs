import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,isFightFinished,matchChampion,nextRound,tick} from '../public/tunkay/combat.mjs'
import {roundAnnouncement} from '../public/tunkay/round-announcer.mjs'
import {createFightChords} from '../public/tunkay/fight-chords.mjs'

function award(match,result) {
  match.result=result
  if(result!=='draw')match.players[result].wins++
  return match
}

test('six-round selection keeps the score and can finish 3–3',()=>{
  for(const exhibition of [false,true]){
    let match=createMatch(45,'studio',exhibition,6)
    for(const winner of [0,1,1,0,0]){
      assert.equal(isFightFinished(award(match,winner)),false)
      match=nextRound(match)
      assert.equal(match.roundLimit,6)
      assert.equal(match.seconds,45)
    }
    assert.equal(match.round,6)
    assert.equal(isFightFinished(award(match,1)),true)
    assert.equal(matchChampion(match),'draw')
    const replay=nextRound(match)
    assert.equal(replay.round,1)
    assert.equal(replay.roundLimit,6)
    assert.deepEqual(replay.players.map(p=>p.wins),[0,0])
  }
})

test('the match ends when unreachable and the cumulative leader celebrates after a drawn last round',()=>{
  let match=createMatch(60,'cloud',false,3)
  award(match,0)
  match=nextRound(match)
  award(match,0)
  assert.equal(isFightFinished(match),true)
  assert.equal(matchChampion(match),0)
  match=createMatch(60,'cloud',false,3)
  match.fighters=['aria','nayla']
  for(const round of [0,'draw'])match=nextRound(award(match,round))
  assert.equal(match.round,3)
  award(match,'draw')
  assert.equal(matchChampion(match),0)
  tick(match,[{},{}],1/60)
  assert.equal(match.players[0].state,'victory')
  assert.notEqual(match.players[1].state,'victory')
})

test('PC exhibition defaults to one round without an explicit selection and voice identifies middle rounds',()=>{
  const match=createMatch(60,'bridge',true)
  assert.equal(match.roundLimit,1)
  assert.equal(matchChampion(award(match,'draw')),'draw')
  assert.equal(roundAnnouncement(3,6).label,'ROUND 3')
  assert.match(roundAnnouncement(6,6).label,/FINAL ROUND/)
  assert.equal(roundAnnouncement(3).label,'FINAL ROUND')
})

test('two timeout rounds score without an intermediate CPU match result',()=>{
  const dt=1/60
  for(const secondWinner of [0,1]){
    let match=createMatch(dt/2,'studio',true,2)
    match.fighters=['aria','nayla']
    for(const [index,winner] of [0,secondWinner].entries()){
      match.players[1-winner].hp=74
      for(let frame=0;frame<150&&!match.roundReady&&!isFightFinished(match);frame++)tick(match,[{move:0},{move:0}],dt)
      assert.equal(match.result,winner)
      assert.equal(isFightFinished(match),index===1)
      assert.equal(match.roundReady,index===0)
      if(index===0){
        assert.equal(matchChampion(match),null)
        match=nextRound(match)
        assert.equal(match.round,2)
      }
    }
    assert.equal(matchChampion(match),secondWinner===0?0:'draw')
  }
})

test('keyboard chords accept slightly staggered keys without firing constituent strikes',()=>{
  const chords=createFightChords()
  const inputs=[],push=x=>inputs.push(x)
  chords.down('attack',100,push)
  chords.flush(130,push)
  chords.down('light-kick',140,push)
  chords.up('attack',push)
  chords.up('light-kick',push)
  chords.down('heavy-kick',151,push)
  chords.down('heavy-punch',169,push)
  assert.deepEqual(inputs,['evade','breaker'])
  chords.down('heavy-punch',200,push);chords.up('heavy-punch',push)
  chords.down('attack',250,push);chords.flush(296,push)
  chords.down('heavy-kick',300,push);chords.clear();chords.flush(800,push)
  assert.deepEqual(inputs,['evade','breaker','heavy-punch','attack'])
})

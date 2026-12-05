import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,isFightFinished,matchChampion,nextRound,tick} from '../public/tunkay/combat.mjs'
import {roundAnnouncement} from '../public/tunkay/round-announcer.mjs'
import {createFightChords} from '../public/tunkay/fight-chords.mjs'

function award(match,result) {
  match.result=result
  match.roundResults[match.round-1]=result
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
    assert.deepEqual(match.roundResults,[0,1,1,0,0,1])
    const replay=nextRound(match)
    assert.equal(replay.round,1)
    assert.equal(replay.roundLimit,6)
    assert.deepEqual(replay.players.map(p=>p.wins),[0,0])
    assert.deepEqual(replay.roundResults,[])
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

test('both modes default to three rounds, can explicitly finish in one, and voice identifies middle rounds',()=>{
  for(const exhibition of [false,true])assert.equal(createMatch(60,'bridge',exhibition).roundLimit,3)
  const match=createMatch(60,'bridge',true,1)
  assert.equal(match.roundLimit,1)
  assert.equal(matchChampion(award(match,'draw')),'draw')
  assert.equal(roundAnnouncement(3,6).label,'ROUND 3')
  assert.match(roundAnnouncement(6,6).label,/FINAL ROUND/)
  assert.equal(roundAnnouncement(3).label,'FINAL ROUND')
})

test('real timeout rounds auto-ready with cumulative score, then finish with a champion or tie',()=>{
  const dt=1/60, neutral={move:0}
  for(const exhibition of [false,true])for(const secondWinner of [0,1,'draw']){
    let match=createMatch(dt/2,'studio',exhibition,2)
    match.fighters=['aria','nayla']
    for(const [index,winner] of [0,secondWinner].entries()){
      if(winner!=='draw')match.players[1-winner].hp=74
      for(let frame=0;frame<150&&!match.roundReady&&!isFightFinished(match);frame++)tick(match,[neutral,neutral],dt)
      assert.equal(match.result,winner)
      assert.equal(isFightFinished(match),index===1)
      assert.equal(match.roundReady,index===0)
      if(index===0){
        assert.equal(matchChampion(match),null)
        match=nextRound(match)
        assert.equal(match.round,2)
        assert.deepEqual(match.players.map(p=>p.wins),[1,0])
        assert.deepEqual(match.roundResults,[0])
      }
    }
    assert.deepEqual(match.roundResults,[0,secondWinner])
    assert.equal(matchChampion(match),secondWinner===1?'draw':0)
    tick(match,[neutral,neutral],dt)
    assert.equal(match.players[0].state==='victory',secondWinner!==1)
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

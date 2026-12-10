import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,isFightFinished,matchChampion,nextRound,tick,FLOOR,WORLD_WIDTH,WALK_EDGE,ROUND_RESET_GAP,ROUND_RESET_MARGIN,ROUND_RESET_WALK_SPEED} from '../public/tunkay/combat.mjs'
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
      for(let frame=0;frame<300&&!match.roundReady&&!isFightFinished(match);frame++)tick(match,[neutral,neutral],dt)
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

const dt=1/60
const rest={move:0}
function stepMatch(match,commands=[rest,rest]){
  if(match.hitStop>0)match.hitStop=Math.max(0,match.hitStop-dt)
  else tick(match,commands,dt)
}

test('after an airborne first-round KO, the loser finishes getting up before either fighter backs away at walking pace',()=>{
  for(const direction of [1,-1]){
    const match=createMatch(99,'studio',true,3)
    match.fighters=['joziel','lore']
    const [winner,loser]=match.players
    winner.x=direction>0?560:616
    loser.x=direction>0?616:560
    winner.facing=direction
    loser.facing=-direction
    loser.hp=1
    stepMatch(match,[{...rest,attack:true,down:true,strike:'heavy-punch'},rest])
    let winnerBeforeWalk, walked=false, recovered=false, sawRise=false
    for(let i=0;i<300&&!match.roundReady;i++){
      const before=match.players.map(p=>({x:p.x,y:p.y,downed:p.downed}))
      stepMatch(match)
      if(match.result===0&&winnerBeforeWalk===undefined)winnerBeforeWalk=winner.x
      sawRise ||= loser.state==='back-rise'
      if(match.result===0&&!loser.downed)recovered=true
      if(match.result===0&&loser.downed)assert.equal(winner.x,winnerBeforeWalk)
      for(const [j,p] of match.players.entries()){
        if(p.state!=='backstep')continue
        walked=true
        assert.ok(recovered)
        assert.equal(p.y,FLOOR)
        assert.ok(Math.abs(p.x-before[j].x)<=ROUND_RESET_WALK_SPEED*dt+1e-8)
        assert.ok((p.x-before[j].x)*p.facing<0,'retreat while facing the opponent')
      }
      if(match.result===0)assert.ok(match.players.every(p=>p.state!=='run'))
    }
    assert.ok(sawRise&&walked&&match.roundReady)
    assert.equal(isFightFinished(match),false)
    assert.ok(Math.abs(winner.x-loser.x)>=ROUND_RESET_GAP-1e-8)
    const next=nextRound(match)
    assert.equal(next.round,2)
    assert.deepEqual(next.players.map(p=>p.x),match.players.map(p=>p.x))
    assert.deepEqual(next.players.map(p=>p.facing),[direction,-direction])
    assert.deepEqual(next.players.map(p=>[p.hp,p.wins]),[[100,1],[100,0]])
  }
})

test('near corners, drawn rounds or a cornered winner still leave safe room without sprinting or side-swapping',()=>{
  for(const [positions,outcome] of [
    [[WALK_EDGE,WALK_EDGE+52],0],[[WORLD_WIDTH-WALK_EDGE,WORLD_WIDTH-WALK_EDGE-52],0],
    [[WALK_EDGE+58,WALK_EDGE+12],'draw'],[[WALK_EDGE,WORLD_WIDTH-WALK_EDGE],0],
  ]){
    const match=createMatch(60,'bridge',false,4)
    const left=positions[0]<positions[1]?0:1
    match.players.forEach((p,i)=>{p.x=positions[i]})
    award(match,outcome)
    for(let i=0;i<300&&!match.roundReady;i++){
      const before=match.players.map(p=>p.x)
      stepMatch(match)
      match.players.forEach((p,j)=>{
        assert.notEqual(p.state,'run')
        assert.ok(p.x>=WALK_EDGE&&p.x<=WORLD_WIDTH-WALK_EDGE)
        assert.ok(Math.abs(p.x-before[j])<=ROUND_RESET_WALK_SPEED*dt+1e-8)
        if(p.state==='walk')assert.ok((p.x-before[j])*p.facing>0)
        if(p.state==='backstep')assert.ok((p.x-before[j])*p.facing<0)
      })
      assert.ok(match.players[left].x<match.players[1-left].x)
    }
    assert.ok(match.roundReady)
    assert.ok(match.players[1-left].x-match.players[left].x>=ROUND_RESET_GAP-1e-8)
    assert.ok(match.players.every(p=>p.x>=ROUND_RESET_MARGIN&&p.x<=WORLD_WIDTH-ROUND_RESET_MARGIN))
    const next=nextRound(match)
    assert.equal(next.players[left].facing,1)
    assert.equal(next.players[1-left].facing,-1)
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

test('a non-final winner shows the full celebration without moving or changing the score',()=>{
  for(const exhibition of [true,false])for(const result of [0,1,'draw']){
    const match=createMatch(99,'studio',exhibition,3)
    match.fighters=['lore','nayla']
    award(match,result)
    if(result===0||result===1)match.players[result].victoryVariant=1
    const before=match.players.map(p=>p.x)
    const frames=[]
    for(let i=0;i<300&&!match.roundReady;i++){
      tick(match,[rest,rest],dt)
      const visible=match.players.findIndex(p=>p.state==='victory')
      if(visible<0)continue
      assert.equal(visible,result)
      assert.deepEqual(match.players.map(p=>p.x),before,'celebration is planted')
      assert.equal(match.players[visible].victoryVariant,1)
      frames.push(match.players[visible].frame)
    }
    assert.ok(match.roundReady)
    assert.equal(matchChampion(match),null)
    assert.deepEqual(match.players.map(p=>p.wins),[Number(result===0),Number(result===1)])
    assert.ok(result==='draw'?frames.length===0:Math.max(...frames)>=1.79)
  }
})

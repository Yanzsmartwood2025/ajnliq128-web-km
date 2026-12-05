import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, tick, nextRound, FLOOR } from '../public/tunkay/combat.mjs'
import { koContactFrame } from '../public/tunkay/ko-motion.mjs'
import { lorePose } from '../public/tunkay/lore-fighter.mjs'

const neutral = {move:0, down:false, jump:false, attack:false, charge:false, fire:false}
const roster = ['joziel','black','aria','nayla','lore']
const dt = 1/60

function play(match, actions=[neutral,neutral]) {
  if(match.hitStop>0)match.hitStop=Math.max(0,match.hitStop-dt)
  else tick(match,actions,dt)
}

function finish(match) {
  let groundedFromAir=false
  for(let i=0;i<300&&match.result===null;i++) {
    play(match)
    groundedFromAir ||= match.players.some(p=>p.koLandedFromAir)
  }
  assert.notEqual(match.result,null)
  return groundedFromAir
}

test('each playable fighter stays down after a final grounded or launched KO, on both sides', () => {
  let cases=0
  for(const fighter of roster)
    for(const index of [0,1])
      for(const launched of [false,true]) {
        const m=createMatch(99,'bridge')
        m.fighters=index===0?[fighter,'joziel']:['joziel',fighter]
        const loser=m.players[index], winner=m.players[1-index]
        loser.x=540+index*56;winner.x=596-index*56
        loser.facing=index===0?1:-1;winner.facing=-loser.facing
        loser.hp=1;winner.wins=1;m.round=2
        const attack=launched?{...neutral,attack:true,down:true,strike:'heavy-punch'}:{...neutral,attack:true,strike:'jab'}
        play(m,index===0?[neutral,attack]:[attack,neutral])
        assert.equal(finish(m),launched)
        assert.equal(m.result,1-index)
        assert.equal(loser.y,FLOOR)
        assert.equal(loser.state,'ko-down')
        for(let i=0;i<140;i++) {
          play(m)
          assert.equal(loser.state,'ko')
          assert.equal(loser.y,FLOOR)
          assert.equal(koContactFrame(loser.state,loser.frame),3)
        }
        assert.equal(winner.state,'victory')
        assert.equal(nextRound(m).players[index].state,'idle')
        cases++
      }
  assert.equal(cases,20)
})

test('decisive timeout lowers only the losing pose, not health, and a draw does not',()=>{
  const m=createMatch(dt/2,'studio')
  m.fighters=['nayla','lore']
  m.players[0].wins=1
  m.round=2
  m.players[1].hp=63
  play(m)
  finish(m)
  play(m)
  assert.deepEqual(m.players.map(p=>[p.hp,p.state]),[[100,'victory'],[63,'ko']])
  const draw=createMatch(dt/2,'studio')
  draw.players[0].wins=1
  play(draw)
  finish(draw)
  assert.equal(draw.result,'draw')
  assert.ok(draw.players.every(p=>!p.finalKO))
})

test('losing the first round can recover for the next round',()=>{
  const m=createMatch(99,'cloud')
  m.fighters=['joziel','lore']
  m.players[0].x=560;m.players[1].x=616;m.players[1].hp=1
  play(m,[{...neutral,attack:true,strike:'jab'},neutral])
  finish(m)
  assert.equal(m.players[1].finalKO,false)
  for(let i=0;i<300&&!m.roundReady;i++)play(m)
  assert.equal(m.roundReady,true)
  assert.equal(nextRound(m).players[1].hp,100)
})

test('Lore holds the original prone pose instead of the propped-up pose',()=>{
  for(const state of ['ko','ko-down','ko-fall']){
    assert.equal(lorePose({state,frame:4}),43)
  }
  assert.equal(koContactFrame('ko-fall',.025,true),2)
  assert.equal(koContactFrame('ko-fall',.12,true),3)
})

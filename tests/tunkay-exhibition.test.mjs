import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,isFightFinished,nextRound,tick,FLOOR} from '../public/tunkay/combat.mjs'
import {createOpponent} from '../public/tunkay/opponent.mjs'

const wait={move:0}
const dt=1/60
function randomFrom(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

test('CPU exhibition presents a real timeout draw, without affecting classic matches',()=>{
  for(const exhibition of [true,false]){
    const match=createMatch(dt/2,'studio',exhibition,exhibition?1:3)
    match.fighters=['lore','nayla']
    match.players[0].hp=match.players[1].hp=74
    for(let n=0;n<90&&match.result===null;n++)tick(match,[wait,wait],dt)
    assert.equal(match.result,'draw')
    assert.equal(isFightFinished(match),exhibition)
    assert.deepEqual(match.players.map(p=>p.hp),[74,74])
    assert.equal(nextRound(match).round,exhibition?1:2)
  }
})

test('one real final KO finishes the exhibition and the loser stays down',()=>{
  const match=createMatch(60,'studio',true,1);match.fighters=['joziel','lore']
  const [a,b]=match.players
  a.x=530;b.x=590;b.hp=1
  tick(match,[{move:0,attack:true,strike:'jab'},wait],dt)
  for(let n=0;n<80;n++){
    if(match.hitStop>0)match.hitStop=Math.max(0,match.hitStop-dt)
    else tick(match,[wait,wait],dt)
  }
  assert.equal(isFightFinished(match),true)
  assert.equal(a.state,'victory')
  assert.equal(b.state,'ko')
  assert.equal(b.y,FLOOR)
})

test('paired CPUs use diverse attacks, guards and combos across complete exhibitions',()=>{
  const pairs=[['joziel','aria'],['nayla','lore'],['black','joziel'],['aria','nayla']]
  const moves=new Set()
  let blocked=0, longest=0
  for(let seed=1;seed<=12;seed++){
    const match=createMatch(60,seed%2?'bridge':'studio',true,1)
    match.fighters=pairs[seed%pairs.length]
    const botA=createOpponent(randomFrom(seed)), botB=createOpponent(randomFrom(seed+619))
    const [a,b]=match.players
    for(let f=0;f<5000&&!isFightFinished(match);f++){
      if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-dt);continue}
      const args=[dt,match.shots]
      const ca=botA(b,a,...args,0,match.fighters[0],match.flatArena,match.time)
      const cb=botB(a,b,...args,1,match.fighters[1],match.flatArena,match.time)
      tick(match,[ca,cb],dt)
      for(const burst of match.hitBursts)if(burst.age===0){
        moves.add(burst.move);blocked+=Number(burst.blocked)
      }
      longest=Math.max(longest,a.combo.hits,b.combo.hits)
    }
    assert.equal(isFightFinished(match),true, 'seed '+seed)
    assert.ok(a.hp<100&&b.hp<100,'both fighters take damage in seed '+seed)
    if(match.result==='draw')assert.equal(a.hp,b.hp)
  }
  assert.ok(moves.size>=9, JSON.stringify([...moves]))
  assert.ok(blocked>=4)
  assert.ok(longest>=3)
})

test('a complete CPU duel can finish in a natural tie after all 60 seconds',()=>{
  const match=createMatch(60,'studio',true,1)
  match.fighters=['joziel','nayla']
  const [a,b]=match.players
  // Revised melee geometry changes bot decisions. This natural seed ends 10–10 at 0s.
  const bots=[createOpponent(randomFrom(101)),createOpponent(randomFrom(720))]
  for(let i=0;i<8800&&!isFightFinished(match);i++){
    if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-dt);continue}
    tick(match,[
      bots[0](b,a,dt,match.shots,0,'joziel',true,match.time),
      bots[1](a,b,dt,match.shots,1,'nayla',true,match.time)
    ],dt)
  }
  assert.equal(match.time,0)
  assert.equal(match.result,'draw')
  assert.ok(a.hp>0 && a.hp<100)
  assert.equal(a.hp,b.hp)
})

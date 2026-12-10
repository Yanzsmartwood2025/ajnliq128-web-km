import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,isFightFinished,nextRound,tick,canStartPower,FLOOR,STRIKES,COMBO_BREAKER_COST} from '../public/tunkay/combat.mjs'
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
  // This deterministic pair reaches an unforced timeout with equal positive HP.
  const bots=[createOpponent(randomFrom(28)),createOpponent(randomFrom(647))]
  for(let i=0;i<8800&&!isFightFinished(match);i++){
    if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-dt);continue}
    tick(match,[
      bots[0](b,a,dt,match.shots,0,'joziel',true,match.time,'nayla'),
      bots[1](a,b,dt,match.shots,1,'nayla',true,match.time,'joziel')
    ],dt)
  }
  assert.equal(match.time,0)
  assert.equal(match.result,'draw')
  assert.ok(a.hp>0 && a.hp<100)
  assert.equal(a.hp,b.hp)
})

function pressureFixture(){
  const m=createMatch(60,'studio',true,1)
  m.fighters=['aria','nayla']
  const [f,t]=m.players
  f.x=600;t.x=663
  return {m,f,t,ai:createOpponent(()=>0)}
}
function choose({m,f,t,ai}){return ai(t,f,dt,m.shots,0,'aria',true,m.time,'nayla')}

test('CPU rolls towards a readable opening and respects legal cooldown and walls',()=>{
  const c=pressureFixture();c.t.strike={stats:STRIKES['heavy-punch']};c.t.frame=.083
  assert.deepEqual(choose(c),{move:1,evade:true})
  assert.equal(choose(c).evade,undefined)
  const busy=pressureFixture();busy.t.strike={stats:STRIKES['heavy-punch']};busy.t.frame=.083;busy.f.evadeCooldown=.4
  assert.equal(choose(busy).evade,undefined)
  const corner=pressureFixture();corner.f.x=1070;corner.t.x=1150;corner.t.strike={stats:STRIKES['heavy-punch']};corner.t.frame=.083
  assert.notDeepEqual(choose(corner),{move:1,evade:true})
})
test('CPU distinguishes a guard rejection from a genuine two-hit Breaker',()=>{
  const g=pressureFixture();Object.assign(g.f,{block:.15,blockedMelee:true,state:'guard-high'});g.t.swing=.26
  g.ai=createOpponent(()=>.52)
  const guard=choose(g);assert.equal(guard.breaker,true);tick(g.m,[guard,wait],dt)
  assert.equal(g.m.defenseEvents[0].type,'breaker');assert.equal(g.f.hp,100)
  const c=pressureFixture();Object.assign(c.f,{frame:.075,hurt:.25,meleeImpact:true,energy:70,state:'hurt-body'})
  c.t.combo={hits:1,damage:10,age:.1};assert.equal(choose(c).breaker,undefined)
  c.t.combo.hits=2
  const genuine=choose(c);assert.equal(genuine.breaker,true);tick(c.m,[genuine,wait],dt)
  assert.equal(c.m.defenseEvents[0].type,'combo-breaker');assert.equal(c.f.energy,70-COMBO_BREAKER_COST)
  assert.equal(c.f.hp,100);assert.equal(c.f.y,FLOOR);assert.equal(choose(c).breaker,undefined)
})

test('complete PC duels actually cross and use both context-legal Breaker types',()=>{
  const totals={cross:0,guard:0,combo:0}
  for(const [sa,sb] of [[5,624],[8,627]]){
    const m=createMatch(60,'studio',true,1)
    m.fighters=['joziel','nayla']
    const [a,b]=m.players
    const bots=[createOpponent(randomFrom(sa)),createOpponent(randomFrom(sb))]
    const comboBySide=[0,0]
    let side=Math.sign(a.x-b.x)
    for(let n=0;n<8800&&!isFightFinished(m);n++){
      if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
      const commands=m.players.map((p,i)=>bots[i](m.players[1-i],p,dt,m.shots,i,m.fighters[i],m.flatArena,m.time,m.fighters[1-i]))
      tick(m,commands,dt)
      const next=Math.sign(a.x-b.x)||side
      if(next!==side&&m.players.some(p=>p.state==='roll-forward'))totals.cross++
      side=next
      for(const event of m.defenseEvents){
        if(event.type==='breaker')totals.guard++
        if(event.type==='combo-breaker'){totals.combo++;comboBySide[event.fighter]++}
      }
    }
    assert.ok(isFightFinished(m))
    assert.ok(comboBySide.every(n=>n<=1))
  }
  assert.ok(totals.cross>0)
  assert.ok(totals.guard>0)
  assert.ok(totals.combo>0)
})

test('two unscripted CPU opponents actually cross, reject a block, and escape a combo in one exhibition',()=>{
  const match=createMatch(60,'studio',true,1)
  match.fighters=['joziel','nayla']
  const bots=[createOpponent(randomFrom(115)),createOpponent(randomFrom(734))]
  const roll=[false,false], startingSide=[0,0]
  const events=[]
  let crossings=0
  for(let f=0;f<5000&&!isFightFinished(match);f++){
    if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-dt);continue}
    const input=match.players.map((p,i)=>bots[i](
      match.players[1-i],p,dt,match.shots,i,match.fighters[i],true,match.time,match.fighters[1-i]))
    tick(match,input,dt)
    for(const e of match.defenseEvents)events.push({...e,time:match.time})
    for(const [i,p] of match.players.entries()){
      const side=Math.sign(match.players[1-i].x-p.x)
      if(p.state!=='roll-forward'){roll[i]=false;continue}
      if(!roll[i]){roll[i]=true;startingSide[i]=side}
      if(startingSide[i]&&side===-startingSide[i]){crossings++;startingSide[i]=0}
    }
  }
  assert.ok(isFightFinished(match))
  assert.ok(crossings>0&&crossings<=20)
  assert.ok(events.some(e=>e.type==='breaker'))
  assert.ok(events.some(e=>e.type==='combo-breaker'))
  for(const i of [0,1]){
    assert.ok(events.filter(e=>e.type==='combo-breaker'&&e.fighter===i).length<=1)
    const playerEvents=events.filter(e=>e.fighter===i)
    assert.ok(playerEvents.every((e,j)=>j===0||playerEvents[j-1].time-e.time>=.9))
  }
})

test('the exhibition meter and live CPU decisions reach all playable fighters’ powers without forced inputs',()=>{
  const users=new Set(),sides=new Set()
  let guardCount=0,crossCount=0
  for(const seed of [1,2,4,8,11,17])for(const fighters of [['aria','joziel'],['lore','nayla'],['black','aria']]){
    const m=createMatch(60,'studio',true,1,true)
    m.fighters=fighters
    const bots=[createOpponent(randomFrom(seed)),createOpponent(randomFrom(seed+619))]
    for(let step=0;step<6000&&!isFightFinished(m);step++){
      if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
      const commands=bots.map((cpu,i)=>cpu(m.players[1-i],m.players[i],dt,m.shots,i,
        fighters[i],true,m.time,fighters[1-i],canStartPower(m,i),true))
      tick(m,commands,dt)
      for(const event of m.powerEvents??[])if(event.kind==='power-start'){
        users.add(event.character)
        sides.add(event.fighter)
      }
      for(const event of m.defenseEvents??[]){
        if(event.type==='breaker')guardCount++
        if(event.type==='guard-cross')crossCount++
      }
    }
    assert.equal(isFightFinished(m),true)
  }
  assert.deepEqual([...users].sort(),['aria','black','joziel','lore','nayla'])
  assert.deepEqual([...sides].sort(),[0,1])
  assert.ok(guardCount>0)
  assert.ok(crossCount>0)
})

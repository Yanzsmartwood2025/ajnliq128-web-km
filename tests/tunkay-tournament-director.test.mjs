import test from 'node:test'
import assert from 'node:assert/strict'
import {createTournamentDirector,tournamentSettings} from '../public/tunkay/tournament-director.mjs'

const fixture=(options={})=>{
  const events=[]
  const director=createTournamentDirector({onEvent:event=>events.push(event)})
  assert.equal(director.getState().phase,'idle')
  const start=()=>assert.equal(director.start(options),true)
  return {events,director,start}
}
const names=['Aria','Joziel']
const contact=(director,dt,hp=[100,100],extra={})=>director.combatTick(dt,{active:true,names,hp,...extra})

test('begins only on explicit operator start and defaults to a minute per round',()=>{
  const {events,director,start}=fixture({introSeconds:4,rounds:2})
  director.advance(60)
  assert.equal(director.matchEnd(),false)
  assert.deepEqual(events,[])
  start()
  assert.equal(director.start(),false)
  assert.equal(director.getState().phase,'intro')
  director.advance(.15)
  director.advance(.85)
  director.advance(1)
  director.advance(1)
  director.advance(1)
  assert.deepEqual(events.filter(e=>e.type==='countdown').map(e=>e.seconds),[4,3,2,1])
  const fight=events.at(-1)
  assert.deepEqual([fight.type,fight.roundSeconds,fight.rounds,fight.number],['fight-start',60,2,1])
  assert.ok(fight.matchId>0)
})

test('counts completed whole matches, never intermediate rounds, and tolerates duplicate callbacks',()=>{
  const {events,director,start}=fixture({introSeconds:0,rounds:6,adEveryMatches:2,adEveryMinutes:0,
    transitionSeconds:2,resultHoldSeconds:3,adSeconds:5,adUrl:'/media/arIA-ad.mp4'})
  start()
  const first=director.getState().matchId
  for(let round=1;round<=6;round++){
    assert.equal(director.roundEnd({matchId:first,round,winner:round%2,names,score:[1,1]}),true)
    assert.equal(director.roundEnd({matchId:first,round,winner:0,names}),false)
    assert.equal(director.getState().adPending,false)
  }
  assert.equal(director.matchEnd({matchId:first,winner:'draw',names,score:[3,3]}),true)
  assert.equal(director.matchEnd({matchId:first}),false)
  director.advance(3)
  assert.equal(director.getState().phase,'transition')
  director.advance(2)
  assert.equal(director.roundEnd({matchId:first,round:1}),false)
  assert.equal(director.matchEnd({matchId:first}),false)
  assert.equal(director.matchEnd({winner:1,names}),true)
  assert.equal(director.getState().adPending,true)
  assert.equal(director.getState().phase,'result')
  director.advance(3)
  const ad=events.at(-1)
  assert.deepEqual([ad.type,ad.adUrl,ad.seconds],['ad-start','/media/arIA-ad.mp4',5])
  assert.equal(director.adEnded(ad.adId+1),false)
  assert.equal(director.adEnded(ad.adId),true)
  assert.equal(director.adEnded(ad.adId),false)
  assert.equal(director.getState().adPending,false)
  director.advance(2)
  assert.equal(events.at(-1).type,'fight-start')
  assert.equal(events.at(-1).number,3)
  assert.equal(events.filter(e=>e.type==='ad-end').length,1)
  assert.deepEqual(events.find(e=>e.type==='match-end').score,[3,3])
})

test('a timer break accumulates actual combat and waits for the entire match',()=>{
  const {events,director,start}=fixture({introSeconds:6,adEveryMinutes:6,adEveryMatches:0,
    adSeconds:4,transitionSeconds:1,resultHoldSeconds:0})
  start()
  assert.equal(contact(director,360),false)
  director.advance(6)
  assert.equal(contact(director,600,[100,100],{active:false}),false)
  director.advance(600)
  assert.equal(director.getState().elapsedCombat,0)
  contact(director,359)
  director.roundEnd({round:1,winner:0,names})
  contact(director,1)
  assert.equal(director.getState().adPending,true)
  director.roundEnd({round:2,winner:1,names})
  assert.equal(director.getState().phase,'fight')
  assert.ok(!events.some(e=>e.type==='ad-start'))
  director.matchEnd({winner:0,names,score:[2,1]})
  assert.equal(director.getState().phase,'ad')
  director.advance(4)
  assert.equal(director.getState().phase,'transition')
  assert.equal(events.find(e=>e.type==='ad-end').reason,'timeout')
  assert.equal(director.getState().elapsedCombat,360)
  assert.equal(director.getState().combatSinceAd,0)
  director.advance(1)
  assert.equal(director.getState().phase,'fight')
})

test('when both break triggers are configured either may qualify, and the final match closes instead',()=>{
  const {events,director,start}=fixture({introSeconds:0,adEveryMinutes:6,adEveryMatches:1,maxMatches:2,
    adSeconds:5,transitionSeconds:0,resultHoldSeconds:0})
  start()
  director.matchEnd({winner:0,names})
  assert.equal(director.getState().phase,'ad')
  director.skipAd()
  assert.equal(director.getState().phase,'fight')
  assert.equal(events.find(e=>e.type==='ad-end').reason,'skipped')
  contact(director,360)
  director.matchEnd({winner:1,names})
  assert.equal(events.at(-1).reason,'complete')
  assert.ok(!director.getState().active)
  assert.equal(events.filter(e=>e.type==='ad-start').length,1)
})

test('reads damage and lead from combat state; caps commentary and ignores a life reset',()=>{
  const {events,director,start}=fixture({introSeconds:0})
  start()
  contact(director,1,[100,100])
  contact(director,.1,[100,96])
  contact(director,.1,[100,88])
  assert.deepEqual(events.filter(e=>e.type==='damage').map(e=>[e.fighter,e.attacker,e.amount,e.names[0]]),[[1,0,12,'Aria']])
  contact(director,1.5,[100,80])
  contact(director,6.51,[100,80])
  assert.equal(events.filter(e=>e.type==='lead').length,1)
  assert.equal(events.find(e=>e.type==='lead').fighter,0)
  director.roundEnd({round:1,winner:0,names,score:[1,0]})
  contact(director,8,[100,100])
  assert.equal(events.filter(e=>e.type==='damage').length,1)
  assert.equal(events.filter(e=>e.type==='lead').length,1)
})

test('stop halts countdown and a restarted tournament rejects stale media tokens',()=>{
  const {events,director,start}=fixture({introSeconds:0,adEveryMatches:1,adEveryMinutes:0,resultHoldSeconds:0})
  start()
  director.matchEnd({names})
  const stale=director.getState().adId
  assert.equal(director.stop(),true)
  assert.equal(director.stop(),false)
  director.advance(20)
  assert.equal(events.at(-1).reason,'operator')
  start()
  director.matchEnd({names})
  assert.equal(director.adEnded(stale),false)
  assert.notEqual(director.getState().adId,stale)
  assert.equal(director.skipAd(),true)
})

test('normalizes missing or malformed settings; zero cleanly disables breaks',()=>{
  const value=tournamentSettings({introSeconds:0,roundSeconds:'no',rounds:17,adEveryMinutes:0,adEveryMatches:0,
    transitionSeconds:'',maxMatches:-1,adUrl:' https://example.invalid/ad.mp4 '})
  assert.ok(Object.isFrozen(value))
  assert.deepEqual([value.introSeconds,value.roundSeconds,value.rounds,value.adEveryMatches,value.adEveryMinutes,
    value.transitionSeconds,value.maxMatches,value.adUrl],[0,60,6,0,0,6,0,'https://example.invalid/ad.mp4'])
})

test('an actual engine draw advances both rounds before the ad can start',async()=>{
  const {createMatch,isFightFinished,matchChampion,tick,nextRound}=await import('../public/tunkay/combat.mjs')
  const {director,events,start}=fixture({introSeconds:0,rounds:2,adEveryMatches:1,adEveryMinutes:0,
    resultHoldSeconds:1,transitionSeconds:0})
  start()
  const event=events.at(-1)
  const dt=1/60
  let m=createMatch(event.roundSeconds,'studio',true,event.rounds)
  m.fighters=['aria','joziel']
  for(const n of [1,2]){
    assert.equal(m.round,n)
    m.time=2*dt
    for(let i=0;i<120&&m.result===null;i++) tick(m,[{move:0},{move:0}],dt)
    assert.equal(m.result,'draw')
    const score=m.players.map(p=>p.wins)
    director.roundEnd({round:m.round,winner:m.result,names,score,matchId:event.matchId})
    if(n===1){
      assert.equal(isFightFinished(m),false)
      assert.equal(director.getState().phase,'fight')
      assert.ok(!events.some(e=>e.type==='ad-start'))
      m=nextRound(m)
    }else{
      assert.equal(isFightFinished(m),true)
      director.matchEnd({winner:matchChampion(m),names,score,matchId:event.matchId})
      assert.equal(director.getState().phase,'result')
      director.advance(1)
      assert.equal(events.at(-1).type,'ad-start')
    }
  }
})

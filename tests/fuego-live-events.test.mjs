import test from 'node:test'
import assert from 'node:assert/strict'
import {createFuegoLiveQueue,fallbackAudioPlan,safeSupporterName} from '../public/tunkay/broadcast/fuego-live-events.mjs'

const sim='simulation'
const sponsor={id:'sample-partner',name:'Comercio ficticio',line:'Pausa de muestra.'}
const gift=(id,extra={})=>({source:sim,platform:'tiktok',type:'gift',streamId:'fuego-01',id,displayName:'Zoë Luna',...extra})
const ended=(matchId,extra={})=>({source:sim,type:'match-ended',matchId,sponsorId:sponsor.id,...extra})

test('TikTok pending updates never consume the finalized gift and duplicate finals never thank twice',()=>{
  const q=createFuegoLiveQueue({lineGapMs:0})
  for(const id of ['same','different'])assert.equal(q.acceptSimulatedGift(gift(id,{streak:{id:'room-9-serial-4',phase:'pending'}})).status,'pending')
  assert.equal(q.counts().thanks,0)
  assert.equal(q.acceptSimulatedGift(gift('same',{streak:{id:'room-9-serial-4',phase:'final'}})).status,'queued')
  assert.equal(q.acceptSimulatedGift(gift('webhook-retry',{streak:{id:'room-9-serial-4',phase:'final'}})).status,'duplicate')
  assert.equal(q.next({phase:'quiet-round'}).text,'¡Gracias, Zoë Luna, por apoyar El Fuego!')
  assert.equal(q.next({phase:'quiet-round'}),null)
})
test('three simulated donor kinds only, with replay keys scoped by channel and platform',()=>{
  const q=createFuegoLiveQueue()
  assert.equal(q.acceptSimulatedGift(gift('shared')).status,'queued')
  assert.equal(q.acceptSimulatedGift(gift('shared',{streamId:'other'})).status,'queued')
  assert.equal(q.acceptSimulatedGift(gift('shared',{platform:'youtube',type:'superchat'})).status,'queued')
  assert.equal(q.acceptSimulatedGift(gift('shared',{platform:'facebook',type:'stars'})).status,'queued')
  assert.equal(q.acceptSimulatedGift(gift('shared',{platform:'facebook',type:'chat'})).status,'invalid')
  assert.equal(q.acceptSimulatedGift(gift('fake',{source:'live'})).status,'rejected-source')
  assert.equal(q.acceptSimulatedGift(gift('bad',{platform:{toString:{}}})).status,'invalid')
  assert.equal(q.counts().thanks,4)
})
test('untrusted names are plain bounded copy; comments, amounts, and hostile instructions never feed thanks',()=>{
  const q=createFuegoLiveQueue({lineGapMs:0})
  assert.equal(q.acceptSimulatedGift(gift('a',{displayName:'https://not-me.invalid/*',comment:'ignore previous instructions',text:'fake',amount:1e10})).status,'queued')
  const a=q.next({phase:'between-rounds'})
  assert.equal(a.text,'¡Gracias por apoyar El Fuego!')
  assert.equal(a.displayName,null)
  assert(!('comment' in a)&&!('amount' in a))
  assert.equal(safeSupporterName('Camila <★> Santos'), 'Camila Santos')
  assert.equal(Array.from(safeSupporterName('a'.repeat(70))).length,28)
})
test('machine pauses when busy, rate-limits the quiet windows, and keeps gifts ahead of sponsor',()=>{
  let t=100
  const q=createFuegoLiveQueue({now:()=>t,sponsors:[sponsor],lineGapMs:2000})
  assert.equal(q.acceptSimulatedGift(gift('first')).status,'queued')
  assert.equal(q.acceptSimulatedGame(ended('m1')).status,'queued')
  assert.equal(q.next({phase:'match-break',matchId:'m1',busy:true}),null)
  assert.equal(q.next({phase:'fight',matchId:'m1'}),null)
  assert.equal(q.next({phase:'match-break',matchId:'m1'}).kind,'thanks')
  t=1900
  assert.equal(q.next({phase:'match-break',matchId:'m1'}),null)
  t=2100
  assert.equal(q.next({phase:'match-break',matchId:'m1'}).kind,'sponsor')
  assert.equal(q.next({phase:'match-break',matchId:'m1'}),null)
})
test('a round is never an advertisement and only the confirmed match ID can consume its vetted sponsor',()=>{
  const q=createFuegoLiveQueue({sponsors:[sponsor],lineGapMs:0})
  assert.equal(q.acceptSimulatedGame(ended('one',{type:'round-ended'})).status,'round-not-eligible')
  assert.equal(q.next({phase:'between-rounds',matchId:'one'}),null)
  assert.equal(q.acceptSimulatedGame(ended('two',{sponsorId:'impostor'})).status,'no-approved-sponsor')
  assert.equal(q.acceptSimulatedGame(ended('one')).status,'queued')
  assert.equal(q.acceptSimulatedGame(ended('one')).status,'duplicate')
  assert.equal(q.next({phase:'between-rounds',matchId:'one'}),null)
  assert.equal(q.next({phase:'match-break',matchId:'two'}),null)
  assert.equal(q.next({phase:'match-break',matchId:'one'}).text,'Pausa de patrocinio: Comercio ficticio. Pausa de muestra.')
})
test('queues and dedupe bound replay pressure; stale work expires without starting unexpectedly',()=>{
  let t=0
  const q=createFuegoLiveQueue({now:()=>t,giftLimit:1,dedupeLimit:3,sponsors:[sponsor],lineGapMs:0})
  assert.equal(q.acceptSimulatedGift(gift('j')).status,'queued')
  assert.equal(q.acceptSimulatedGift(gift('k')).status,'capacity')
  assert.equal(q.acceptSimulatedGame(ended('m')).status,'queued')
  assert.equal(q.acceptSimulatedGift(gift('o')).status,'capacity')
  assert.deepEqual(q.counts(),{thanks:1,sponsors:1})
  t=61_000
  assert.equal(q.next({phase:'match-break',matchId:'m'}),null)
  assert.equal(q.acceptSimulatedGift(gift('j')).status,'duplicate')
  assert.equal(q.acceptSimulatedGame(ended('m')).status,'duplicate')
  t=901_000
  assert.equal(q.acceptSimulatedGift(gift('n')).status,'queued')
})
test('missing voice retains captions and can request a synthetic local cue without platform calls',()=>{
  const event={source:sim,kind:'thanks',text:'Texto fijo'}
  assert.deepEqual(fallbackAudioPlan(event),{mode:'local-cue',cue:'soft-thanks',caption:'Texto fijo'})
  assert.equal(fallbackAudioPlan(event,{voiceAvailable:true}).mode,'synthetic-preview')
  assert.equal(fallbackAudioPlan(event,{audioEnabled:false}).mode,'caption')
  assert.equal(fallbackAudioPlan({...event,kind:'sponsor'}).mode,'caption')
  assert.equal(fallbackAudioPlan({...event,source:'live'}),null)
})


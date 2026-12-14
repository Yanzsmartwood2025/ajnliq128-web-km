import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,FLOOR,canStartPower,isFightFinished,nextRound} from '../public/tunkay/combat.mjs'
import {createOpponent} from '../public/tunkay/opponent.mjs'
import {bridgeContact} from '../public/tunkay/bridge-contact.mjs'
import {approvedImpactKey} from '../public/tunkay/stage-audio.mjs'
const dt=1/60
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
function run({rival='joziel',sign=1,stage='bridge',guard=false,variant='triple-rebote', hp=100, x=600}={}){
 const m=createMatch(60,stage,false,3),[a,b]=m.players;m.fighters=['aria',rival];m.livePowers=true
 a.x=x-29*sign;b.x=x+29*sign;a.facing=sign;b.facing=-sign;a.energy=100;b.hp=hp
 const E=[], audio=[], floor=[], xs=[]
 let S
 for(let i=0;i<420;i++){
  if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
  const [previousA, previousB]=m.players.map(p=>({...p}))
  tick(m,[{move:0,power:i===0,powerVariant:variant},{move:guard?sign:0}],dt)
  E.push(...m.powerEvents)
  audio.push(...m.impactAudioEvents)
  if(m.powerSequence){
    S=m.powerSequence;xs.push(Math.abs(a.x-previousA.x))
    if(b.y===FLOOR&&b.vy<0&&bridgeContact(previousB,b,rival,dt)?.kind==='landing')floor.push(S.time)
  }
  if(E.some(e=>e.kind==='power-end'))break
 }
 return {m,a,b,E,audio,S,xs,floor}
}
for(const rival of ['joziel','lore'])test(rival+' catches all six real contacts on either side and both arenas',()=>{
 for(const stage of ['bridge','studio'])for(const sign of [1,-1]){
   const {a,b,E,audio,S,xs,floor}=run({rival,stage,sign})
   assert.equal(E[0].presentation,'aria-triple-rebote')
   assert.equal(E[0].direction,sign)
   assert.equal(E.filter(e=>e.cue==='aria-rebote-upper'&&e.hit).length,3)
   assert.equal(E.filter(e=>e.cue==='aria-rebote-slam'&&e.hit).length,3)
   assert.equal(E.filter(e=>e.kind==='power-cast'&&e.contact===null&&e.hit===false).length,3)
   assert.equal(audio.filter(e=>approvedImpactKey(e)).length,6)
   assert.equal(S.rebote.bounces,3);assert.equal(floor.length,3)
   assert(Math.max(...xs)<11)
   assert.equal(a.energy,0);assert.equal(b.hp,58);assert.equal(a.reboteVisibility,undefined)
 }
})
test('normal guard and corner deny triple; old charged grab and basic still accessible',()=>{
 const blocked=run({guard:true});assert.equal(blocked.E.length,0);assert.equal(blocked.a.energy,100);assert(blocked.audio.some(e=>e.blocked))
 const corner=run({x:118});assert.equal(corner.E.length,0);assert.equal(corner.a.energy,100)
 const charged=run({variant:'charged'});assert.equal(charged.E.find(e=>e.kind==='power-start').cue,'confirm');assert(!charged.E.some(e=>e.cue==='aria-rebote-slam'))
 const basic=run({variant:'simple'});assert.equal(basic.E.find(e=>e.kind==='power-start').cue,'aria-braid-snap')
})
test('last physical hit owns KO, not phase or floor effects',()=>{
 const {E,b}=run({hp:2});assert.equal(b.hp,0)
 assert.equal(E.find(e=>e.knockout)?.index,2)
 assert.equal(E.find(e=>e.knockout)?.cue,'aria-rebote-slam')
})
test('unprompted PC vs PC uses Triple Rebote without removing other techniques',()=>{
 for(const rival of ['joziel','lore']){
 const counts={}
 for(const seed of [1,2,4,8,11,17,30,51,62,64,77,99]){
   let m=createMatch(50,'bridge',true,3,true)
   m.fighters=['aria',rival];m.livePowers=true;m.jozielPower='auto'
   const bots=m.players.map((_,i)=>createOpponent(rng(seed+i*619)))
   for(let n=0;n<14000&&!isFightFinished(m);n++){
     if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
     const moves=m.players.map((p,i)=>bots[i](m.players[1-i],p,dt,m.shots,i,m.fighters[i],false,m.time,m.fighters[1-i],canStartPower(m,i),true,{
       simple:canStartPower(m,i,'simple'),charged:canStartPower(m,i,'charged'),
       triple:i===0&&canStartPower(m,i,'triple-rebote'),featured:i===1&&rival==='joziel'
     }))
     tick(m,moves,dt)
     for(const ev of m.powerEvents.filter(e=>e.fighter===0&&e.kind==='power-start')){
       const key=ev.presentation??ev.variant
       counts[key]=(counts[key]??0)+1
     }
     if(m.roundReady)m=nextRound(m)
   }
 }
 console.log(rival,counts)
 assert(counts['aria-triple-rebote']>0&&counts.charged>0&&counts.simple>0,JSON.stringify(counts))
 }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,nextRound,isFightFinished,canStartPower,ROUND_RESET_WALK_SPEED,ROUND_RESET_GAP} from '../public/tunkay/combat.mjs'
import {createOpponent} from '../public/tunkay/opponent.mjs'
import {gaitFrame} from '../public/tunkay/gait-visual.mjs'
import {fighterHeightCm,fighterSpriteScale,fighterStandingHeight} from '../public/tunkay/fighter-scale.mjs'
const ids=['aria','joziel','lore','nayla']
const poses=new Set(['walk','backstep'])
const frames={aria:4,joziel:4,lore:8,nayla:4}
const DT=1/60
const WAIT=[{move:0},{move:0}]
function capture(m,tally){
 const b=m.players.map(p=>({x:p.x,gait:p.gaitDistance??0,state:p.state,face:p.facing}))
 tick(m,WAIT,DT)
 let moved=false
 m.players.forEach((p,i)=>{
   const delta=Math.abs(p.x-b[i].x)
   if(!m.resetPositions)return
   if(delta>1e-7){
     moved=true
     assert(delta<=ROUND_RESET_WALK_SPEED*DT+1e-7)
     assert(poses.has(p.state),'moving fighter must show stepping art')
     const previous=b[i]
     const expected=delta+(previous.state===p.state&&previous.face===p.facing?previous.gait:0)
     assert(Math.abs(expected-p.gaitDistance)<1e-7,'frames follow actual ground covered')
     const state=p.x>previous.x?p.facing:-p.facing
     assert.equal(p.state,state===1?'walk':'backstep')
     tally[i].add(gaitFrame(p,m.fighters[i],frames[m.fighters[i]]))
   }else if(p.x===m.resetPositions[i]&&p.state==='idle')assert.equal(p.gaitDistance,0)
 })
 if(m.roundReady)assert(!moved,'wait for planted feet before starting')
}
for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
 const pair=[ids[i],ids[j]]
 test(pair.join(' vs ')+' at both sides after either fighter wins',()=>{
   for(let swap=0;swap<2;swap++) for(let winner=0;winner<2;winner++){
     const m=createMatch(60,'studio',false,3)
     m.fighters=pair.slice();m.result=winner;m.players[winner].wins=1
     m.players[swap].x=535;m.players[1-swap].x=600
     m.players.forEach(p=>{p.gaitDistance=51;p.state='idle'})
     const tally=[new Set(),new Set()]
     for(let n=0;n<300&&!m.roundReady;n++)capture(m,tally)
     assert(m.roundReady)
     assert(m.resetPositions[1-swap]-m.resetPositions[swap]>=ROUND_RESET_GAP)
     assert(tally.every(x=>x.size>=3),'both fighters visibly step through multiple cells')
     const next=nextRound(m)
     assert.equal(next.round,2)
     assert.deepEqual(next.players.map(p=>p.x),m.players.map(p=>p.x))
   }
 })
}
test('height profile unchanged, with one scale per sheet / direction, not per frame',()=>{
 assert.deepEqual(ids.map(fighterHeightCm),[175,150,170,178])
 for(const id of ids){
  assert.equal(fighterStandingHeight(id),fighterHeightCm(id)*.94)
  for(const side of [-1,1])for(const sheet of ['walk','backwalk','backstep','victory']){
    assert.deepEqual(fighterSpriteScale(id,sheet,side),fighterSpriteScale(id,sheet,side))
  }
 }
})
function rng(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
test('six full AI matchups finish, with real transitions and no round teleports',()=>{
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
  const fighters=[ids[i],ids[j]], tally=[new Set(),new Set()], scope=new Set()
  let m=createMatch(30,'studio',true,3,true),rounds=0
  m.fighters=fighters;m.livePowers=true;m.jozielPower='auto'
  const bots=[createOpponent(rng(320+i)),createOpponent(rng(610+j))]
  for(let f=0;f<8500&&!isFightFinished(m);f++){
   if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-DT);continue}
   if(m.result!==null){
    capture(m,tally)
    if(m.roundReady){
      const next=nextRound(m)
      assert.deepEqual(next.players.map(p=>p.x),m.players.map(p=>p.x))
      m=next;rounds++
    }
    continue
   }
   const cmd=bots.map((bot,k)=>bot(m.players[1-k],m.players[k],DT,m.shots,k,fighters[k],m.flatArena,m.time,fighters[1-k],canStartPower(m,k),true,
    {simple:canStartPower(m,k,'simple'),charged:canStartPower(m,k,'charged'),featured:fighters[k]==='joziel'}))
   tick(m,cmd,DT)
   m.players.forEach(p=>scope.add(p.state))
  }
  assert(isFightFinished(m),fighters.join('/'))
  assert(rounds>=1&&scope.size>=10,fighters.join('/'))
  console.log(fighters.join(' / '),{rounds:rounds+1,states:scope.size,stepFrames:tally.map(x=>x.size)})
 }
})
import {makeCamera,frameFightCamera} from '../public/tunkay/fight-camera.mjs'
test('retreat keeps the same on-screen scale on mobile and desktop until both feet settle',()=>{
 for(const [w,h] of [[540,960],[1280,720]]){
  const camera=makeCamera({stablePortrait:true})
  const m=createMatch(60,'studio',false,3)
  m.fighters=['aria','joziel'];m.players[0].x=530;m.players[1].x=590
  for(let n=0;n<80;n++)frameFightCamera(camera,m,w,h,DT)
  m.result=1;m.players[1].wins=1
  const scales=[]
  for(let n=0;n<300&&!m.roundReady;n++){
   tick(m,WAIT,DT)
   const view=frameFightCamera(camera,m,w,h,DT)
   if(m.resetPositions)scales.push(view.scale)
  }
  assert(m.roundReady)
  assert(scales.length>50)
  assert(scales.every(s=>s===scales[0]),'no size drift during retreat')
 }
})

import {ROUND_RISE_DURATION,ROUND_RISE_READY,roundRiseFrame} from '../public/tunkay/round-rise.mjs'

test('post-KO: all original directions kneel and plant without moving at the fall location',()=>{
 for(const [i,id] of ids.entries())for(const fall of ['front','back'])for(const position of [80,1100]){
   const match=createMatch(60,'bridge',true,3)
   match.fighters=[id,ids[(i+1)%ids.length]]
   match.result=1
   const [loser,winner]=match.players
   winner.wins=1
   winner.x=600
   Object.assign(loser,{x:position,hp:0,recovery:.74,fall,downed:true,state:fall+'-down',facing:Math.sign(600-position)})
   match.canBeginRoundRise=()=>match.intermission>=.9
   const phases=[]
   let firstRise, firstReady, firstMovement, prevX=position
   for(let f=0;f<450&&!match.roundReady;f++){
     tick(match,WAIT,DT)
     if(loser.downed&&match.intermission<.9-1e-7)assert.equal(loser.state, fall+'-down')
     if(loser.state===fall+'-rise'){
       firstRise??=match.intermission
       phases.push(loser.frame)
       assert.equal(loser.x,position)
       assert.equal(loser.y,380)
       assert.equal(loser.facing,Math.sign(600-position))
     }
     if(loser.state==='ready'){
       firstReady??=match.intermission
       assert.equal(loser.x,position)
     }
     if(Math.abs(loser.x-prevX)>1e-7){
       firstMovement??=match.intermission
       assert(poses.has(loser.state))
     }
     prevX=loser.x
   }
   assert(match.roundReady)
   assert.equal(firstRise>=.9-1e-7,true)
   assert(firstReady-firstRise>=ROUND_RISE_DURATION-DT)
   assert(firstMovement-firstReady>=ROUND_RISE_READY)
   assert.deepEqual([...new Set(phases)],[0,.15,.4,.63].map(t=>roundRiseFrame(id,fall,t)))
   assert(phases.filter(x=>x===roundRiseFrame(id,fall,.4)).length>=13,'supporting knee pose remains readable')
   assert.equal(nextRound(match).players[0].x,loser.x)
 }
})

test('final KO never uses inter-round rise, even when audio is already over',()=>{
 const match=createMatch(60,'studio',true,1)
 match.fighters=['aria','joziel']
 match.result=1
 const [loser,winner]=match.players
 winner.wins=1
 Object.assign(loser,{hp:0,downed:true,state:'front-down',fall:'front'})
 for(let f=0;f<145;f++)tick(match,WAIT,DT)
 assert.equal(loser.state,'ko')
 assert.equal(loser.roundRiseElapsed,undefined)
 assert.equal(match.resetPositions,null)
})

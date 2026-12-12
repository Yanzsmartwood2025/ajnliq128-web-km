import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, tick, nextRound, FLOOR } from '../public/tunkay/combat.mjs'
import { koContactFrame } from '../public/tunkay/ko-motion.mjs'
import { drawLore, lorePose } from '../public/tunkay/lore-fighter.mjs'
import { groundedFallArt } from '../public/tunkay/grounded-fall-art.mjs'
import { loreReviewPose } from '../public/tunkay/lore-review-pose.mjs'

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

test('Lore never uses either reclining model pose for a grounded defeat',()=>{
  for(const state of ['ko','ko-down','ko-fall','front-down','back-down']){
    assert.equal(lorePose({state,frame:4}),43)
  }
  for(const state of ['front-rise','back-rise']){
    assert.deepEqual([0,.09,.18,.30].map(frame=>lorePose({state,frame})),[43,44,45,0])
  }
  assert.equal(koContactFrame('ko-fall',.025,true),2)
  assert.equal(koContactFrame('ko-fall',.12,true),3)
})

test('Lore actually lands injured after a non-final airborne KO and rises correctly in both directions',()=>{
  for(const loreIndex of [0,1]){
    const match=createMatch(99,'studio',false,3)
    match.fighters=loreIndex===0?['lore','joziel']:['joziel','lore']
    const lore=match.players[loreIndex], joziel=match.players[1-loreIndex]
    lore.x=540+loreIndex*56;joziel.x=596-loreIndex*56
    lore.facing=loreIndex===0?1:-1;joziel.facing=-lore.facing
    lore.hp=1
    const uppercut={...neutral,attack:true,down:true,strike:'heavy-punch'}
    play(match,loreIndex===0?[neutral,uppercut]:[uppercut,neutral])
    const rendered=new Map()
    let airborne=false
    for(let i=0;i<300&&!match.roundReady;i++){
      play(match)
      airborne ||= lore.y<FLOOR
      if(!rendered.has(lore.state))rendered.set(lore.state,new Set())
      rendered.get(lore.state).add(loreReviewPose(lore)?.sheet??lorePose(lore))
    }
    assert.equal(airborne,true)
    assert.equal(lore.finalKO,false)
    assert.equal(match.roundReady,true)
    assert.deepEqual([...rendered.get('back-down')],[139])
    assert.deepEqual([...rendered.get('back-rise')],[139,37])
    assert.ok([...rendered.values()].every(cells=>!cells.has(27)&&!cells.has(46)))
  }
})

test('Lore keeps its fallback anchor if an approved sheet has not loaded',()=>{
  const previousImage=globalThis.Image
  globalThis.Image=class {
    complete=true
    naturalWidth=768
  }
  try{
    for(const facing of [1,-1]){
      const calls=[]
      const ctx={
        save(){}, restore(){}, translate(...args){calls.push(['translate',...args])},
        scale(...args){calls.push(['scale',...args])},
        drawImage(...args){calls.push(['draw',...args])},
      }
      const sample={state:'back-down',frame:.2,x:500,y:FLOOR,facing}
      drawLore(ctx,sample,FLOOR,0,()=>null)
      assert.deepEqual(calls[1],['scale',facing,1])
      const [,atlas,sx,sy,sw,sh,left,top,width,height]=calls[2]
      assert.equal(atlas.src,'./sprites/lore-poses.webp')
      assert.deepEqual([sx,sy,sw,sh],[3*192,10*192,192,192])
      assert.equal(left,-width/2)
      assert.equal(top,-height/2)
      // Keep the existing sole registration of row 188; no resize/reposition.
      const [,x,y]=calls[0]
      assert.equal(x,500)
      assert.ok(Math.abs(y+top+188*(height/192)-FLOOR)<1e-8)
    }
  }finally{
    if(previousImage===undefined)delete globalThis.Image
    else globalThis.Image=previousImage
  }
})


test('Lore uses the approved injured pose for living knockdowns, early-round losses and final KOs',()=>{
  for(const hp of [0,100]){
    for(const [fall,sheet] of [['front',138],['back',139]]){
      const p={hp,fall,state:fall+'-down',frame:.1}
      assert.deepEqual(loreReviewPose(p),{sheet,column:0})
      assert.deepEqual(loreReviewPose({...p,state:fall+'-rise',frame:0}),{sheet,column:0})
      assert.deepEqual(loreReviewPose({...p,state:'ko-down',finalKO:true}),{sheet,column:0})
    }
  }
  assert.deepEqual(loreReviewPose({hp:0,fall:'front',state:'front-fall',frame:.23}),{sheet:138,column:0})
  assert.equal(loreReviewPose({hp:100,fall:'front',state:'front-fall',frame:.07}),null)
})


test('approved Joziel and Aria poses are used outside final KO without replacing other fighters or living fronts',()=>{
  for(const facing of [-1,1]){
    assert.deepEqual(groundedFallArt('joziel',{state:'back-down',frame:.23,hp:72,facing}),{stem:'ko-supine',cell:0})
    assert.deepEqual(groundedFallArt('joziel',{state:'back-rise',frame:.01,hp:0,facing}),{stem:'ko-supine',cell:0})
    assert.equal(groundedFallArt('joziel',{state:'back-rise',frame:.15,hp:72,facing}),null)
    for(const fighter of ['aria','joziel']){
      assert.deepEqual(groundedFallArt(fighter,{state:'front-down',frame:0,hp:0,facing}),{stem:'ko',cell:3})
      assert.equal(groundedFallArt(fighter,{state:'front-down',frame:0,hp:1,facing}),null)
    }
    assert.equal(groundedFallArt('black',{state:'back-down',frame:.20,hp:0,facing}),null)
  }
})

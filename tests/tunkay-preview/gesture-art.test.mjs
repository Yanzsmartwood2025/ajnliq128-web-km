import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {gestureArt,gestureFrame,openingPresentation} from '../../public/tunkay/gesture-art.mjs'
import {naylaCanonicalOpening} from '../../public/tunkay/nayla-fighter.mjs'

test('four fighters have two fully directional prepared fight gestures',()=>{
 for(const fighter of ['aria','joziel','lore','nayla'])for(const facing of [-1,1])for(const variant of [0,1]){
  const frames=[0,.20,.43,.67].map(t=>gestureFrame(fighter,{state:'ready',facing,presentationEntry:openingPresentation(t,1,variant)}))
  assert.deepEqual(frames.map(f=>f.col),[0,1,2,3])
  assert.ok(frames.every(f=>f.row===variant&&f.side===(facing<0?'left':'right')))
  const path=new URL('../../public/tunkay/gesture-art/'+fighter+'-'+frames[0].side+'.webp',import.meta.url)
  const buffer=fs.readFileSync(path)
  assert.equal(buffer.toString('ascii',0,4),'RIFF')
  assert.equal(buffer.toString('ascii',8,12),'WEBP')
 }
})

test('Aria and Lore use more distinct painted cells in both celebrations and both facings without mirroring',()=>{
  for(const fighter of ['aria','lore'])for(const facing of [-1,1])for(const variant of [0,1]){
    const player={state:'victory',facing,victoryVariant:variant}
    const chosen=Array.from({length:110},(_,i)=>gestureFrame(fighter,{...player,frame:i/60}))
    const last=chosen.at(-1)
    const unique=new Set(chosen.map(f=>[f.side,f.row,f.col].join('/')))
    const o=facings=>facings<0?'left':'right'
    assert(unique.size>=7, fighter+'/'+facing+'/'+variant)
    assert.equal(chosen[0].side,o(facing))
    assert.equal(last.side,o(facing))
    assert(chosen.every(f=>f.side!=='left'||f.row<2),'empty victory rows are never sampled')
    assert(chosen.some(f=>f.side==='right'&&f.row===2+variant),'original celebration is present')
    assert.equal(gestureFrame(fighter,{...player,frame:2.80}).col,last.col)
  }
  for(const fighter of ['joziel','nayla'])for(const variant of [0,1]){
    const right=gestureFrame(fighter,{state:'victory',facing:1,victoryVariant:variant,frame:1.8})
    assert.deepEqual(right,{side:'right',row:2+variant,col:3,kind:'victoria',variant})
    assert.equal(gestureFrame(fighter,{state:'victory',facing:-1,victoryVariant:variant,frame:1.8}),null)
  }
})

test('presentation has no impact on ready at fight start or active moves',()=>{
 assert.equal(openingPresentation(1,1,0),null)
 assert.equal(openingPresentation(.95,1,0),null)
 assert.equal(gestureFrame('joziel',{state:'melee',presentationEntry:openingPresentation(.4,1,0)}),null)
 assert.equal(gestureFrame('beat',{state:'ready',presentationEntry:openingPresentation(.4,1,0)}),null)
 assert.equal(gestureFrame('black',{state:'ready',presentationEntry:openingPresentation(.4,1,0)}),null)
 assert.equal(gestureFrame('aria',{state:'ready'}),null)
})

test('Nayla presents both real combat sprite gestures without the long-hair warmup atlas',()=>{
 for(const facing of [-1,1])for(const variant of [0,1]){
  const player={state:'ready',facing}
  const poses=[.08,.24,.50,.78,.94].map(progress=>{
   player.presentationEntry={progress,variant}
   assert.equal(gestureArt('nayla',player,170),null)
   return naylaCanonicalOpening(player)
  })
  const gesture=variant===0?'stick-trick':'hair-adjustment'
  assert.deepEqual(poses.map(p=>[p.stem,p.frame]),[
   ['combat-ready',1],[gesture,1],[gesture,2],[gesture,3],['combat-ready',3]
  ])
  assert.ok(poses.every(p=>p.side===(facing<0?'left':'right')))
  for(const stem of new Set(poses.map(p=>p.stem))){
   const path=new URL('../../public/tunkay/sprites/nayla-preview/'+stem+'.webp',import.meta.url)
   assert.equal(fs.readFileSync(path).toString('ascii',8,12),'WEBP')
  }
 }
 assert.equal(naylaCanonicalOpening({state:'idle',facing:1}),null)
 assert.equal(naylaCanonicalOpening({state:'victory',facing:1,frame:.5}),null)
})

test('real round greetings alternate both directional presentations in rounds one through six',async()=>{
 const {ROUND_GREETING_SECONDS,roundGreetingPose}=await import('../../public/tunkay/fighter-entry.mjs')
 for(const character of ['aria','joziel','lore','nayla'])for(let r=1;r<=6;r++)for(const slot of [0,1]){
  const player={facing:slot===0?1:-1}
  const steps=[.04,.24,.49,.77].map(t=>gestureFrame(character,{...player,...roundGreetingPose(character,r,slot,t*ROUND_GREETING_SECONDS)}))
  assert.deepEqual(steps.map(f=>f.col),[0,1,2,3])
  assert.ok(steps.every(x=>x.variant===(r-1+slot)%2&&x.side===(slot===0?'right':'left')))
  assert.equal(roundGreetingPose(character,r,slot,ROUND_GREETING_SECONDS).presentationEntry,null)
 }
})

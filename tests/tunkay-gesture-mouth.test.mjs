import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {frameOpeningDialogue} from '../public/tunkay/dialogue-framing.mjs'
import {drawGestureMouth,gestureMouthPlacement} from '../public/tunkay/gesture-mouth.mjs'
import {gestureFrame} from '../public/tunkay/gesture-art.mjs'
import {roundGreetingPose} from '../public/tunkay/fighter-entry.mjs'
import {mouthFrame} from '../public/tunkay/hud-speaking.mjs'
import {mouthEnvelope} from '../public/tunkay/mouth-envelope.mjs'

globalThis.Image=class{
 complete=true
 naturalWidth=264
 naturalHeight=204
}
test('every authorized entrance cell paints just its own original mouth in either direction',()=>{
 for(const fighter of ['aria','joziel'])for(const facing of [1,-1])for(const variant of [0,1])for(const progress of [.08,.24,.5,.8]){
  const actor={facing,state:'intro',presentationEntry:{variant,progress}}
  const original={...gestureFrame(fighter,actor),size:210,sourceCell:280}
  const cells=[]
  const ctx={canvas:{dataset:{}},drawImage(...params){cells.push(params)}}
  assert.equal(drawGestureMouth(ctx,fighter,original,0,500,40),false)
  assert.equal(drawGestureMouth(ctx,fighter,original,1,500,40),true)
  assert.equal(drawGestureMouth(ctx,fighter,original,2,500,40),true)
  const q=gestureMouthPlacement(fighter,original,2,500,40)
  assert.ok(cells.every(p=>p[0].src.endsWith(fighter+'-'+original.side+'.webp')))
  assert.equal(q.sy-cells[0][2],51)
  assert.equal(q.x,cells[0][5]);assert.equal(q.y,cells[0][6])
  assert.equal(q.width,16.5);assert.equal(q.height,12.75)
  assert.ok(q.x>550&&q.x<632)
  assert.ok(q.y>74&&q.y<126)
  assert.equal(gestureMouthPlacement(fighter,{...original,kind:'victoria'},2,500,40),null)
  const file=new URL('../public/tunkay/gesture-mouth/'+q.key+'.webp',import.meta.url)
  assert.equal(readFileSync(file).toString('ascii',8,12),'WEBP')
 }
})
test('entrance dialogue remains an original gesture for the full English, Spanish and Japanese lines',()=>{
 for(const [key,envelope] of Object.entries(mouthEnvelope))if(/\/(?:intro|vs-[\w-]+)\.mp3$/.test(key)){
  const fighter=key.split('/')[0]
  let switched=false
  for(let i=0;i<envelope.length;i++){
   const time=i/25
   const pose=roundGreetingPose(fighter,1,0,Math.min(1.12*.77,Math.max(.04,time)))
   assert.ok(gestureFrame(fighter,{...pose,facing:1}))
   if(mouthFrame(key,time+.001)>0)switched=true
  }
  assert.ok(switched,key)
 }
})
test('dialogue camera tracks on-stage actor and returns to exact combat view; reduced motion is unchanged',()=>{
 for(const [width,height] of [[432,810],[1280,720]]){
  const camera={},normal={x:600,scale:width<500?1:2.3,anchorY:height*.8}
  const actor={x:530,headToFloor:140,facing:1}
  let shot
  for(let i=0;i<90;i++)shot=frameOpeningDialogue(camera,normal,actor,width,height,1/60,false)
  assert.ok(shot.scale>normal.scale*1.8)
  assert.ok(Math.abs(shot.x-538)<.1)
  assert.ok((shot.anchorY-actor.headToFloor*shot.scale)/height<.33)
  for(let i=0;i<90;i++)shot=frameOpeningDialogue(camera,normal,null,width,height,1/60,false)
  assert.deepEqual(shot,normal)
  assert.deepEqual(frameOpeningDialogue(camera,normal,actor,width,height,1/60,true),normal)
 }
})
test('the game mounts no speech boxes during the entrance',()=>{
 const main=readFileSync(new URL('../public/tunkay/main.mjs',import.meta.url),'utf8')
 const css=readFileSync(new URL('../public/tunkay/arena.css',import.meta.url),'utf8')
 assert.doesNotMatch(main,/createHudSpeaking|syncHudSpeaking|hud-speech-focus/)
 assert.doesNotMatch(css,/hud-speech-focus/)
})

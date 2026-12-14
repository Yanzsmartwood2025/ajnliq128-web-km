import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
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
  assert.ok(cells.every(p=>new URL(p[0].src).pathname.endsWith(fighter+'-'+original.side+'.webp')))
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
test('the greeting follows the regular fight camera, and Aria profile lip registration is local',()=>{
 const scene=readFileSync(new URL('../public/tunkay/scene.mjs',import.meta.url),'utf8')
 assert.match(scene,/const \{scale,anchorY\}=frameFightCamera/)
 assert.doesNotMatch(scene,/frameOpeningDialogue|entrySpeaker/)
 const profile={kind:'entrada',side:'left',row:1,col:3,size:280,sourceCell:280}
 const lips=gestureMouthPlacement('aria',profile,2,0,0)
 assert.equal(lips.x+11,124)
 assert.equal(lips.y+7,66)
})
test('the game mounts no speech boxes during the entrance',()=>{
 const main=readFileSync(new URL('../public/tunkay/main.mjs',import.meta.url),'utf8')
 const css=readFileSync(new URL('../public/tunkay/arena.css',import.meta.url),'utf8')
 assert.doesNotMatch(main,/createHudSpeaking|syncHudSpeaking|hud-speech-focus/)
 assert.doesNotMatch(css,/hud-speech-focus/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {fightCanvasResolution,refineSpritePixels} from '../public/tunkay/fighter-clarity.mjs'

const row=(...pixels)=>new Uint8ClampedArray(pixels.flat())
const read=(rgba,i)=>Array.from(rgba.slice(i*4,i*4+4))

test('a HiDPI phone draws more detail than its CSS bitmap within a fixed budget',()=>{
 assert.deepEqual(fightCanvasResolution(840,420,2.5,true),{width:1134,height:567})
 assert.deepEqual(fightCanvasResolution(840,420,3,true,2),{width:840,height:420})
 assert.deepEqual(fightCanvasResolution(920,540,1,false),{width:920,height:540})
 const ultra=fightCanvasResolution(3840,2160,3,false)
 assert.ok(ultra.width*ultra.height<=2200000)
 assert.equal(fightCanvasResolution(0,0,0,true).width,1)
})

test('all five tone profiles retain the transparency, lift the midtones and preserve silver and skin',()=>{
 for(const fighter of ['aria','black','joziel','lore','nayla']){
  const pixels=row([0,0,0,0],[0,0,0,255],[130,130,130,255],[236,236,236,255],[154,109,94,128])
  refineSpritePixels(pixels,5,1,fighter)
  assert.deepEqual(read(pixels,0),[0,0,0,0])
  assert.deepEqual(read(pixels,1),[0,0,0,255])
  const middle=read(pixels,2),silver=read(pixels,3),skin=read(pixels,4)
  assert.ok(middle[0]>=144&&middle[0]<=160)
  assert.equal(middle[0],middle[1]);assert.equal(silver[0],silver[2])
  assert.ok(silver[0]<250)
  assert.ok(skin[0]-skin[1]>=43&&skin[0]-skin[1]<=48)
  assert.equal(skin[3],128)
 }
})

test('interior sharpening does not outline a transparent silhouette',()=>{
 const values=Array.from({length:9},()=>[85,85,85,255]);values[4]=[115,115,115,255]
 const interior=row(...values);refineSpritePixels(interior,3,3,'aria')
 values[1][3]=0
 const edge=row(...values);refineSpritePixels(edge,3,3,'aria')
 assert.ok(read(interior,4)[0]-read(edge,4)[0]>=7)
 assert.deepEqual(read(edge,1),[85,85,85,0])
})

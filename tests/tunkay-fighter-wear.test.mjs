import test from 'node:test'
import assert from 'node:assert/strict'
import {wearLevel,wearPoseGeometry} from '../public/tunkay/fighter-wear.mjs'
const empty=()=>new Uint8ClampedArray(64*64*4)
function square(p,x,y,w,h,color){
  for(let py=y;py<y+h;py++)for(let px=x;px<x+w;px++)p.set(color,(py*64+px)*4)
}

test('a face is estimated on the visible upright pose, not on clothing or transparent pixels',()=>{
  const p=empty()
  square(p,22,10,15,44,[41,44,52,255])
  square(p,25,13,8,7,[188,142,113,255])
  square(p,35,35,5,5,[187,143,113,255])
  const g=wearPoseGeometry(p)
  assert.ok(g?.face?.y<20)
  assert.ok(g.bodyY>20)
  assert.ok(g.dustY>g.bodyY)
  assert.equal(wearPoseGeometry(empty()),null)
})

test('a grounded horizontal silhouette keeps clothing wear without placing a face mark on the wrong anatomy',()=>{
  const p=empty()
  square(p,7,45,49,10,[190,143,113,255])
  assert.equal(wearPoseGeometry(p).face,null)
  assert.equal(wearLevel(0),0)
  assert.equal(wearLevel(.2),1)
  assert.equal(wearLevel(.58),3)
  assert.equal(wearLevel(100),4)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {wearLevel,wearPoseGeometry,clothingLiquidTrails,clothingRibbon,liquidAdvance,fighterWearOverlay} from '../public/tunkay/fighter-wear.mjs'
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

test('pale stylized faces can carry marks without counting brightly colored eyes as skin',()=>{
  const p=empty()
  square(p,19,9,24,45,[28,28,32,255])
  square(p,22,16,14,10,[168,164,166,255])
  square(p,29,15,10,4,[50,174,250,255])
  const g=wearPoseGeometry(p,true)
  assert.ok(g?.face)
  assert.ok(g.face.y>=19)
})


test('clothing blood uses small tapered streaks instead of a diffuse wash',()=>{
  assert.deepEqual([0,1,2,3,4].map(n=>clothingLiquidTrails(n).length),[0,1,2,2,3])
  assert.ok(clothingLiquidTrails(4).every(t=>t.width<.86&&t.length<4.9))
})


test('surface liquid moves in four bounded steps and narrows to a point, without terminal bulbs',()=>{
  assert.deepEqual([undefined,-2,0,.21,.41,.61,.81,3].map(liquidAdvance),[4,0,0,1,2,3,4,4])
  const t=clothingLiquidTrails(4)[0]
  const start=clothingRibbon(t,0),stop=clothingRibbon(t,4)
  assert.equal(start[0].y,stop[0].y)
  assert.ok(stop.at(-1).y>start.at(-1).y)
  assert.equal(stop.at(-1).halfWidth,0)
  assert.ok(stop.every((p,i)=>i<2||p.halfWidth<stop[i-1].halfWidth))
})

test('body decals respect the sprite alpha, mirror by direction, and share work within a bounded phase',()=>{
  const previous=globalThis.document,p=empty(), made=[]
  square(p,26,8,11,44,[39,40,43,255])
  globalThis.document={createElement(){
    const calls=[],ctx={calls,globalAlpha:1,globalCompositeOperation:'source-over'}
    const c={getContext:()=>ctx,calls}
    ctx.drawImage=(...args)=>calls.push(['drawImage',ctx.globalCompositeOperation,...args])
    ctx.getImageData=()=>({data:p})
    ctx.createLinearGradient=()=>({addColorStop(){}})
    for(const op of ['save','restore','scale','beginPath','moveTo','lineTo','closePath','fill','ellipse','stroke'])
      ctx[op]=(...args)=>calls.push([op,...args])
    made.push(c)
    return c
  }}
  try{
    const img={},render=(phase,dir)=>fighterWearOverlay(img,0,0,192,{body:.62,surfaceFlow:phase},'nayla',dir)
    const right=render(0,1),left=render(0,-1)
    assert.equal(render(.19,1),right,'positions in the same wet phase reuse a canvas')
    assert.notEqual(render(.23,1),right,'the animation advances to the following cache bucket')
    assert.equal(right.width,128)
    assert.equal(right.calls.at(-1)[1],'destination-in')
    assert.equal(right.calls.at(-1)[2],made[0])
    const firstX=c=>c.calls.find(([op])=>op==='moveTo')[1]
    assert.equal(firstX(right)+firstX(left),62)
    assert.ok(right.calls.filter(([op])=>op==='ellipse').every(op=>op[3]<.25&&op[4]<.25))
    assert.equal(render(1,1).calls.filter(([op])=>op==='stroke').length,0,'dry stains have no specular streak')
  }finally{
    if(previous)globalThis.document=previous
    else delete globalThis.document
  }
})

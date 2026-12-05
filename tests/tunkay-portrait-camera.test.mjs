import assert from 'node:assert/strict'
import test from 'node:test'
import { createMatch, deckOffset, FLOOR, WALK_EDGE, WORLD_WIDTH } from '../public/tunkay/combat.mjs'
import { fighterStandingHeight } from '../public/tunkay/fighter-scale.mjs'
import { cueCameraImpact, frameFightCamera, makeCamera } from '../public/tunkay/fight-camera.mjs'

const dt=1/60
const frame=(camera, match, [width,height])=>frameFightCamera(camera,match,width,height,dt)
const settle=(camera,match,size)=>{
  let view
  for(let i=0;i<180;i++)view=frame(camera,match,size)
  return view
}
function fit(camera,match,[width,height],{scale,anchorY}){
  for(const [index,p] of match.players.entries()){
    const x=width/2 + (p.x-camera.x)*scale
    const feet=anchorY + (p.y-FLOOR+(match.flatArena?0:deckOffset(p.x)))*scale
    const head=feet - fighterStandingHeight(match.fighters[index])*scale
    assert.ok(x-96*scale>=-.001&&x+96*scale<=width+.001,'96 world units remain visible on both sides')
    assert.ok(head>=height*.14-.001)
    assert.ok(feet<=height*.86+.001)
  }
}

test('portrait occupies more screen at near/mid range while retaining the original hard framing, both sides',()=>{
  for(const size of [[360,640],[390,844]]){
    for(const swap of [false,true]){
      for(const [left,right,improvement] of [[568,632,1.1],[490,710,1.06],[WALK_EDGE,WORLD_WIDTH-WALK_EDGE,1.02]]){
        const match=createMatch(60,'bridge')
        match.fighters=swap?['lore','aria']:['aria','lore']
        const coords=swap?[right,left]:[left,right]
        match.players.forEach((p,i)=>{p.x=coords[i];p.facing=swap?2*i-1:1-2*i})
        const cam=makeCamera(), view=settle(cam,match,size)
        const legacyScale=size[0]/(right-left+192+36)
        assert.ok(view.scale>legacyScale*improvement)
        fit(cam,match,size,view)
      }
    }
  }
})

test('portrait stays fixed through stationary impacts and tiny symmetric foot shifts, and protects airborne fighters through fast retreat',()=>{
  const size=[360,640]
  const match=createMatch(60,'cloud')
  match.fighters=['aria','nayla']
  const [a,b]=match.players
  const cam=makeCamera()
  a.x=568;b.x=632
  const resting=settle(cam,match,size).scale
  for(let i=0;i<90;i++){
    const d=Math.sin(i)*.25
    a.x=568-d;b.x=632+d
    cueCameraImpact(cam,1)
    const view=frame(cam,match,size)
    assert.equal(view.scale,resting)
    fit(cam,match,size,view)
  }
  let previous=resting
  for(let i=0;i<145;i++){
    a.x=Math.max(WALK_EDGE,568-i*5)
    b.x=Math.min(WORLD_WIDTH-WALK_EDGE,632+i*5)
    a.y=FLOOR-Math.max(0,1-Math.abs(i-38)/38)*195
    const view=frame(cam,match,size)
    assert.ok(Math.abs(view.scale-previous)/previous<.05)
    fit(cam,match,size,view)
    previous=view.scale
  }
})

test('landscape close framing still uses the original impact zoom',()=>{
  const match=createMatch(60,'studio')
  match.fighters=["joziel","black"]
  match.players[0].x=560
  match.players[1].x=640
  const cam=makeCamera(),size=[1280,720]
  const baseline=frame(cam,match,size).scale
  assert.equal(baseline,720/285)
  cueCameraImpact(cam,1)
  assert.ok(frame(cam,match,size).scale>baseline)
})

test('portrait uses Joziel’s compact authored envelope and keeps Aria’s notably wide fall inside the image',()=>{
  const size=[390,844]
  for(const flip of [false,true]){
    const match=createMatch(60,'studio')
    match.fighters=['joziel','aria']
    const [body,wide]=match.players
    body.x=flip?710:490
    wide.x=flip?490:710
    wide.facing=flip?1:-1
    const cam=makeCamera()
    const resting=settle(cam,match,size)
    assert.ok(resting.scale > size[0]/(220+228)*1.09)
    wide.state='front-fall'
    const {scale}=frame(cam,match,size)
    const x=size[0]/2+(wide.x-cam.x)*scale
    assert.ok(x-126*scale>=-.001&&x+126*scale<=size[0]+.001)
  }
})

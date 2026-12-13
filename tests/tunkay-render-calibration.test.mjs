import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {DIRECTIONAL_TRACKS,directionalTrack,selectDirectionalTrack} from '../public/tunkay/fighter-tracks.mjs'
import {APPROVED_AERIAL_FIT,approvedAerialPlacement,approvedJumpCell,approvedRecoveryCell} from '../public/tunkay/aerial-approved.mjs'
import {fighterStandingHeight} from '../public/tunkay/fighter-scale.mjs'
import {gaitFrame} from '../public/tunkay/gait-visual.mjs'
import {webpDimensions} from '../scripts/check-tunkay-geometry.mjs'

const equalWithin=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`)
test('all eight approved atlases preserve one scale and both authored source anchors',()=>{
  for(const [id,{cell,standingPixels}] of Object.entries(APPROVED_AERIAL_FIT)){
    const [groundRow,airRow]=id==='lore'?[366,321]:[302,268]
    for(const kind of ['jump','recovery']){
      const image=new URL(`../public/tunkay/aerial-approved/${id}-${kind}.webp`,import.meta.url)
      assert.deepEqual(webpDimensions(readFileSync(image)),[8*cell,2*cell])
      for(const side of [-1,1])for(let col=0;col<8;col++){
        const p=approvedAerialPlacement(id,col,side,600,467,kind)
        const air=kind==='jump'?col>=1&&col<=5:col<=4
        const sourceRow=air?airRow:groundRow
        assert.equal(p.sx,col*cell)
        assert.equal(p.sy,side<0?cell:0)
        equalWithin(p.size/cell*standingPixels,fighterStandingHeight(id))
        equalWithin(p.anchor,sourceRow*fighterStandingHeight(id)/standingPixels)
        equalWithin(p.y+p.anchor,467)
        equalWithin(p.x+p.size/2,600)
      }
    }
  }
  assert.equal(approvedAerialPlacement('beat',3,1,600,467),null)
  assert.equal(approvedAerialPlacement('aria',8,1,600,467),null)
})
test('short hop and airborne attacks do not borrow a landing pose before contact',()=>{
  for(const state of ['short-hop','melee-air-kick','melee-air-punch','back-air']){
    assert.equal(approvedJumpCell({state,frame:.045,vy:50},true),null)
  }
  assert.equal(approvedJumpCell({state:'landing',frame:.033,vy:0},true),null)
  assert.equal(approvedJumpCell({state:'landing',frame:.033,vy:0},false),6)
  assert.equal(approvedRecoveryCell({airRecovery:{age:.175}},true),6)
  assert.equal(approvedRecoveryCell({airRecovery:{age:.175}},false),4)
})
test('authored KO/grounded/victory art has explicit priority and unknown visual states remain safe',()=>{
  const choices={grounded:{stem:'ko',cell:3},backKO:{stem:'ko-supine',cell:0},victory:{stem:'victory',cell:2},hook:{stem:'uppercut',cell:1},reaction:{stem:'hurt',cell:2},aerial:{stem:'jump-full',cell:5}}
  const expected=Object.values(choices)
  const keys=Object.keys(choices)
  for(let i=0;i<keys.length;i++){
    const available=Object.fromEntries(Object.entries(choices).slice(i))
    assert.deepEqual(selectDirectionalTrack('joziel','idle',available),{stem:expected[i].stem,frames:[expected[i].cell],...(i===5?{}:{once:true})})
  }
  assert.equal(selectDirectionalTrack('aria','future-unknown').stem,'idle')
  assert.equal(selectDirectionalTrack('joziel','future-unknown').stem,'idle-gesture')
  assert.equal(directionalTrack('black','run'),directionalTrack('joziel','run'))
  for(const id of ['aria','joziel'])for(const track of Object.values(DIRECTIONAL_TRACKS[id])){
    assert.ok(track.stem&&track.frames.length)
    assert.ok(track.frames.every(cell=>Number.isInteger(cell)&&cell>=0))
  }
})
test('both neutral fallbacks exist; distance-based gait holds when stopped at the border',()=>{
  for(const id of ['aria','joziel'])for(const side of ['left','right']){
    const {stem}=directionalTrack(id,'future-unknown')
    assert.ok(existsSync(new URL(`../public/tunkay/sprites/${id}-${stem}-${side}.webp`,import.meta.url)))
  }
  for(const id of Object.keys(APPROVED_AERIAL_FIT))for(const state of ['walk','backstep','run']){
    assert.equal(gaitFrame({state,gaitDistance:21,frame:0},id,4),gaitFrame({state,gaitDistance:21,frame:99},id,4))
    assert.notEqual(gaitFrame({state,gaitDistance:0,frame:1},id,4),gaitFrame({state,gaitDistance:30,frame:1},id,4))
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {fighterStandingHeight} from '../public/tunkay/fighter-scale.mjs'
import {
  NAYLA_STICK_ART_LENGTH, NAYLA_STICK_WORLD_LENGTH, grippingStickCenter, naylaFlourishPose,
} from '../public/tunkay/nayla-baquetas.mjs'
import {naylaDrumSticks} from '../public/tunkay/limb-light.mjs'
import {naylaThrowHand} from '../public/tunkay/nayla-throw.mjs'
import {drawNaylaShot} from '../public/tunkay/nayla-fighter.mjs'

const gripOf=({x,y,angle},length)=>({x:x-Math.cos(angle)*.23*length,y:y-Math.sin(angle)*.23*length})
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,`${actual} != ${expected}`)

test('baquetas are full-size relative to Nayla on the art and in the arena',()=>{
  near(NAYLA_STICK_ART_LENGTH/166,41/178)
  near(NAYLA_STICK_WORLD_LENGTH/fighterStandingHeight('nayla'),41/178)
  for(const left of [false,true]){
    const [first]=naylaDrumSticks(0,left)
    near(first.length,NAYLA_STICK_ART_LENGTH)
    const hand=gripOf(first,first.length)
    near(hand.x,left?79:111)
    near(hand.y,left?61:65)
  }
})

test('greeting uses separately measured grip and catch cells',()=>{
  for(const left of [false,true]){
    let p=naylaFlourishPose(315,left,1),hand=gripOf(p,NAYLA_STICK_ART_LENGTH)
    assert.ok(p.held)
    near(hand.x,left?74:120)
    near(hand.y,left?57:56)
    p=naylaFlourishPose(585,left,2)
    assert.equal(p.held,false)
    assert.ok(p.y<30)
    p=naylaFlourishPose(785,left,3); hand=gripOf(p,NAYLA_STICK_ART_LENGTH)
    assert.ok(p.held)
    near(hand.x,left?42:144)
    near(hand.y,62)
  }
})

function canvasTrace(){
  const moves=[]
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>{
    moves.push([k,...args])
    if(k==='createLinearGradient')return {addColorStop(){}}
  })})
  return {moves,ctx}
}

test('drawn release grips the exact throw hand both ways and centers at rest',()=>{
  for(const direction of [1,-1]){
    const {moves,ctx}=canvasTrace()
    const x=320, y=300
    const hand=naylaThrowHand({x,facing:direction},395)
    drawNaylaShot(ctx,{age:0,direction,x,y,releaseX:hand.x-x,releaseY:hand.y-y})
    const release=moves.find(([m])=>m==='translate')
    const expected=grippingStickCenter(hand.x,hand.y,direction<0?Math.PI:0,NAYLA_STICK_WORLD_LENGTH)
    near(release[1],expected.x)
    near(release[2],expected.y)
    moves.length=0
    drawNaylaShot(ctx,{age:.4,direction,x,y,drop:{rest:.1}})
    assert.deepEqual(moves.find(([m])=>m==='translate'),['translate',x,y])
  }
})

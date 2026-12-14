import test from 'node:test'
import assert from 'node:assert/strict'
import {approvedJumpCell,approvedAerialPlacement} from '../public/tunkay/aerial-approved.mjs'
import {airImpactKey} from '../public/tunkay/jump-motion.mjs'
import {hasJozielMotionMatte} from '../public/tunkay/fall-matte.mjs'
test('Joziel uses four authored jump stages without selecting a grounded anchor in flight',()=>{
 const v=[-400,-215,15,290], map=velocity=>approvedJumpCell({state:'jump',vy:velocity},true,'joziel')
 assert.deepEqual(v.map(map),[1,2,3,5])
 for(const side of [-1,1]){
  const anchors=v.map(map).map(c=>approvedAerialPlacement('joziel',c,side,500,300))
  assert(anchors.every(x=>x.anchor===anchors[0].anchor&&x.size===anchors[0].size&&x.row===(side<0?1:0)))
 }
 assert.deepEqual(v.map(vy=>approvedJumpCell({state:'jump',vy},true,'aria')),[1,2,2,5])
 const double=(frame,vy)=>approvedJumpCell({state:'double-jump',frame,vy},true,'joziel')
 assert.deepEqual([[0,-515],[.12,-300],[.2,-180],[.35,-38],[.6,230]].map(args=>double(...args)),[2,3,4,2,5])
})
test('existing damage recoil stays while sustained airborne reaction responds to actual direction',()=>{
 for(const side of [-1,1]){
  const cell=(frame,vy)=>airImpactKey({state:'air-hit',frame,vy,facing:side},'joziel',true,true).frame
  assert.deepEqual([[.024,60],[.102,0],[.22,-150],[.22,0],[.22,145]].map(args=>cell(...args)),[1,2,1,2,3])
  assert.deepEqual([.35,.5,.68,.83].map(x=>cell(x,0)),[2,3,2,3])
 }
})
test('air matte correction scope keeps all non-target palettes and costumes on the original route',()=>{
 for(const side of ['left','right'])for(const stem of ['airhit','airkick','airpunch','double-jump','uppercut']){
  const url='https://arena.invalid/tunkay/sprites/joziel-'+stem+'-'+side+'.webp'
  assert(hasJozielMotionMatte('joziel',url,0))
  for(const h of ['aria','black','lore','nayla'])assert(!hasJozielMotionMatte(h,url,0))
 }
 assert(hasJozielMotionMatte('joziel','https://arena.invalid/tunkay/aerial-approved/joziel-jump.webp?v=1',14))
 assert(!hasJozielMotionMatte('joziel','https://arena.invalid/tunkay/sprites/joziel-idle-gesture-right.webp',0))
})

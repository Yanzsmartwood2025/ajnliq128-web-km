import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {approvedJumpCell,approvedRecoveryCell} from '../public/tunkay/aerial-approved.mjs'
import {webpDimensions} from '../scripts/check-tunkay-geometry.mjs'
test('all four installed atlases keep independent rows and eight poses',()=>{
 for(const id of ['aria','joziel','nayla','lore'])for(const kind of ['jump','recovery']){
   const cell=id==='lore'?384:320
   assert.deepEqual(webpDimensions(readFileSync(new URL('../public/tunkay/aerial-approved/'+id+'-'+kind+'.webp',import.meta.url))),[8*cell,2*cell])
 }
})
test('the inversion belongs to the second jump and contact is anchored after reaching the floor',()=>{
 assert.equal(approvedJumpCell({state:'jump',vy:-400},true),1)
 assert.equal(approvedJumpCell({state:'jump',vy:0},true),2)
 assert.equal(approvedJumpCell({state:'jump',vy:260},true),5)
 assert.equal(approvedJumpCell({state:'double-jump',frame:.24},true),4)
 assert.equal(approvedJumpCell({state:'landing',frame:.03},true),null)
 assert.equal(approvedJumpCell({state:'landing',frame:.03},false),6)
 assert.equal(approvedRecoveryCell({airRecovery:{age:.16}},false),4)
 assert.equal(approvedRecoveryCell({airRecovery:{age:.16}},true),6)
 assert.equal(approvedRecoveryCell({},true),7)
})

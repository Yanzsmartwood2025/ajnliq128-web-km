import test from 'node:test'
import assert from 'node:assert/strict'
import {approvedAerialPlacement, approvedRecoveryCell, approvedJumpCell, APPROVED_AERIAL_FIT} from '../public/tunkay/aerial-approved.mjs'
import {fighterHeightCm,fighterStandingHeight,fighterSpriteScale} from '../public/tunkay/fighter-scale.mjs'
import {directionalTrack} from '../public/tunkay/fighter-tracks.mjs'
const sizes={aria:175,joziel:150,nayla:178,lore:170,black:150,beat:190}
for(const [id,cm] of Object.entries(sizes)){
 test(id+' conserva la estatura registrada',()=>assert.equal(fighterHeightCm(id),cm))
 if(!APPROVED_AERIAL_FIT[id])continue
 test(id+' no se agranda al saltar, girar o recuperarse',()=>{
  const {cell,standingPixels,sole,airSole}=APPROVED_AERIAL_FIT[id]
  for(const kind of ['jump','recovery'])for(const side of [1,-1])for(let i=0;i<8;i++){
   const p=approvedAerialPlacement(id,i,side,250,500,kind)
   const sourceLine=(kind==='jump'?i>=1&&i<=5:i<5)?airSole:sole
   const fit=fighterStandingHeight(id)/standingPixels
   assert.equal(p.size,cell*fit)
   assert.equal(p.x,250-p.size/2)
   assert.equal(p.y,500-sourceLine*fit)
   assert.equal(p.sy,side<0?cell:0)
   const q=approvedAerialPlacement(id,i,side,250,399,kind)
   assert.ok(Math.abs(q.y-p.y+101)<1e-8,'La elevación solo mueve el ancla')
  }
 })
}
test('la recuperación no anticipa el dibujo de aterrizaje',()=>{
 for(let k=0;k<50;k++)assert.ok(approvedRecoveryCell({airRecovery:{age:k/100}},false)<=4)
 assert.equal(approvedRecoveryCell({},false),4)
 assert.equal(approvedRecoveryCell({airRecovery:{age:.18}},true),6)
 assert.equal(approvedRecoveryCell({},true),7)
})
test('los fotogramas de salto se mantienen en su grupo de anclaje',()=>{
 assert.equal(approvedJumpCell({state:'jump-prep'},false),0)
 for(const vy of [-380,0,150])assert.ok([1,2,5].includes(approvedJumpCell({state:'jump',vy},true)))
 for(const frame of [0,.07,.24,.40])assert.ok([2,3,4,5].includes(approvedJumpCell({state:'double-jump',frame},true)))
 assert.equal(approvedJumpCell({state:'landing',frame:.04},false),6)
 assert.equal(approvedJumpCell({state:'landing',frame:.12},false),7)
})
test('Aria usa cuatro fotogramas de slide y un único factor para ambas direcciones',()=>{
 const track=directionalTrack('aria','slide')
 assert.equal(track.stem,'slide')
 assert.deepEqual(track.frames,[0,1,2,3])
 const left=fighterSpriteScale('aria','slide','left')
 const right=fighterSpriteScale('aria','slide','right')
 assert.deepEqual(left,right)
 const idle=fighterSpriteScale('aria','idle')
 assert.ok(Math.abs(right.y/idle.y-.90)<1e-8)
 assert.ok(Math.abs(right.x/right.y-idle.x/idle.y)<1e-8)
 assert.equal(right.soleRow,191)
})

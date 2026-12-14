import {fighterStandingHeight} from './fighter-scale.mjs?v=flama-20261212-r2'
import {jumpFacing} from './jump-motion.mjs?v=fuego-duelo-completo-1'
const standardFit=Object.freeze({cell:320,standingPixels:250,sole:302,airSole:268})
export const APPROVED_AERIAL_FIT=Object.freeze({
 aria:standardFit, joziel:standardFit, nayla:standardFit,
 lore:Object.freeze({cell:384,standingPixels:302,sole:366,airSole:321})
})
const known=id=>Object.hasOwn(APPROVED_AERIAL_FIT,id), bank=new Map()

// Return a repeatable source rectangle and floor anchor. Move phases choose
// a frame, not a new body size. The two facings select authored rows.
export function approvedAerialPlacement(id,col,side,centerX,feetY,kind='jump'){
 if(!known(id)||!Number.isInteger(col)||col<0||col>7)return null
 const {cell,standingPixels,sole,airSole}=APPROVED_AERIAL_FIT[id]
 // Two measured guides per source sheet; never resize a cell to its silhouette.
 const sourceAnchor=(kind==='jump'?col>=1&&col<=5:col<=4)?airSole:sole
 const row=side<0?1:0,fit=fighterStandingHeight(id)/standingPixels
 const size=cell*fit,anchor=sourceAnchor*fit
 return {cell,row,sx:col*cell,sy:row*cell,x:centerX-size/2,y:feetY-anchor,size,anchor}
}
function asset(id,kind){
 const key=id+'-'+kind
 if(!bank.has(key)){const i=new Image();i.src=new URL('./aerial-approved/'+key+'.webp?v=1',import.meta.url).href;bank.set(key,i)}
 return bank.get(key)
}
export function warmApprovedAerial(fighters=[]){for(const id of new Set(fighters))if(known(id)){asset(id,'jump');asset(id,'recovery')}}
export function approvedJumpCell(p,offFloor,fighter){
 const t=p.frame
 if(p.state==='jump-prep')return 0
 if(p.state==='jump'&&!p.groundFlipDirection){
  if(fighter==='joziel')return p.vy< -272?1:p.vy< -65?2:p.vy<124?3:5
  return p.vy< -255?1:p.vy<95?2:5
 }
 if(p.state==='double-jump'){
  // The painted inversion still plays only once. Reopen with the authored
  // leg-extension cel at the apex rather than hold cel 5 all the way down.
  if(fighter==='joziel'&&t>=.34)return p.vy<135?2:5
  return t<.05?2:t<.17?3:t<.34?4:5
 }
 if(p.state==='landing'&&!offFloor)return t<.078?6:7
 return null
}
export function approvedRecoveryCell(p,grounded){
 const age=p.airRecovery?.age
 if(age==null)return grounded?7:4
 if(grounded)return age<.198?6:7
 return age<.025?0:age<.059?1:age<.103?2:age<.145?3:4
}
export function drawApprovedAerial(ctx,p,id,feet,floor,tone,kind,filteredFrame,wearFrame,wear){
 if(!known(id)||p.hp<=0||p.finalKO||p.powerTumble)return false
 const grounded=feet>=floor-.5
 const col=kind==='recovery'?approvedRecoveryCell(p,grounded):approvedJumpCell(p,!grounded,id)
 if(col===null)return false
 const side=kind==='recovery'?p.facing:jumpFacing(p)
 const {cell,row,sx,sy,x,y,size}=approvedAerialPlacement(id,col,side,p.x,feet,kind)
 const art=asset(id,kind)
 if(!art.complete||art.naturalWidth!==8*cell||art.naturalHeight!==2*cell)return false
 const tint=filteredFrame?.(art,col+8*row,sx,sy,tone,cell,id)
 ctx.drawImage(tint??art,tint?0:sx,tint?0:sy,cell,cell,x,y,size,size)
 const marks=wearFrame?.(art,sx,sy,cell,wear,id,side,false)
 if(marks)ctx.drawImage(marks,x,y,size,size)
 if(ctx.canvas?.dataset)ctx.canvas.dataset.approvedAerial=id+':'+kind+':'+col+':'+row
 return true
}

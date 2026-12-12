import {fighterStandingHeight} from './fighter-scale.mjs?v=flama-20261212-r2'
import {jumpFacing,JUMP_PREP_TIME} from './jump-motion.mjs?v=flama-20261212-r2'
const known=new Set(['aria','joziel','nayla','lore']), bank=new Map()
function asset(id,kind){
 const key=id+'-'+kind
 if(!bank.has(key)){const i=new Image();i.src=new URL('./aerial-approved/'+key+'.webp?v=1',import.meta.url).href;bank.set(key,i)}
 return bank.get(key)
}
export function warmApprovedAerial(fighters=[]){for(const id of new Set(fighters))if(known.has(id)){asset(id,'jump');asset(id,'recovery')}}
export function approvedJumpCell(p,offFloor){
 const t=p.frame
 if(p.state==='jump-prep')return 0
 if(p.state==='jump'&&!p.groundFlipDirection)return p.vy< -255?1:p.vy<95?2:5
 if(p.state==='double-jump')return t<.05?2:t<.17?3:t<.34?4:5
 if(p.state==='landing'&&!offFloor)return t<.078?6:7
 return null
}
export function approvedRecoveryCell(p,grounded){
 const age=p.airRecovery?.age
 if(age==null)return grounded?7:5
 if(grounded)return age<.198?6:7
 return age<.025?0:age<.059?1:age<.103?2:age<.145?3:age<.189?4:5
}
export function drawApprovedAerial(ctx,p,id,feet,floor,tone,kind,filteredFrame,wearFrame,wear){
 if(!known.has(id)||p.hp<=0||p.finalKO||p.powerTumble)return false
 const grounded=feet>=floor-.5
 const col=kind==='recovery'?approvedRecoveryCell(p,grounded):approvedJumpCell(p,!grounded)
 if(col===null)return false
 const art=asset(id,kind),cell=id==='lore'?384:320
 if(!art.complete||art.naturalWidth!==8*cell||art.naturalHeight!==2*cell)return false
 const side=kind==='recovery'?p.facing:jumpFacing(p)
 const row=side<0?1:0, sx=col*cell,sy=row*cell
 const fit=fighterStandingHeight(id)/(id==='lore'?302:250)
 const sole=id==='lore'?368:304
 const x=p.x-cell*fit/2,y=feet-sole*fit
 const tint=filteredFrame?.(art,col+8*row,sx,sy,tone,cell,id)
 ctx.drawImage(tint??art,tint?0:sx,tint?0:sy,cell,cell,x,y,cell*fit,cell*fit)
 const marks=wearFrame?.(art,sx,sy,cell,wear,id,side,false)
 if(marks)ctx.drawImage(marks,x,y,cell*fit,cell*fit)
 if(ctx.canvas?.dataset)ctx.canvas.dataset.approvedAerial=id+':'+kind+':'+col+':'+row
 return true
}

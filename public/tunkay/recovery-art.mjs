import {drawApprovedAerial} from './aerial-approved.mjs?v=fuego-escala-fija-2'
import {AIR_RECOVERY_FIGHTERS,recoveryFrame} from './air-recovery.mjs'
import {SPRITE_CELL,fighterSpriteScale,fighterStandingHeight} from './fighter-scale.mjs?v=flama-20261212-r2'

// Per-frame hip registration measured in source cells; no size changes or row mirroring.
const pivot={
  aria:[[[.54,.65],[.46,.84],[.60,.76],[.54,.61],[.50,.60]],[[.46,.65],[.54,.84],[.40,.76],[.46,.61],[.50,.60]]],
  joziel:[[[.51,.75],[.43,.63],[.48,.43],[.44,.65],[.50,.61]],[[.49,.75],[.57,.63],[.52,.43],[.56,.65],[.50,.61]]],
  nayla:[[[.36,.49],[.46,.48],[.57,.67],[.46,.50],[.50,.52]],[[.64,.49],[.54,.48],[.43,.67],[.54,.50],[.50,.52]]],
  lore:[[[.54,.55],[.49,.53],[.47,.42],[.53,.55],[.50,.56]],[[.46,.55],[.51,.53],[.53,.42],[.47,.55],[.50,.56]]]
}
const assets=new Map()
function art(id){
  if(!assets.has(id)){
    const sprite=new Image(),effect=new Image()
    sprite.src='./recovery-art/'+id+'.webp'
    effect.src='./recovery-art/'+id+'-fx.webp'
    assets.set(id,{sprite,effect})
  }
  return assets.get(id)
}
export function warmRecoveryArt(fighters){
  for(const id of new Set(fighters))if(AIR_RECOVERY_FIGHTERS.includes(id))art(id)
}
export function drawRecovery(ctx,p,id,feet,floor,{costume=0,wear=null,costumeFrame,wearFrame,reducedMotion=false}={}){
  if(!pivot[id]||!(p.airRecovery||p.state==='air-recovery-guard'))return false
  const {sprite,effect}=art(id)
  if(!sprite.complete||!sprite.naturalWidth)return false
  const age=p.airRecovery?.age,frame=age==null?4:recoveryFrame(age)
  const side=p.facing<0?1:0,cell=sprite.naturalHeight/2
  const sx=frame*cell,sy=side*cell
  const {x,y}=fighterSpriteScale(id,'recovery',side===1?'left':'right')
  const w=SPRITE_CELL*x,h=SPRITE_CELL*y
  const [px,py]=pivot[id][side][frame],hip=feet-fighterStandingHeight(id)*.51
  const x0=p.x-w*px,y0=id==='joziel'&&feet>=floor-.5&&frame===4?feet-y*191:hip-h*py
  ctx.save()
  ctx.fillStyle='rgba(0,0,0,.32)'
  ctx.beginPath();ctx.ellipse(p.x,floor,24,5,0,0,Math.PI*2);ctx.fill()
  if(age!=null&&effect.complete&&effect.naturalWidth){
    const size=84+age*175
    ctx.globalAlpha=(reducedMotion?.46:.72)*(1-Math.max(0,(age-.09)/.16))
    ctx.drawImage(effect,p.x-size/2,hip-size*.30,size,size*.68)
    ctx.globalAlpha=1
  }
  if(drawApprovedAerial(ctx,p,id,feet,floor,costume,'recovery',costumeFrame,wearFrame,wear)){ctx.restore();return true}
  const tile=costumeFrame?.(sprite,frame+5*side,sx,sy,costume,cell,id)
  ctx.drawImage(tile??sprite,tile?0:sx,tile?0:sy,cell,cell,x0,y0,w,h)
  const marks=wearFrame?.(sprite,sx,sy,cell,wear,id,p.facing,false)
  if(marks)ctx.drawImage(marks,x0,y0,w,h)
  ctx.restore()
  return true
}

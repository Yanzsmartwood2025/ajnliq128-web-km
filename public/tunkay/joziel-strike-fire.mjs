import {HOOK_FISTS,JOZIEL_HOOK_ATLAS,JOZIEL_HOOK_TAKEOFF} from './joziel-rising-hook.mjs?v=3'
import {fighterSpriteScale} from './fighter-scale.mjs'
import {drawPlasmaOrb,drawPlasmaImpact} from './blue-plasma.mjs?v=2'

// Landmarks in the existing 192px tiles. Separate atlases preserve tattoo,
// handedness and the fist/boot silhouettes instead of drawing a new limb.
const MARKS={
  uppercut:{
    right:[[114,114],[112,106],[123,85],[120,140]],
    left:[[97,132],[63,79],[68,44],[76,116]],
  },
  'heavy-kick':{
    right:[[121,157],[176,93],[120,155]],
    left:[[60,157],[23,92],[59,156]],
  }
}
const sat=x=>Math.min(1,Math.max(0,x))
export function blueStrikePoint(fighter,feet,move,cell,stem=move){
  const side=fighter.facing<0?'left':'right'
  const points=stem===JOZIEL_HOOK_ATLAS?HOOK_FISTS[side]:MARKS[move]?.[side]
  const point=points?.[cell]
  if(!point)return null
  const scale=fighterSpriteScale('joziel',stem)
  return {x:fighter.x+(point[0]-96)*scale.x,y:feet+(point[1]-scale.soleRow)*scale.y}
}
export function drawBlueStrikeFire(ctx,fighter,feet,move,cell,reduced,stem){
  const authored=stem===JOZIEL_HOOK_ATLAS
  const p=blueStrikePoint(fighter,feet,move,cell,stem)
  if(!p)return
  const hook=move==='uppercut',hitCell=hook?2:1
  const alpha=authored
    ? cell===0?0:cell===1?.42:cell===2?.97:sat((.535-fighter.frame)/.14)
    : sat((fighter.frame-.035)/.11)*(cell===hitCell?1:cell>hitCell?.19:.66)
  if(alpha<.02)return
  const n=hook?(cell===hitCell?1.02:.73):.94
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(fighter.facing,1)
  ctx.globalCompositeOperation='screen'
  ctx.scale(n,n)
  const isHit=cell===hitCell
  if(authored&&cell>=2){
    const sweep=sat((fighter.frame-JOZIEL_HOOK_TAKEOFF)/.16)
    const trail=ctx.createLinearGradient(-24,44+sweep*37,0,0)
    trail.addColorStop(0,'rgba(20,83,255,0)')
    trail.addColorStop(.54,'rgba(60,123,255,.42)')
    trail.addColorStop(1,'rgba(148,225,255,.87)')
    const arc=()=>{
      ctx.beginPath()
      ctx.moveTo(-24,43+sweep*33)
      ctx.bezierCurveTo(27,30+sweep*18,39,2+sweep*15,0,0)
    }
    ctx.lineCap='round'
    ctx.strokeStyle=trail
    ctx.globalAlpha=alpha*(reduced?.30:.52)
    ctx.lineWidth=17
    arc();ctx.stroke()
    ctx.globalAlpha=alpha*(reduced?.48:.87)
    ctx.lineWidth=6
    arc();ctx.stroke()
    ctx.globalAlpha=1
  }
  drawPlasmaOrb(ctx,{x:8,y:0,t:.48+fighter.frame,angle:hook?-1.35:-.1,index:hook?12:8,core:hook},alpha*(reduced?.74:.98),reduced)
  if(isHit&&!reduced&&!authored){
    ctx.globalAlpha=.45;ctx.strokeStyle='#4a96ff';ctx.lineWidth=2.5
    ctx.beginPath()
    if(hook){ctx.moveTo(-25,44);ctx.bezierCurveTo(3,36,19,5,8,-21)}
    else{ctx.moveTo(-33,19);ctx.quadraticCurveTo(-9,14,16,-10)}
    ctx.stroke()
  }
  ctx.restore()
}
export function drawBlueStrikeImpact(ctx,contact,age,reduced){
  drawPlasmaImpact(ctx,contact,{age,index:contact.move==='uppercut'?12:8},reduced)
}

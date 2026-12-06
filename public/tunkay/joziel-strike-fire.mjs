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
export function blueStrikePoint(fighter,feet,move,cell){
  const points=MARKS[move]?.[fighter.facing<0?'left':'right']
  const point=points?.[cell]
  if(!point)return null
  const scale=fighterSpriteScale('joziel',move)
  return {x:fighter.x+(point[0]-96)*scale.x,y:feet+(point[1]-scale.soleRow)*scale.y}
}
export function drawBlueStrikeFire(ctx,fighter,feet,move,cell,reduced){
  const p=blueStrikePoint(fighter,feet,move,cell)
  if(!p)return
  const hook=move==='uppercut',hitCell=hook?2:1
  const alpha=sat((fighter.frame-.035)/.11)*(cell===hitCell?1:cell>hitCell?.19:.66)
  if(alpha<.02)return
  const n=hook?(cell===hitCell?1.02:.73):.94
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(fighter.facing,1)
  ctx.globalCompositeOperation='screen'
  ctx.scale(n,n)
  const isHit=cell===hitCell
  drawPlasmaOrb(ctx,{x:8,y:0,t:.48+fighter.frame,angle:hook?-1.35:-.1,index:hook?12:8,core:hook},alpha*(reduced?.74:.98),reduced)
  if(isHit&&!reduced){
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

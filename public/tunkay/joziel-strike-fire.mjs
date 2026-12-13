import {HOOK_FISTS,JOZIEL_HOOK_ATLAS} from './joziel-rising-hook.mjs?v=3'
import {fighterSpriteScale} from './fighter-scale.mjs?v=flama-20261212-r2'
import {drawPlasmaOrb,drawPlasmaImpact} from './blue-plasma.mjs?v=2'

// Landmarks in the existing 192px tiles. Separate atlases preserve tattoo,
// handedness and the fist/boot silhouettes instead of drawing a new limb.
const MARKS={
  jab:{right:[[103,126],[167,98],[101,125]],left:[[91,126],[19,100],[93,126]]},
  uppercut:{
    right:[[114,114],[112,106],[123,85],[120,140]],
    left:[[97,132],[63,79],[68,44],[76,116]],
  },
  'heavy-punch':{
    right:[[78,126],[164,93],[86,117]],
    left:[[98,130],[25,98],[92,126]],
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
// The new sprites have distinct fist and elbow landmarks on each side.
const HOOK_ELBOWS={
  left:[[94,158],[90,134],[89,119],[87,104]],
  right:[[90,154],[101,133],[101,114],[108,105]],
}
const authoredFlame=(cell,time)=>cell===0?0:cell===1?.48:cell===2?1:sat((.535-time)/.145)
const pointBetween=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
export function hookFlameSpine(fighter,feet,cell){
  const fist=blueStrikePoint(fighter,feet,'uppercut',cell,JOZIEL_HOOK_ATLAS)
  const side=fighter.facing<0?'left':'right'
  const joint=HOOK_ELBOWS[side][cell]
  if(!fist||!joint||cell<1)return null
  const scale=fighterSpriteScale('joziel',JOZIEL_HOOK_ATLAS),d=fighter.facing
  const elbow={x:fighter.x+(joint[0]-96)*scale.x,y:feet+(joint[1]-scale.soleRow)*scale.y}
  const tailY=feet-(cell===1?16:7)
  const behind={x:fighter.x-d*(cell===1?21:33),y:elbow.y+(tailY-elbow.y)*.68}
  const tip={x:fighter.x-d*(cell===1?35:48),y:tailY}
  return {fist,elbow,behind,tip}
}

function plasmaSegment(ctx,from,to,elapsed,index,width,length,power,reduced){
  const deltaX=from.x-to.x,deltaY=from.y-to.y
  ctx.save()
  ctx.translate(from.x,from.y)
  ctx.rotate(Math.atan2(deltaY,deltaX))
  ctx.scale(length,width)
  drawPlasmaOrb(ctx,{x:3,y:0,t:.49+elapsed+.035*index,angle:0,index,core:false},power,reduced)
  ctx.restore()
}

export function drawHookFlameWake(ctx,fighter,feet,cell,reduced,flameScale=1){
  const spine=hookFlameSpine(fighter,feet,cell)
  const power=authoredFlame(cell,fighter.frame)*flameScale
  if(!spine||power<.02)return
  const {fist,elbow,behind,tip}=spine,d=fighter.facing
  ctx.save()
  ctx.globalCompositeOperation='screen'
  // Broad rolling shapes use the same turbulent fire texture as the fist.
  // Render behind Joziel so the bright tail never hides her silhouette.
  const elapsed=reduced?.32:fighter.frame
  const hip={x:behind.x-d*5,y:behind.y-13}
  const shoulder=pointBetween(fist,elbow,.50)
  const knee=pointBetween(behind,tip,.53)
  // Give the turbulent tongues one continuous underlying flow, not floating sparks.
  const heat=ctx.createLinearGradient(fist.x,fist.y,tip.x,tip.y+12)
  heat.addColorStop(0,'#5ed4ffdb')
  heat.addColorStop(.46,'#3c92ffb2')
  heat.addColorStop(.78,'#365bef91')
  heat.addColorStop(1,'#1e45ff00')
  ctx.lineCap='round';ctx.lineJoin='round'
  ctx.strokeStyle=heat
  ctx.beginPath()
  ctx.moveTo(fist.x,fist.y)
  ctx.bezierCurveTo(fist.x+d*10,fist.y+12,elbow.x+d*12,elbow.y,elbow.x,elbow.y+9)
  ctx.bezierCurveTo(elbow.x-d*17,elbow.y+15,behind.x-d*10,behind.y-24,behind.x-d*4,behind.y)
  ctx.quadraticCurveTo(behind.x+d*5,tip.y-5,tip.x,tip.y)
  ctx.lineWidth=26;ctx.globalAlpha=power*(reduced?.24:.39);ctx.stroke()
  ctx.lineWidth=10;ctx.globalAlpha=power*(reduced?.28:.46);ctx.stroke()
  ctx.globalAlpha=1
  plasmaSegment(ctx,shoulder,hip,elapsed,4,1.05,.89,power*.80,reduced)
  plasmaSegment(ctx,{x:elbow.x-d*10,y:elbow.y+7},behind,elapsed,7,1.21,.94,power*.96,reduced)
  plasmaSegment(ctx,hip,tip,elapsed,11,1.13,.93,power*(reduced?.63:.89),reduced)
  plasmaSegment(ctx,knee,tip,elapsed,14,.88,.59,power*(reduced?.50:.72),reduced)
  if(!reduced&&cell>=2)plasmaSegment(ctx,{x:tip.x+d*8,y:tip.y-12},tip,elapsed,6,.47,.46,power*.49,false)
  ctx.restore()
}

export function drawBlueStrikeFire(ctx,fighter,feet,move,cell,reduced,stem,flameScale=1){
  const authored=stem===JOZIEL_HOOK_ATLAS
  const p=blueStrikePoint(fighter,feet,move,cell,stem)
  if(!p)return
  const hook=move==='uppercut',hitCell=hook?2:1
  const alpha=flameScale*(authored
    ? authoredFlame(cell,fighter.frame)
    : sat((fighter.frame-.035)/.11)*(cell===hitCell?1:cell>hitCell?.19:.66))
  if(alpha<.02)return
  const n=hook?(cell===hitCell?1.02:.73):move==='heavy-punch'?.84:.94
  const isHit=cell===hitCell
  if(authored){
    const {fist,elbow}=hookFlameSpine(fighter,feet,cell)
    const sleeve=pointBetween(fist,elbow,.39)
    ctx.save()
    ctx.globalCompositeOperation='screen'
    plasmaSegment(ctx,sleeve,elbow,fighter.frame,9,.61,.62,alpha*(reduced?.48:.75),reduced)
    ctx.restore()
  }
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(fighter.facing,1)
  ctx.globalCompositeOperation='screen'
  ctx.scale(n,n)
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

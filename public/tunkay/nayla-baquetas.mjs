import {fighterGeometryProfile,fighterSpriteScale} from './fighter-scale.mjs?v=flama-20261212-r2'

// One full-size 41 cm stick in the canonical Nayla art and arena.
const naylaProfile=fighterGeometryProfile('nayla')
export const NAYLA_STICK_CM=41
export const NAYLA_STICK_ART_LENGTH=NAYLA_STICK_CM*naylaProfile.standingPixels/naylaProfile.cm
export const NAYLA_STICK_WORLD_LENGTH=NAYLA_STICK_ART_LENGTH*fighterSpriteScale('nayla').y
const GRIP=.27

export function grippingStickCenter(x,y,angle,length=NAYLA_STICK_ART_LENGTH,grip=GRIP){
  const offset=(.5-grip)*length
  return {x:x+Math.cos(angle)*offset,y:y+Math.sin(angle)*offset}
}

// Belt loop anchors from the packed sheets, measured at half scale.
// The first four points face right, the last four face left.
const anchors={
  idle:[[42,49],[43,49],[43,52],[42,50],[54,49],[56,50],[56,51],[54,50]],
  walk:[[45,51],[45,51],[45,51],[45,51],[56,52],[54,53],[53,52],[52,52]],
  backwalk:[[44,52],[44,53],[45,53],[45,54],[53,53],[55,54],[55,54],[54,54]],
  run:[[43,55],[49,47],[47,55],[48,48],[55,53],[48,47],[56,55],[48,48]],
  brake:[[45,49],[34,54],[44,56],[45,55],[57,48],[60,55],[54,55],[52,55]],
  backdash:[[35,55],[38,48],[38,57],[42,52],[49,56],[45,48],[50,57],[51,52]],
  crouch:[[42,51],[40,55],[40,64],[38,55],[54,51],[55,56],[53,66],[55,57]],
  jump:[[36,66],[40,48],[42,47],[42,56],[53,67],[56,46],[56,47],[55,56]],
  'short-hop':[[42,50],[42,46],[43,47],[41,51],[55,49],[54,46],[56,46],[54,49]],
  'double-jump':[[37,45],[36,45],[37,47],[48,45],[53,45],[48,44],[59,47],[48,45]],
  landing:[[42,52],[40,62],[40,58],[44,51],[54,53],[57,63],[57,58],[54,53]],
  jab:[[41,50],[40,50],[42,50],[42,50],[54,50],[55,50],[54,50],[54,50]],
  'heavy-punch':[[42,50],[42,50],[38,51],[42,51],[54,50],[55,50],[57,49],[53,50]],
  'light-kick':[[42,50],[39,51],[41,50],[41,51],[54,51],[56,51],[54,50],[53,50]],
  'heavy-kick':[[42,50],[39,49],[36,46],[39,48],[54,50],[56,48],[58,45],[56,48]],
  'crouch-punch':[[45,70],[44,70],[44,71],[44,71],[51,70],[53,70],[53,71],[52,71]],
  sweep:[[40,54],[41,56],[38,62],[41,53],[54,53],[53,57],[64,63],[54,53]],
  'spinning-kick':[[42,50],[44,50],[41,49],[41,50],[54,50],[52,50],[57,49],[53,50]],
  'air-kick':[[37,47],[37,46],[39,45],[38,48],[58,47],[59,47],[61,45],[58,48]],
  'air-punch':[[40,48],[41,48],[42,49],[41,48],[56,47],[55,48],[55,49],[56,48]],
  'slide-attack':[[39,52],[35,58],[36,62],[36,55],[55,53],[61,58],[68,62],[54,55]],
  uppercut:[[42,50],[42,54],[42,49],[42,50],[54,50],[55,54],[55,49],[54,50]],
  combo:[[38,50],[37,50],[39,49],[42,50],[57,50],[58,50],[57,49],[54,50]],
  'energy-charge':[[41,50],[42,50],[42,50],[41,50],[54,50],[55,50],[55,50],[53,50]],
  drumroll:[[36,51],[38,50],[38,49],[39,49],[59,52],[57,51],[57,51],[56,50]],
  'standing-guard':[[42,50],[42,50],[42,53],[42,50],[54,50],[55,50],[54,53],[54,50]]
}

function drawStick(ctx,x,y,angle,length){
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.lineCap='round'
  ctx.strokeStyle='#513520'
  ctx.lineWidth=3
  ctx.beginPath()
  ctx.moveTo(0,-length*.5)
  ctx.lineTo(0,length*.5)
  ctx.stroke()
  ctx.strokeStyle='#d4ab73'
  ctx.lineWidth=1.65
  ctx.stroke()
  ctx.restore()
}

export function drawStowedBaquetas(ctx,move,frame,left){
  const point=anchors[move]?.[frame+(left?4:0)]
  if(!point)return
  const [x,y]=point.map(value=>value*2)
  const angle=left?-.17:.17
  drawStick(ctx,x,y+7,angle,19)
  drawStick(ctx,x+(left?-3:3),y+8,angle,17)
  ctx.fillStyle='#17181c'
  ctx.fillRect(x-3,y+5,8,3)
}

let flyingStick
export function loadFlyingBaqueta(){
  if(!flyingStick){
    flyingStick=new Image()
    flyingStick.src=new URL('./sprites/nayla-preview/baqueta.webp',import.meta.url).href
  }
  return flyingStick.decode()
}

export function drawReturningBaqueta(ctx,milliseconds,left){
  const t=(milliseconds-240)/750
  if(t<0||t>=1)return
  const reach=Math.sin(t*Math.PI)
  const x=139+40*reach
  const y=53-13*reach
  const spin=(left?-1:1)*t*Math.PI*8
  drawFlyingStick(ctx,left?192-x:x,y,spin,NAYLA_STICK_ART_LENGTH)
}

export function drawFlyingStick(ctx,x,y,angle,length){
  if(!flyingStick?.naturalWidth){
    drawStick(ctx,x,y,angle-Math.PI/2,length)
    return
  }
  const height=Math.max(1,length*flyingStick.naturalHeight/flyingStick.naturalWidth)
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.drawImage(flyingStick,-length/2,-height/2,length,height)
  ctx.restore()
}

// Measured separately on the canonical stick-trick sheet, not mirrored.
const flourishPalms=[
  [[115,83],[120,56],[122,55],[144,62]],
  [[75,79],[74,57],[68,54],[42,62]]
]
export function naylaFlourishPose(elapsed,left,frame){
  const [x,y]=flourishPalms[Number(left)][Math.max(0,Math.min(3,frame??0))]
  const direction=left?-1:1
  const angle=(left?Math.PI:0)+direction*(-.88+.26*Math.sin(elapsed/58))
  if(elapsed<385 || elapsed>=785 || frame===0){
    return {...grippingStickCenter(x,y,angle),angle,held:true}
  }
  const t=(elapsed-385)/400
  const arc=Math.sin(Math.PI*t)
  // Exact hand continuity at release and catch, with a light arc and one rotation.
  const spin=angle+direction*t*2*Math.PI
  const grip=GRIP+(.5-GRIP)*arc
  const center=grippingStickCenter(x+direction*10*arc,y-31*arc,spin,NAYLA_STICK_ART_LENGTH,grip)
  return {...center,angle:spin,held:false}
}
export function drawBaquetaFlourish(ctx,elapsed,left,frame){
  const {x,y,angle}=naylaFlourishPose(elapsed,left,frame)
  drawFlyingStick(ctx,x,y,angle,NAYLA_STICK_ART_LENGTH)
}

const drumrollSticks=[
  {release:220,flight:800,handX:132,handY:55,reach:46,lift:23,turns:4},
  {release:425,flight:790,handX:122,handY:77,reach:48,lift:13,turns:-3}
]

export function drawBaquetaDrumroll(ctx,elapsed,left){
  const facing=left?-1:1
  for(const {release,flight,handX,handY,reach,lift,turns} of drumrollSticks){
    const phase=(elapsed-release)/flight
    if(phase<0||phase>=1)continue
    const arc=Math.sin(Math.PI*phase)
    const x=handX+reach*arc
    drawFlyingStick(ctx,left?192-x:x,handY-lift*arc,facing*phase*turns*2*Math.PI,NAYLA_STICK_ART_LENGTH)
  }
}

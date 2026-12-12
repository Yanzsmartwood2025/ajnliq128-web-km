import {drawBlueCapsule} from './blue-capsule.mjs?v=flama-20261212-r2'
import {drawJozielChargeFlame} from './power-vfx.mjs?v=flama-20261212-r2'
import {fighterSpriteScale} from './fighter-scale.mjs?v=flama-20261212-r2'

const tau=2*Math.PI
const clamp=(x)=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
function halo(ctx,x,y,r,alpha,hot='#e7fcff',cold='#1b67ec'){
  if(alpha<.01)return
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r)
  gradient.addColorStop(0,hot)
  gradient.addColorStop(.38,cold+'bc')
  gradient.addColorStop(1,cold+'00')
  ctx.globalAlpha=alpha
  ctx.fillStyle=gradient
  ctx.fillRect(x-r,y-r,r*2,r*2)
}

export function drawBlueProjectile(ctx,shot,time,compact=false,reduced=false){
  ctx.save()
  ctx.translate(shot.x,shot.y)
  ctx.scale(shot.direction,1)
  const phase=reduced?0:time*28
  // Smoke is regular alpha behind the flame; it is not illuminated white.
  for(let i=0;i<(compact?2:4);i++)
    halo(ctx,-18-i*13,Math.sin(phase*.43+i)*4,10+i*3,.15-i*.024,'#526483','#17293e')
  ctx.globalCompositeOperation='screen'
  halo(ctx,2,0,26,reduced?.52:.76)
  const count=reduced?3:compact?5:8
  for(let i=0;i<count;i++){
    const v=Math.sin(phase+i*2.2), y=(i-(count-1)/2)*2.8, tail=31+12*v+i*2.1
    const g=ctx.createLinearGradient(-tail,y,16,0)
    g.addColorStop(0,'#104cff00')
    g.addColorStop(.47,'#226fff96')
    g.addColorStop(.80,'#66cdff')
    g.addColorStop(1,i%2?'#f3fcff':'#acebff')
    ctx.globalAlpha=i%2?.69:.84
    ctx.fillStyle=g
    ctx.beginPath()
    ctx.moveTo(16-i*.55,0)
    ctx.bezierCurveTo(2,-8+y,-tail*.61,y+10*v,-tail,y-5*v)
    ctx.quadraticCurveTo(-tail*.42,y-2*v,1,y*.25+4)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

// Iris landmarks for frame 6 of the original, separately authored right/left atlases.
const chargeEyes={right:[[105,64],[118,61]],left:[[80,61],[67,59]]}
export function infernoEyeAnchors(actor,feet){
  if(!actor?.state.startsWith('charge')||actor.chargePose!==6)return []
  const scale=fighterSpriteScale('joziel','charge')
  return chargeEyes[actor.facing<0?'left':'right'].map(([x,y])=>({
    x:actor.x+(x-96)*scale.x,y:feet+(y-scale.soleRow)*scale.y
  }))
}
export function drawBlueInferno(ctx,match,{front=false,compact=false,reducedMotion=false,deck=null}={}){
  const seq=match.powerSequence
  if(seq?.character!=='joziel'||seq?.variant!=='blue-inferno')return
  drawBlueCapsule(ctx,match,{front,compact,reducedMotion,deck})
  const actor=match.players[seq.fighter]
  if(actor.state!=='charge'&&actor.state!=='charge-release')return
  const time=seq.time, strength=smooth((time-.27)/.51)*(1-smooth((time-2.93)/.32))
  if(strength<.02)return
  const feet=actor.y+(deck?.(actor.x)??0)
  if(!front){
    // One original-style pillar close to her stance. No ribbons, columns or
    // decorative flame walls beside the fighters.
    const x=actor.x-actor.facing*18
    drawJozielChargeFlame(ctx,x,actor.y+(deck?.(x)??0),time,
      strength*(reducedMotion?.46:.93),compact,reducedMotion)
    return
  }
  ctx.save()
  ctx.globalCompositeOperation='screen'
  for(const eye of infernoEyeAnchors(actor,feet)){
    halo(ctx,eye.x,eye.y,reducedMotion?6:9,strength*(reducedMotion?.38:.72))
    ctx.globalAlpha=strength*.82
    ctx.fillStyle='#d9f9ff'
    ctx.beginPath();ctx.ellipse(eye.x,eye.y,2.4,1.4,0,0,tau);ctx.fill()
  }
  ctx.restore()
}

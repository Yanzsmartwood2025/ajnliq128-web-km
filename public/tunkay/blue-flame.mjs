import {fighterSpriteScale} from './fighter-scale.mjs'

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
  const actor=match.players[seq.fighter], rival=match.players[seq.target]
  // The field is cosmetic. Real damage comes only from the engine's three confirmed beats.
  const t=seq.time, power=smooth((t-.20)/.68)*(1-smooth((t-2.19)/.58))
  if(power<.01)return
  const feet=actor.y+(deck?.(actor.x)??0)
  const phase=reducedMotion?0:t
  ctx.save()
  if(!front){
    halo(ctx,actor.x,feet-67,136,power*.30,'#236cf8','#1844a9')
    for(let i=0;i<(compact?3:4);i++){
      const x=actor.x+(i-1.6)*45+Math.sin(phase*3+i)*12
      halo(ctx,x,feet-42-i*16,37+i*6,power*.22,'#344967','#17243a')
    }
  }
  ctx.globalCompositeOperation='screen'
  const tongues=reducedMotion?(front?3:6):compact?(front?5:9):(front?7:13)
  for(let i=0;i<tongues;i++){
    const age=reducedMotion?.55:(phase*(1.11+i%3*.14)+i*.293)%1
    const x=actor.x+(i/(tongues-1)-.5)*(front?119:237)+(front?0:(rival.x-actor.x)*.4)
    const y=(deck?deck(x)-deck(actor.x):0)+feet
    const peak=(front?55:155)*(.60+.4*Math.sin(age*Math.PI))*(.6+power*.55)
    const drift=Math.sin(age*tau+i*1.9)*(front?10:24)
    const spread=front?8+i%3*2:13+i%4*3
    const gradient=ctx.createLinearGradient(x,y,x,y-peak)
    gradient.addColorStop(0,'#dbfaff')
    gradient.addColorStop(.19,'#64d8ff')
    gradient.addColorStop(.58,'#2471ffb8')
    gradient.addColorStop(1,'#104bff00')
    ctx.globalAlpha=power*(front?.58:.82)*(reducedMotion?.55:1)*(.61+.24*Math.sin(age*Math.PI))
    ctx.fillStyle=gradient
    ctx.beginPath()
    ctx.moveTo(x-spread,y)
    ctx.bezierCurveTo(x-spread*1.6,y-peak*.36,x+drift,y-peak*.52,x+drift*.66,y-peak)
    ctx.bezierCurveTo(x+drift*1.7,y-peak*.59,x+spread*1.29,y-peak*.23,x+spread,y)
    ctx.closePath()
    ctx.fill()
  }
  if(front){
    for(const eye of infernoEyeAnchors(actor,feet)){
      halo(ctx,eye.x,eye.y,reducedMotion?7:12,power*(reducedMotion?.46:.91))
      ctx.globalAlpha=power*.87
      ctx.fillStyle='#d9f9ff'
      ctx.beginPath();ctx.ellipse(eye.x,eye.y,2.7,1.5,0,0,tau);ctx.fill()
    }
  }
  ctx.restore()
}

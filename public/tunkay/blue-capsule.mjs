import {fighterStandingHeight} from './fighter-scale.mjs'
import {blueFlameBand} from './impact-contract.mjs'

const TAU=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,t)=>a+(b-a)*t
export const BLUE_CAPSULE_BREAK=2.88

export function blueCapsuleFrame(match,deck){
  const seq=match.powerSequence
  if(seq?.character!=='joziel'||seq.variant!=='blue-inferno')return null
  const [a,b]=[match.players[seq.fighter],match.players[seq.target]]
  const time=seq.time
  const power=ease((time-.19)/.39)*(1-ease((time-BLUE_CAPSULE_BREAK)/.28))
  if(power<=0)return null
  const expansion=ease((time-.19)/.32)
  const center=mix(a.x,(a.x+b.x)/2,expansion)
  const floor=a.y+Math.max(deck?.(a.x)??0,deck?.(b.x)??0)
  const head=Math.max(fighterStandingHeight(match.fighters[seq.fighter]),fighterStandingHeight(match.fighters[seq.target]))
  // This is the expanded circular aura, not a tube. The mobile camera's
  // normal two-person safe margin leaves room for the sides.
  const rx=mix(54,Math.min(125,Math.abs(a.x-b.x)/2+95),expansion)
  const ry=mix(66,head*.66,expansion)
  const cy=floor-mix(77,head*.52,expansion)
  return {seq,a,b,time,power,center,cy,rx,ry,ground:cy+ry,roof:cy-ry,
    x0:center-rx,x1:center+rx,targetFeet:b.y+(deck?.(b.x)??0),targetHeight:fighterStandingHeight(match.fighters[seq.target])}
}

const ANGLES=[-1.18,-.14,-2.72,2.51,-.79,-1.94,.38,-.30,2.83,-1.04]

// At most one incoming flame per authored impact. Positions follow the actual
// receiver and alternate around the globe, rather than falling as a curtain.
export function blueCapsuleRain(frame){
  if(!frame)return []
  const {seq,time,center,cy,rx,ry,b,targetFeet,targetHeight}=frame
  return seq.recipe.beats.filter(beat=>beat.cue==='blue-inferno-rain').flatMap(beat=>{
    const t=(time-(beat.at-.19))/.19
    if(t<0||t>1)return []
    const angle=ANGLES[beat.index%ANGLES.length]
    const x0=center+Math.cos(angle)*rx*.81*seq.direction
    const y0=cy+Math.sin(angle)*ry*.81
    const tx=b.x-seq.direction*targetHeight*.145*.44
    const ty=targetFeet-targetHeight*blueFlameBand(beat.index)
    const q=t*t, bend=Math.sin(t*Math.PI)*11*(beat.index%2?1:-1)
    return [{x:mix(x0,tx,q),y:mix(y0,ty,q)+bend,t,angle:Math.atan2(ty-y0,tx-x0),
      primary:true,index:beat.index}]
  })
}

function globePath(ctx,f,inset=0){
  ctx.beginPath()
  ctx.ellipse(f.center,f.cy,f.rx-inset,f.ry-inset,0,0,TAU)
}
function bolt(ctx,f,time,phase){
  const angle=phase+time*.82
  ctx.beginPath()
  for(let i=0;i<8;i++){
    const a=angle+i*.18
    const radius=.78+Math.sin(i*8.13+phase*3)*.12
    const x=f.center+Math.cos(a)*f.rx*radius
    const y=f.cy+Math.sin(a)*f.ry*radius
    if(i===0)ctx.moveTo(x,y)
    else ctx.lineTo(x,y)
  }
}
function flameHead(ctx,s,power){
  ctx.save()
  ctx.translate(s.x,s.y)
  ctx.rotate(s.angle)
  const width=9+2*s.t,length=29+9*s.t
  const alpha=power*(.58+.40*Math.sin(s.t*Math.PI*.72))
  const g=ctx.createLinearGradient(-length,0,9,0)
  g.addColorStop(0,'#175cff00');g.addColorStop(.41,'#2d81ffaa');g.addColorStop(.76,'#72d9ff');g.addColorStop(1,'#effdff')
  ctx.globalAlpha=alpha
  ctx.fillStyle=g
  ctx.beginPath()
  ctx.moveTo(8,0)
  ctx.bezierCurveTo(2,-width,-length*.56,-width*.18,-length,-width*.63)
  ctx.bezierCurveTo(-length*.55,0,-length*.73,width*.84,-length*.29,width*.38)
  ctx.bezierCurveTo(-length*.02,width*.18,-1,width*.88,8,0)
  ctx.fill()
  ctx.strokeStyle='#e1fbff';ctx.lineWidth=2.2;ctx.globalAlpha=alpha*.81
  ctx.beginPath();ctx.moveTo(5,0);ctx.quadraticCurveTo(-5,-2,-length*.58,-width*.11);ctx.stroke()
  ctx.restore()
}

export function drawBlueCapsule(ctx,match,{front=false,deck=null,compact=false,reducedMotion=false}={}){
  const f=blueCapsuleFrame(match,deck)
  if(!f)return
  const {power,center,cy,rx,ry}=f
  const impact=(match.powerEffects??[]).findLast(e=>e.cue==='blue-inferno-rain'&&e.hit&&e.age<.10)
  const pulse=impact&&!reducedMotion?(1-impact.age/.10)*.19:0
  ctx.save()
  ctx.globalCompositeOperation='screen'
  if(!front){
    globePath(ctx,f)
    const edge=ctx.createRadialGradient(center,cy,rx*.33,center,cy,rx*1.19)
    edge.addColorStop(0,'#1535a709');edge.addColorStop(.65,'#244de745')
    edge.addColorStop(.87,'#247eff8d');edge.addColorStop(1,'#97e8ffe2')
    ctx.fillStyle=edge
    ctx.globalAlpha=power*.55
    ctx.fill()
    for(const [color,width,alpha] of [['#1854ef',17,.21],['#3b80ff',8,.50],['#70cbff',3,.79],['#d2f7ff',1.12,.85]]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=power*Math.min(1,alpha+pulse)
      ctx.stroke()
    }
  }else{
    // Electric veins remain inside the round field and never wash out the fighters.
    globePath(ctx,f,3)
    ctx.clip()
    const motion=reducedMotion?0:f.time
    const count=reducedMotion?3:compact?5:7
    for(let i=0;i<count;i++){
      bolt(ctx,f,motion,i*TAU/count)
      ctx.strokeStyle='#307dff';ctx.lineWidth=4.8;ctx.globalAlpha=power*(reducedMotion?.22:.42)
      ctx.stroke()
      ctx.strokeStyle='#b7efff';ctx.lineWidth=1.15;ctx.globalAlpha=power*(reducedMotion?.47:.82)
      ctx.stroke()
    }
    for(const s of blueCapsuleRain(f))flameHead(ctx,s,power*(reducedMotion?.68:1))
  }
  ctx.restore()
}

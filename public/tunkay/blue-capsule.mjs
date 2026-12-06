import {drawPlasmaLightning,drawPlasmaOrb} from './blue-plasma.mjs?v=1'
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

// Alternating entrances above, in front of and behind the defender.
const ANGLES=[-1.22,.02,-2.8,2.51,-.57,-1.72,.56,-.24,2.88,-.92]

// At most one incoming flame per authored impact. Positions follow the actual
// receiver and alternate around the globe, rather than falling as a curtain.
export function blueCapsuleRain(frame){
  if(!frame)return []
  const {seq,time,center,cy,rx,ry,b,targetFeet,targetHeight}=frame
  return seq.recipe.beats.filter(beat=>beat.cue==='blue-inferno-rain').flatMap(beat=>{
    const t=(time-(beat.at-.195))/.195
    if(t<0||t>1)return []
    const angle=ANGLES[beat.index%ANGLES.length]
    const x0=center+Math.cos(angle)*rx*.83*seq.direction
    const y0=cy+Math.sin(angle)*ry*.83
    const tx=b.x-seq.direction*targetHeight*.145*.44
    const ty=targetFeet-targetHeight*blueFlameBand(beat.index)
    const q=t*(.68+.32*t), bend=8*(beat.index%2?1:-1)
    const speed=.68+.64*t
    return [{x:mix(x0,tx,q),y:mix(y0,ty,q)+Math.sin(t*Math.PI)*bend,t,
      angle:Math.atan2((ty-y0)*speed+Math.cos(t*Math.PI)*Math.PI*bend,(tx-x0)*speed),
      primary:true,index:beat.index}]
  })
}

function globePath(ctx,f,inset=0){
  ctx.beginPath()
  ctx.ellipse(f.center,f.cy,f.rx-inset,f.ry-inset,0,0,TAU)
}
function hazePuff(ctx,x,y,r,alpha,hot){
  const g=ctx.createRadialGradient(x,y,r*.04,x,y,r)
  g.addColorStop(0,hot?'#8cddff':'#357bfa')
  g.addColorStop(.36,hot?'#4eaaffb5':'#306bff95')
  g.addColorStop(.72,'#2465ff43')
  g.addColorStop(1,'#204aff00')
  ctx.globalAlpha=alpha
  ctx.fillStyle=g
  ctx.fillRect(x-r,y-r,r*2,r*2)
}
function vapor(ctx,f,front,compact,reduced,pulse){
  const {time,center,cy,rx,ry,power}=f
  const n=compact||reduced?16:24
  const clock=reduced?0:time
  for(let i=0;i<n;i++){
    const a=i*TAU/n+(front?.14:0)+clock*(i%2?.23:-.16)
    // Sample two wavy layers, deliberately breaking the round silhouette.
    const drift=.93+.084*Math.sin(3*a+clock*1.6)+.056*Math.cos(5*a-clock)
    const d=drift+(front?.07:-.025)*Math.cos(i*3.91)
    const x=center+Math.cos(a)*rx*d
    const y=cy+Math.sin(a)*ry*d
    const r=(front?16:27)+8*Math.sin(i*2.14+clock*1.9)**2
    const weight=.48+.52*Math.sin(i*3.33+clock*1.8)**2
    hazePuff(ctx,x,y,r,power*weight*(front?.16:.43)*(1+pulse),i%3===0)
  }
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
    vapor(ctx,f,false,compact,reducedMotion,pulse)
    const veil=ctx.createRadialGradient(center,cy,Math.min(rx,ry)*.20,center,cy,Math.min(rx,ry)*1.13)
    veil.addColorStop(0,'#163bc126')
    veil.addColorStop(.70,'#2c63f538')
    veil.addColorStop(1,'#347aff00')
    ctx.globalAlpha=power*.72
    ctx.fillStyle=veil
    ctx.fillRect(center-rx*1.15,cy-ry*1.15,rx*2.3,ry*2.3)
  }else{
    vapor(ctx,f,true,compact,reducedMotion,pulse)
    // The soft vapor is not clipped. Only electricity and projectiles are confined.
    globePath(ctx,f,3)
    ctx.clip()
    drawPlasmaLightning(ctx,f,reducedMotion,compact)
    for(const s of blueCapsuleRain(f))drawPlasmaOrb(ctx,s,power*(reducedMotion?.72:1),reducedMotion)
  }
  ctx.restore()
}

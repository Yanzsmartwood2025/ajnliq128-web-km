import {drawPlasmaLightning,drawPlasmaOrb} from './blue-plasma.mjs?v=2'
import {fighterStandingHeight} from './fighter-scale.mjs?v=flama-20261212-r2'
import {blueFlameBand} from './impact-contract.mjs?v=flama-20261212-r2'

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

const FLIGHT_TIME=.195
const GATHER_TIME=.12
const rainBeats=seq=>seq.recipe.beats.filter(beat=>beat.cue==='blue-inferno-rain')
function rainOrigin(frame,beat){
  const {seq,center,cy,rx,ry}=frame
  const angle=ANGLES[beat.index%ANGLES.length]
  return {x:center+Math.cos(angle)*rx*.83*seq.direction,y:cy+Math.sin(angle)*ry*.83}
}

// At most one primary flying flame per authored impact. The next one
// visibly gathers on the rim before launch, while the current one flies.
export function blueCapsuleRain(frame){
  if(!frame)return []
  const {seq,time,b,targetFeet,targetHeight}=frame
  return rainBeats(seq).flatMap(beat=>{
    const t=(time-beat.at+FLIGHT_TIME)/FLIGHT_TIME
    if(t<0||t>1)return []
    const {x:x0,y:y0}=rainOrigin(frame,beat)
    const tx=b.x-seq.direction*targetHeight*.145*.44
    const ty=targetFeet-targetHeight*blueFlameBand(beat.index)
    const q=t*(.68+.32*t), bend=8*(beat.index%2?1:-1)
    const speed=.68+.64*t
    return [{x:mix(x0,tx,q),y:mix(y0,ty,q)+Math.sin(t*Math.PI)*bend,t,
      angle:Math.atan2((ty-y0)*speed+Math.cos(t*Math.PI)*Math.PI*bend,(tx-x0)*speed),
      primary:true,index:beat.index}]
  })
}

export function blueCapsuleGather(frame){
  if(!frame)return null
  const beat=rainBeats(frame.seq).find(beat=>{
    const remaining=beat.at-frame.time-FLIGHT_TIME
    return remaining>0&&remaining<GATHER_TIME
  })
  if(!beat)return null
  const t=1-(beat.at-frame.time-FLIGHT_TIME)/GATHER_TIME
  const {x,y}=rainOrigin(frame,beat)
  return {x,y,t,index:beat.index,angle:Math.atan2(frame.targetFeet-frame.targetHeight*blueFlameBand(beat.index)-y,frame.b.x-x)}
}

export function drawBlueCapsuleFlame(ctx,s,power,reduced,gathering=false){
  if(!s)return
  const buildup=gathering?ease(s.t):1
  const size=gathering?.34+buildup*.44:.88+ease(s.t)*.31
  const strength=power*(gathering?buildup*.66:1)
  if(strength<.02)return
  ctx.save()
  ctx.translate(s.x,s.y)
  ctx.rotate(s.angle)
  ctx.scale(size,size)
  // Saturated blue under the luminous pattern retains the ball against the
  // bright ripples, electricity and translucent floor reflections.
  const g=ctx.createRadialGradient(-7,0,1,-8,0,21)
  g.addColorStop(0,'#216debde')
  g.addColorStop(.48,'#1f55cd9c')
  g.addColorStop(1,'#234eff00')
  ctx.globalCompositeOperation='source-over'
  ctx.globalAlpha=strength*(gathering?1:.82)
  ctx.fillStyle=g
  ctx.fillRect(-30,-22,43,44)
  ctx.globalCompositeOperation='screen'
  drawPlasmaOrb(ctx,{x:0,y:0,angle:0,t:gathering?.28+buildup*.40:.19+s.t*.85,index:s.index,core:true},strength,reduced)
  ctx.restore()
}

// One contained discharge, anchored to the authored launch contact.
// Forks begin on its channel; the halo never lights the whole screen.
export function blueCapsuleStrike(ctx,frame,event,reduced){
  const {x,y}=event?.contact??{}
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(event?.age)||event.age<0||event.age>=.23)return
  const life=event.age/.23
  const power=(1-life)**1.5*(reduced?.68:1)
  const ax=frame.center-frame.seq.direction*frame.rx*.38,ay=frame.roof+14
  const route=(x0,y0,x1,y1,segments,spread,seed)=>{
    const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy)||1
    return Array.from({length:segments+1},(_,i)=>{
      const t=i/segments
      const d=i===0||i===segments?0:Math.sin(i*12.127+seed)*Math.sin(t*Math.PI)*spread
      return [x0+dx*t-dy/len*d,y0+dy*t+dx/len*d]
    })
  }
  const main=route(ax,ay,x,y,reduced?14:22,12,1.2)
  const stroke=(points,width,color,alpha)=>{
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.globalAlpha=power*alpha
    ctx.beginPath();ctx.moveTo(...points[0])
    for(let i=1;i<points.length;i++)ctx.lineTo(...points[i])
    ctx.stroke()
  }
  ctx.save()
  ctx.lineCap='round';ctx.lineJoin='round'
  stroke(main,18,'#143bfc',.15)
  stroke(main,6,'#3485ff',.58)
  stroke(main,1.8,'#e4f9ff',1)
  for(let i=0;i<(reduced?3:6);i++){
    const [bx,by]=main[Math.round((.19+i*.10)*(main.length-1))]
    const side=i%2?-1:1
    const branch=route(bx,by,bx+side*(25+((i*19)%29)),by+22+(i%3)*12,8,6,i*1.61)
    stroke(branch,2.9,'#397fff',.47)
    stroke(branch,.72,'#aeddff',.76)
  }
  hazePuff(ctx,x,y,20+life*12,power*.74,true)
  ctx.restore()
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
  const impact=(match.powerEffects??[]).findLast(e=>e.cue==='blue-inferno-rain'&&e.hit&&e.age<.10)
  const finalStrike=(match.powerEffects??[]).findLast(e=>e.cue==='blue-inferno-launch'&&e.hit&&e.age<.23)
  const pulse=impact&&!reducedMotion?(1-impact.age/.10)*.19:0
  drawBlueChargeCircle(ctx,f,{front,compact,reducedMotion,pulse,finalStrike,volley:true})
}

// Share the approved charge shell without running Inferno's attack timeline.
export function drawBlueChargeCircle(ctx,f,{front=false,compact=false,reducedMotion=false,pulse=0,finalStrike=null,volley=false}={}){
  const {power,center,cy,rx,ry}=f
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
    if(finalStrike){
      blueCapsuleStrike(ctx,f,finalStrike,reducedMotion)
    }else{
      drawPlasmaLightning(ctx,f,reducedMotion,compact)
      if(volley){
        const strength=power*(reducedMotion?.74:1)
        if(!reducedMotion)drawBlueCapsuleFlame(ctx,blueCapsuleGather(f),strength,false,true)
        for(const s of blueCapsuleRain(f))drawBlueCapsuleFlame(ctx,s,strength,reducedMotion,false)
      }
    }
  }
  ctx.restore()
}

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
      flip:seq.direction,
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
function bolt(ctx,f,time,index,count){
  const phase=index*TAU/count+time*.44
  const sweep=index%2?1.24:-1.12
  ctx.beginPath()
  for(let i=0;i<9;i++){
    const a=phase+sweep*i/8
    const d=.64+Math.sin(i*2.89+index*5.3+time*3)*.12+
      Math.sin(i*1.54-index-time)*.07-.19*Math.sin(i/8*Math.PI)
    const x=f.center+Math.cos(a)*f.rx*d
    const y=f.cy+Math.sin(a)*f.ry*d
    if(i===0)ctx.moveTo(x,y)
    else ctx.lineTo(x,y)
    if(i===4){
      const branch=a+sweep*.37
      ctx.lineTo(f.center+Math.cos(branch)*f.rx*(d+.24),f.cy+Math.sin(branch)*f.ry*(d+.24))
      ctx.moveTo(x,y)
    }
  }
}
function flameHead(ctx,s,power){
  ctx.save()
  ctx.translate(s.x,s.y)
  ctx.rotate(s.angle)
  // The contact is the nose of a compact fireball, not the midpoint of a streak.
  ctx.scale(1,s.flip)
  const length=36+8*s.t
  const live=ease(s.t/.20)
  const alpha=power*live*(.83+.17*s.t)
  const lobe=Math.sin(s.t*10+s.index*2.7)*3
  const glow=ctx.createRadialGradient(-10,0,2,-10,0,22)
  glow.addColorStop(0,'#b7f3ffb0');glow.addColorStop(.42,'#388dff8c');glow.addColorStop(1,'#2861ff00')
  ctx.globalAlpha=alpha*.86
  ctx.fillStyle=glow;ctx.fillRect(-33,-23,46,46)

  const gradient=ctx.createLinearGradient(-length,0,1,0)
  gradient.addColorStop(0,'#2969ff00');gradient.addColorStop(.26,'#2969ff82')
  gradient.addColorStop(.61,'#348cff');gradient.addColorStop(.88,'#75ddff')
  gradient.addColorStop(1,'#b9f5ff')
  ctx.globalAlpha=alpha
  ctx.fillStyle=gradient
  ctx.beginPath()
  ctx.moveTo(0,0)
  ctx.bezierCurveTo(0,-10,-11,-15,-24,-10)
  ctx.quadraticCurveTo(-34,-10+lobe,-length,-17+lobe)
  ctx.quadraticCurveTo(-40,-6+lobe,-27,-5)
  ctx.quadraticCurveTo(-31,0,-length-4,1+lobe)
  ctx.quadraticCurveTo(-35,8,-24,7)
  ctx.quadraticCurveTo(-30,13,-length+3,16-lobe)
  ctx.bezierCurveTo(-24,21,-3,16,0,0)
  ctx.fill()
  const core=ctx.createRadialGradient(-8,-1,1,-8,-1,14)
  core.addColorStop(0,'#ffffff');core.addColorStop(.33,'#e3fcff')
  core.addColorStop(.69,'#69dbff');core.addColorStop(1,'#47c2ff00')
  ctx.fillStyle=core
  ctx.beginPath();ctx.ellipse(-10,0,12,8.8,0,0,TAU);ctx.fill()

  // Two hot fragments trail the flame as its curls move.
  ctx.globalAlpha=alpha*.62
  ctx.fillStyle='#70caff'
  for(let i=0;i<3;i++){
    const x=-29-(s.t*29+i*12)%29
    const y=Math.sin(s.index*4+i*2.9+s.t*7)*(9+i*2)
    ctx.beginPath();ctx.ellipse(x,y,2.7-i*.4,.8,0,0,TAU);ctx.fill()
  }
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
    const motion=reducedMotion?0:f.time
    const count=reducedMotion?3:compact?5:7
    for(let i=0;i<count;i++){
      bolt(ctx,f,motion,i,count)
      ctx.strokeStyle='#2372ff';ctx.lineWidth=4.4;ctx.globalAlpha=power*(reducedMotion?.22:.55+pulse)
      ctx.stroke()
      ctx.strokeStyle='#88dfff';ctx.lineWidth=1.25;ctx.globalAlpha=power*(reducedMotion?.47:.86)
      ctx.stroke()
    }
    for(const s of blueCapsuleRain(f))flameHead(ctx,s,power*(reducedMotion?.68:1))
  }
  ctx.restore()
}

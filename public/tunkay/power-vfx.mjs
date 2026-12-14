import {drawSharedFlameVolume} from './joziel-ladder-art.mjs'
import {drawPlasmaImpact} from './blue-plasma.mjs?v=2'
import {ariaPowerHands,powerLimbPoints} from './limb-light.mjs?v=flama-20261212-r2'

// Render only: the engine owns trigger, contact, damage and timing. Coordinates
// are already in world space; never spawn a new hit or move either fighter here.
const TAU=2*Math.PI
const PALETTE=Object.freeze({
  joziel:{outer:'#357bff',mid:'#86dbff',core:'#f1fcff',haze:'rgba(72,147,255,0)'},
  nayla:{outer:'#50cbff',mid:'#ffca73',core:'#fff9df',haze:'rgba(81,202,255,0)'},
  lore:{outer:'#abbaf2',mid:'#e1e7ff',core:'#fffafa',haze:'rgba(215,230,255,0)'},
  aria:{outer:'#56cfff',mid:'#b6e6ff',core:'#f4fdff',haze:'rgba(65,183,255,0)'},
})
const ARIA_WHITE={outer:'#c5c5c5',mid:'#e6e6e6',core:'#ffffff',haze:'rgba(218,218,218,0)'}
const ariaCharged=variant=>variant==='charged'||variant==='charged-portal'
const ariaPalette=variant=>ariaCharged(variant)?ARIA_WHITE:PALETTE.aria
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const ease=t=>1-(1-t)**3
const envelope=(t,rise=.13)=>Math.min(1,t/rise)*(1-t)**1.34

function stroke(ctx,color,width,alpha,shape){
  if(alpha<.005)return
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.globalAlpha=alpha
  ctx.beginPath()
  shape(ctx)
  ctx.stroke()
}
function sphere(ctx,x,y,r,palette,alpha){
  if(alpha<.005)return
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,palette.core)
  g.addColorStop(.18,palette.mid)
  g.addColorStop(.52,palette.outer)
  g.addColorStop(1,palette.haze)
  ctx.globalAlpha=alpha
  ctx.fillStyle=g
  ctx.fillRect(x-r,y-r,r*2,r*2)
}
function circle(ctx,color,r,width,alpha,start=0,end=TAU){
  stroke(ctx,color,width,alpha,c=>c.arc(0,0,r,start,end))
}
function diamond(ctx,color,x,y,size,alpha){
  if(alpha<.005)return
  ctx.globalAlpha=alpha
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.moveTo(x-size,y)
  ctx.lineTo(x,y-size)
  ctx.lineTo(x+size,y)
  ctx.lineTo(x,y+size)
  ctx.closePath()
  ctx.fill()
}
function embers(ctx,t,pal,cap,extent,upward=false,seed=0){
  const a=(1-t)**1.55
  for(let i=0;i<cap;i++){
    const direction=i*2.39996+seed*.9
    const reach=extent*(.28+((i*17)%13)/19)*ease(t)
    const x=Math.cos(direction)*reach
    const y=upward?-Math.abs(Math.sin(direction))*reach*.91-t*14:Math.sin(direction)*reach*.66
    const size=(i%4===0?2.35:1.45)*(1-t*.57)
    diamond(ctx,i%3===0?pal.mid:pal.core,x,y,size,a*(i%3===0?.66:.43))
  }
}
function steam(ctx,t,size,bias=0){
  const a=.15*Math.sin(Math.PI*t)*(1-t*.5)
  if(a<.005)return
  ctx.save()
  ctx.globalCompositeOperation='source-over'
  for(let i=0;i<3;i++){
    const x=bias+Math.sin(i*1.9+t*1.9)*size*.14,y=-i*9-20*t
    const r=size*(.20+.18*t+i*.022)
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'rgba(77,111,148,.63)')
    g.addColorStop(1,'rgba(49,72,114,0)')
    ctx.globalAlpha=a
    ctx.fillStyle=g
    ctx.fillRect(x-r,y-r,r*2,r*2)
  }
  ctx.restore()
}

function tongues(ctx,t,pal,height,a,count,width=.36){
  for(let i=0;i<count;i++){
    const o=(i-(count-1)*.5)*width*height/count
    const h=height*(.56+.42*((i*17)%7)/6)
    const sway=Math.sin(i*1.9+t*5.2)*width*height*.39
    stroke(ctx,i%2?pal.outer:pal.mid,2.5-t*1.23,a*(i%2?.63:.85),c=>{
      c.moveTo(o*.44,3)
      c.bezierCurveTo(o*1.63,-h*.39,o+sway,-h*.49,o+sway*.4,-h*.89)
      c.quadraticCurveTo(o-sway*.3,-h*1.02,o-sway*.18,-h*1.09)
    })
  }
}
function joziel(ctx,fx,t,pal,budget){
  const spiral=fx.cue==='spiral-air-finish'||fx.cue==='spiral-air-first'||fx.cue==='ladder-shot-3'||fx.cue==='ladder-hook'
  const pillar=spiral||fx.cue==='blue-pillar'||fx.cue==='final-cry'||fx.cue.startsWith('blue-inferno-')
  const radius=fx.cue==='spiral-air-finish'||fx.cue==='ladder-shot-3'?64:pillar?39:26
  const peak=envelope(t,.08)*(fx.visualStrength??1),swell=ease(t)
  steam(ctx,t,radius*1.28,4)
  if(pillar){
    const height=(fx.cue==='ladder-shot-3'?167:fx.cue==='spiral-air-finish'?146:fx.cue==='spiral-air-first'?95:fx.cue==='final-cry'?88:71)*(1+t*.19)*(fx.heightScale??1)
    sphere(ctx,0,-height*.39,radius,pal,peak*.61)
    sphere(ctx,0,2,27,pal,peak*.51)
    ctx.globalAlpha=peak*.43
    const fire=ctx.createLinearGradient(0,6,0,-height)
    fire.addColorStop(0,pal.core)
    fire.addColorStop(.35,pal.mid)
    fire.addColorStop(.78,pal.outer)
    fire.addColorStop(1,pal.haze)
    ctx.fillStyle=fire
    ctx.beginPath()
    ctx.moveTo(-11,6)
    ctx.bezierCurveTo(-29,-height*.31,7,-height*.51,-4,-height*1.04)
    ctx.bezierCurveTo(13,-height*.74,9,-height*.56,17,-height*.38)
    ctx.bezierCurveTo(23,-height*.22,9,-height*.04,15,6)
    ctx.closePath()
    ctx.fill()
    tongues(ctx,t,pal,height,peak,budget,.51)
    stroke(ctx,pal.core,2.7-t*1.2,peak*.72,c=>{
      c.moveTo(-5,8);c.bezierCurveTo(7,-height*.18,-4,-height*.53,6,-height*.83)
    })
    circle(ctx,pal.mid,13+28*swell,2.3,peak*.46,-.4,2.77)
    embers(ctx,t,pal,budget*2,71,true,2)
  }else{
    sphere(ctx,0,-3,radius,pal,peak*.60)
    tongues(ctx,t,pal,26+16*swell,peak*.73,budget,.61)
    stroke(ctx,pal.core,2.6,peak*.87,c=>{c.moveTo(-12,9);c.lineTo(2,-5);c.lineTo(11,-8);c.lineTo(16,-17)})
    embers(ctx,t,pal,budget+2,44,true)
  }
}
// Reuse the luminous pillar that's already used on real blue-fire impacts.
// This version is a visual charge accent, not an impact event.
export function drawJozielChargeFlame(ctx,x,feet,time,strength,compact,reducedMotion){
  if(strength<.02)return
  const phase=reducedMotion?.19:.19+Math.sin(time*15)*.041
  ctx.save()
  ctx.translate(x,feet-2)
  ctx.globalCompositeOperation='screen'
  joziel(ctx,{cue:'blue-pillar',visualStrength:strength,heightScale:1.09},phase,PALETTE.joziel,
    reducedMotion?2:compact?4:6)
  ctx.restore()
}
function arrivingBaqueta(ctx,fx,pal,index){
  // Trace the just-confirmed arrival from its actual source, not a new shot.
  // All three streaks disappear swiftly and share the engine's impact clock.
  if(fx.age>=.13||!Number.isFinite(fx.sourceX)||!Number.isFinite(fx.sourceY))return
  const direction=(fx.direction??fx.facing)<0?-1:1
  const dx=clamp((fx.sourceX-fx.x)*direction,-172,172)
  const dy=clamp(fx.sourceY-fx.y,-138,138)
  if(Math.hypot(dx,dy)<13)return
  const fade=(1-fx.age/.13)**1.27
  const arc=12+index*3
  stroke(ctx,pal.outer,2.85,fade*.61,c=>{
    c.moveTo(dx,dy)
    c.quadraticCurveTo(dx*.50,dy*.50-arc,0,0)
  })
  const head=.88+.12*ease(clamp(fx.age/.066))
  const tail=Math.max(0,head-.20)
  const point=(q)=>({x:dx*(1-q),y:dy*(1-q)-arc*2*q*(1-q)})
  const a=point(tail),b=point(head)
  stroke(ctx,pal.mid,4.0,fade*.86,c=>{c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)})
  stroke(ctx,pal.core,1.25,fade*.92,c=>{c.moveTo(a.x*.78,a.y*.78);c.lineTo(b.x,b.y)})
}

function nayla(ctx,fx,t,pal,budget){
  const a=envelope(t,.095), s=ease(t)
  const later=fx.cue==='baqueta-burst'
  if(later){
    // Engine schedules these independently. Higher beat index means a bigger
    // envelope only; visuals never manufacture extra hits or a projectile.
    const index=clamp(Number(fx.index??fx.burstIndex??fx.beat??0)||0,0,2)
    const radius=24+index*9
    arrivingBaqueta(ctx,fx,pal,index)
    sphere(ctx,0,0,radius,pal,a*(.56+.1*index))
    circle(ctx,pal.outer,11+radius*.61*s,2.4-t, a*.74,-2.53,2.49)
    circle(ctx,pal.mid,5+radius*.55*s,1.7,a*.72,.55,4.97)
    embers(ctx,t,pal,budget*2,radius*1.83,false,index)
    steam(ctx,t,radius,.5)
    return
  }
  sphere(ctx,0,0,22,pal,a*.39)
  const kick=fx.cue==='drum-kick'
  for(let i=0;i<(kick?1:2);i++){
    const y=i*9-4, n=13*s
    stroke(ctx,i%2?pal.mid:pal.outer,3.1-t*1.0,a*.84,c=>{
      c.moveTo(-24+n*.38,y+9)
      c.quadraticCurveTo(-3,y-12,14+n,y-5)
    })
    stroke(ctx,pal.core,1.10,a*.88,c=>{c.moveTo(-11+n,y+2);c.lineTo(13+n,y-5)})
  }
  embers(ctx,t,pal,budget+1,37,false,fx.index??1)
}
function lore(ctx,fx,t,pal,budget){
  const a=envelope(t,.08), s=ease(t)
  const low=fx.cue==='low-kick',up=fx.cue==='sky-kick'
  const r=low?17:up?22:20
  sphere(ctx,0,0,r,pal,a*.26)
  stroke(ctx,pal.mid,2.7-t*1.3,a*.81,c=>{
    c.moveTo(-20-s*5,low?8:10)
    c.quadraticCurveTo(-6,up?-17:-11,r+s*5,up?-16:1)
  })
  stroke(ctx,pal.core,1.15,a*.72,c=>{c.moveTo(-9,6);c.quadraticCurveTo(2,-3,12,-5)})
  embers(ctx,t,pal,budget,r*1.33,false,2)
}
function binaryStreaks(ctx,pal,alpha,{count=4,run=19,slant=-.31,phase=0,font=9}={}){
  if(alpha<.005)return
  ctx.save()
  ctx.rotate(slant)
  ctx.font=`700 ${font}px monospace`
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*run/count, y=(i%2?4:-4)-phase*6
    stroke(ctx,i%2?pal.mid:pal.outer,.85,alpha*.61,c=>{c.moveTo(x-run*.26,y);c.lineTo(x-2,y)})
    ctx.fillStyle=pal.core
    ctx.globalAlpha=alpha*(i%2?.81:1)
    ctx.fillText(String(i%2),x+3,y)
  }
  ctx.restore()
}

function aria(ctx,fx,t,pal,budget,reducedMotion){
  if(fx.cue==='aria-binary-gather'){
    const a=envelope(t,.16)*(reducedMotion?.55:1)
    sphere(ctx,0,0,13,pal,a*.21)
    binaryStreaks(ctx,pal,a*.69,{count:reducedMotion?2:4,run:28,phase:reducedMotion?0:t})
    return
  }
  const braid=fx.cue==='aria-braid-snap'||fx.cue==='aria-braid-recoil'||fx.cue==='aria-braid-aerial',finisher=fx.cue==='aria-binary-bomb'
  const a=(1-t)**1.55*(reducedMotion?.52:1)
  const radius=finisher?21+10*ease(t):braid?17:12
  sphere(ctx,0,0,radius,pal,a*(finisher?.63:.37))
  binaryStreaks(ctx,pal,a*.80,{count:reducedMotion?2:finisher?6:3,run:radius*1.9,slant:braid?-.55:-.25,phase:reducedMotion?0:t,font:finisher?9:8})
  if(braid&&!reducedMotion)stroke(ctx,pal.mid,1.25,a*.54,c=>{c.moveTo(-17,8);c.quadraticCurveTo(-4,-13,15,-6)})
  const chargedStrike=ariaCharged(fx.variant)&&(braid||fx.cue==='aria-heavy-kick'||fx.cue==='aria-kick')
  if(chargedStrike&&!reducedMotion){
    const arc=radius*(1.25+ease(t)*.54), down=fx.cue==='aria-braid-recoil'||fx.cue==='aria-braid-aerial'&&fx.index%2?1:-1
    stroke(ctx,pal.core,2.25,a*.77,c=>{c.moveTo(-arc,down*arc*.56);c.quadraticCurveTo(4,-down*arc*.76,arc,down*arc*.30)})
    stroke(ctx,pal.mid,.8,a*.60,c=>{c.moveTo(-arc*.80,down*arc*.72);c.quadraticCurveTo(10,-down*arc*.58,arc*.82,down*arc*.43)})
    embers(ctx,t,pal,compactBudget(budget),arc*1.45,false,down===1?9:5)
  }
  if(finisher&&!reducedMotion){
    stroke(ctx,pal.mid,1.15,a*.67,c=>{c.moveTo(-radius,.5);c.lineTo(-6,.5);c.lineTo(0,-4);c.lineTo(5,-.5);c.lineTo(radius,-.5)})
    embers(ctx,t,pal,compactBudget(budget),radius*1.15,false,4)
  }
}

const compactBudget=budget=>Math.max(3,Math.min(7,budget))

// Third strike only: a concentrated white fireburst opens out from the planted rift.
function ariaFinalBurst(ctx,progress,pal,{compact,reducedMotion}){
  const spread=reducedMotion?.45:ease(progress)
  const brightness=(.82+.18*Math.min(1,progress/.12))*(1-progress)**1.45
  const radius=24+spread*(compact?49:61)
  sphere(ctx,0,-7,radius*.70,pal,brightness*(reducedMotion?.39:.83))
  sphere(ctx,0,-5,13+radius*.21,pal,brightness*(reducedMotion?.21:.83))
  if(!reducedMotion){
    const flame=ctx.createLinearGradient(0,4,0,-radius*.78)
    flame.addColorStop(0,'#ffffff')
    flame.addColorStop(.37,'#d1d1d1')
    flame.addColorStop(1,'#a0a0a000')
    const lift=radius*.99
    ctx.save()
    ctx.globalAlpha=brightness*.69
    ctx.fillStyle=flame
    ctx.beginPath()
    ctx.moveTo(-radius*.51,3)
    ctx.quadraticCurveTo(-radius*.52,-lift*.32,-radius*.49,-lift*.68)
    ctx.quadraticCurveTo(-radius*.23,-lift*.41,-radius*.19,-lift*.28)
    ctx.quadraticCurveTo(-radius*.12,-lift*.60,-radius*.13,-lift)
    ctx.quadraticCurveTo(radius*.12,-lift*.83,radius*.23,-lift*.37)
    ctx.quadraticCurveTo(radius*.42,-lift*.55,radius*.54,-lift*.74)
    ctx.quadraticCurveTo(radius*.54,-lift*.33,radius*.48,4)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    for(let i=0;i<5;i++){
      const theta=-Math.PI+(i+1)*Math.PI/6
      const endX=Math.cos(theta)*radius*.89,endY=Math.sin(theta)*radius*.70
      stroke(ctx,i%2?pal.outer:pal.mid,1.3,brightness*.86,c=>{
        c.moveTo(endX*.31,endY*.23);c.quadraticCurveTo(endX*.72,endY*.40,endX,endY)
      })
    }
  }
  const count=reducedMotion?4:compact?8:10
  const font=compact?12:14
  ctx.font=`800 ${font}px monospace`
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for(let i=0;i<count;i++){
    // Distinct, upright characters fan sideways and up, out of the core.
    const theta=-Math.PI*1.01+(i/(count-1))*Math.PI*1.02
    const r=radius*(.67+(i%3)*.20)
    const x=Math.cos(theta)*r
    const y=Math.sin(theta)*r*.79-5-(i%2)*5
    ctx.globalAlpha=brightness*(reducedMotion?.66:.98)
    ctx.strokeStyle='rgba(22,22,25,.9)'
    ctx.lineWidth=1.75
    ctx.strokeText(String(i%2),x,y)
    ctx.fillStyle=i%3===0?pal.mid:pal.core
    ctx.fillText(String(i%2),x,y)
  }
}

function ariaFinalSmoke(ctx,t,compact){
  const opacity=Math.sin(Math.PI*clamp((t-.055)/.94))*.81
  if(opacity<.028)return
  const travel=ease(t)
  ctx.save()
  ctx.globalCompositeOperation='source-over'
  for(let i=0;i<(compact?4:5);i++){
    const side=i%2===0?-1:1
    const x=side*(10+i*5+travel*(22+i*5))+Math.sin(t*4+i)*6
    const y=-4-travel*(13+i*6)+Math.cos(t*2.5+i)*2
    const r=12+travel*12+i*2
    const smoke=ctx.createRadialGradient(x-2,y+3,r*.13,x,y,r)
    smoke.addColorStop(0,'rgba(89,89,94,.66)')
    smoke.addColorStop(.42,'rgba(150,150,152,.43)')
    smoke.addColorStop(.69,'rgba(193,193,194,.23)')
    smoke.addColorStop(1,'rgba(166,166,168,0)')
    ctx.globalAlpha=opacity
    ctx.fillStyle=smoke
    ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  ctx.restore()
  ctx.save()
  ctx.globalCompositeOperation='screen'
  for(let i=0;i<(compact?6:9);i++){
    const theta=i*2.39996
    const r=(15+(i%4)*9)*travel
    const x=Math.cos(theta)*r
    const y=-8-Math.abs(Math.sin(theta))*r-12*t
    stroke(ctx,i%3===0?'#fff':'#d4d4d4',1.0,opacity*.70,c=>{c.moveTo(x,y);c.lineTo(x+Math.cos(theta)*4,y-3)})
  }
  ctx.restore()
}

function ariaRift(ctx,fx,match,{compact,reducedMotion,feetOffset}){
  const x=fx.portalX,y=fx.portalY
  if(![x,y].every(Number.isFinite))return
  const burst=fx.cue==='aria-portal-burst'
  const index=clamp(Number(fx.index)||0,0,2)
  const t=clamp(fx.age/fx.duration)
  const pal=ariaPalette(fx.variant??'charged')
  const finale=burst&&index===2&&fx.hit!==false
  const alpha=(burst?(1-t)**1.25:(.56+.40*ease(t)))*(reducedMotion?.69:1)
  const width=(15+index*5)*(compact?.93:1)+(!reducedMotion&&burst?5*ease(t):0)
  const height=width*.35
  if(!burst&&!reducedMotion&&fx.age<.24){
    const point=ariaPowerHands(match.players?.[fx.fighter],feetOffset,true)[0]
    const sx=point?.x??fx.sourceX,sy=point?.y??fx.sourceY
    if([sx,sy].every(Number.isFinite)){
      const dx=x-sx,dy=y-sy,take=ease(Math.min(1,fx.age/.17))
      const route=q=>[sx+dx*q,sy+dy*q-23*4*q*(1-q)]
      const prev=route(Math.max(0,take-.21)),next=route(take)
      ctx.save()
      ctx.globalCompositeOperation='screen'
      stroke(ctx,pal.outer,1.0,alpha*.63,c=>{c.moveTo(...prev);c.lineTo(...next)})
      ctx.translate(...next)
      binaryStreaks(ctx,pal,alpha*.80,{count:2,run:12,phase:t})
      ctx.restore()
    }
  }
  ctx.save()
  ctx.translate(x,y)
  ctx.globalCompositeOperation='screen'
  const g=ctx.createRadialGradient(0,0,0,0,0,width)
  g.addColorStop(0,pal.outer+'78')
  g.addColorStop(.75,pal.outer+'35')
  g.addColorStop(1,pal.haze)
  ctx.save()
  ctx.scale(1,height/width)
  ctx.globalAlpha=alpha
  ctx.fillStyle=g
  ctx.fillRect(-width,-width,2*width,2*width)
  ctx.restore()
  stroke(ctx,pal.outer,1.8,alpha*.86,c=>c.ellipse(0,0,width,height,0,0,TAU))
  stroke(ctx,pal.core,.9,alpha*.88,c=>c.ellipse(0,0,width*.84,height*.67,0,.11,Math.PI*1.73))
  ctx.font=`700 ${compact?8:9}px monospace`
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillStyle=pal.core
  const amount=reducedMotion?4:6+index
  for(let i=0;i<amount;i++){
    const angle=i*TAU/amount+(reducedMotion?0:t*.80)
    ctx.globalAlpha=alpha*(Math.sin(angle)>0?.93:.62)
    ctx.fillText(String((i+index)%2),Math.cos(angle)*width*.94,Math.sin(angle)*height*1.27)
  }
  if(finale){
    // The binary core remains legible inside the much larger expanding shell.
    const expansion=reducedMotion?.58:ease(Math.min(1,t*2.65))
    ariaForceShell(ctx,0,-26,38+56*expansion,58+44*expansion,(1-t)**1.45*.95,t,{compact,reducedMotion,front:false})
    if(!reducedMotion)ariaFinalSmoke(ctx,t,compact)
    ariaFinalBurst(ctx,t,pal,{compact,reducedMotion})
  }
  // A brief upward seam links the rift to the exact physics contact. The
  // closing portal stays on its cast coordinate; it never follows knees.
  if(burst&&!reducedMotion&&fx.contact){
    const dx=fx.contact.x-x,dy=fx.contact.y-y
    const a=alpha*.81
    if(finale)stroke(ctx,pal.outer,5.2,a*.43,c=>{
      c.moveTo(0,-2);c.quadraticCurveTo(dx*.58+3,dy*.43,dx,dy)
    })
    stroke(ctx,pal.outer,finale?2.6:1.5,a,c=>{c.moveTo(0,-2);c.quadraticCurveTo(dx*.51+4,dy*.55,dx,dy)})
    stroke(ctx,pal.core,finale?1.35:1.05,a*.85,c=>{c.moveTo(-1,-1);c.lineTo(dx*.69,dy*.75)})
  }
  ctx.restore()
}

function actorAccent(ctx,match,compact,reducedMotion,feetOffset){
  for(const point of powerLimbPoints(match,feetOffset)){
    const pal=point.char==='aria'?ariaPalette(point.variant):PALETTE[point.char]
    if(!pal)continue
    ctx.save()
    ctx.translate(point.x,point.y)
    ctx.globalCompositeOperation='screen'
    const strength=point.strength*(reducedMotion?.40:.76)
    const chargedAria=point.char==='aria'&&ariaCharged(point.variant)
    if(chargedAria){
      sphere(ctx,0,0,compact?18:21,pal,strength*.75)
      sphere(ctx,0,0,6,pal,strength*.94)
      if(!reducedMotion){
        ctx.globalAlpha=strength*.48
        ctx.fillStyle=pal.core
        ctx.beginPath()
        ctx.ellipse(0,0,2.7,1.45,(point.side??1)*-.44,0,TAU)
        ctx.fill()
      }
    }else sphere(ctx,0,0,compact?11:13,pal,strength*.62)
    if(point.char==='aria'){
      binaryStreaks(ctx,pal,strength,{count:reducedMotion?2:3,run:14,slant:(point.side??1)*-.42,font:8})
    }else diamond(ctx,point.warm?pal.mid:pal.core,0,0,1.6,strength)
    ctx.restore()
  }
}

const CONTACT_HIT={outer:'#b37d52',mid:'#ffddbb',core:'#fff5dc',haze:'#b37d5200'}
const CONTACT_BLOCK={outer:'#527bb3',mid:'#b5e2ff',core:'#e0f5ff',haze:'#527bb300'}

/** A short limb/contact pair; no inferred second hit or full-sprite flash. */
export function drawPairedContact(ctx,contact,age,duration,{power=false,compact=false,reducedMotion=false,tint=null}={}){
  if(!contact||![contact.x,contact.y,age,duration].every(Number.isFinite)||age<0||duration<=0||age>=duration)return
  const fade=(1-age/duration)**1.7
  const guard=contact.kind==='block',dir=contact.direction<0?-1:1
  const pal=guard?CONTACT_BLOCK:tint??CONTACT_HIT
  const x=contact.x,y=contact.y
  ctx.save()
  ctx.globalCompositeOperation='screen'
  if(contact.sourceMode!=='effect' && [contact.sourceX,contact.sourceY].every(Number.isFinite)){
    const d=Math.hypot(contact.sourceX-x,contact.sourceY-y)
    if(d>2&&d<105){
      sphere(ctx,contact.sourceX,contact.sourceY,guard?8:9,pal,fade*(reducedMotion?.17:.40))
      if(!reducedMotion&&!tint)diamond(ctx,pal.mid,contact.sourceX,contact.sourceY,1.25,fade*.66)
    }
  }
  if(power||guard){
    ctx.translate(x,y)
    sphere(ctx,0,0,compact?12:15,pal,fade*(reducedMotion?.24:.58))
    if(tint){
      let r=reducedMotion?2.1:3.25
      stroke(ctx,pal.core,1.25,fade*.88,c=>{c.moveTo(-dir*r,1);c.lineTo(dir*r,-1)})
    }else diamond(ctx,pal.core,0,0,reducedMotion?1.4:2.1,fade*.80)
    if(!reducedMotion)stroke(ctx,pal.mid,1.3,fade*.68,c=>{
      if(guard){
        const heading=dir<0?Math.PI:0
        c.arc(0,0,8+3*age/duration,heading-1.05,heading+1.05)
      }else{
        const r=compact?8:11
        c.moveTo(-dir*2,2);c.lineTo(dir*r,-r*.63)
        c.moveTo(-dir*2,-1);c.lineTo(dir*r*.66,r*.73)
      }
    })
  }
  ctx.restore()
}

// A white pressure shell hugs the entire character. Paint underneath the
// sprites and reserve its foreground layer for the narrow foot wave / edge.
function ariaForceShell(ctx,x,y,w,h,amount,time,{compact,reducedMotion,front}){
  if(amount<.012)return
  ctx.save()
  ctx.translate(x,y)
  ctx.globalCompositeOperation='screen'
  if(!front){
    ctx.save()
    ctx.scale(1,h/w)
    sphere(ctx,0,0,w*1.45,ARIA_WHITE,amount*(reducedMotion?.31:.58))
    ctx.restore()
    if(!reducedMotion){
      const count=compact?15:21
      for(let i=0;i<count;i++){
        const side=i%2?1:-1
        const spread=.28+(i%8)*.095
        const progress=(time*2.1+i*.283)%1
        const head=h*(.76-1.8*progress)
        const x0=side*w*spread*(.72+.28*progress)
        const trail=h*(.22+(i%4)*.095)
        if(i%3===0){
          stroke(ctx,'#e1e4f3',2.9,amount*.31*(1-progress),c=>{
            c.moveTo(x0*.67,Math.min(h,head+trail));c.quadraticCurveTo(x0*.92,head+trail*.35,x0,head)
          })
        }
        stroke(ctx,'#fff',i%3===0?1.4:.75,amount*.76*Math.sin(progress*Math.PI),c=>{
          c.moveTo(x0*.67,Math.min(h,head+trail));c.quadraticCurveTo(x0*.92,head+trail*.35,x0,head)
        })
      }
    }
  }
  if(front){
    const scale=1+(reducedMotion?.14:ease(time)*.40)
    stroke(ctx,'#f3f4ff',reducedMotion?1:2,amount*.73,c=>c.ellipse(0,h*.73,w*scale,w*.25,0,0,TAU))
    if(!reducedMotion)stroke(ctx,'#d9dded',.83,amount*.59,c=>c.ellipse(0,h*.72,w*(scale+.18),w*.34,0,0,TAU))
  }else{
    const ripple=reducedMotion?0:Math.sin(time*TAU)*.07
    for(const side of [-1,1]){
      const arc=c=>{
        c.moveTo(side*w*.52,h*.87)
        c.bezierCurveTo(side*w*1.22,h*.43,side*w*(.96+ripple),-h*.53,side*w*.18,-h*1.12)
      }
      if(!reducedMotion)stroke(ctx,'#d3d8eb',6,amount*.20,arc)
      stroke(ctx,'#fff',reducedMotion?1.15:2.15,amount*(reducedMotion?.57:.93),arc)
    }
  }
  ctx.restore()
}

function ariaActorShell(ctx,match,compact,reducedMotion,feetOffset,front){
  const events=match.powerEffects??[]
  const windup=events.findLast(fx=>fx.cue==='aria-power-windup'&&fx.variant==='charged'&&fx.duration>.45)
  const final=events.findLast(fx=>fx.cue==='aria-portal-burst'&&fx.variant==='charged'&&fx.index===2&&fx.hit)
  const fx=final??windup, actor=match.players?.[fx?.fighter]
  if(!actor||!fx||fx.age>=fx.duration)return
  if(!final&&actor.state!=='aria-power-windup'&&!actor.strike?.powerSpec&&!match.powerSequence)return
  const time=clamp(fx.age/fx.duration)
  const buildup=ease(clamp(time/.48))
  const force=final?(1-time)**1.42:buildup*(1-Math.max(0,(time-.59)/.41)**1.35)
  const feet=actor.y+(feetOffset?.(actor.x)??0)
  ariaForceShell(ctx,actor.x,feet-79,final?64:56+buildup*9,final?100:93+buildup*13,force*(reducedMotion?.52:1),time,{front,compact,reducedMotion})
  // Give the charge weight at her feet: one outward pressure wave, not a
  // repeated white flash. The existing finale keeps its own silhouette.
  if(final||!front||reducedMotion)return
  const wave=clamp((time-.29)/.47)
  if(wave<=0||wave>=1)return
  const spread=30+86*ease(wave)
  const pulse=Math.sin(Math.PI*wave)*(1-wave*.6)
  ctx.save()
  ctx.globalCompositeOperation='screen'
  stroke(ctx,'#d6dfed',5.6,pulse*.41,c=>c.ellipse(actor.x,feet-2,spread,spread*.20,0,0,TAU))
  stroke(ctx,'#fff',1.7,pulse*.95,c=>c.ellipse(actor.x,feet-2,spread,spread*.20,0,0,TAU))
  ctx.restore()
}

// One smooth light envelope, not repeated full-screen flashes. Behind fighters
// and UI; reduced motion keeps a static wash without moving bands or particles.
function drawAriaChargeSurge(ctx,fx,width,height,y,reduced,projection,actor){
  const t=clamp(fx.age/fx.duration)
  const swell=reduced?envelope(t,.54):ease(clamp(t/.38))*(1-Math.max(0,(t-.52)/.48)**1.42)
  const hands=actor?ariaPowerHands(actor,projection?.feetOffset):[]
  const average=(key,fallback)=>hands.length?hands.reduce((sum,p)=>sum+p[key],0)/hands.length:fallback
  const x=projection ? width/2+(average('x',fx.sourceX)-projection.cameraX)*projection.scale : width/2
  y=projection ? y+(average('y',fx.sourceY)-projection.floor)*projection.scale : y-height*.29
  const size=Math.hypot(width,height)
  const radius=size*(reduced?.52:.38+ease(t)*.46)
  ctx.save()
  if(!reduced){
    const contrast=ctx.createRadialGradient(x,y,radius*.15,x,y,radius*.78)
    contrast.addColorStop(0,'rgba(9,12,28,0)')
    contrast.addColorStop(.50,'rgba(9,12,28,.30)')
    contrast.addColorStop(1,'rgba(9,12,28,.85)')
    ctx.globalAlpha=swell
    ctx.fillStyle=contrast
    ctx.fillRect(0,0,width,height)
  }
  ctx.globalCompositeOperation='screen'
  ctx.globalAlpha=swell*(reduced?.35:1)
  const wash=ctx.createRadialGradient(x,y,0,x,y,radius)
  wash.addColorStop(0,'rgba(255,255,255,.83)')
  wash.addColorStop(.21,'rgba(238,238,243,.48)')
  wash.addColorStop(.60,'rgba(222,226,237,.18)')
  wash.addColorStop(1,'rgba(222,226,237,0)')
  ctx.fillStyle=wash
  ctx.fillRect(0,0,width,height)
  if(!reduced){
    const curve=size*(.10+.78*ease(t))
    for(let i=0;i<3;i++){
      const tilt=(i-1)*.22,y0=y+(i-1)*curve*.23
      stroke(ctx,'#eceefb',size*(.012-i*.002),swell*.14,c=>{
        c.moveTo(x-curve,y0-curve*tilt)
        c.quadraticCurveTo(x-curve*.28,y0+curve*.33,x+curve,y0-curve*(.19-tilt))
      })
      stroke(ctx,'#fff',Math.max(1,size*.002),swell*(i===1?.71:.38),c=>{
        c.moveTo(x-curve,y0-curve*tilt)
        c.quadraticCurveTo(x-curve*.28,y0+curve*.33,x+curve,y0-curve*(.19-tilt))
      })
    }
    for(let i=0;i<14;i++){
      const angle=i*2.399, r=curve*(.17+(i%6)*.13)
      const px=x+Math.cos(angle)*r,py=y+Math.sin(angle)*r*.68
      stroke(ctx,'#fff',Math.max(1,size*.001),swell*(.26+(i%4)*.11),c=>{
        c.moveTo(px,py);c.lineTo(px+Math.cos(angle)*size*.033,py+Math.sin(angle)*size*.029)
      })
    }
  }
  ctx.restore()
}

export function drawAriaStageLight(ctx,match,width,height,anchorY,reducedMotion=false,projection){
  const actorIndex=match.players?.findIndex(p=>p.state==='aria-power-windup')??-1
  const actor=match.players?.[actorIndex]
  let amount=actor?.frame>=0?Math.min(1,actor.frame/.16)*.76:0
  let variant=actor?.powerVariant??actor?.ariaPowerVariant??match.practiceAriaVariant
  const seq=match.powerSequence
  if(seq?.character==='aria'&&ariaCharged(seq.variant??variant)){
    variant=seq.variant??variant
    amount=Math.max(amount,.24)
  }
  for(const fx of match.powerEffects??[]){
    if(fx.character!=='aria'||!Number.isFinite(fx.age))continue
    if(fx.cue==='aria-power-windup'&&actor?.state==='aria-power-windup')variant=fx.variant??variant
    if(fx.cue==='aria-power-windup'&&ariaCharged(fx.variant)&&fx.duration>.40&&(actor||seq||match.players?.[fx.fighter]?.strike?.powerSpec)){
      drawAriaChargeSurge(ctx,fx,width,height,anchorY,reducedMotion,projection,actor)
    }
    if(!['aria-binary-bomb','aria-portal-burst'].includes(fx.cue))continue
    const t=clamp(fx.age/Math.min(.52,fx.duration))
    const strength=(.42+.58*Math.min(1,t/.13))*(1-t)**1.46*(fx.index===2?1:.64)
    if(strength>amount){amount=strength;variant=fx.variant??(fx.cue==='aria-portal-burst'?'charged':variant)}
  }
  if(amount<.01)return
  const pal=ariaPalette(variant)
  const edge=Math.min(width*(reducedMotion?.32:.37),height*(reducedMotion?.43:.47))
  ctx.save()
  ctx.globalCompositeOperation='screen'
  ctx.globalAlpha=amount*(reducedMotion?.37:.90)
  for(const x of [0,width]){
    const y=anchorY-height*(reducedMotion?.15:.21)
    const g=ctx.createRadialGradient(x,y,0,x,y,edge)
    g.addColorStop(0,pal.outer+'be')
    g.addColorStop(.48,pal.outer+'45')
    g.addColorStop(1,pal.haze)
    ctx.fillStyle=g
    ctx.fillRect(x-edge,y-edge,edge*2,edge*2)
  }
  ctx.restore()
}

/**
 * Draw inside the game's existing world transform. Casts go behind fighters;
 * confirmed impact details are separate, short and local.
 */
export function drawPowerVfx(ctx,match,{pass='front',compact=false,reducedMotion=false,feetOffset=null}={}){
  ariaActorShell(ctx,match,compact,reducedMotion,feetOffset,pass==='front')
  if(pass==='front')actorAccent(ctx,match,compact,reducedMotion,feetOffset)
  const budget=reducedMotion?3:compact?4:7
  const list=match.powerEffects??[]
  for(let i=Math.max(0,list.length-12);i<list.length;i++){
    const fx=list[i],isCast=fx.kind==='power-start',isGather=fx.cue==='aria-binary-gather'
    if(fx.cue.startsWith('overload-')||fx.cue.startsWith('double-impact-'))continue
    const isRift=fx.cue==='aria-portal-cast'||fx.cue==='aria-portal-burst'
    const contact=fx.contact
    if(![fx.age,fx.duration].every(Number.isFinite)||fx.age<0||fx.duration<=0||fx.age>=fx.duration)continue
    if(isRift&&pass==='back'){
      ariaRift(ctx,fx,match,{compact,reducedMotion,feetOffset})
      continue
    }
    if(pass==='back'?!isGather:isGather)continue
    if(!isGather&&(!contact||fx.hit===false||(!isCast&&fx.kind!=='power-beat')))continue
    const char=fx.character==='black'?'joziel':fx.character
    const pal=char==='aria'?ariaPalette(fx.variant):PALETTE[char]
    if(!pal)continue
    if(fx.cue==='blue-inferno-rain'){
      if(match.practiceReceiverFx||match.livePowers)continue
      if(contact?.kind!=='block'&&Number.isFinite(contact?.x)&&Number.isFinite(contact?.y))
        drawPlasmaImpact(ctx,contact,fx,reducedMotion)
      continue
    }
    if(!isGather){
      drawPairedContact(ctx,contact,fx.age,Math.min(fx.duration,.155),{power:true,compact,reducedMotion,tint:char==='aria'?pal:null})
      if(isCast||contact.kind==='block'||fx.cue==='ladder-shot-3')continue
    }
    const gatherPoint=isGather?ariaPowerHands(match.players?.[fx.fighter],feetOffset)[0]:null
    const groundPillar=(fx.cue==='blue-pillar'||fx.cue.startsWith('blue-inferno-'))&&contact?.sourceMode==='effect'
    const x=gatherPoint?.x??(isGather?fx.sourceX:contact.x)
    // Plant the blue pillar at the receiving fighter's foot, not at midair.
    const y=gatherPoint?.y??(isGather?fx.sourceY:groundPillar?contact.sourceY:contact.y)
    if(![x,y].every(Number.isFinite))continue
    const effect={...fx,x,y,sourceX:contact?.sourceX??fx.sourceX,sourceY:contact?.sourceY??fx.sourceY}
    const t=clamp(fx.age/fx.duration)
    ctx.save()
    ctx.translate(x,y)
    ctx.scale((contact?.direction??fx.direction??fx.facing)<0?-1:1,1)
    ctx.lineCap='round'
    ctx.lineJoin='round'
    ctx.globalCompositeOperation=reducedMotion?'screen':'lighter'
    if(char==='joziel'&&fx.cue.startsWith('spiral-air-')){
      drawSharedFlameVolume(ctx,{x:0,y:0,r:fx.cue==='spiral-air-finish'?56:fx.cue==='spiral-air-first'?32:19,
       age:fx.age,power:(1-t)**1.4,d:1,back:true,captured:false},reducedMotion)
    }
    else if(reducedMotion&&!isGather&&char!=='aria')sphere(ctx,0,0,16,pal,envelope(t)*.24)
    else if(char==='joziel')joziel(ctx,effect,t,pal,budget)
    else if(char==='nayla')nayla(ctx,effect,t,pal,budget)
    else if(char==='lore')lore(ctx,effect,t,pal,budget)
    else if(char==='aria')aria(ctx,effect,t,pal,budget,reducedMotion)
    ctx.restore()
  }
}

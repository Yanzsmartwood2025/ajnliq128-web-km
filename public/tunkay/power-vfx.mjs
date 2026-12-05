import {powerLimbPoints} from './limb-light.mjs'

// Render only: the engine owns trigger, contact, damage and timing. Coordinates
// are already in world space; never spawn a new hit or move either fighter here.
const TAU=2*Math.PI
const PALETTE=Object.freeze({
  joziel:{outer:'#357bff',mid:'#86dbff',core:'#f1fcff',haze:'rgba(72,147,255,0)'},
  nayla:{outer:'#50cbff',mid:'#ffca73',core:'#fff9df',haze:'rgba(81,202,255,0)'},
  lore:{outer:'#abbaf2',mid:'#e1e7ff',core:'#fffafa',haze:'rgba(215,230,255,0)'},
  aria:{outer:'#56cfff',mid:'#b6e6ff',core:'#f4fdff',haze:'rgba(65,183,255,0)'},
})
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
  const pillar=fx.cue==='blue-pillar'||fx.cue==='final-cry'
  const radius=pillar?39:26
  const peak=envelope(t,.08),swell=ease(t)
  steam(ctx,t,radius*1.28,4)
  if(pillar){
    const height=(fx.cue==='final-cry'?88:71)*(1+t*.19)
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
function code(ctx,t,pal,count,span,alpha){
  ctx.font='700 9px monospace'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillStyle=pal.core
  ctx.globalAlpha=alpha
  for(let i=0;i<count;i++){
    const angle=i*TAU/count-.51
    ctx.fillText(String(i%2),Math.cos(angle)*span,Math.sin(angle)*span*.77-t*9)
  }
}
function binaryCloud(ctx,t,r,pal,budget,alpha,spinning=true){
  const rows=budget>4?3:2
  for(let i=0;i<rows;i++){
    const pitch=(i-(rows-1)*.5)*.57
    const slice=Math.sqrt(1-pitch*pitch)
    ctx.save()
    ctx.translate(Math.sin(t*3+i)*r*.085,pitch*r*.63)
    ctx.scale(1,slice*.27+.15)
    circle(ctx,i%2?pal.mid:pal.outer,r*slice,1.35,alpha*.51,-.21,TAU-.15)
    ctx.restore()
    if(!spinning)continue
    const dots=budget+1
    ctx.fillStyle=pal.core
    ctx.font='700 10px monospace'
    ctx.textAlign='center';ctx.textBaseline='middle'
    for(let j=0;j<dots;j++){
      const phase=j*TAU/dots+t*(i%2?-1.9:2.4)+i*.93
      const back=(Math.sin(phase)+1)*.5
      ctx.globalAlpha=alpha*(.16+back*.64)
      ctx.fillText(String((i+j)%2),Math.cos(phase)*r*slice,Math.sin(phase)*r*.22+pitch*r*.63)
    }
  }
}
function aria(ctx,fx,t,pal,budget,reducedMotion){
  const a=envelope(t,.105), r=12+ease(t)*29
  if(fx.cue==='aria-binary-gather'){
    const radius=27-10*ease(t)
    sphere(ctx,0,0,radius*.73,pal,a*.38)
    binaryCloud(ctx,t,radius,pal,budget,a*.73,!reducedMotion)
    return
  }
  if(fx.cue==='aria-binary-bomb'){
    const radius=14+ease(t)*47
    sphere(ctx,0,0, radius*.75,pal,a*.55)
    binaryCloud(ctx,t,radius,pal,budget,a,!reducedMotion)
    circle(ctx,pal.mid,radius*.97,1.9-t,a*.63)
    stroke(ctx,pal.core,1.75,a*.80,c=>{
      c.moveTo(-radius*.50,0);c.lineTo(0,-radius*.35);c.lineTo(radius*.50,0);c.lineTo(0,radius*.35);c.closePath()
    })
    embers(ctx,t,pal,budget+1,radius*1.28,false,4)
    return
  }
  sphere(ctx,0,0,fx.cue==='aria-braid-snap'?28:20,pal,a*.38)
  if(fx.cue==='aria-braid-snap'){
    stroke(ctx,pal.outer,2.0-t,a*.80,c=>{c.moveTo(-22,r*.21);c.quadraticCurveTo(-4,-r*.70,23,3)})
    code(ctx,t,pal,budget+1,r*.77,a*.59)
  }else{
    stroke(ctx,pal.mid,1.45,a*.63,c=>{
      c.moveTo(-r*.55,0);c.lineTo(0,-r*.42);c.lineTo(r*.55,0);c.lineTo(0,r*.42);c.closePath()
    })
  }
}

function actorAccent(ctx,match,compact,reducedMotion,feetOffset){
  for(const point of powerLimbPoints(match,feetOffset)){
    const pal=PALETTE[point.char]
    if(!pal)continue
    ctx.save()
    ctx.translate(point.x,point.y)
    ctx.globalCompositeOperation='screen'
    const strength=point.strength*(reducedMotion?.40:.76)
    sphere(ctx,0,0,compact?11:13,pal,strength*.62)
    diamond(ctx,point.warm?pal.mid:pal.core,0,0,1.6,strength)
    ctx.restore()
  }
}

const CONTACT_HIT={outer:'#b37d52',mid:'#ffddbb',core:'#fff5dc',haze:'#b37d5200'}
const CONTACT_BLOCK={outer:'#527bb3',mid:'#b5e2ff',core:'#e0f5ff',haze:'#527bb300'}

/** A short limb/contact pair; no inferred second hit or full-sprite flash. */
export function drawPairedContact(ctx,contact,age,duration,{power=false,compact=false,reducedMotion=false}={}){
  if(!contact||![contact.x,contact.y,age,duration].every(Number.isFinite)||age<0||duration<=0||age>=duration)return
  const fade=(1-age/duration)**1.7
  const guard=contact.kind==='block',dir=contact.direction<0?-1:1
  const pal=guard?CONTACT_BLOCK:CONTACT_HIT
  const x=contact.x,y=contact.y
  ctx.save()
  ctx.globalCompositeOperation='screen'
  if(contact.sourceMode!=='effect' && [contact.sourceX,contact.sourceY].every(Number.isFinite)){
    const d=Math.hypot(contact.sourceX-x,contact.sourceY-y)
    if(d>2&&d<105){
      sphere(ctx,contact.sourceX,contact.sourceY,guard?8:9,pal,fade*(reducedMotion?.17:.40))
      if(!reducedMotion)diamond(ctx,pal.mid,contact.sourceX,contact.sourceY,1.25,fade*.66)
    }
  }
  if(power||guard){
    ctx.translate(x,y)
    sphere(ctx,0,0,compact?12:15,pal,fade*(reducedMotion?.24:.58))
    diamond(ctx,pal.core,0,0,reducedMotion?1.4:2.1,fade*.80)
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

/**
 * Draw inside the game's existing world transform. Casts go behind fighters;
 * confirmed impact details are separate, short and local.
 */
export function drawPowerVfx(ctx,match,{pass='front',compact=false,reducedMotion=false,feetOffset=null}={}){
  if(pass==='front')actorAccent(ctx,match,compact,reducedMotion,feetOffset)
  const budget=reducedMotion?3:compact?4:7
  const list=match.powerEffects??[]
  for(let i=Math.max(0,list.length-12);i<list.length;i++){
    const fx=list[i],isCast=fx.kind==='power-start',isGather=fx.kind==='power-beat'&&fx.cue==='aria-binary-gather'
    const contact=fx.contact
    if(pass==='back'?!isGather:isGather)continue
    if(!isGather&&(!contact||fx.hit===false||(!isCast&&fx.kind!=='power-beat')))continue
    if(![fx.age,fx.duration].every(Number.isFinite)||fx.age<0||fx.duration<=0||fx.age>=fx.duration)continue
    const char=fx.character==='black'?'joziel':fx.character
    const pal=PALETTE[char]
    if(!pal)continue
    if(!isGather){
      drawPairedContact(ctx,contact,fx.age,Math.min(fx.duration,.155),{power:true,compact,reducedMotion})
      if(isCast||contact.kind==='block')continue
    }
    const gatherPoint=isGather?powerLimbPoints(match,feetOffset)[0]:null
    const groundPillar=fx.cue==='blue-pillar'&&contact?.sourceMode==='effect'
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
    if(reducedMotion&&!isGather)sphere(ctx,0,0,16,pal,envelope(t)*.24)
    else if(char==='joziel')joziel(ctx,effect,t,pal,budget)
    else if(char==='nayla')nayla(ctx,effect,t,pal,budget)
    else if(char==='lore')lore(ctx,effect,t,pal,budget)
    else if(char==='aria')aria(ctx,effect,t,pal,budget,reducedMotion)
    ctx.restore()
  }
}

// Small precomputed frames, not a realtime 3D fluid sim. The density field is
// advected backward from the moving head and broken into hot turbulent folds.
const frames=[]
const W=84,H=62,N=16
const min=Math.min,max=Math.max
const clamp=(x)=>max(0,min(x,1))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const hash=(x,y,seed)=>(((Math.imul(x,1597334677)^Math.imul(y,3812015801)^seed)>>>0))
function rand(x,y,seed){
  const h=hash(x,y,seed)
  return ((Math.imul(h^(h>>>16),0x45d9f3b)^(h>>>12))>>>0)/4294967296
}
function noise(x,y,seed){
  const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j)
  return mix(mix(rand(i,j,seed),rand(i+1,j,seed),u),mix(rand(i,j+1,seed),rand(i+1,j+1,seed),u),v)
}
function frame(i){
  if(frames[i])return frames[i]
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(W,H):globalThis.document?.createElement('canvas')
  if(!canvas)return null
  canvas.width=W;canvas.height=H
  const ctx=canvas.getContext('2d'),im=ctx.createImageData(W,H)
  const t=i/N*2*Math.PI, u=Math.cos(t)*1.4,v=Math.sin(t)*1.4
  for(let j=0;j<H;j++)for(let k=0;k<W;k++){
    const x=(k-W*.69)/24,y=(j-H*.5)/24
    const wx=x+(noise(x*2.9+u,y*3+v,543)-.5)*.54
    const wy=y+(noise(x*3.4+v,y*2.8-u,763)-.5)*.65
    const bulb=1-Math.hypot(wx*1.15,wy*1.3)
    const tail=(1-Math.abs(wy+.13*Math.sin(wx*6+t))*1.68-smooth(.22,2.32,-wx))*(1-smooth(-.20,.30,wx))*.72
    const field=max(bulb,tail)
    const warp=noise(wx*5.4-u,wy*5.4+v,172)*.7+noise(wx*11.6+v,wy*12.3+u,215)*.3
    const fold=1-Math.abs(warp-.49)*2.1
    const edge=smooth(-.11,.38,field+(warp-.5)*.50)
    const heat=clamp(field*.51+fold**6*.65+noise(wx*7,wy*7,171)*.09)
    const hot=smooth(.43,.93,heat)
    const cool=smooth(.14,.60,heat)
    const a=(j*W+k)*4
    im.data[a]=36+189*hot+22*(1-cool)
    im.data[a+1]=64+111*cool+78*hot
    im.data[a+2]=190+65*cool
    im.data[a+3]=255*edge*(.18+.81*heat)
  }
  ctx.putImageData(im,0,0)
  return frames[i]=canvas
}
const cycle=(t)=>((Math.floor(t)%N)+N)%N
export function drawPlasmaOrb(ctx,s,power,reduced){
  ctx.save()
  ctx.translate(s.x,s.y);ctx.rotate(s.angle)
  // Keep the brightest half just behind the actual point of contact.
  const alpha=power*smooth(0,.17,s.t)
  const phase=reduced?0:s.t*10+s.index*3
  const tex=frame(cycle(phase))
  const g=ctx.createRadialGradient(-10,0,0,-10,0,28)
  g.addColorStop(0,'#48baff91');g.addColorStop(.43,'#376dff54');g.addColorStop(1,'#2b43ff00')
  ctx.globalAlpha=alpha*.72;ctx.fillStyle=g;ctx.fillRect(-39,-29,58,58)
  if(tex){
    ctx.globalAlpha=alpha
    ctx.drawImage(tex,-58,-22,73,44)
  }
  if(s.core){
    // A light-facing hotspot and cobalt falloff read as a rounded nucleus.
    const core=ctx.createRadialGradient(-7,-3,.7,-4,0,15)
    core.addColorStop(0,'#ffffff');core.addColorStop(.17,'#d1f7ff')
    core.addColorStop(.40,'#4bd0ffc5');core.addColorStop(.72,'#285de877');core.addColorStop(1,'#274ef000')
    ctx.globalAlpha=alpha*.83
    ctx.fillStyle=core;ctx.fillRect(-21,-17,35,34)
  }
  ctx.fillStyle='#73caff'
  for(let i=0;i<(reduced?3:8);i++){
    const life=(s.t*.91+i*.147)%1
    const x=-13-i*3-life*25,y=(rand(i,s.index,21)-.50)*(24+22*life)
    ctx.globalAlpha=alpha*(1-life)*.68
    ctx.fillRect(x,y,1.4+(1-life)*1.7,.65)
  }
  ctx.restore()
}

// Branches share actual strike points on the main channel, then taper.
function channel(ax,ay,bx,by,seed,variance,steps){
  const dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy)||1
  return Array.from({length:steps+1},(_,i)=>{
    const t=i/steps
    const j=(rand(i,1,seed)-.5)*variance*Math.sin(t*Math.PI)**.45
    return [mix(ax,bx,t)-dy/l*j,mix(ay,by,t)+dx/l*j]
  })
}
function stroke(ctx,points,width,color,opacity){
  ctx.globalAlpha=opacity;ctx.strokeStyle=color;ctx.lineWidth=width
  ctx.beginPath();ctx.moveTo(...points[0])
  for(let i=1;i<points.length;i++)ctx.lineTo(...points[i])
  ctx.stroke()
}
export function drawPlasmaLightning(ctx,f,reduced,compact){
  const elapsed=max(0,f.time-.19)
  const period=.31
  const phase=reduced?2:Math.floor(elapsed/period)
  const life=reduced?.31:elapsed%period/period
  const brightness=reduced?.55:smooth(0,.12,life)*(1-.68*smooth(.30,1,life))
  const {center,cy,rx,ry,power}=f
  ctx.lineCap='round';ctx.lineJoin='round'
  for(let k=0;k<(reduced?1:2);k++){
    const seed=(phase+1)*3817+k*11261
    const side=(phase+k)%2?-1:1
    const ax=center+rx*(.25+rand(k,1,seed)*.35)*side
    const ay=cy-ry*(.77-rand(k,2,seed)*.16)
    const bx=center-rx*(.38+rand(k,3,seed)*.34)*side
    const by=cy+ry*(.47+rand(k,4,seed)*.3)
    const major=k===0
    const p=channel(ax,ay,bx,by,seed,major?20:14,compact?19:26)
    const a=power*brightness*(major?.87:.49)
    stroke(ctx,p,major?11:7,'#274bfd',a*.17)
    stroke(ctx,p,major?4:2.2,'#338fff',a*.53)
    stroke(ctx,p,major?1.15:.63,'#c9f3ff',a)
    for(let h=0;h<(reduced?3:6);h++){
      const [x,y]=p[Math.floor((h+1)/(reduced?4:7)*(p.length-1))]
      const s=(h+k)%2?-1:1
      const ex=x+s*(18+rand(h,5,seed)*34),ey=y+11+rand(h,6,seed)*39
      const fork=channel(x,y,ex,ey,seed+2659*(h+1),10,11)
      stroke(ctx,fork,2.15,'#3e8dff',a*.28)
      stroke(ctx,fork,.63,'#a4d9ff',a*.69)
      if(!reduced&&h%2===0){
        const [fx,fy]=fork[6]
        const split=channel(fx,fy,fx+s*14,fy-13,seed+6367*h,7,7)
        stroke(ctx,split,.47,'#72b9ff',a*.50)
      }
    }
  }
}

export function drawPlasmaImpact(ctx,contact,fx,reduced){
  const life=clamp(fx.age/.14)
  if(life>=1)return
  const a=(1-life)**1.6
  const radius=11+life*12
  ctx.save();ctx.translate(contact.x,contact.y)
  ctx.globalCompositeOperation='screen';ctx.globalAlpha=a*(reduced?.55:.88)
  const g=ctx.createRadialGradient(0,0,0,0,0,radius)
  g.addColorStop(0,'#f0fbff');g.addColorStop(.26,'#74dbffe8');g.addColorStop(1,'#3954ff00')
  ctx.fillStyle=g;ctx.fillRect(-radius,-radius,radius*2,radius*2)
  const tex=frame(cycle((fx.index??0)*3+life*9))
  if(tex&&!reduced){
    ctx.rotate(life*.9+(fx.index??0)*2.13)
    ctx.globalAlpha=a*.73
    ctx.drawImage(tex,-radius*1.4,-radius,radius*2.8,radius*2)
  }
  ctx.restore()
}

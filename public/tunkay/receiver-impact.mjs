import {drawPlasmaOrb} from './blue-plasma.mjs?v=2'

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const type=(fighter,blue,binary)=>fighter==='aria'?'digital':fighter==='joziel'||fighter==='black'||blue?'flame':binary?'bits':null
export const receiverFxActive=match=>Boolean(match.livePowers||match.practiceReceiverFx)
const flameBeats=new Set(['blue-inferno-rain','blue-inferno-launch','blue-pillar','final-cry'])

// Presentation only, for confirmed hits. Geometry stays with combat.
export function receiverImpacts(match){
  if(!receiverFxActive(match))return []
  const raw=[
    ...(match.blueShotFx??[]).filter(e=>e.kind==='impact'&&Number.isInteger(e.target))
      .map(e=>({...e,blueFire:e.style!=='digital'&&e.style!=='binary',anchor:e.anchor??e.x})),
    ...(match.powerEffects??[]).filter(e=>flameBeats.has(e.cue)&&e.hit&&e.contact?.kind!=='block'&&e.contact)
      .map(e=>({...e,...e.contact,blueFire:true,anchor:e.x})),
    ...(match.hitBursts??[]).filter(e=>!e.blocked&&e.contact?.kind==='hit'&&(e.blueFire||match.practiceReceiverFx))
      .map(e=>({...e,...e.contact,anchor:e.x+e.direction*15})),
  ]
  const result=[]
  for(const e of raw){
    const actor=match.players[e.target],material=type(match.fighters[e.target],e.blueFire,e.binary||e.style==='digital')
    if(!actor||!material||!Number.isFinite(e.x)||!Number.isFinite(e.y)||e.age<0||e.age>.245)continue
    const x=actor.x+clamp(e.x-e.anchor,-19,19)
    const y=clamp(e.y,actor.y-(material==='digital'?143:122),actor.y-28)
    const value={...e,x,y,material,life:e.age/.245}
    if(!result[e.target]||result[e.target].age>=e.age)result[e.target]=value
  }
  return result
}

let mask
function canvasMask(){
  if(mask)return mask
  if(typeof OffscreenCanvas==='function')mask=new OffscreenCanvas(192,192)
  else if(globalThis.document){ mask=document.createElement('canvas');mask.width=mask.height=192 }
  return mask
}
const noise=i=>((Math.imul(i+153,0x45d9f3b)>>>4)%181)/181
export function drawDigitalHitSprite(ctx,img,sx,sy,sw,sh,left,top,width,height,fx,reduced){
  if(fx?.material!=='digital'||reduced||fx.life>.73||!canvasMask())return false
  const c=mask.getContext('2d'),k=192
  const x=(fx.x-left)*k/width,y=(fx.y-top)*k/height
  c.globalCompositeOperation='source-over'
  c.globalAlpha=1;c.clearRect(0,0,k,k)
  c.drawImage(img,sx,sy,sw,sh,0,0,k,k)
  c.globalCompositeOperation='destination-out'
  for(let i=0;i<37;i++){
    const a=i*2.399963,d=5+20*noise(3*i)
    const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d*.87
    const size=2+4*noise(i*5)
    c.globalAlpha=(1-fx.life)**1.26*(.45+.55*noise(i*7))
    c.fillRect(Math.floor(px/4)*4,Math.floor(py/4)*4,size,size*.86)
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over'
  ctx.drawImage(mask,left,top,width,height)
  return true
}
export function drawReceiverImpact(ctx,fx,reduced){
  const {x,y,life:t,material,direction=1}=fx
  ctx.save();ctx.translate(x,y)
  const fade=(1-t)**1.3
  if(fx.blueFire&&material==='digital'&&t<.72){
    ctx.save()
    ctx.globalCompositeOperation='screen';ctx.scale(.60+fade*.15,.62)
    drawPlasmaOrb(ctx,{x:0,y:-2-t*8,t:.48+t*.4,angle:-1.44,index:9,core:t<.13},
      (1-t/.72)**2*.78,reduced)
    ctx.restore()
  }
  if(material==='digital'||material==='bits'){
    const glow=ctx.createRadialGradient(0,0,1,0,0,30)
    glow.addColorStop(0,'#ecf9ffab');glow.addColorStop(.31,'#98d9ff65');glow.addColorStop(1,'#64a4ff00')
    ctx.globalCompositeOperation='screen';ctx.fillStyle=glow;ctx.globalAlpha=fade*.74
    ctx.fillRect(-32,-32,64,64)
    ctx.globalCompositeOperation='source-over';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='bold 10px ui-monospace, monospace'
    for(let i=0;i<(reduced?7:16);i++){
      const a=i*2.399963,d=4+16*noise(i*4)+t*(18+10*noise(i*9))
      const px=Math.cos(a)*d+direction*t*12,py=Math.sin(a)*d*.86-t*12
      ctx.fillStyle=i%3?'#d8f8ff':'#89c9ff'
      ctx.globalAlpha=fade*(.62+.36*noise(i*6))
      ctx.strokeStyle='#234473';ctx.lineWidth=1.8
      const digit=String(i%2)
      ctx.strokeText(digit,px,py);ctx.fillText(digit,px,py)
    }
  }else{
    // Stop the incoming projectile at the surface; the receiver sheds a
    // vertical lick of flame and cooler smoke rather than another projectile.
    const smoke=ctx.createRadialGradient(0,-t*16,1,0,-t*16,21+13*t)
    smoke.addColorStop(0,'#50658cbb');smoke.addColorStop(.45,'#34476e95');smoke.addColorStop(1,'#33425a00')
    ctx.fillStyle=smoke;ctx.globalAlpha=fade*.65
    ctx.fillRect(-35,-51,70,81)
    ctx.globalCompositeOperation='screen'
    ctx.scale(.89+fade*.10,.87+fade*.21)
    drawPlasmaOrb(ctx,{x:3*direction,y:-6-t*15,t:.45+t*.5,angle:-Math.PI*.50,index:6,core:t<.17},
      fade*fade*.90,reduced)
  }
  ctx.restore()
}

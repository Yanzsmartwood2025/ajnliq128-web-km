import {drawJozielChargeFlame} from './power-vfx.mjs?v=flama-20261212-r2'
import {drawPlasmaImpact,drawPlasmaOrb} from './blue-plasma.mjs?v=flama-20261212-r2'
const sat=n=>Math.max(0,Math.min(1,n))
function reflected(ctx,x,y,r,h,a){
 if(a<=.002)return
 ctx.save();ctx.translate(x,y);ctx.scale(1,h/r)
 const glow=ctx.createRadialGradient(0,0,0,0,0,r)
 glow.addColorStop(0,'rgba(150,230,255,'+a+')');glow.addColorStop(.36,'rgba(39,123,251,'+(a*.71)+')');glow.addColorStop(1,'rgba(16,78,227,0)')
 ctx.fillStyle=glow;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()
}
export function drawReviewGrabFire(ctx,{x,y,ground,age=0,impact,direction,intensity,priming=false},reduced=false){
 ctx.save()
 ctx.globalCompositeOperation='screen'
 if(priming){
  reflected(ctx,x,y,13,11,.22*intensity)
  ctx.save();ctx.translate(x,y);ctx.scale(.34,.36)
  drawPlasmaOrb(ctx,{x:0,y:0,t:.48+age,angle:-.95,index:8,core:false},.63*intensity,reduced)
  ctx.restore();ctx.restore();return
 }
 const t=sat(age/(impact===2?.35:.24)),fade=(1-t)**1.45
 if(fade<.015){ctx.restore();return}
 const s=impact===2?1:.63
 reflected(ctx,x+direction*(7+t*24),ground-2,(33+90*t)*s,(7+12*t)*s,.34*fade)
 reflected(ctx,x,y,19*s,14*s,.40*fade)
 // Existing blue pillar, widened along the floor and shortened vertically.
 ctx.save();ctx.translate(x,ground-1);ctx.scale((.54+t*.60)*s,(.48+t*.12)*s)
 drawJozielChargeFlame(ctx,0,0,age+.22,fade*.88,false,reduced)
 ctx.restore()
 const n=reduced?8:17
 for(let i=0;i<n;i++){
  const seed=(i*77%37)/37,along=(i%4===0?-1:1)*direction
  const dist=(10+seed*92)*s*(.18+t*.98)
  const g=ctx.createLinearGradient(x+along*dist,ground-2-t*24*seed,x+along*(dist+13+seed*16),ground)
  g.addColorStop(0,'rgba(164,225,255,'+(.63*fade)+')')
  g.addColorStop(.35,'rgba(72,148,255,'+(.47*fade)+')');g.addColorStop(1,'rgba(35,67,255,0)')
  ctx.strokeStyle=g;ctx.lineWidth=.65+s*seed
  ctx.beginPath();ctx.moveTo(x+along*dist,ground-2-t*24*seed)
  ctx.quadraticCurveTo(x+along*(dist+8),ground-2-t*30*seed,x+along*(dist+13+seed*16),ground);ctx.stroke()
 }
 // A tight core at the contact point, after it happens; never hide the pose.
 if(age<.09)drawPlasmaImpact(ctx,{x,y:Math.min(ground-5,y+4)},{age:age+.035,index:8},reduced)
 ctx.restore()
}

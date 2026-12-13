import {drawOriginalChargeCore} from './joziel-original-charge.mjs'
import {OVERLOAD_PACKETS} from './joziel-overload.mjs'
import {drawPlasmaOrb,drawPlasmaImpact} from './blue-plasma.mjs?v=2'

// Pure rendering from confirmed contacts and the current charge pose.
// Blue lens, two-layer tongues and separating embers; no opaque sprite overlays.
const clip=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const lerp=(a,b,t)=>a+(b-a)*t
function flameFold(ctx,x,y,angle,w,h,time,index,strength,core,reduced){
 if(strength<.008)return
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(w,h)
 // The bright part of the authored texture is seven local pixels behind its head.
 drawPlasmaOrb(ctx,{x:7,y:0,t:.44+time,angle:0,index,core},strength,reduced)
 ctx.restore()
}
// Confirmed earlier charges use the same archived aura. Only duration and
// scale differ across the three pulses; the final field stays on Joziel.
const ease=q=>{q=clip(q);return q*q*(3-2*q)}
export function overloadOriginalCharge(s,x,feet){
 const shell=s?.overloadWrap
 if(s?.variant!=='joziel-overload')return null
 const t=s.time
 if(shell?.releasedAt){
  const elapsed=t-shell.releasedAt
  if(elapsed>.37)return null
  return {x:shell.releaseActorCenter??x,feet:shell.releaseActorFeet??feet,scale:1.37+.17*ease(elapsed/.37),
   strength:(1-ease(elapsed/.37)),time:t,step:4,full:.99}
 }
 for(let i=2;i>=0;i--){
  const delta=t-OVERLOAD_PACKETS[i]
  if(delta<-.20)continue
  if(i<2&&delta>.25)break
  const q=ease((delta+.20)/.26)
  return {x,feet,step:i+1,time:t,full:[.59,.80,.99][i],
   scale:[.65,.79,1.37][i]*(.66+.34*q),
   strength:(.36+.64*q)*(i<2?1-ease((delta-.08)/.17):1)}
 }
 if(t>.97&&t<1.78||t>2.68&&t<3.21)
  return {x,feet,step:0,time:t,full:t<2?.59:.80,scale:1,strength:1}
 return null
}
export function drawJozielOverloadFx(ctx,m,{pass='front',compact=false,reducedMotion=false,feetOffset=null,drawCharge=null}={}){
 if(!m.practiceJozielOverload)return
 const s=m.powerSequence
 ctx.save();ctx.globalCompositeOperation='screen'
 if(s?.variant==='joziel-overload'){
  const a=m.players[s.fighter],feet=a.y+(feetOffset?.(a.x)??0)
  const f=overloadOriginalCharge(s,a.x,feet)
  if(f&&f.strength>.005){
   // Same center and scale for rear glow, the stock atlas and the front core.
   ctx.save();ctx.translate(f.x,f.feet-78);ctx.scale(f.scale,f.scale)
   drawOriginalChargeCore(ctx,0,78,f.time,s.direction,f.full,pass,compact,reducedMotion,f.strength)
   drawCharge?.(ctx,0,78,f.time,f.strength,pass==='front',false)
   ctx.restore()
   if(pass==='front'&&ctx.canvas?.dataset&&f.step)ctx.canvas.dataset.originalCharge=String(f.step)
  }
  if(pass==='front'&&s.overloadWrap&&!s.overloadWrap.releasedAt&&ctx.canvas?.dataset)
    ctx.canvas.dataset.overloadShell=String(s.overloadWrap.count)
 }
 if(pass==='back'){ctx.restore();return}
 for(const e of m.powerEffects??[]){
  if(!e.cue?.startsWith('overload-')||!e.contact||e.contact.kind!=='hit')continue
  if(e.cue==='overload-expel'){
   const {x,y}=e.contact
   if(e.age<.24){ctx.save();ctx.translate(x,y);ctx.scale(1.5,1.5)
    drawPlasmaImpact(ctx,{x:0,y:0},{age:e.age*.65,index:3},reducedMotion);ctx.restore()}
   continue
  }
  const {x,y,sourceX:sx,sourceY:sy,direction:d}=e.contact
  const t=clip(e.age/e.duration),strength=(1-t)**1.43
  if(strength<.005)continue
  const energy=e.cue.startsWith('overload-energy-')
  if(energy){
   const k=Number(e.cue.at(-1))
   if(k<3){
    const size=[.83,1.14][k-1]
    ctx.save();ctx.translate(x,y);ctx.scale(size,size)
    drawPlasmaImpact(ctx,{x:0,y:0},{age:e.age*.66,index:k},reducedMotion)
    ctx.restore()
   }
   continue
  }
  const wave=e.cue==='overload-wall-wave'||e.cue==='overload-charge'
  const enclosed=e.cue==='overload-inside'
  if(wave){
   const n=compact?4:6
   const progress=clip(.2+e.age*18)
   for(let k=0;k<n;k++){
    const u=k/n*progress
    const a=Math.atan2(y-sy,x-sx)
    flameFold(ctx,lerp(sx,x,u),lerp(sy,y,u),a-d*.08,
      .58+u*.43,.56+u*.14,e.age*2.25+k*.13,19+k,
      strength*(.48+u*.23),k===n-1,reducedMotion)
   }
  }
  const n=enclosed?7:compact?3:5
  for(let k=0;k<n;k++){
   const u=(k+.5)/n, a=-1.28+(u-.46)*1.77*d
   flameFold(ctx,x+(u-.55)*(enclosed?57:28),y-u*24,a,
     .62+u*.45+(enclosed?.31:0),.70+u*.31,e.age*2.7+k*.13,k+17,
     strength*(.48+u*.22),k===1,reducedMotion)
  }

 }
 ctx.restore()
}

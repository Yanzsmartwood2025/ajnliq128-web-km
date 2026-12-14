import {drawOriginalChargeCore} from './joziel-original-charge.mjs'
import {OVERLOAD_PACKETS} from './joziel-overload.mjs?v=fuego-sobrecarga-fluida-1'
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
// Confirmed earlier charges use the same archived aura. Duration and
// scale differ across the three pulses; the last encloses the rival.
const ease=q=>{q=clip(q);return q*q*(3-2*q)}
export function overloadOriginalCharge(s,attacker,target,feetOffset=null){
 const shell=s?.overloadWrap
 if(s?.variant!=='joziel-overload'||!attacker||!target)return null
 const t=s.time
 const feetAt=p=>p.y+(feetOffset?.(p.x)??0)
 const targetFeet=feetAt(target)
 if(Number.isFinite(shell?.releasedAt)){
  const elapsed=t-shell.releasedAt
  if(elapsed>.44)return null
  // Leave the collapsed sphere at the original capture point, not on
  // Joziel's hand or riding the body that was just expelled.
  return {x:shell.releaseTargetCenter??target.x,feet:shell.releaseTargetFeet??targetFeet,
   scale:1.51+.28*ease(elapsed/.44),strength:1-ease(elapsed/.44),time:t,step:4,full:.99}
 }
 const n=shell?.count??0
 if(n>0&&n<=3){
  const delta=Math.max(0,t-(shell.lastTime??OVERLOAD_PACKETS[n-1]))
  const q=ease(delta/.15)
  // All packets share exactly the same archived charge painter and atlas;
  // only transform and intensity differ. The last cylinder encloses the
  // rival all the way through the enclosed blows until actual expulsion.
  const hold=n===3?1:1-.54*ease((delta-.29)/.20)
  const x=n===3?target.x:lerp(shell.contactX??target.x,target.x,.46*q)
  const feet=n===3?targetFeet:lerp((shell.contactY??targetFeet-78)+78,targetFeet,.34*q)
  return {x,feet,step:n,time:t,full:[.64,.84,.99][n-1],
   scale:[.58,.93,1.51][n-1]*(.91+.09*q),strength:(.90+.10*q)*hold}
 }
 if(t>.97&&t<1.78||t>2.68&&t<3.21)
  return {x:attacker.x,feet:feetAt(attacker),step:0,time:t,full:t<2?.59:.80,scale:1,strength:1}
 return null
}
export function drawJozielOverloadFx(ctx,m,{pass='front',compact=false,reducedMotion=false,feetOffset=null,drawCharge=null}={}){
 const s=m.powerSequence
 const effects=m.powerEffects??[]
 if(s?.variant!=='joziel-overload'&&!effects.some(e=>e.cue?.startsWith('overload-')))return
 ctx.save();ctx.globalCompositeOperation='screen'
 if(s?.variant==='joziel-overload'){
  const f=overloadOriginalCharge(s,m.players[s.fighter],m.players[s.target],feetOffset)
  if(f&&f.strength>.005){
   // Same center and scale for rear glow, the stock atlas and the front core.
   ctx.save();ctx.translate(f.x,f.feet-78);ctx.scale(f.scale,f.scale)
   drawOriginalChargeCore(ctx,0,78,f.time,s.direction,f.full,pass,compact,reducedMotion,f.strength)
   drawCharge?.(ctx,0,78,f.time,f.strength,pass==='front',compact)
   ctx.restore()
   if(pass==='front'&&ctx.canvas?.dataset&&f.step){
    ctx.canvas.dataset.originalCharge=String(f.step)
    ctx.canvas.dataset.overloadOrb=[f.step,f.x.toFixed(1),(f.feet-78).toFixed(1),f.scale.toFixed(2),f.strength.toFixed(2)].join(':')
   }
  }
  if(pass==='front'&&s.overloadWrap&&!s.overloadWrap.releasedAt&&ctx.canvas?.dataset)
    ctx.canvas.dataset.overloadShell=String(s.overloadWrap.count)
 }
 if(pass==='back'){ctx.restore();return}
 for(const e of effects){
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

import {drawPlasmaOrb} from './blue-plasma.mjs?v=2'
import {drawBlueStrikeFire,drawHookFlameWake} from './joziel-strike-fire.mjs?v=flama-20261212-r2'
import {risingHookPose,JOZIEL_HOOK_ATLAS} from './joziel-rising-hook.mjs?v=3'
import {LADDER_RELEASES,ladderIndex,ladderHands} from './joziel-ladder.mjs'
const sprites={}
const load=side=>{
 if(!sprites[side]){
  const i=new Image();i.src='./preview-art/joziel-ladder/Joziel-castes-'+side+'.png'
  sprites[side]=i
 }
 return sprites[side]
}
export function warmLadderArt(){return Promise.allSettled(['left','right'].map(side=>load(side).decode()))}
// Exactly the advected, 16-cell flame texture used by the original fist.
// No replacement vector flame, line ring or strobe. Place and scale whole
// curls; their inner texture, dissolution and embers come from the same FX.
function fold(ctx,x,y,sx,sy,age,index,strength,angle,core,reduced){
 if(strength<.015)return
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(sx,sy)
 ctx.globalCompositeOperation='screen'
 drawPlasmaOrb(ctx,{x:10,y:0,t:.48+age,angle:0,index,core},strength,reduced)
 ctx.restore()
}
function orb(ctx,x,y,s,age,strength,d,accent,reduced){
 const angle=d<0?Math.PI+.57:-.57
 fold(ctx,x,y,s,s,age,accent,strength,angle,true,reduced)
 if(!reduced)fold(ctx,x-d*8*s,y+6*s,s*.71,s*.67,age+.11,accent+6,strength*.57,angle-d*.31,false,reduced)
}
export function drawStockKickFire(ctx,p,feet,seq,reduced){
 if(!seq?.ladder)return
 const d=p.facing<0?-1:1
 if(p.state==='melee-uppercut'){
   const h=risingHookPose(p.frame)
   if(h.stem===JOZIEL_HOOK_ATLAS){
    drawHookFlameWake(ctx,p,feet,h.cell,reduced)
    drawBlueStrikeFire(ctx,p,feet,'uppercut',h.cell,reduced,h.stem)
   }
 }
 if(p.state==='ladder-roundhouse'||p.state==='ladder-axe-drop'){
  const x=p.x+d*52,y=feet-(p.state==='ladder-roundhouse'?76:51)
  orb(ctx,x,y,.62,p.frame,.82,d,41,reduced)
 }
}
export function drawLadderCast(ctx,actor,feet,seq,reduced){
 if(actor.state!=='ladder-cast')return false
 const moment=seq.time-LADDER_RELEASES[ladderIndex(seq.time)]
 if(moment<-.085||moment>.118)return false
 const side=actor.facing<0?'left':'right',image=load(side)
 const i=ladderIndex(seq.time)
 if(!image.complete||image.naturalWidth!==576)return false
 ctx.drawImage(image,192*i,0,192,192,actor.x-96*.97,feet-190*.97,192*.97,192*.97)
 const until=LADDER_RELEASES[i]-seq.time
 if(until>=0)for(const {x,y} of ladderHands(actor,feet,i)){
  const pulse=.6+Math.cos(Math.max(0,until)*13)*.18
  orb(ctx,x,y,.39+i*.12,seq.time,pulse,actor.facing,i,reduced)
 }
 if(ctx.canvas?.dataset)ctx.canvas.dataset.ladderCel=side+':'+i
 return true
}
export function drawLadderFlight(ctx,seq,reduced){
 if(!seq?.ladder)return
 const {shots,sparks}=seq.ladder
 for(const p of sparks){
  const a=Math.max(0,1-p.age/.21)
  if(a>0)orb(ctx,p.x,p.y,(.48+p.age)*p.scale,p.age,a*.8,p.direction,p.index,reduced)
 }
 for(const s of shots){
  const scale=s.scale,d=s.direction
  const dx=s.x-s.prevX,dy=s.y-s.prevY
  const trail=reduced?2:8
  for(let i=trail;i>0;i--){
   const f=i/trail
   orb(ctx,s.x-dx*f*4,s.y-dy*f*3+Math.sin(s.age*28-f*6)*9*f,scale*(1-f*.8)*.71,s.age+f*.3,(1-f*.86)*.70,d,i,reduced)
  }
  if(s.dual){
   const separation=Math.max(0,1-s.age/.18)*14
   orb(ctx,s.x,s.y-separation,scale*.85,s.age,1,d,10,reduced)
   orb(ctx,s.x-d*5,s.y+separation,scale*.86,s.age+.11,.88,d,12,reduced)
  }else orb(ctx,s.x,s.y,scale,s.age,1,d,s.index,reduced)
 }
}

export function drawLadderAftermath(ctx,match,reduced){
 for(const e of match.powerEffects??[]){
  if(match.powerSequence?.ladder?.capture||match.powerSequence?.ladder?.burst)continue
  if(e.cue!=='ladder-shot-3'||!e.hit||!e.contact||e.age>=e.duration)continue
  const {x,y,direction:d}=e.contact
  const t=e.age/e.duration,power=Math.max(0,1-t)**1.5
  if(power<.025)continue
  orb(ctx,x,y,1.52+t*.29,e.age,power,d,3,reduced)
  for(let k=1;k<=(reduced?3:11);k++){
   const h=(7+k*7)*(.40+t*.72),l=(k%3-1)*(.28+t*.35)*h
   const sway=Math.sin(k*2.28+e.age*17)*h*.29
   const radius=(1-k/16)*(1.25+t*.16)
   orb(ctx,x+d*(l+sway),y-h,radius,e.age+k*.083,power*(.57-k*.025),d,k,reduced)
  }
  if(!reduced){
   ctx.save();ctx.globalCompositeOperation='lighter'
   for(let i=0;i<26;i++){
    const j=(i*17%29)/29, phase=(i*7%31)/31
    const px=x+d*(28+(j-.45)*122)*t + Math.sin(e.age*5+i)*15
    const py=y- (25+phase*165)*t + 24*t*t
    ctx.globalAlpha=power*(.9-j*.35)
    ctx.fillStyle=i%4?'#72cfff':'#dcfaff'
    ctx.fillRect(px,py,1+2*phase,1+phase)
   }
   ctx.restore()
  }
 }
}

export function drawLadderCapture(ctx,match,pass,reduced){
 const seq=match.powerSequence, stage=seq?.ladder
 if(!stage)return
 const c=stage.capture,b=stage.burst
 if(!c&&(!b||seq.time-b.time>.36))return
 const target=match.players[seq.target],age=c?seq.time-c.start:seq.time-b.time
 const grow=1-(1-Math.max(0,Math.min(1,age/.142)))**2
 const x=c?target.x+(c.fromX-c.x)*(1-grow):b.x
 const base=c?target.y:b.y
 const y=base-(c?38+42*grow:80),r=c?28+73*grow:101+92*age
 const power=c?.73+.24*grow:Math.max(0,1-age/.36)**1.4
 const back=pass==='back'
 drawSharedFlameVolume(ctx,{x,y,r,age,power,d:seq.direction,back,captured:!!c},reduced)
 if(!back&&ctx.canvas?.dataset){
   ctx.canvas.dataset.ladderOrb=c?'captura':'salida'
   ctx.canvas.dataset.ladderRadius=String(r)
 }
}

export function drawSharedFlameVolume(ctx,{x,y,r,age,power,d,back,captured:c},reduced){
 const n=back?(reduced?13:30):(reduced?7:14)
 for(let k=0;k<n;k++){
   const f=(k*13%31)/31, u=(k+.5)/n
   const a=k*2.399963+age*(back?2.7:-2.5)
   // Pack the same flame heads through a filled irregular volume, rather
   // than distributing bright dots along a circular outline.
   const dist=back?Math.sqrt(u)*.79:.57+f*.29
   const wind=Math.sin(k*5.63+age*22)
   const outer=c?1:1+age*.43
   const xx=x+(Math.cos(a)*dist*outer+wind*.043)*r
   const yy=y+Math.sin(a)*dist*r*.92+(back?.06:.10)*r
   if(!back&&c&&yy<y+r*.27&&Math.abs(xx-x)<r*.45)continue
   const sx=r*(.014+f*.008),sy=r*(.012+f*.006)
   const angle=-Math.PI/2+Math.cos(a)*.91+wind*.32
   fold(ctx,xx,yy,sx,sy,age*3+k*.123,k+6,
        power*(back?.28+f*.27:.32+f*.26),angle,!c&&k%5===0,reduced)
 }
 if(!back&&!reduced&&!c){
  for(let i=0;i<7;i++){
   const u=i/6, sx=r*(.017+.006*u)
   fold(ctx,x+d*(u-.23)*r*.92,y-r*(u-.45)*.43-age*32,sx,1.1+u*.66,age*3+.1*i,i+33,
     power*(.76-u*.06),-.78+d*.51,i===3,false)
  }
 }
}
export function drawSharedPalmFlame(ctx,x,y,age,power,d,reduced){
 fold(ctx,x,y,.88,1.03,age,17,power,-1.19+d*.21,true,reduced)
 fold(ctx,x-d*4,y-7,.69,.76,age+.12,25,power*.52,-1.44-d*.22,false,reduced)
}

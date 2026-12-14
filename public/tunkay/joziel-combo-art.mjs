import {KNEE_CUE} from './joziel-combo.mjs'
import {drawPlasmaOrb} from './blue-plasma.mjs?v=2'
const art=new Map()
const HOOK={left:[[91,45],[67,54],[70,52],[90,54]],right:[[95,46],[117,55],[116,54],[102,53]]}
const sheet=(key,side)=>{
 const id=key+side
 if(!art.has(id)){
  const img=new Image()
  img.src='./preview-art/combo-joziel/Joziel-'+key+'-'+side+'.png'
  art.set(id,img)
 }
 return art.get(id)
}
export function warmJozielComboArt(){
 return Promise.allSettled(['gancho-puno','rodilla'].flatMap(s=>['right','left'].map(d=>sheet(s,d).decode())))
}
export function drawJozielComboArt(ctx,p,feet,flame,reduced,superFire=false){
 if(p.state==='spiral-laugh'){
   const side=p.facing<0?'left':'right',img=sheet('risa',side)
   if(!img.complete||img.naturalWidth!==576)return false
   const index=p.frame<.14?0:p.frame<.57?(Math.floor(p.frame*11)%2?1:2):p.frame<.84?2:0
   ctx.drawImage(img,192*index,0,192,192,p.x-96*.97,feet-190*.97,192*.97,192*.97)
   if(ctx.canvas?.dataset)ctx.canvas.dataset.comboCel='risa:'+side+':'+index
   return true
 }
 const knee=p.comboKnee&&p.state==='melee-air-kick'&&p.frame<.40
 const hook=p.risingBlueHook&&p.state==='melee-uppercut'&&p.frame>=(superFire?.165:.215)&&p.frame<.60
 if(!knee&&!hook)return false
 const d=p.facing<0?-1:1,side=d<0?'left':'right'
 const frame=knee?(p.frame<.105?0:1):p.frame<.265?0:p.frame<.36?1:p.frame<.395?2:3
 const img=sheet(knee?'rodilla':'gancho-puno',side)
 if(!img.complete||img.naturalWidth!==(knee?384:768))return false
 // Uniform scale over both directions. The authored silhouettes stay intact.
 const scale=.97, [lx,ly]=(knee?KNEE_CUE:HOOK)[side][frame]
 const x=p.x+(lx-96)*scale, y=feet+(ly-190)*scale
 const strength=flame*(knee?(frame?.96:.55):[.48,1,.95,.82][frame])
 if(strength>.025){
   ctx.save();ctx.globalCompositeOperation='lighter'
   if(!reduced){
     const tail=(knee&&frame?68:hook?76:34)*(superFire?1.52:1)
     // Stroke short tapered paths, not every sample with a new blurred
     // offscreen surface. The old pass issued 160 blurred strokes per frame.
     const rows=knee?3:4
     for(let row=0;row<rows;row++){
       const point=u=>{
         const angle=p.frame*20-u*7+row*.63
         const dx=knee?-d*tail*u*.79+Math.sin(angle)*u*8:Math.sin(angle)*u*26
         const dy=knee?-tail*u*.93:tail*u*.86+Math.cos(angle)*u*7
         return [x+dx,y+dy]
       }
       for(let band=0;band<4;band++){
         const lo=band/4,fade=(1-(band+.5)/4)**.73
         ctx.beginPath();ctx.moveTo(...point(lo))
         for(let k=1;k<=5;k++)ctx.lineTo(...point(lo+k/20))
         ctx.lineCap='round';ctx.lineWidth=(row===0?4:2)*fade+.35
         ctx.strokeStyle=row===0?`rgba(113,200,255,${strength*fade*.78})`:`rgba(33,111,255,${strength*fade*.54})`
         // The wider low-alpha pass supplies the halo without a per-stroke shadow blur.
         const opacity=ctx.globalAlpha, width=ctx.lineWidth
         ctx.globalAlpha=opacity*.22;ctx.lineWidth=width*2.5;ctx.stroke()
         ctx.globalAlpha=opacity;ctx.lineWidth=width;ctx.stroke()
       }
     }
   }
   const strands=reduced?3:knee?4:6
   for(let n=0;n<strands;n++){
     const angle=(n/(strands-1)-.5)*1.85
     const trail=n*(superFire?7.3:5.3), dx=knee?-d*trail:Math.sin(p.frame*19+n*.5)*trail*.68
     const dy=knee?-trail*.91:trail*.98
     ctx.save();ctx.translate(x+dx,y+dy);ctx.rotate(knee?d*.63:angle);ctx.scale(superFire?.88:.63,superFire?1.3:.91)
     drawPlasmaOrb(ctx,{x:0,y:0,t:p.frame+.12*n,angle:0,index:n,core:n===0},strength*(1-n/(strands+1)),reduced)
     ctx.restore()
   }
   ctx.restore()
 }
 ctx.drawImage(img,frame*192,0,192,192,p.x-96*scale,feet-190*scale,192*scale,192*scale)
 if(strength>.025){
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(x,y);ctx.scale(superFire?.65:.43,superFire?.65:.43)
   drawPlasmaOrb(ctx,{x:0,y:0,t:p.frame,angle:0,index:1,core:true},strength,reduced)
   ctx.restore()
 }
 if(ctx.canvas?.dataset)ctx.canvas.dataset.comboCel=(knee?'rodilla':'gancho')+':'+side+':'+frame
 return true
}

// Overlay recovered byte-for-byte from the reference of the first Sobrecarga.
 // It is paired with the unmodified stock drawFighterCharge render.
const TAU=2*Math.PI
const clip=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
function glow(ctx,x,y,r,alpha){
 if(r<1||alpha<.005)return
 const g=ctx.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'rgba(235,252,255,.95)');g.addColorStop(.12,'rgba(196,245,255,.78)')
 g.addColorStop(.36,'rgba(49,164,255,.43)');g.addColorStop(.68,'rgba(32,81,255,.16)');g.addColorStop(1,'rgba(31,92,255,0)')
 ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
}
function tongue(ctx,x,y,w,h,k,t,alpha){
 const sway=Math.sin(k*3.4+t*8)*w
 ctx.globalAlpha=alpha
 const g=ctx.createLinearGradient(0,y+6,0,y-h)
 g.addColorStop(0,'#e6fbff');g.addColorStop(.28,'#56d1ff');g.addColorStop(.65,'#2c70f5');g.addColorStop(1,'rgba(35,111,251,0)')
 ctx.fillStyle=g
 ctx.beginPath();ctx.moveTo(x-w*.48,y)
 ctx.bezierCurveTo(x-w*1.1,y-h*.36,x+sway*.67,y-h*.49,x+sway,y-h)
 ctx.bezierCurveTo(x+sway*.63,y-h*.43,x+w*1.05,y-h*.24,x+w*.44,y+2)
 ctx.closePath();ctx.fill()
}
function ring(ctx,x,y,r,alpha,color,width,squash=1){
 ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath()
 ctx.ellipse(x,y,r,r*squash,0,0,TAU);ctx.stroke()
}
export function drawOriginalChargeCore(ctx,x0,feet,t,dir,full,pass,compact,reducedMotion,strength=1){
 ctx.save();ctx.globalCompositeOperation='screen'
   const p=strength*(reducedMotion?.72:.76+.20*Math.sin(t*17)**2)
   if(pass==='back'){
    glow(ctx,x0,feet-65,full*113,full*p*.53)
    for(let k=0;k<(compact?4:7);k++)tongue(ctx,x0+(k-3)*11,feet-3,8,60+full*35+13*Math.sin(t*9+k),k,t,p*full*.56)
   }else{
    const x=x0+dir*30,y=feet-84
    glow(ctx,x,y,32+full*18,full*p)
    ring(ctx,x,y,12+8*full,.56*p,'#74c6ff',1.8,.7)
    if(!reducedMotion)for(let k=0;k<6;k++){
      const angle=t*6+k*TAU/6
      glow(ctx,x+Math.cos(angle)*(18+full*12),y+Math.sin(angle)*18,6,p*.68)
    }
   }
 ctx.restore()
}

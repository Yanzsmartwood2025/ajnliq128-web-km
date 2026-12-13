import {W,H,FLOOR,frame} from './core.mjs'
import {fighterSpriteScale} from '../../fighter-scale.mjs'
const stems={aria:['ready','jab','light-kick','heavy-punch','uppercut','airpunch','airkick','landing','victory','cast','heavy-kick','spin','sweep','jump'],joziel:['ready','hurt-body','airhit','hurt-back','ko-supine']}
const rand=n=>{const r=Math.sin(n*517.45+31.73)*9182.521;return r-Math.floor(r)}
const B=192,S=1.29,clamp=t=>Math.max(0,Math.min(1,t)),sm=t=>{t=clamp(t);return t*t*(3-2*t)}
export async function loadArt(image,canvas){
 const art={}
 await Promise.all(Object.entries(stems).flatMap(([name,a])=>a.flatMap(stem=>['left','right'].map(async side=>{
   const path=name+'-'+stem+'-'+side,src=await image('../../sprites/'+path+'.webp')
   const fit=fighterSpriteScale(name,stem,side),cells=[]
   for(let k=0;k<Math.floor(src.width/B);k++){
    const c=canvas(B,B),p=c.getContext('2d');p.drawImage(src,k*B,0,B,B,0,0,B,B)
    const px=p.getImageData(0,0,B,B).data,points=[]
    for(let y=4;y<B;y+=4)for(let x=4;x<B;x+=6)if(px[(y*B+x)*4+3]>165)points.push({x,y,r:rand(x+193*y)})
    cells.push({c,points})
   }
   art[path]={w:fit.x*S,h:fit.y*S,sole:fit.soleRow,cells}
 }))))
 return art
}
const get=(art,n,p)=>{const a=art[n+'-'+p.stem+'-'+(p.f>0?'right':'left')];return {a,t:a.cells[Math.min(p.cell,a.cells.length-1)]}}
function shadow(g,p,k=1){let h=(FLOOR-p.y)/270;g.fillStyle='rgba(0,0,0,'+(.57/(1+2*h)*k)+')';g.beginPath();g.ellipse(p.x,FLOOR+1,43+11*h,7+2*h,0,0,7);g.fill()}
function show(g,art,n,p,rot=0){
 const {a,t}=get(art,n,p);g.save();if(rot){const cy=p.y-(p.pivot??100);g.translate(p.x,cy);g.rotate(rot);g.translate(-p.x,-cy)}
 g.globalAlpha=p.alpha??1;g.drawImage(t.c,p.x-96*a.w,p.y-a.sole*a.h,B*a.w,B*a.h);g.restore()
}
function fragment(g,art,p,u,arrive,big){
 const {a,t}=get(art,'aria',p),w=arrive?1-u:u
 g.save()
 for(let y=0;y<B;y+=3){
  const order=arrive?y/B:1-y/B,tau=sm((u-order*.67)*3.25)
  g.globalAlpha=arrive?tau:1-tau
  if(g.globalAlpha>.01)g.drawImage(t.c,0,y,B,3,p.x-96*a.w,p.y+(y-a.sole)*a.h,B*a.w,3*a.h+.22)
 }
 g.globalCompositeOperation='screen';g.textAlign='center';g.textBaseline='middle'
 for(let j=0;j<t.points.length;j++){
  const z=t.points[j];if(!big&&j%2)continue
  const k=clamp((w-(1-z.y/B)*.69+.08)*3.2),alpha=k*(1-clamp((w-.63)*2.75))*(.3+.6*z.r)
  if(alpha<.035)continue
  g.globalAlpha=alpha;g.fillStyle=z.r>.40?'#f1fdff':'#9ecaff';g.font='600 '+Math.round((big?9:8)+6*z.r)+'px monospace'
  g.fillText(j%2?'0':'1',p.x+(z.x-96)*a.w+p.f*(arrive?-1:1)*k*(14+37*z.r),p.y+(z.y-a.sole)*a.h-20*k*z.r)
 }
 g.restore()
}
function phaseFx(g,art,o,f){
 const q=(f-o.start)/(o.end-o.start)
 if(q<.52){shadow(g,o.from,1-sm(q/.52));fragment(g,art,o.from,clamp(q/.52),false,o.big)}
 if(q>.43){shadow(g,o.to,sm((q-.43)/.57));fragment(g,art,o.to,clamp((q-.43)/.57),true,o.big)}
 const v=clamp((q-.14)/.76),alpha=Math.sin(Math.PI*v)
 g.save();g.globalCompositeOperation='screen';g.textAlign='center'
 for(let j=0;j<(o.big?50:24);j++){
   const r=rand(j+102),t=clamp(v+(r-.61)*.52),x=o.from.x+(o.to.x-o.from.x)*t,y=o.from.y-96+(o.to.y-o.from.y)*t-Math.sin(Math.PI*t)*(o.big?58:34)
   g.globalAlpha=alpha*(.18+.75*r);g.fillStyle=j%4?'#b5d9fa':'#fff';g.font='600 '+Math.round(8+r*(o.big?9:5))+'px monospace';g.fillText(j%2?'0':'1',x+(rand(j)*2-1)*38,y+(rand(j+320)*2-1)*43)
 }
 g.restore()
}
function impact(g,p){
 const {x,y,age,style}=p,t=age/9, floor=style==='floor', hard=style==='hard',size=floor?100:hard?58:37
 g.save();g.globalCompositeOperation='screen'
 if(floor){g.strokeStyle='rgba(178,227,255,'+(.84*(1-t))+')';g.lineWidth=3*(1-t)+.6;g.beginPath();g.ellipse(x,y,size*(.32+t),6+t*20,0,0,7);g.stroke()}
 else{const halo=g.createRadialGradient(x,y,0,x,y,size*(.65+t));halo.addColorStop(0,'#f5ffffe8');halo.addColorStop(.26,'#a8e9ff9c');halo.addColorStop(1,'#3a83ff00');g.globalAlpha=.80*(1-t)**2;g.fillStyle=halo;g.fillRect(x-size*2,y-size*2,size*4,size*4)}
 for(let j=0;j<(hard?14:floor?16:8);j++){
  const spin=floor?-rand(j)*Math.PI:rand(j)*Math.PI*2,speed=.4+rand(j+31),length=(floor?13:8)*(1-t),dist=size*(.2+t)*speed
  g.globalAlpha=(1-t)*(.3+rand(j+80)*.57);g.strokeStyle=j%3?'#a9e5ff':'#fff';g.lineWidth=j%3?1.5:2.5;g.beginPath();g.moveTo(x+Math.cos(spin)*dist,y+Math.sin(spin)*dist*(floor?.46:1));g.lineTo(x+Math.cos(spin)*(dist+length),y+Math.sin(spin)*(dist+length)*(floor?.46:1));g.stroke()
 }
 g.restore()
}
function filaments(g,v){
 const t=v.age/9,shape=v.shape,wide=shape==='spin',strong=shape==='drop'||wide||shape==='air'
 const x=v.x,y=v.y,s=v.dir,len=wide?110:strong?77:59
 const angle=shape==='drop'?.95:shape==='air'?1.16:shape==='knee'?-.62:wide?-.42:shape==='light-kick'?.12:-.34
 g.save();g.translate(x,y);g.scale(s,1);g.rotate(angle);g.globalCompositeOperation='screen'
 const a=Math.pow(1-t,.82);g.globalAlpha=a
 for(let i=0;i<(wide?3:2);i++){
  const offset=(i-.65)*12,L=len*(.48+t*.62)*(1-.15*i),ew=(wide?15:10)*(1-i*.16),dx=-L*.55+24*t
  const lg=g.createLinearGradient(dx,offset,dx+L,offset);lg.addColorStop(0,'#7b94ff00');lg.addColorStop(.32,'#8cceff71');lg.addColorStop(.76,'#e8ffffed');lg.addColorStop(1,'#a8f3ff9a')
  g.fillStyle=lg;g.beginPath();g.moveTo(dx-L*.22,offset+ew*1.24);g.quadraticCurveTo(dx+L*.39,offset-ew*1.7,dx+L,offset+ew*.42);g.quadraticCurveTo(dx+L*.60,offset-ew*.25,dx-L*.22,offset+ew*1.24);g.fill()
  g.strokeStyle='#d8fbff';g.lineWidth=1.2;g.beginPath();g.moveTo(dx+L*.04,offset+ew*.71);g.quadraticCurveTo(dx+L*.47,offset-ew*1.10,dx+L,offset+ew*.42);g.stroke()
  for(let j=0;j<10;j++){const z=rand(j+15*i),xx=dx+z*L,yy=offset+ew*1.1+(rand(j+55)-.5)*(31+25*t);g.globalAlpha=a*(.28+.66*z);g.fillStyle=j%3?'#bafaff':'#fff';g.font='bold '+Math.round(9+5*z)+'px monospace';g.fillText(j%2?'1':'0',xx,yy)}
 }
 g.restore()
}
function burstCode(g,v){
 const {x,y,age,dir,type,shape}=v
 const ground=type==='floor',wide=shape==='spin',open=type==='portal'
 const t=age/9,fall=1-t, count=ground?49:open?56:wide?53:type==='edge'?43:30
 // Glyphs start around the contact, separate into fine rays and drift out before the next blow.
 g.save();g.globalCompositeOperation='screen';g.textAlign='center';g.textBaseline='middle'
 const glow=g.createRadialGradient(x,y,0,x,y,ground?52:61)
 glow.addColorStop(0,'#fbffffad');glow.addColorStop(.28,'#c8f5ff68');glow.addColorStop(1,'#7abaff00')
 g.globalAlpha=fall*fall*.77;g.fillStyle=glow;g.fillRect(x-62,y-62,124,124)
 for(let i=0;i<count;i++){
  const a=rand(i+47),b=rand(i+161),v=rand(i+245),angle=ground?-(.08+.84*a)*Math.PI:(a-.5)*(wide?5.9:4.7)
  const l=(17+98*t)*(0.55+.72*b)*(wide?1.23:open?1.28:1)
  const gx=x+dir*Math.cos(angle)*l*(ground?1.28:1)+(a-.5)*34
  const gy=y+Math.sin(angle)*l*(ground?.42:.76)-(ground?4:0)+(v-.5)*23
  const opacity=fall**.80*(.30+.7*b)
  if(i%5===0){
    g.strokeStyle='#c4eeff';g.globalAlpha=opacity*.46;g.lineWidth=1.05
    g.beginPath();g.moveTo(gx-dir*Math.cos(angle)*(8+22*t),gy-Math.sin(angle)*9);g.lineTo(gx,gy);g.stroke()
  }
  g.globalAlpha=opacity
  g.fillStyle=i%4===0?'#fff':i%4===1?'#a3e5ff':'#d7f7ff'
  g.font='700 '+Math.round((ground?8:9)+8*v)+'px monospace';g.fillText(i%2?'0':'1',gx,gy)
 }
 g.restore()
}
function gate(g,x,y,t,other){
 const u=sm(t/7)*(1-sm((t-36)/9));if(u<.01)return
 const w=28*u,h=78*u*(other?.85:1)
 g.save();g.translate(x,y);g.globalAlpha=u*(other?.86:1)
 // No opaque center: the arena remains visible; the gradient only adds a light sheen.
 const refract=g.createLinearGradient(-w,0,w,0)
 refract.addColorStop(0,'#f7fcff00');refract.addColorStop(.17,'#edf7ff25');refract.addColorStop(.39,'#ffffff05');refract.addColorStop(.75,'#eef8ff0b');refract.addColorStop(1,'#f7fcff30')
 g.fillStyle=refract;g.beginPath();g.ellipse(0,0,w,h,0,0,7);g.fill()
 g.globalCompositeOperation='screen'
 for(let n=0;n<4;n++){
  g.globalAlpha=u*(.13+n*.13);g.lineWidth=n===3?1.15:5.3-n*1.30;g.strokeStyle=n===3?'#ffffff':'#e2f2ff';g.beginPath()
  for(let i=0;i<=72;i++){const q=i/72*Math.PI*2,z=Math.sin(q*5+t*.18+n*.3)*1.6, xx=Math.cos(q)*(w+z+n*.57), yy=Math.sin(q)*(h+z+n*.43);if(i===0)g.moveTo(xx,yy);else g.lineTo(xx,yy)}
  g.closePath();g.stroke()
 }
 g.textAlign='center';g.textBaseline='middle'
 for(let i=0;i<35;i++){
  let q=i/35*Math.PI*2+t*(other?-.046:.056),z=rand(i+48),xx=Math.cos(q)*(w+5+z*7),yy=Math.sin(q)*(h+z*12)
  g.fillStyle=i%4?'#e7f4ff':'#fff';g.font='700 '+Math.round(8+5*z)+'px monospace';g.globalAlpha=u*(.18+.63*z);g.fillText(i%2?'1':'0',xx,yy)
 }
 g.restore()
}
function gateThrow(g,o){
 const k=o.open-22;if(k<0||k>15)return
 const u=k/15,x=o.exit-o.dir*(9+39*u),y=o.y-6-u*13
 g.save();g.globalCompositeOperation='screen';g.globalAlpha=Math.sin(Math.PI*Math.min(1,(k+2)/17))*.9
 for(let j=0;j<27;j++){
  const r=rand(j+71),v=rand(j+20);g.fillStyle=j%3?'#d5f0ff':'#fff';g.font='700 '+Math.round(9+r*10)+'px monospace';g.fillText(j%2?'0':'1',x-o.dir*u*r*121,y+(v-.5)*(47+74*u))
 }
 g.restore()
}
export function draw(g,art,f,side=1){
 const q=frame(f,side)
 const night=g.createRadialGradient(359,553,46,361,526,540)
 night.addColorStop(0,'#293a63');night.addColorStop(.46,'#172640');night.addColorStop(1,'#070c18')
 g.fillStyle=night;g.fillRect(0,0,W,H)
 g.fillStyle='#5c7d9f64';g.fillRect(38,176,644,1)
 g.strokeStyle='#6e91bd33';g.lineWidth=1
 for(let j=0;j<9;j++){g.beginPath();g.moveTo(0,FLOOR+j*j*4.1);g.lineTo(W,FLOOR+j*j*4.1);g.stroke()}
 for(let j=-4;j<14;j++){g.beginPath();g.moveTo(360+(j-4)*70,FLOOR);g.lineTo(360+(j-4)*158,847);g.stroke()}
 for(let j=0;j<39;j++){const x=rand(j+91)*720,y=212+rand(j+67)*502;g.fillStyle=j%3?'#a4d3ff20':'#b4dcff3d';g.fillRect(x,y,j%3?1:4,1)}
 if(q.portal){gate(g,q.portal.entry,q.portal.y,q.portal.open,false);if(q.portal.open>14)gate(g,q.portal.exit,q.portal.y-26,q.portal.open-12,true)}
 shadow(g,q.b,q.b.alpha??1);if(!q.phase)shadow(g,q.a)
 if((q.b.alpha??1)>.002)show(g,art,'joziel',q.b,q.b.rot)
 if(q.phase)phaseFx(g,art,q.phase,f)
 else show(g,art,'aria',q.a,q.a.rot)
 if(q.fx){if(q.fx.type==='edge')filaments(g,q.fx);else impact(g,{...q.fx,style:q.fx.type==='floor'?'floor':q.fx.shape==='drop'?'hard':'light'})}
 if(q.fx)burstCode(g,q.fx)
 if(q.portal){
   gateThrow(g,q.portal)
   const a=q.portal.open-10,b=q.portal.open-23
   if(a>=0&&a<9)burstCode(g,{x:q.portal.entry,y:q.portal.y+8,age:a,dir:-q.portal.dir,type:'portal'})
   if(b>=0&&b<9)burstCode(g,{x:q.portal.exit,y:q.portal.y-17,age:b,dir:-q.portal.dir,type:'portal'})
 }
 g.fillStyle='#091221';g.fillRect(0,837,W,123)
 g.fillStyle='#416485';g.fillRect(38,838,644,1)
 g.fillStyle='#aadfff';g.font='700 18px sans-serif';g.fillText('LA FLAMA BLANCA    /    ARIA',39,47)
 g.fillStyle='#f7fbff';g.font='700 48px sans-serif';g.fillText('Filo Binario',38,108)
 g.fillStyle='#a3bfdb';g.font='600 19px sans-serif';g.fillText('COMBO LARGO   /   RITMO RÁPIDO',41,148)
 for(let j=0;j<4;j++){g.fillStyle=(j===0||j===1&&f>=102||j===2&&f>=263||j===3&&f>=413)?'#9fddff':'#243953';g.fillRect(39+j*163,861,151,3)}
 g.fillStyle='#f1faff';g.font='700 26px sans-serif';g.fillText(q.label,39,903)
 g.fillStyle='#98beda';g.font='700 16px sans-serif';g.fillText(q.num+' / 17 CONTACTOS'+(f>=263?'   ·   '+q.rebounds+' / 3 REBOTES':''),40,934)
 return q
}

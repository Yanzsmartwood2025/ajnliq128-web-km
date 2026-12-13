import {W,H,FLOOR,FPS,clamp,ease,mix,frame} from './core.mjs'
import {fighterSpriteScale} from '../../fighter-scale.mjs'
const TAU=Math.PI*2,B=192,S=1.29
const seed=i=>{const z=Math.sin(77.38*i+84.93)*9687.28;return z-Math.floor(z)}
const poses={aria:['ready','cast','landing','jump','walk','backdash','airkick'],joziel:['ready','guard-low','guard-high','hurt-body','airhit','ko-supine']}
export async function loadArt(load,mk){
 const out={}
 await Promise.all(Object.entries(poses).flatMap(([n,list])=>list.flatMap(k=>['left','right'].map(async d=>{
  const key=n+'-'+k+'-'+d,s=await load('../../sprites/'+key+'.webp'),fit=fighterSpriteScale(n,k,d),cells=[]
  for(let i=0;i<Math.floor(s.width/B);i++){
   const c=mk(B,B),g=c.getContext('2d');g.drawImage(s,i*B,0,B,B,0,0,B,B);const pixels=g.getImageData(0,0,B,B).data,pts=[]
   for(let y=4;y<B;y+=5)for(let x=4;x<B;x+=5)if(pixels[(y*B+x)*4+3]>160)pts.push({x,y})
   cells.push({c,pts})
  }out[key]={cells,ax:96,ay:fit.soleRow,sx:fit.x*S,sy:fit.y*S}
 }))))
 return out
}
function cell(art,n,p){
 const a=art[n+'-'+p.stem+'-'+(p.face>0?'right':'left')];return [a,a.cells[Math.min(p.cell,a.cells.length-1)]]
}
function shadow(g,p,fade=1){
 const h=(FLOOR-p.y)/120;g.fillStyle='rgba(0,0,0,'+(.62*fade/(1+h))+')';g.beginPath();g.ellipse(p.x,FLOOR+4,42+h*9,7+h*2,0,0,TAU);g.fill()
}
function sprite(g,art,n,p){
 const [a,c]=cell(art,n,p);g.drawImage(c.c,p.x-a.ax*a.sx,p.y-a.ay*a.sy,B*a.sx,B*a.sy)
}
function radial(g,x,y,r,color='#e4feff90'){
 const l=g.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,color);l.addColorStop(.27,'#9bdcfc31');l.addColorStop(1,'#8bd6ff00');g.fillStyle=l;g.fillRect(x-r,y-r,r*2,r*2)
}
function glyph(g,k,x,y,alpha,size,tint='#eafeff'){
 g.globalAlpha=clamp(alpha);g.fillStyle=tint;g.font='700 '+Math.round(size)+'px monospace';g.fillText(k%2?'1':'0',x,y)
}
function fragments(g,art,p,t,arriving){
 const [a,c]=cell(art,'aria',p),dir=p.face
 g.save();for(let y=0;y<B;y+=3){
  const w=(arriving?y/B:1-y/B)*.62,fade=ease((t-w)*2.75)
  g.globalAlpha=arriving?fade:1-fade;if(g.globalAlpha>.02)g.drawImage(c.c,0,y,B,3,p.x-a.ax*a.sx,p.y+(y-a.ay)*a.sy,B*a.sx,3*a.sy+.18)
 }
 g.globalCompositeOperation='screen';g.textAlign='center'
 for(let i=0;i<c.pts.length;i++){
  const {x,y}=c.pts[i],w=(arriving?y/B:1-y/B)*.62,tt=clamp((t-w+.065)*2.4),r=seed(i),s=arriving?1-tt:tt
  const alpha=Math.sin(Math.PI*tt)*(.32+.64*r)
  if(alpha>.07)glyph(g,i,p.x+(x-a.ax)*a.sx+dir*(arriving?-1:1)*s*(r*35+8),p.y+(y-a.ay)*a.sy-(9+16*r)*s,alpha,8+7*r,i%4?'#e5faff':'#fff')
 }g.restore()
}
function phaseFx(g,art,{from,to,u}){
 if(u<.56){shadow(g,from,1-ease(u/.56));fragments(g,art,from,clamp(u/.55),false)}
 if(u>.43){shadow(g,to,ease((u-.43)/.57));fragments(g,art,to,clamp((u-.43)/.57),true)}
 g.save();g.globalCompositeOperation='screen';g.textAlign='center'
 const a=Math.sin(Math.PI*u);
 for(let j=0;j<3;j++){g.strokeStyle=j===1?'#e2faff':'#80ccff';g.globalAlpha=a*(.14+j*.11);g.lineWidth=1.1+j*.55;
 const k=clamp((u+.10)*1.17),cx=mix(from.x,to.x,k),cy=mix(from.y,to.y,k)-87-j*10;
 g.beginPath();g.moveTo(mix(from.x,cx,.39),mix(from.y,cy,.36)-48);g.quadraticCurveTo(mix(from.x,cx,.67),cy-96+j*18,cx,cy);g.stroke();}
 for(let i=0;i<94;i++){const r=seed(i),t=seed(i+132),v=clamp((u-.15)*1.4+(r-.5)*.57);const x=mix(from.x,to.x,v)+(seed(i+53)-.5)*65,y=mix(from.y,to.y,v)-83-46*Math.sin(Math.PI*v)+(seed(i+23)-.5)*64;
 if(i%7===0){g.strokeStyle='#bdefff';g.globalAlpha=a*.41;g.lineWidth=1.15;g.beginPath();g.moveTo(x-(to.x>=from.x?1:-1)*(7+t*19),y+5);g.lineTo(x,y);g.stroke();}
 glyph(g,i,x,y,a*(.29+r*.67),8+r*9,i%4?'#d2efff':'#fff')}
 g.restore()
}
function disk(g,o,cap=1){
 const {x,y,age,face}=o,t=age/FPS,u=ease((age+1)/5)*cap
 g.save();g.translate(x,y);g.scale(face,1);g.globalCompositeOperation='screen';g.textAlign='center'
 g.save();g.scale(1,.33);g.globalAlpha=.42*u;radial(g,0,0,58,'#d3f7ff81');g.restore()
 for(let j=0;j<3;j++){
  const R=22+j*6,o=j*.77;g.strokeStyle=j?'#b6efff':'#fff';g.lineWidth=j?1.4:2.3;g.globalAlpha=u*(.82-j*.19)
  g.beginPath();for(let i=0;i<=90;i++){let q=i*TAU/90,r=R+Math.sin(q*6+t*12+o)*2,kx=Math.cos(q)*r,ky=Math.sin(q)*r*.3;if(i===0)g.moveTo(kx,ky);else g.lineTo(kx,ky)}g.closePath();g.stroke()
 }
 for(let j=0;j<43;j++){
  const r=seed(j),q=j*TAU/43+t*(j%2?6.2:4.3),l=28+r*13,d=seed(j+9)
  glyph(g,j,Math.cos(q)*l-(j%4===0?t*19:0),Math.sin(q)*l*.32-(d*5+2),u*(.48+r*.45),7+r*7,j%3?'#e5f8ff':'#fff')
 }
 for(let j=0;j<38;j++){const r=seed(j+2),v=(age*.14+r)%1;glyph(g,j,-12-102*v,4-(seed(j+29)-.15)*35*v,u*(1-v)*.78,8+r*6,'#b7e5fc')}
 g.restore()
}
function vortex(g,{x,y,age,face}){
 const t=age/FPS,up=ease((age+3)/7)
 g.save();g.translate(x,y);g.scale(face,1);g.globalCompositeOperation='screen';g.textAlign='center';g.textBaseline='middle'
 g.globalAlpha=up*.48;radial(g,0,0,52,'#edfbff88')
 for(let arm=0;arm<4;arm++){
  for(let k=0;k<32;k++){
   const z=k/31,q=z*7.1-t*16+arm*TAU/4,R=4+z*32,xx=Math.cos(q)*R,yy=Math.sin(q)*R*.85; const a=(.44+.56*Math.sin(z*Math.PI/2))*(.67+.33*Math.cos(q+1.1))
   if(k%3===0){g.strokeStyle=k%6?'#b9eefe':'#ecfaff';g.lineWidth=.8+z;g.globalAlpha=up*a*.52;g.beginPath();g.moveTo(xx,yy);g.lineTo(Math.cos(q-.35)*(R-1.4),Math.sin(q-.35)*(R-1.4)*.85);g.stroke()}
   if(k%2===0)glyph(g,k/2+arm,xx,yy,a*up*(.68+.3*seed(k+arm*37)),7+z*9,k%4?'#e4faff':'#fff')
  }
 }
 for(let j=0;j<32;j++){const r=seed(j),v=(age*.08+r)%1;glyph(g,j,-16-v*92,Math.sin(9*v+t*14+r*7)*(4+v*16),up*(1-v)*(.3+r*.64),7+r*7,'#bfebff')}
 g.restore()
}
function impact(g,o){
 const {kind,x,y,age,face}=o,charge=kind==='charge',floor=kind==='floor',block=kind==='block',t=age/(charge?9:18)
 if(t>=1)return
 const a=charge?.32+.68*t:1-t,r=charge?31:floor?53:60
 g.save();g.globalCompositeOperation='screen';g.textAlign='center';g.globalAlpha=a*.74
 radial(g,x,y,r,block?'#8eeaff90':'#efffffaf')
 if(kind==='knee'||kind==='hit'){
  g.strokeStyle='#e9ffff';g.lineWidth=3.1*a;g.globalAlpha=a*.8;g.beginPath();g.ellipse(x+face*(9+34*t),y+26*t,16+65*t,13+33*t,.64*face,.26,5.4);g.stroke()
 }
 if(block||floor){
  g.strokeStyle=block?'#90defc':'#eaffff';g.lineWidth=2.2*a;g.beginPath()
  if(block)g.ellipse(x+face*10,y,12+19*t,24+24*t,0,-1.1,4.4)
  else g.ellipse(x,y,20+61*t,4+13*t,0,0,TAU)
  g.stroke()
 }
 for(let i=0;i<(charge?25:block?40:kind==='knee'?116:91);i++){
   const th=floor?-seed(i)*Math.PI:seed(i+78)*TAU,r=(charge?8+14*t:10+(kind==='knee'?136:100)*t)*(.52+.72*seed(i+18))
   const xx=x+Math.cos(th)*r+(block?-face*24*t:0),yy=y+Math.sin(th)*r*(floor?.42:.7)
   glyph(g,i,xx,yy,a*(.4+seed(i+123)*.6),8+seed(i+74)*8,block?'#a1e9ff':i%4?'#e2f7ff':'#fff')
 }
 g.restore()
}
function dive(g,q,side){
 const s=q.link,u=s.u,x=q.a.x+side*54,y=q.a.y-93
 g.save();g.globalCompositeOperation='screen';g.textAlign='center';const a=(.36+.64*u)*(s.hit?.72:1)
 g.globalAlpha=a*.47;radial(g,x,y,55,'#d9fdffce')
 for(let n=0;n<3;n++){g.globalAlpha=a*(.32+n*.15);g.strokeStyle=n===2?'#fff':'#b5edff';g.lineWidth=n===2?2.4:1.35;g.beginPath();g.moveTo(x-side*(44+n*11),y-78-n*13);g.quadraticCurveTo(x+side*(12+n*11),y-46,x+side*(12+n*6),y+8);g.stroke()}
 for(let i=0;i<65;i++){const r=seed(i),t=((q.a.y*.083)+r)%1;glyph(g,i,x-side*t*(66+26*seed(i+9))+(seed(i+37)-.5)*34,y-t*117+(seed(i+11)-.5)*38,a*(.22+.78*(1-t)),8+seed(i+72)*10)}
 g.restore()
}
const titles={rodillazo:'Rodillazo de desfase','rodillazo-fallo':'Rodillazo de desfase',desfase:'Desfase libre',rasante:'Portal rasante','rasante-bloqueo':'Portal rasante','rasante-salto':'Portal rasante',vortice:'Vórtice binario','vortice-bloqueo':'Vórtice binario'}
const labels={rodillazo:'DESFASE AÉREO / REMATE AL CUERPO','rodillazo-fallo':'CONTROL / FUERA DE ALCANCE',desfase:'AVANCE / RETROCESO / CRUCE / AIRE',rasante:'01 / ATRAPAR Y DERRIBAR','rasante-bloqueo':'02 / CONTRA GUARDIA BAJA','rasante-salto':'03 / CONTRA SALTO',vortice:'01 / IMPACTO AL CUERPO','vortice-bloqueo':'02 / CONTRA GUARDIA DE PIE'}
export function draw(g,art,mode,f,side=1){
 const q=frame(mode,f,side),color='#ccecff',r=g.createRadialGradient(350,516,41,366,471,535)
 r.addColorStop(0,'#263a58');r.addColorStop(.44,'#151f34');r.addColorStop(1,'#07101d');g.fillStyle=r;g.fillRect(0,0,W,H)
 g.strokeStyle='#6f96c235';g.lineWidth=1
 for(let i=0;i<9;i++){let y=FLOOR+i*i*3.9;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
 for(let i=-6;i<8;i++){g.beginPath();g.moveTo(360+i*44,FLOOR);g.lineTo(360+i*125,831);g.stroke()}
 for(let i=0;i<56;i++){g.fillStyle=i%4?'#abcfff30':'#e7f9ff68';g.fillRect(seed(i)*W,205+seed(i+72)*472,i%4?1:3,1)}
 shadow(g,q.b);if(!q.phase)shadow(g,q.a);sprite(g,art,'joziel',q.b)
 if(q.phase)phaseFx(g,art,q.phase);else sprite(g,art,'aria',q.a)
 if(q.shot){if(q.shot.ground)disk(g,q.shot);else vortex(g,q.shot)}
 if(q.link?.kind==='dive')dive(g,q,side);
 if(q.link&&q.link.kind!=='dive'){disk(g,{x:q.link.x,y:FLOOR-5,age:f,face:side},1-q.link.u*.72);g.save();g.textAlign='center';g.globalCompositeOperation='screen'
 for(let i=0;i<20;i++){const u=i/19;glyph(g,i,q.link.x+(seed(i)-.5)*(10+u*13)+side*u*10,mix(FLOOR-5,q.link.feet,u),1-q.link.u*.7,8+u*6)}
 g.restore()}
 if(q.fx)impact(g,q.fx)
 g.fillStyle='#0b1423';g.fillRect(0,833,W,127);g.fillStyle='#4e7493';g.fillRect(38,841,644,1);g.fillRect(38,176,644,1)
 g.fillStyle='#aadfff';g.font='700 17px sans-serif';g.fillText('LA FLAMA BLANCA    /    ARIA',40,46)
 g.fillStyle='#f4faff';g.font='700 49px sans-serif';g.fillText(titles[mode],38,108)
 g.fillStyle='#abc7e0';g.font='700 17px sans-serif';g.fillText(labels[mode],40,148)
 g.fillStyle='#f8fbff';g.font='700 28px sans-serif';g.fillText(q.state,39,900)
 g.fillStyle=color;g.font='600 16px sans-serif';g.fillText(q.tag,40,932)
 return q
}

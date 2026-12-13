import {W,H,FLOOR,frame} from './core.mjs'
import {fighterSpriteScale} from '../../fighter-scale.mjs'
const stems={aria:['ready','jab','light-kick','heavy-punch','uppercut','airpunch','airkick','landing','victory'],joziel:['ready','hurt-body','airhit','hurt-back','ko-supine']}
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
 const {a,t}=get(art,n,p);g.save();if(rot){g.translate(p.x,p.y-100);g.rotate(rot);g.translate(-p.x,100-p.y)}
 g.drawImage(t.c,p.x-96*a.w,p.y-a.sole*a.h,B*a.w,B*a.h);g.restore()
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
export function draw(g,art,mode,f,side=1){
 const a=frame(mode,f,side),major=mode==='rebotes',night=g.createRadialGradient(363,509,25,363,509,540)
 night.addColorStop(0,'#293e58');night.addColorStop(.49,'#14243a');night.addColorStop(1,'#070c17')
 g.fillStyle=night;g.fillRect(0,0,W,H)
 g.fillStyle='#849fbc22';g.fillRect(39,177,642,1)
 g.strokeStyle='#8facc626';g.lineWidth=1
 for(let j=0;j<9;j++){g.beginPath();g.moveTo(0,FLOOR+Math.pow(j,1.79)*3.7);g.lineTo(W,FLOOR+Math.pow(j,1.79)*3.7);g.stroke()}
 for(let j=-4;j<14;j++){g.beginPath();g.moveTo(360+(j-4)*71,FLOOR);g.lineTo(360+(j-4)*165,846);g.stroke()}
 for(let j=0;j<42;j++){let x=rand(132+j)*720,y=208+rand(92+j)*502;g.fillStyle=j%3?'#96d2fa22':'#bfdaf044';g.fillRect(x,y,j%3?2:5,1)}
 shadow(g,a.b);if(!a.phase)shadow(g,a.a)
 show(g,art,'joziel',a.b)
 if(a.phase)phaseFx(g,art,a.phase,f)
 else {const ang=a.tag.startsWith('Golpe descendente')?a.a.f*(a.a.cell===1?.84:a.a.cell===3?.31:.27):0;show(g,art,'aria',a.a,ang)}
 if(a.burst)impact(g,a.burst)
 g.fillStyle='#071120';g.fillRect(0,835,W,125)
 g.fillStyle='#436785';g.fillRect(38,837,644,1)
 g.font='700 19px sans-serif';g.fillStyle='#a0dafa';g.fillText('LA FLAMA BLANCA   /   ARIA',40,49)
 g.font='700 48px sans-serif';g.fillStyle='#f0faff';g.fillText(major?'Triple rebote binario':'Cruce binario',38,111)
 g.font='600 18px sans-serif';g.fillStyle='#a1bdd7';g.fillText((major?'ESPECIAL AÉREO':'COMBO CORTO')+'  /  PRUEBA DE ANIMACIÓN',40,151)
 g.font='700 28px sans-serif';g.fillStyle='#f0f9ff';g.fillText(a.tag,39,890)
 g.font='600 17px sans-serif';g.fillStyle='#8bbad9';g.fillText(a.hits+' '+(a.hits===1?'GOLPE':'GOLPES')+(major?'  /  '+([60,111,162].filter(x=>x<=f).length)+' DE 3 REBOTES':''),41,929)
 return a
}

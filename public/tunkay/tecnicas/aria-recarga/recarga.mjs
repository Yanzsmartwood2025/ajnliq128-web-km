import {fighterSpriteScale} from '../../fighter-scale.mjs'
export const W=720,H=960,FPS=60,LENGTH=303,FLOOR=782
export const YELL=59,PEAK=179
const PI=Math.PI,TAU=2*PI
const cap=x=>Math.max(0,Math.min(1,x)),s=x=>{x=cap(x);return x*x*(3-2*x)}
const rnd=i=>{const x=Math.sin(i*37.475+4.605)*22367.21;return x-Math.floor(x)}
export const PULSES=[58,77,97,117,137,156,175]
const B=192,scale=2.18,stems=['ready','charge']
export async function loadArt(load,mk){
 const art={};
 await Promise.all(stems.flatMap(k=>['left','right'].map(async d=>{
  const original=await load('../../sprites/aria-'+k+'-'+d+'.webp'),q=fighterSpriteScale('aria',k,d),cells=[]
  for(let i=0;i<original.width/B;i++){const c=mk(B,B);c.getContext('2d').drawImage(original,i*B,0,B,B,0,0,B,B);cells.push(c)}
  art[k+'-'+d]={cells,sx:q.x*scale,sy:q.y*scale,sole:q.soleRow};
 })))
 return art
}
export function state(f){
 const charge=f>=18&&f<230,amp=s((f-36)/49)*(1-s((f-177)/53));
 const cel=f<33?0:f<47?1:f<58?2:f<184?3:f<198?2:f<211?1:0
 const lift=56*s((f-61)/72)*(1-s((f-178)/40));
 return {charge,amp,cel,lift,whip:amp*(.67+.33*Math.sin(f*.35)**2),marks:PULSES.filter(k=>f>=k&&f<k+56),phase:f<38?'Reúne energía':f<YELL?'Sube la presión':f<PEAK?'Recarga · olas de código':f<229?'El código se disipa':'Vuelve a guardia'}
}
const curve=(g,pts,ink,w,a)=>{
 g.globalAlpha=cap(a);g.strokeStyle=ink;g.lineWidth=w;g.beginPath();for(let i=0;i<pts.length;i++){const {x,y}=pts[i];i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()
}
function digit(g,i,x,y,a,px,tint){
 g.globalAlpha=cap(a);g.fillStyle=tint;g.font='700 '+Math.round(px)+'px monospace';g.fillText(i%2?'1':'0',x,y);
}
function glow(g,x,y,r,a){
 const c=g.createRadialGradient(x,y,0,x,y,r);c.addColorStop(0,'#f4fdffc0');c.addColorStop(.24,'#a2dfff4a');c.addColorStop(1,'#8bacff00');g.fillStyle=c;g.globalAlpha=cap(a);g.fillRect(x-r,y-r,r*2,r*2)
}
const point=(x,y,a,R,t,i)=>{
 const w=Math.sin(a*3.7+i*.87+t*5.8),rr=R*(1+w*.137),dy=Math.sin(a)*rr*.46
 return {x:x+Math.cos(a)*rr,y:y+dy+Math.sin(a*2-.6+t*2.7)*R*.065}
}
function waves(g,f,q,x,y,layer){
 g.save();g.globalCompositeOperation='screen';g.textAlign='center';g.textBaseline='middle';
 for(let j=0;j<q.marks.length;j++){
  const n=q.marks[j],t=(f-n)/56,R=22+282*t**.82,pulse=s((f-n+3)/9)*(1-t)**.93;
  if(pulse<.018)continue;
  const k=PULSES.indexOf(n);
  for(let ribbon=0;ribbon<2;ribbon++){
   const pts=[];for(let h=0;h<=80;h++){
    const a=layer===0?-PI+PI*h/80:PI*h/80;pts.push(point(x,y+ribbon*7,a,R*(1+.08*ribbon),t,k))
   }
   curve(g,pts,ribbon?'#a5d9ff':'#e1fcff',ribbon?1.25:4,pulse*(ribbon?.43:.2));
   if(!ribbon)curve(g,pts,'#edfeff',1.2,pulse*.81);
  }
  for(let i=0;i<35;i++){
   const a=(layer===0?-PI:0)+(i/34)*PI+Math.sin(f*.067+i)*.027,p=point(x,y,a,R,t,k),r=rnd(i+39*k);
   digit(g,i,p.x+(r-.5)*15,p.y-7-r*9, pulse*(.6+.4*r),9+r*11,i%4?'#c6eaff':'#fff');
  }
 }
 g.restore()
}
// Keep the face, braid, outfit and boots pixel-identical: only the extreme loose tips on cell 3.
export function hairOffset(x,side,whip,f){
 const k=side===1?s((83-x)/18):s((x-103)/21);
 return k*whip*(2.95*Math.sin(f*.30+x*.15)+1.05*Math.sin(f*.63-x*.12))
}
function fighter(g,art,q,f,d,x){
 const a=art[(q.charge?'charge':'ready')+'-'+(d>0?'right':'left')],c=a.cells[q.charge?q.cel:2],left=x-96*a.sx,top=FLOOR-a.sole*a.sy-q.lift;
 if(!q.charge||q.cel!==3){g.drawImage(c,left,top,B*a.sx,B*a.sy);return}
 const edge=d>0?83:103,l=d>0?0:edge,r=d>0?edge:B,y0=48,y1=76;
 const part=(x0,y0,w,h,dy=0)=>{if(w&&h)g.drawImage(c,x0,y0,w,h,left+x0*a.sx,top+(y0+dy)*a.sy,w*a.sx,h*a.sy);}
 part(0,0,B,y0);part(0,y1,B,B-y1);part(d>0?edge:0,y0,d>0?B-edge:edge,y1-y0);
 for(let u=l;u<r;u++)part(u,y0,1,y1-y0,hairOffset(u,d,q.whip,f))
}
function dust(g,q,f,x){
 g.save();g.globalCompositeOperation='screen';g.textAlign='center';
 for(let i=0;i<78;i++){const r=rnd(i),k=rnd(i+121),v=(k+f*(.005+.006*r))%1,theta=i*2.399+f*.049*(i%2?1:-1)
 const dx=Math.cos(theta)*(33+118*r)*(0.65+.59*v), dy=-24-243*v;
 const a=q.amp*Math.sin(v*PI)*(.18+.60*r);if(a<.04)continue;
 digit(g,i,x+dx,FLOOR+dy,a,8+(1-v)*5+r*3,i%4?'#aad9ff':'#fafaff')}
 g.restore()
}

function ascending(g,q,f,x,front){
 const a=s((f-45)/43)*(1-s((f-178)/60));if(a<.01)return;
 g.save();g.globalCompositeOperation='screen';g.textAlign='center';g.textBaseline='middle';
 for(let arm=0;arm<3;arm++){
  let pts=[];
  for(let k=0;k<=180;k++){
   const z=k/180,angle=z*(TAU*2.22)-f*.159+arm*TAU/3,depth=Math.sin(angle),rad=(25+105*s(z*1.5))*(1-.11*z);
   const xx=x+Math.cos(angle)*rad,yy=FLOOR-5-z*432+depth*(12+18*z);
   if((depth>=0)!==front || (front&&z>.71&&Math.abs(xx-x)<79)){if(pts.length>1)curve(g,pts,'#9ed8ff',1.85,a*(front?.57:.39));pts=[];continue;}
   pts.push({x:xx,y:yy});
  }
  if(pts.length>1)curve(g,pts,'#dcf5ff',1.45,a*(front?.53:.36));
  for(let i=0;i<91;i++){
   const r=rnd(i+arm*27),v=(i/91+f*(.009+a*.002))%1;
   const angle=v*TAU*2.22-f*.159+arm*TAU/3+(r-.5)*.33,depth=Math.sin(angle);
   if((depth>=0)!==front)continue;
   const rad=(20+113*s(v*1.36))*(1-.11*v)+(r-.5)*(12+15*v);
   const xx=x+Math.cos(angle)*rad,yy=FLOOR-5-v*437+depth*(11+19*v);
   if(front&&v>.69&&Math.abs(xx-x)<78)continue;
   const ink=a*s(v*17)*(1-s((v-.87)/.13))*(.44+.56*r)*(front?.94:.55);
   if(i%12===0&&v<.84){g.strokeStyle='#c8ecff';g.globalAlpha=ink*.62;g.lineWidth=1.05;g.beginPath();g.moveTo(xx+Math.sin(angle)*15,yy+15);g.lineTo(xx,yy+4);g.stroke()}
   digit(g,i+arm,xx,yy,ink,8+r*11+3*depth,i%5?'#d1efff':'#fff');
  }
 }
 g.restore();
}
export function draw(g,art,f,side=1){
 const q=state(f),x=360,y=FLOOR-23;
 const sky=g.createRadialGradient(x,520,25,x,525,590);sky.addColorStop(0,'#2a3958');sky.addColorStop(.48,'#17253d');sky.addColorStop(1,'#070d1b');
 g.fillStyle=sky;g.fillRect(0,0,W,H);
 for(let j=0;j<65;j++){g.fillStyle=j%5?'#abcfff29':'#b7deff68';g.fillRect(rnd(j)*W,198+rnd(j+81)*499,j%5?1:3,1)}
 g.strokeStyle='#6f96c235';g.lineWidth=1;for(let j=0;j<7;j++){g.beginPath();g.moveTo(0,FLOOR+j*j*2.7);g.lineTo(W,FLOOR+j*j*2.7);g.stroke()}
 for(let j=-6;j<7;j++){g.beginPath();g.moveTo(x+j*48,FLOOR);g.lineTo(x+j*122,850);g.stroke()}
 g.fillStyle='#060b17a2';g.beginPath();g.ellipse(x,FLOOR+7,62+q.lift*.25,9+q.lift*.04,0,0,TAU);g.fill();
 g.save();g.globalCompositeOperation='screen';glow(g,x,FLOOR-109,205,q.amp*.57);glow(g,x,FLOOR+1,127,q.amp*.50);g.restore();
 waves(g,f,q,x,y,0);
 ascending(g,q,f,x,false);
 fighter(g,art,q,f,side,x);
 waves(g,f,q,x,y,1);
 dust(g,q,f,x);
 ascending(g,q,f,x,true);
 g.save();g.globalCompositeOperation='screen';
 if(q.cel>=2&&q.charge){for(const dx of [-91,93])glow(g,x+dx,FLOOR-214-q.lift,29,q.amp*.72)}
 g.restore();
 g.fillStyle='#0a1424';g.fillRect(0,850,W,110);g.fillStyle='#466a8d';g.fillRect(38,170,644,1);g.fillRect(38,850,644,1);
 g.fillStyle='#aadfff';g.font='700 17px sans-serif';g.fillText('LA FLAMA BLANCA    /    ARIA',39,46)
 g.fillStyle='#f4faff';g.font='700 49px sans-serif';g.fillText('Recarga binaria',38,107)
 g.fillStyle='#aecde6';g.font='700 17px sans-serif';g.fillText('ESPIRAL ASCENDENTE   /   PRUEBA PRIVADA',40,146)
 g.fillStyle='#f8fbff';g.font='700 26px sans-serif';g.fillText(q.phase,39,902)
 g.fillStyle='#9fc5e5';g.font='600 16px sans-serif';g.fillText('SPRITES ORIGINALES  ·  '+(side===1?'VISTA DERECHA':'VISTA IZQUIERDA'),40,932)
 return q
}

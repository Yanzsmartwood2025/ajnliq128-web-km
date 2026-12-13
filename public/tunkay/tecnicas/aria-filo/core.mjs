export const W=720,H=960,FLOOR=735,FPS=30,LENGTH=475
const mix=(a,b,t)=>a+(b-a)*t,limit=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=limit(t);return t*t*(3-2*t)}
const P=(x,y=FLOOR,f=1,stem='ready',cell=2)=>({x,y,f,stem,cell})
const TRACK=[
 {f:38,s:17,e:51,x:237,d:1,stem:'heavy-kick',label:'Patada larga · sube y baja',zone:103,pose:'drop'},
 {f:57,s:51,e:66,x:269,d:1,stem:'heavy-punch',label:'Puño alto',zone:153},
 {f:75,s:66,e:84,x:311,d:1,stem:'heavy-kick',label:'Rodillazo',zone:100,pose:'knee'},
 {f:91,s:84,e:102,x:309,d:1,stem:'light-kick',label:'Patada al cuerpo',zone:106},
 {f:135,s:127,e:148,x:527,d:-1,stem:'airkick',label:'Desfase · patada descendente',zone:117,pose:'air'},
 {f:161,s:149,e:173,x:522,d:-1,stem:'heavy-kick',label:'Patada larga · filo binario',zone:106,pose:'drop'},
 {f:180,s:173,e:190,x:491,d:-1,stem:'heavy-punch',label:'Puño alto · filo binario',zone:150},
 {f:198,s:190,e:208,x:447,d:-1,stem:'heavy-kick',label:'Rodillazo · filo binario',zone:100,pose:'knee'},
 {f:215,s:208,e:228,x:453,d:-1,stem:'light-kick',label:'Patada al cuerpo · filo binario',zone:106},
 {f:246,s:228,e:263,x:434,d:-1,stem:'spin',label:'Giro de piernas · arco binario',zone:146,pose:'spin'},
 {f:276,s:263,e:290,x:431,d:-1,stem:'cast',label:'Portal binario · expulsión',zone:124,pose:'portal'}
]
const baseHits=TRACK.map((o,i)=>({...o,type:i<4?'contact':i<10?'edge':'portal'}))
const INSERT=263,SPAN=49,SHIFT=147
export const BOUNCES=[0,1,2].map(i=>INSERT+SPAN*i+39)
export const hits=[...baseHits.slice(0,-1),...BOUNCES.flatMap(f=>[{f:f-31,type:'edge'},{f:f-11,type:'edge'}]),{...baseHits.at(-1),f:276+SHIFT}]
export const fxCues=[...hits.map(({f,type})=>({f,type})),{f:117,type:'phase'},{f:291+SHIFT,type:'phase'},...BOUNCES.flatMap(f=>[{f:f-24,type:'phase'},{f,type:'floor'}])]
const shifts=[[0,353],[38,353],[51,375],[57,375],[66,391],[75,391],[84,414],[91,414],[102,435],[134,435],[135,435],[149,411],[161,411],[173,389],[180,389],[190,372],[198,372],[208,344],[215,344],[228,328],[246,328],[258,278],[269,269],[276,269]]
function interp(q,f){
 const a=q.findIndex(([k])=>k>f)
 if(a<0)return q.at(-1)[1];if(!a)return q[0][1]
 const [t,v]=q[a-1],[u,w]=q[a];return mix(v,w,ease((f-t)/(u-t)))
}
function field(from,to,start,end,big=true){return {from,to,start,end,big}}
function baseFrame(f,side=1){
 let a=P(204),b=P(interp(shifts,f),FLOOR,f<127?-1:1),phase=null,portal=null,label='En guardia',fx=null
 const move=TRACK.find(o=>o.s<=f&&f<o.e)
 if(move){
  const k=f-move.f,prev=TRACK[TRACK.indexOf(move)-1],x0=move.s===127?564:move.s===149?527:prev?.x??204
  const x=mix(x0,move.x,ease((f-move.s)/Math.max(1,move.f-move.s)))
  let cell=k<-5?0:k<-1?1:k<3?2:3
  a=P(x,FLOOR,move.d,move.stem,cell);label=move.label
  if(move.pose==='drop'){
   // Hold the authored full reach, then lower the whole pose around the support foot.
   a.cell=k<-13?0:k<-9?1:k<5?2:3
   a.rot=a.cell===2?a.f*.35*ease((k+8)/8):0;a.pivot=3
   if(k>=-4&&k<5)a.x+=a.f*6
  } else if(move.pose==='knee'){
   a.cell=k < -5?0:k < 4?1:3
   a.y-=8*Math.sin(Math.PI*limit((k+6)/13))
  } else if(move.pose==='air'){
   a.cell=k<-4?0:k<3?1:k<7?2:3;a.y=FLOOR-112*(1-ease((f-127)/19));a.rot=a.f*(k<0?.22:k<5?.36:.17);a.pivot=92
  } else if(move.pose==='spin'){
   const u=f-move.s
   if(u<6)a=P(x,FLOOR,-1,'sweep',u<3?0:1)
   else if(u<12)a=P(x,FLOOR,-1,'sweep',2)
   else if(u<17)a=P(x,FLOOR,-1,'spin',1)
   else a=P(x,FLOOR,-1,'spin',k<4?2:3)
  } else if(move.pose==='portal'){a.cell=k<-9?0:k<-3?1:k<7?2:3}
 }
 if(f>=102&&f<127){
  phase=field(P(309,FLOOR,1,'light-kick',3),P(564,FLOOR-112,-1,'airkick',0),102,127,true)
  label='Desfase · se recompone arriba'
 }
 if(f>=148&&f<149)a=P(527,FLOOR,-1,'landing',1)
 const previous=[...baseHits].reverse().find(o=>f>=o.f)
 let num=baseHits.filter(o=>f>=o.f).length
 if(previous&&previous.type!=='portal'&&f-previous.f<12){
  const k=f-previous.f,big=previous.pose==='spin'
  b.stem=big?'airhit':'hurt-body';b.cell=Math.min(3,Math.floor(k/3))
  if(big)b.y-=34*Math.sin(Math.PI*limit(k/12))
  if(k<9){const h=interp(shifts,previous.f);fx={x:h-previous.d*23,y:FLOOR-previous.zone,age:k,dir:previous.d,type:previous.type,shape:previous.pose??previous.stem}}
 }
 if(f>=266&&f<=312)portal={open:f-266,entry:254,exit:190,y:627}
 if(f>=276){
  const k=f-276
  if(k<9){b=P(mix(269,254,ease(k/8)),FLOOR-13*ease(k/8),1,'airhit',0);b.alpha=1-ease((k-3)/5)}
  else if(k<13){b=P(254,FLOOR-13,1,'airhit',0);b.alpha=0}
  else if(k<38){const t=(k-13)/25;b=P(190-61*ease(t),FLOOR-92*Math.sin(Math.PI*t)**.82,1,'hurt-back',Math.min(5,2+Math.floor(t*5)));b.alpha=ease((k-12)/4);b.rot=.36*Math.sin(Math.PI*t)}
  else b=P(129,FLOOR,1,'ko-supine',0);
 }
 if(f>=290&&f<313){phase=field(P(431,FLOOR,-1,'cast',3),P(591,FLOOR,-1,'ready',2),290,313,true);label='Aria reaparece lejos'}
 else if(f>=313){a=P(591,FLOOR,-1,'ready',2);label='Fin · distancia segura'}
 const m=p=>({...p,x:side===1?p.x:W-p.x,f:p.f*side,rot:(p.rot??0)*side})
 if(phase)phase={...phase,from:m(phase.from),to:m(phase.to)}
 if(fx)fx={...fx,x:side===1?fx.x:W-fx.x,dir:fx.dir*side}
 if(portal)portal={...portal,entry:side===1?portal.entry:W-portal.entry,exit:side===1?portal.exit:W-portal.exit,dir:side}
 return {a:m(a),b:m(b),phase,portal,label,fx,num}
}


function bounceFrame(f,side){
 const run=Math.floor((f-INSERT)/SPAN),start=INSERT+SPAN*run,k=f-start,d=run===1?1:-1
 const ax=[434,175,356,431], center=269, xhit=center-d*71, cross=run===2?d:-d
 const above=center-cross*94, next=ax[run+1], floorFrames=39
 let a,b,phase=null,fx=null
 if(k<=11){
   a=P(mix(ax[run],xhit,ease(k/8)),FLOOR,d,'uppercut',k<3?0:k<7?1:k<10?2:3)
   b=P(center,FLOOR-(k>8?(k-8)*17:0),-d,k<8?'hurt-body':'airhit',k<8?2:0)
 } else if(k<24){
   const u=(k-12)/12
   b=P(center+d*7*ease(u),FLOOR-68-94*(1-(1-u)**1.55),-d,'airhit',u<.35?0:u<.65?1:3)
   a=P(xhit,FLOOR,d,'uppercut',3)
   phase=field(a,P(above,FLOOR-222,cross,'airpunch',0),start+12,start+24,true)
 } else if(k<39){
   const u=limit((k-28)/11),v=limit((k-24)/4)
   a=P(mix(above,center-cross*72,ease(v)),FLOOR-222+155*ease(u),cross,'airpunch',k<28?0:k<31?1:k<35?2:3)
   a.rot=cross*(k<28?.31:k<31?.94:.36);a.pivot=100
   b=P(center+d*7*(1-ease(u)),FLOOR-162*(1-u**1.58),-d,'airhit',k<28?3:k<34?1:2)
 } else {
   const u=(k-floorFrames)/10, hop=Math.sin(Math.PI*limit(u))*(run===2?27:41)
   a=P(mix(center-cross*72,next,ease(u)),FLOOR-67*(1-ease(u*1.48)),cross,k<44?'airpunch':'landing',k<44?3:Math.min(3,k-44))
   b=P(center,FLOOR-hop,-d,k===39?'hurt-back':k<47?'airhit':'hurt-body',k===39?5:k<47?2:3)
 }
 const p=[{k:8,x:center-d*22,y:FLOOR-142,shape:'uppercut'},{k:28,x:center-cross*17,y:FLOOR-273,shape:'air'},{k:39,x:center,y:FLOOR-2,shape:'floor'}].reverse().find(o=>k>=o.k&&k-o.k<9)
 if(p)fx={x:p.x,y:p.y,age:k-p.k,dir:p.shape==='floor'?d:cross,type:p.shape==='floor'?'floor':'edge',shape:p.shape}
 const m=p=>({...p,x:side===1?p.x:W-p.x,f:p.f*side,rot:(p.rot??0)*side})
 if(phase)phase={...phase,from:m(phase.from),to:m(phase.to)}
 if(fx)fx={...fx,x:side===1?fx.x:W-fx.x,dir:fx.dir*side}
 return {a:m(a),b:m(b),phase,portal:null,fx,
   label:k<12?'Gancho '+(run+1)+' · vuelve a levantar':k<24?'Desfase arriba · '+(run+1)+' de 3':k<39?'Golpe descendente · '+(run+1)+' de 3':'Rebote en el piso · '+(run+1)+' de 3',
   num:hits.filter(o=>o.f<=f).length,rebounds:BOUNCES.filter(o=>o<=f).length}
}
export function frame(f,side=1){
 if(f>=INSERT&&f<INSERT+SHIFT)return bounceFrame(f,side)
 const q=baseFrame(f>=INSERT+SHIFT?f-SHIFT:f,side)
 if(f>=INSERT+SHIFT&&q.phase)q.phase={...q.phase,start:q.phase.start+SHIFT,end:q.phase.end+SHIFT}
 return {...q,num:hits.filter(o=>o.f<=f).length,rebounds:BOUNCES.filter(o=>o<=f).length}
}

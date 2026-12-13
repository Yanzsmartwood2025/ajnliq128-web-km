export const W=720,H=960,FLOOR=735,FPS=60
export const variants=Object.freeze(['desfase','rodillazo','rodillazo-fallo','rasante','rasante-bloqueo','rasante-salto','vortice','vortice-bloqueo'])
export const length={desfase:237,rodillazo:167,'rodillazo-fallo':154,rasante:221,'rasante-bloqueo':180,'rasante-salto':175,vortice:201,'vortice-bloqueo':170}
export const clamp=x=>Math.max(0,Math.min(1,x))
export const ease=t=>{const u=clamp(t);return u*u*(3-2*u)}
export const mix=(a,b,u)=>a+(b-a)*u
const pose=(x,stem='ready',face=1,y=FLOOR,cell=2)=>({x,y,stem,face,cell})
const bounds=x=>Math.max(96,Math.min(W-96,x))
const tele=[
 {start:25,end:45,from:187,to:307,face:1,name:'Avance corto'},
 {start:68,end:88,from:307,to:181,face:1,name:'Paso atrás'},
 {start:109,end:132,from:181,to:594,face:-1,name:'Cruce al otro lado'},
 {start:157,end:181,from:594,to:355,face:1,name:'Salida aérea',lift:118}
]
export function frame(variant,f,side=1) {
 let a=pose(158),b=pose(516,'ready',-1),phase,shot,fx,link,tag='',state='LISTA',hits=0,blocked=false,contact=false,landing=false
 const dir=side===-1?-1:1,signed=x=>dir===1?x:W-x
 if(variant==='desfase'){
   a=pose(187);b=pose(469,'ready',-1);tag='El desfase no hace daño'
   for(const p of tele){
     const facing=p.from>469?-1:1
     if(f<p.start)break
     state=p.name
     if(f<p.end){phase={from:pose(p.from,'ready',facing),to:pose(bounds(p.to),p.lift?'jump':'ready',p.face,FLOOR-(p.lift||0),p.lift?3:2),u:(f-p.start)/(p.end-p.start)}; a=phase.from;break}
     const v=f-p.end,h=p.lift?Math.min(1,v/24):1
     a=pose(bounds(p.to),p.lift&&h<1?'jump':p.lift&&v<31?'landing':'ready',p.face,FLOOR-(p.lift||0)*(1-h*h),p.lift?Math.min(5,3+Math.floor(v/10)):2)
   }
   b.face=(phase?(phase.u<.6?phase.from.x:phase.to.x):a.x)<b.x?-1:1
 }else if(variant.startsWith('rodillazo')){
   const miss=variant.endsWith('fallo'),start=18,exit=44,land=84,impact=72
   b=pose(488+(miss?91*ease((f-44)/19):0),miss&&f>=44&&f<67?'ready':'ready',-1)
   a=pose(172)
   const fall=clamp((f-exit)/(land-exit)),t=f-impact,ax=mix(300,454,fall),ay=FLOOR-159*(1-fall**1.14)
   state=f<start?'Preparación':f<exit?'Desfase hacia arriba':f<impact?'Rodilla en descenso':miss?'Fuera de alcance':f<land?'Rodillazo al cuerpo':'Aria aterriza'
   tag='Remate opcional · el desfase solo no hace daño'
   if(f>=start&&f<exit){
     phase={from:pose(172),to:pose(300,'airkick',1,FLOOR-159,0),u:(f-start)/(exit-start)};a=phase.from
   }else if(f>=exit){
     a=pose(ax,f<land?'airkick':f<land+12?'landing':'ready',1,ay,f<impact-8?0:f<impact+4?2:f<land?3:Math.min(3,Math.floor((f-land)/4)))
     if(f>=land+12)a.cell=2
     if(f<land)link={kind:'dive',x:a.x,feet:a.y,u:fall,hit:t>=0&&!miss}
   }
   const kneeX=mix(300,454,(impact-exit)/(land-exit))+69
   const canHit=Math.abs(kneeX-b.x)<31
   if(t>=0&&canHit){
     hits=1;contact=t===0
     const q=clamp(t/37)
     b=pose(488+108*ease(q),q<1?'airhit':'ko-supine',-1,FLOOR-55*Math.sin(Math.PI*q),q<1?Math.min(3,Math.floor(t/9)):3)
     if(t<22)fx={kind:'knee',x:kneeX,y:Math.round(FLOOR-159*(1-((impact-exit)/(land-exit))**1.14)-95),age:t}
     if(t>=37&&t<55){landing=t===37;fx={kind:'floor',x:b.x,y:FLOOR,age:t-37}}
   }
 }else{
   const ground=variant.startsWith('rasante'),isBlock=variant.endsWith('bloqueo'),jump=variant.endsWith('salto')
   const start=32,v=ground?5.7:8.9,origin=ground?201:221,r=ground?26:31,y=ground?FLOOR-6:FLOOR-117
   // First swept intersection with the corresponding foot/torso plane, not a timer-based hit.
   const hframe=start+Math.ceil((b.x-(ground?12:21)-r-origin)/v)
   const t=f-hframe,miss=jump,enabled=f>=start && (t<0||miss&&origin+(f-start)*v<661)
   const retreat=ground?110:146
   if(f<47&&f>=12)a=pose(158,'cast',1,FLOOR,Math.min(5,Math.floor((f-12)/6)))
   if(f>=23&&f<start)fx={kind:'charge',x:ground?202:215,y:ground?FLOOR-71:y,age:f-23}
   if(enabled)shot={ground,x:origin+(f-start)*v,y,age:f-start,face:1}
   if(jump&&f>=hframe-21&&t<23) b=pose(516,'airhit',-1,FLOOR-Math.sin(Math.PI*(t+21)/44)*125,1)
   if(isBlock&&t>=-15&&t<27)b=pose(516,'guard-'+(ground?'low':'high'),-1,FLOOR,1)
   state=t<0?(f<start?'Preparación':ground?'Avanza hacia las botas':'Espira en vuelo'):miss?'Esquivado con salto':isBlock?(ground?'Bloqueo bajo':'Guardia de pie'):ground?(t<29?'Tirón de tobillos':'Caída al suelo'):'Impacto al cuerpo'
   tag=ground?'Al ras del suelo · no atrapa en el aire':'0 y 1 en espiral · sin núcleo opaco'
   if(t>=0&&!miss){
     blocked=isBlock;hits=isBlock?0:1;contact=t===0
     if(t<19)fx={kind:isBlock?'block':ground?'catch':'hit',x:b.x-(ground?16:21),y:y-(isBlock&&ground?14:0),age:t}
     if(!isBlock&&ground){
       const u=ease(t/23)
       if(t<24) {
         b=pose(516-retreat*u,'airhit',-1,FLOOR-Math.sin(Math.PI*clamp(t/25))*37,Math.min(3,Math.floor(t/7)))
         link={x:b.x-17,feet:b.y-5,u:t/24}
       } else {
         b=pose(516-retreat,'ko-supine',-1,FLOOR,Math.min(3,Math.floor((t-24)/7)))
         landing=t===24
         if(t<39)fx={kind:'floor',x:b.x,y:FLOOR,age:t-24}
       }
     } else if(!isBlock) {
       b=pose(516+retreat*.55*ease(t/26),t<25?'hurt-body':'ready',-1,FLOOR,t<25?Math.min(3,Math.floor(t/6)):2)
     }
   }
 }
 const mirror=p=>({...p,x:signed(p.x),face:p.face*dir})
 return {a:mirror(a),b:mirror(b),phase:phase&&{...phase,from:mirror(phase.from),to:mirror(phase.to)},shot:shot&&{...shot,x:signed(shot.x),face:dir},fx:fx&&{...fx,x:signed(fx.x),face:dir},link:link&&{...link,x:signed(link.x)},state,tag,hits,blocked,contact,landing}
}

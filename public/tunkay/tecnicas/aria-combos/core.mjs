export const W=720,H=960,FLOOR=735,FPS=30
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t
const pose=(x,y,f,stem='ready',cell=2)=>({x,y,f,stem,cell})
export const lengths={cruce:133,rebotes:218}
export const cues={
 cruce:[{f:20,label:'Puñetazo',style:'light'},{f:30,label:'Patada',style:'light'},{f:46,label:'Cruce binario',style:'phase'},{f:56,label:'Puño fuerte',style:'light'},{f:68,label:'Gancho',style:'hard'},{f:78,label:'Regreso binario',style:'phase'},{f:91,label:'Patada aérea',style:'hard'}],
 rebotes:Array.from({length:3},(_,r)=>{let f=20+r*51;return [{f,label:'Gancho '+(r+1),style:'hard'},{f:f+15,label:'Desfase aéreo '+(r+1),style:'phase'},{f:f+29,label:'Golpe descendente '+(r+1),style:'hard'},{f:f+40,label:'Rebote '+(r+1),style:'floor'}]}).flat()
}
const hits=a=>a.filter(x=>x.style==='light'||x.style==='hard')
const attack=(stem,x,y,d,k,impactCell=2)=>pose(x,y,d,stem,k<-3?0:k<0?1:k<3?impactCell:3)
export function frame(mode,f,side=1){
 let a,b,phase,tag='';let burst=null
 if(mode==='cruce'){
   let d=1
   a=pose(228,FLOOR,d);b=pose(364,FLOOR,-d);tag='Cruce corto'
   if(f>=10&&f<25){a=attack('jab',mix(228,258,ease((f-10)/10)),FLOOR,d,f-20);tag='Puñetazo rápido'}
   if(f>=20&&f<29)b=pose(364+16*ease((f-20)/9),FLOOR,-d,'hurt-body',Math.min(3,Math.floor((f-20)/3)))
   if(f>=25&&f<38){a=attack('light-kick',mix(258,274,ease((f-25)/5)),FLOOR,d,f-30);b=pose(380+(f>=30?17*ease((f-30)/8):0),FLOOR,-d,f>=30?'hurt-body':'ready',f>=30?Math.min(3,Math.floor((f-30)/2)):2);tag='Patada de enlace'}
   if(f>=38&&f<52){phase={start:38,end:52,from:pose(274,FLOOR,1),to:pose(507,FLOOR,-1),big:false};tag='Desfase corto · cambia de lado';b=pose(397,FLOOR,f>=48?1:-1)}
   if(f>=52&&f<62){a=attack('heavy-punch',mix(507,492,ease((f-52)/4)),FLOOR,-1,f-56);b=pose(397-(f>=56?19*ease((f-56)/6):0),FLOOR,1,f>=56?'hurt-body':'ready',f>=56?Math.floor((f-56)/2):2);tag='Puño desde el otro lado'}
   if(f>=62&&f<72){a=attack('uppercut',mix(492,454,ease((f-62)/6)),FLOOR,-1,f-68);b=pose(378-(f>=68?24*ease((f-68)/4):0),FLOOR-(f>=68?(f-68)*12:0),1,f>=68?'airhit':'ready',f>=68?0:2);tag='Gancho ascendente'}
   if(f>=72&&f<84){phase={start:72,end:84,from:pose(454,FLOOR,-1,'uppercut',3),to:pose(196,FLOOR-137,1,'airkick',0),big:false};tag='Desfase corto · regreso';b=pose(354-20*ease((f-72)/12),FLOOR-48-(f-72)*6,1,'airhit',Math.min(3,Math.floor((f-72)/4)))}
   if(f>=84&&f<96){a=attack('airkick',mix(196,236,ease((f-84)/7)),FLOOR-137+(f>=91?(f-91)*10:0),1,f-91,1);b=pose(334+(f>=91?83*ease((f-91)/5):0),FLOOR-120+(f>=91?(f-91)*9:0),-1,'airhit',f>=91?2:3);tag='Patada aérea de cierre'}
   if(f>=96){a=pose(236+20*ease((f-96)/13),FLOOR-87*(1-ease((f-96)/13)),1,f<109?'airkick':f<118?'landing':'ready',f<109?3:f<118?Math.min(3,Math.floor((f-109)/3)):2);b=pose(417+72*ease((f-96)/15),FLOOR-75*(1-ease((f-96)/15)),-1,f<111?'hurt-back':f<120?'ko-supine':'hurt-back',f<111?Math.min(5,2+Math.floor((f-96)/4)):f<120?0:Math.min(9,6+Math.floor((f-120)/3)));tag='Aterrizaje y vuelta a guardia'}
 }else{
   a=pose(237,FLOOR,1);b=pose(355,FLOOR,-1)
   let r=Math.min(2,Math.max(0,Math.floor((f-14)/51))),k=f-(20+r*51),d=r%2?-1:1
   const ox=360-d*12,left=ox-d*92,right=ox+d*128
   b=pose(ox,FLOOR,-d);a=pose(left,FLOOR,d);tag='Preparación'
   if(k>=-6&&k<6){
    a=attack('uppercut',mix(left,left+d*26,ease((k+6)/6)),FLOOR,d,k)
    b=pose(ox+(k>=0?d*18*ease(k/6):0),FLOOR-(k>=0?k*14:0),-d,k>=0?'airhit':r?'hurt-back':'ready',k>=0?0:r?6:2)
    tag='Gancho '+(r+1)+' · lanzamiento'
   }
   if(k>=6&&k<25){
    phase={start:26+r*51,end:45+r*51,from:pose(left+d*26,FLOOR,d,'uppercut',3),to:pose(right,FLOOR-270,-d,'airpunch',0),big:true}
    b=pose(ox+d*(18+14*ease((k-6)/19)),FLOOR-84-138*Math.sin(Math.min(1,(k-6)/18)*Math.PI/2),-d,'airhit',Math.min(3,1+Math.floor((k-6)/6)))
    tag='Desfase '+(r+1)+' · se recompone arriba'
   }
   if(k>=25&&k<40){
    a=attack('airpunch',mix(right,ox+d*101,ease((k-25)/4)),FLOOR-270+(k>=29?245*ease((k-29)/11):0),-d,k-29,1)
    b=pose(ox+d*32+(k>=29?d*27*ease((k-29)/11):0),FLOOR-222*(1-Math.pow(Math.max(0,k-29)/11,1.65)),-d,'airhit',k>=31?2:1)
    tag='Golpe descendente '+(r+1)
   }
   if(k>=40&&k<51){
    a=pose(mix(ox+d*101,ox+d*126,ease((k-40)/8)),FLOOR-103*(1-ease((k-40)/5)),-d,k<45?'airpunch':'landing',k<45?3:Math.min(3,k-45))
    const hop=k===40?0:39*Math.sin(Math.PI*Math.min(1,(k-40)/5))*(r===2?.72:1)
    b=pose(mix(ox+d*59,r===2?ox+d*174:360+d*12,ease((k-40)/5)),FLOOR-hop,-d,k===40?'hurt-back':'airhit',k===40?5:2)
    tag='Rebote '+(r+1)+' de 3'
   }
   if(r===2&&k>=51){
    a=pose(ox+d*(126-23*ease((k-51)/12)),FLOOR,d,k<56?'landing':'victory',k<56?Math.min(3,k-51):Math.min(3,Math.floor((k-56)/8)))
    b=pose(ox+d*174+36*ease((k-51)/10),FLOOR,-d,'ko-supine',0)
    tag=k<56?'Último aterrizaje':'Victoria de Aria'
   }
 }
 const flip=p=>p&&({...p,x:side>0?p.x:W-p.x,f:p.f*side})
 if(phase)phase={...phase,from:flip(phase.from),to:flip(phase.to)}
 const list=cues[mode],pulse=[...list].reverse().find(c=>c.f<=f&&f-c.f<9&&c.style!=='phase')
 if(pulse){const age=f-pulse.f;if(pulse.style==='floor')burst={...pulse,age,x:b.x,y:FLOOR-5};else burst={...pulse,age,x:mix(a.x,b.x,.79),y:mode==='rebotes'&&pulse.label.includes('descendente')?b.y-110:b.y-(pulse.label.includes('Gancho')?141:pulse.label.includes('Patada aérea')?156:128)}}
 return {a:flip(a),b:flip(b),phase,tag,burst:burst&&({...burst,x:side>0?burst.x:W-burst.x}),hits:hits(list).filter(c=>c.f<=f).length}
}

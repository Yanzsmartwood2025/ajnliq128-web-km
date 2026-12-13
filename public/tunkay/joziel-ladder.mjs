// Lab-only creative power: authored kicks and three independent travelling shots.
export const LADDER_RELEASES=[.98,1.48,1.98]
export const JOZIEL_FLAME_LADDER={
  starter:'spin',reach:95,opening:7,openingCue:'ladder-roundhouse',
  presentation:'flame-ladder',total:3.67,
  poses:[
    {at:0,state:'ladder-roundhouse',frame:0},
    {at:.11,state:'ladder-axe-lift',frame:0},
    {at:.28,state:'ladder-axe-drop',frame:0},
    {at:.43,state:'ladder-plant',frame:0},
    {at:.56,state:'melee-uppercut',frame:.182,rate:1.22},
    {at:.86,state:'ladder-cast',frame:0},
    {at:1.22,state:'double-jump',frame:.16,rate:.67},
    {at:1.34,state:'ladder-cast',frame:0},
    {at:1.70,state:'double-jump',frame:.19,rate:.56},
    {at:1.84,state:'ladder-cast',frame:0},
    {at:2.29,state:'jump',frame:.40,rate:.51},
    {at:2.65,state:'landing',frame:.04},
    {at:2.97,state:'ready',frame:0},
  ],
  beats:[
    {at:.33,cue:'ladder-axe',damage:7,push:12,duration:.25},
    {at:.64,cue:'ladder-hook',damage:9,push:30,launch:405,actorLaunch:220,duration:.35},
  ]
}
export const LADDER_SHOTS=[
 {damage:7,launch:388,push:41,reach:145,life:.55,scale:.79},
 {damage:9,launch:414,push:51,reach:196,life:.58,scale:1.04},
 {damage:15,launch:260,push:141,reach:244,life:.65,scale:1.52,dual:true}
]
// Correspond to the staged full-body cel's hand in 192 px sprite space.
export const LADDER_PALMS={"left":[[[65,91]],[[57,68]],[[60,69],[115,67]]],"right":[[[128,96]],[[135,79]],[[73,77],[129,78]]]}
const sat=x=>Math.min(1,Math.max(0,x))
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,t)=>{const q=sat((t-a)/(b-a));return q*q*(3-2*q)}
export function ladderIndex(t){return t>=1.79?2:t>=1.29?1:0}
export function ladderHands(actor,foot,index){
 const side=actor.facing<0?'left':'right'
 return LADDER_PALMS[side][index].map(([x,y])=>({x:actor.x+(x-96)*.97,y:foot+(y-190)*.97}))
}
export function initLadder(sequence){sequence.ladder={next:0,shots:[],sparks:[],connects:0,capture:null,burst:null}}
export function advanceLadder(sequence,a,b,{dt,floor,edge,width,floorAt}){
 const q=sequence.ladder,t=sequence.time,d=sequence.direction
 const gap=(b.x-a.x)*d
 if(t<.65){
  if(t>=.11&&!q.axeHop){q.axeHop=true;a.vy=-214}
  a.x=clamp(a.x+d*Math.min(Math.max(0,gap-58),dt*154),edge,width-edge)
 }else if(t<2.27){
  const i=ladderIndex(t),goal=148+45*i
  a.x=clamp(a.x+d*clamp(gap-goal,-dt*330,dt*245),edge,width-edge)
  const step=30*smooth(.65,.95,t)+23*smooth(1.16,1.48,t)+17*smooth(1.63,1.98,t)
  const air=mix(floor,floor-step,smooth(.65,.87,t))
  a.vy=clamp((air-a.y)*22,-400,290)
  a.y=mix(a.y,air,.28)
 }
 if(t>=2.27&&t<2.27+dt)a.vy=180
 const events=[]
 for(const hit of q.sparks)hit.age+=dt
 q.sparks=q.sparks.filter(s=>s.age<.26)
 while(q.next<3&&LADDER_RELEASES[q.next]<=t+1e-8){
   const i=q.next++,spec=LADDER_SHOTS[i],feet=a.y+floorAt(a.x)
   const palms=ladderHands(a,feet,i)
   const from={x:palms.reduce((v,p)=>v+p.x,0)/palms.length,y:palms.reduce((v,p)=>v+p.y,0)/palms.length}
   const speed=432+i*58
   const estimate=Math.min(.62,Math.max(.13,((b.x-from.x)*d-17)/speed))
   const targetAt=Math.min(floor,b.y+b.vy*estimate+525*estimate*estimate)
   const shot={...spec,from,palms,estimate,speed,destinationY:targetAt+floorAt(b.x)-104,index:i,x:from.x,y:from.y,age:0,direction:d,
     travelled:0,prevX:from.x,prevY:from.y}
   q.shots.push(shot)
   for(const p of palms)q.sparks.push({...p,index:i,age:0,direction:d,scale:spec.scale})
 }
 for(const shot of q.shots){
   shot.age+=dt;shot.prevX=shot.x;shot.prevY=shot.y
   const speed=shot.speed
   shot.x+=d*speed*dt;shot.travelled+=speed*dt
   const center=b.y+floorAt(b.x)-100
   // Similar to the baqueta's readable travel, but each release climbs to its own height.
   const u=sat(shot.age/shot.estimate), arc=12+shot.index*13
   const aim=mix(shot.destinationY,center,smooth(.36,.96,u))
   const path=mix(shot.from.y,aim,u)-4*arc*u*(1-u)
   shot.y+=clamp(path-shot.y,-dt*660,dt*480)
   const entered=(shot.x-(b.x-d*19))*d>=0
   const passed=(shot.prevX-(b.x+d*16))*d>0
   if(entered&&!passed&&Math.abs(center-shot.y)<=34){
     shot.hit=true;events.push({...shot,x:b.x-d*19,y:shot.y})
   }
 }
 q.shots=q.shots.filter(s=>!s.hit&&s.age<s.life)
 return events
}

// A confirmed third projectile holds the victim briefly, then hands
// back control to ordinary gravity and impulse; it never adds a seventh hit.
export const LADDER_CAPTURE_TIME=.19
export function captureLadderTarget(sequence,b,shot){
 const l=sequence.ladder
 l.capture={start:sequence.time,duration:LADDER_CAPTURE_TIME,x:b.x,y:b.y,
   fromX:shot.x,fromY:shot.y,d:sequence.direction,launch:shot.launch,push:shot.push}
 sequence.push=0
 b.vy=0
}
export function updateLadderCapture(sequence,b,{edge,width}){
 const l=sequence.ladder,c=l.capture
 if(!c)return false
 const elapsed=sequence.time-c.start
 if(elapsed<c.duration-1e-8){
   const q=sat(elapsed/c.duration)
   b.y=c.y-17*Math.sin(Math.PI*q/2)
   b.x=Math.min(width-edge,Math.max(edge,c.x+c.d*8*q))
   b.vy=0
   return true
 }
 b.vy=-c.launch
 const drag=sequence.pushDrag=5.75
 const space=c.d>0?width-edge-b.x:b.x-edge
 sequence.push=Math.max(0,Math.min(c.push,space-3)*drag)
 l.burst={time:sequence.time,x:b.x,y:b.y,d:c.d}
 l.capture=null
 return false
}

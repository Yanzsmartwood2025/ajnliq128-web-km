// Private lab recipe. The ordinary power selector does not register it.
export const JOZIEL_SPIRAL_SUPER={
  starter:'uppercut',reach:80,opening:0,openingCue:'spiral-launcher',
  presentation:'spiral-super',total:2.42,
  poses:[
    {at:0,state:'melee-uppercut',frame:.222,rate:.8},
    {at:.27,state:'double-jump',frame:.04,rate:.9},
    {at:.49,state:'melee-throw',frame:.05,rate:1.62},
    {at:.67,state:'melee-throw',frame:.31,rate:.18},
    {at:.81,state:'melee-air-kick',frame:0,rate:1.58},
    {at:1.09,state:'landing',frame:0,rate:1},
    {at:1.41,state:'spiral-laugh',frame:0,rate:1},
  ],
  beats:[
    {at:.22,cue:'spiral-air-first',damage:9,push:82,drag:9,launch:240,duration:.40},
    {at:.65,cue:'spiral-air-grip',damage:7,suspend:.24,duration:.36},
    {at:1.02,cue:'spiral-air-finish',damage:19,push:146,drag:8,victimDrop:555,duration:.63},
  ],
}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const ramp=(t,a,b)=>{const x=clamp((t-a)/(b-a),0,1);return x*x*(3-2*x)}
export function startSpiralSuper(sequence,a,b){
  a.vy=-530;b.vy=-463
  sequence.spiral={d:sequence.direction,x:a.x,last:a.x,lastY:a.y}
}
export function steerSpiralSuper(sequence,a,b,{floor,edge,width,dt}){
  const s=sequence.spiral,t=sequence.time,d=s.d
  if(t>1.027)return
  const bridge=ramp(t,.29,.625)
  const lock=ramp(t,0,.173)
  const aSide=-46+bridge*92
  const travel=b.x+d*aSide
  a.x=clamp(s.x+(travel-s.x)*lock,edge,width-edge)
  a.facing=bridge<.5?d:-d
  // Chase follows the same contact space. No scale changes or mirrored art.
  if(t>=.16){
    const landBlend=ramp(t,.16,.33)
    const above=47*Math.sin(Math.PI*bridge)
    const y=b.y-above+(t<.86?3:-8)
    a.y=Math.min(floor,a.y+(y-a.y)*landBlend)
    a.vy=clamp((a.y-s.lastY)/dt,-520,410)
  }
  s.last=a.x;s.lastY=a.y
}

// Live adaptation, distinct from Aria's existing close grab and its three
// floor portals. The gallery itself supplies no hitboxes or physics.
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const cycle=1.05
export const ARIA_TRIPLE_REBOTE={
  starter:'uppercut',reach:73,opening:6,openingCue:'aria-rebote-upper',
  presentation:'aria-triple-rebote',total:3.32,
  poses:Array.from({length:3},(_,i)=>[
    {at:i*cycle,state:'melee-uppercut',frame:.17},
    {at:i*cycle+.10,state:'jump',frame:.11},
    {at:i*cycle+.32,state:'melee-air-punch',frame:.085},
    {at:i*cycle+.59,state:'landing',frame:.03},
  ]).flat(),
  beats:Array.from({length:3},(_,i)=>[
    ...(i?[{at:i*cycle,cue:'aria-rebote-upper',damage:5,index:i}]:[]),
    {at:i*cycle+.17,cue:'aria-rebote-phase',damage:0,index:i},
    {at:i*cycle+.43,cue:'aria-rebote-slam',damage:i===2?12:7,index:i},
  ]).flat(),
}

// Home position is measured once from the actual confirmed impact, not from
// a stage coordinate. Every side switch is a continuous bounded arc.
export function tripleReboteRoom(a,b,edge,width){
  return Math.min(a.x,b.x)>edge+90&&Math.max(a.x,b.x)<width-edge-90
}
export function initTripleRebote(s,a,b){
  s.rebote={from:a.x,anchor:b.x,pendingFloor:false,bounces:0}
  b.vy=-455
}
export function steerTripleRebote(s,a,b,floor){
  const r=s.rebote,beat=Math.min(2,Math.floor((s.time+1e-8)/cycle))
  const t=s.time-beat*cycle
  const d=s.direction*(beat%2?-1:1)
  const from=beat===0?r.from:r.anchor-d*61
  const to=r.anchor+d*61
  a.x=from+(to-from)*smooth((t-.11)/.29)
  // A shallow dip ends at feet-planted, well before the next launcher.
  const u=clamp((t-.095)/.52,0,1)
  a.y=floor-74*Math.sin(Math.PI*u)
  a.vy=0
  a.reboteVisibility=1-.75*smooth((t-.14)/.09)*(1-smooth((t-.30)/.11))
  a.facing=t>=.255?-d:d
  b.facing=-a.facing
}
export function tripleReboteStrikeReady(s,a,b,beat,floor){
  const gap=(b.x-a.x)*a.facing
  return beat.cue==='aria-rebote-upper'
    ? a.y===floor&&b.y===floor&&gap>0&&gap<=74
    : a.y<floor&&b.y<floor&&gap>0&&gap<=93
}

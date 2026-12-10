// Additive, body-point-only impact visuals. Reads combat contacts; owns no physics.
const STYLES = {
  lore:{core:'#fff6d9',rim:'#ffa649',tail:'#ff6d40'},
  nayla:{core:'#fff2d0',rim:'#f4b96c',tail:'#63cde0'}
}
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
const directionOf=(contact,event)=>(contact.direction??event.direction??1)<0?-1:1
export function sampleSignatureImpact(event,{character=event?.character,age=event?.age,reducedMotion=false,power=false,timeline='display'}={}){
  if(!event||!Object.hasOwn(STYLES,character)||event.blocked||event.kind==='block'||event.hit===false||event.damage===0)return null
  const contact=event.contact
  // Never use character hips, projected trajectories or legacy sparks as a fallback.
  if(!contact||contact.kind&&contact.kind!=='hit')return null
  const x=contact.x??contact.contactX,y=contact.y??contact.contactY
  if(![x,y,age].every(Number.isFinite)||age<0)return null
  const strong=power||event.power===true||event.powered===true||event.baqueta===true||event.empowered===true
  const role=character==='lore'?'pearl':'rhythm'
  const stick=character==='nayla'&&(event.baqueta===true||contact.limb==='stick'||event.cue==='baqueta-burst')
  const life=role==='pearl'?(strong?.23:.182):(strong?.215:.155)
  // Normal bursts age on the presentation clock even during hitstop. Scripted
  // power effects already age on the frozen combat clock; don't hold twice.
  const sourceStop=contact.hitStop??event.hitStop??0
  const hold=timeline==='combat'||!Number.isFinite(sourceStop)?0:clamp(sourceStop,0,.15)
  const progress=clamp(Math.max(0,age-hold)/life)
  if(progress>=1||Number.isFinite(event.duration)&&age>=event.duration)return null
  const base=role==='pearl'?(strong?18:14):(strong?16:10)
  const grow=role==='pearl'?(strong?18:10):(strong?25:13)
  return {role,x,y,strong,stick,progress,dir:directionOf(contact,event),palette:STYLES[character],
    radius:base+grow*(reducedMotion?0:Math.sqrt(progress)),
    alpha:(1-progress)**1.45*(reducedMotion?(strong?.46:.37):(strong?.88:.76)),
    compact:reducedMotion}
}

function ellipse(ctx,rx,ry){
  ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2)
}
function ring(ctx,rx,ry,color,width,alpha){
  if(alpha<=0)return
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha
  ellipse(ctx,rx,ry);ctx.stroke()
}
function pearl(ctx,s,detail){
  const r=s.radius
  const rise=1+s.progress*.33
  ctx.beginPath();ctx.moveTo(-.60*r,.14*r)
  ctx.quadraticCurveTo(-.94*r,-.09*r,-.67*r,-.56*r*rise)
  ctx.quadraticCurveTo(-.61*r,-.34*r,-.38*r,-.40*r)
  ctx.quadraticCurveTo(-.42*r,-.86*r*rise,-.10*r,-1.13*r*rise)
  ctx.quadraticCurveTo(-.17*r,-.74*r,.19*r,-.47*r)
  ctx.quadraticCurveTo(.31*r,-.70*r,.51*r,-.74*r*rise)
  ctx.quadraticCurveTo(.45*r,-.54*r,.76*r,-.32*r)
  ctx.quadraticCurveTo(.98*r,.15*r,.42*r,.32*r)
  ctx.quadraticCurveTo(-.15*r,.48*r,-.60*r,.14*r)
  ctx.closePath()
  ctx.fillStyle=s.palette.tail;ctx.globalAlpha=s.alpha*.69;ctx.fill()
  ctx.strokeStyle=s.palette.rim;ctx.lineWidth=s.strong?2:1.35;ctx.globalAlpha=s.alpha*.95;ctx.stroke()
  ctx.beginPath();ctx.moveTo(-.34*r,.12*r)
  ctx.quadraticCurveTo(-.48*r,-.10*r,-.19*r,-.36*r)
  ctx.quadraticCurveTo(-.17*r,-.20*r,.01*r,-.12*r)
  ctx.quadraticCurveTo(.09*r,-.25*r,.19*r,-.41*r)
  ctx.quadraticCurveTo(.55*r,.10*r,.19*r,.24*r)
  ctx.quadraticCurveTo(-.12*r,.30*r,-.34*r,.12*r)
  ctx.closePath()
  ctx.fillStyle=s.palette.core;ctx.globalAlpha=s.alpha;ctx.fill()
  if(!detail)return
  ctx.fillStyle=s.palette.rim;ctx.globalAlpha=s.alpha*.8
  for(let i=0;i<(s.strong?4:3);i++){
    const x=(i%2?1:-1)*r*(.65+i*.21+s.progress*.29)
    const y=-r*(i*.16+s.progress*.4)
    ctx.beginPath();ctx.ellipse(x,y,(s.strong?2.1:1.55)*(1-s.progress*.45),.85,-.7,0,Math.PI*2);ctx.fill()
  }
}
function rhythm(ctx,s,detail){
  const r=s.radius
  ring(ctx,r,r*.69,s.palette.rim,s.strong?2.6:1.8,s.alpha*.84)
  ring(ctx,r*.63,r*.43,s.palette.core,s.strong?2.1:1.4,s.alpha*.78)
  if(s.strong){
    // A concentric two-beat impression, not a second flash.
    ring(ctx,r*.82,r*.57,s.palette.tail,1.5,s.alpha*.54)
  }
  if(!detail)return
  ctx.globalAlpha=s.alpha*.74;ctx.strokeStyle=s.palette.core;ctx.lineWidth=s.stick?2.6:1.8
  for(const a of [-.42,.35,2.6,3.8]){
    ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.82,Math.sin(a)*r*.58)
    ctx.lineTo(Math.cos(a)*r*(s.stick?1.25:1.10),Math.sin(a)*r*.81);ctx.stroke()
  }
}
export function drawSignatureImpact(ctx,event,options={}){
  if(options.effects==='off')return null
  const s=sampleSignatureImpact(event,options)
  if(!s)return null
  ctx.save()
  try{
    ctx.translate(s.x,s.y);ctx.scale(s.dir,1);ctx.lineCap='round'
    if(s.role==='pearl')pearl(ctx,s,!s.compact&&!options.compact)
    else rhythm(ctx,s,!s.compact&&!options.compact)
  }finally{ctx.restore()}
  return s
}

export function drawSignatureImpacts(ctx,match,options={}){
  if(options.effects==='off')return 0
  let count=0
  const prior=[]
  const draw=(e,specific)=>{
    const index=e.source??e.fighter
    const character=e.character??match.fighters?.[index]
    const cue=sampleSignatureImpact(e,{...options,...specific,character})
    if(!cue)return
    if(prior.some(p=>p.index===index&&p.target===e.target&&
      Math.abs(p.x-cue.x)<.5&&Math.abs(p.y-cue.y)<.5&&Math.abs(p.age-e.age)<.015))return
    prior.push({index,target:e.target,x:cue.x,y:cue.y,age:e.age})
    if(drawSignatureImpact(ctx,e,{...options,...specific,character}))count++
  }
  // Explicit baqueta contacts can be supplied here without needing a dummy melee event.
  for(const e of (match.signatureImpacts??[]).slice(-8))draw(e,{})
  for(const e of (match.hitBursts??[]).slice(-8))draw(e,{})
  for(const e of (match.powerEffects??[]).slice(-12)){
    if((e.kind==='power-start'||e.kind==='power-beat'||e.kind==='power-cast')&&e.hit===true)
      draw(e,{power:true,timeline:'combat'})
  }
  return count
}

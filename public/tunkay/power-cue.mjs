// Local presentation cue. Read existing power state only: no timers or writes
// to the match. The blue/red framing is separate from each fighter's VFX.
const PALETTES={
  aria:'#f4fdff', joziel:'#3eb8ff', black:'#3eb8ff', nayla:'#ffcb78', lore:'#e1e7ff',
}
const CUE_WINDOW=.29
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const STRONG=recipe=>Boolean(recipe?.chargeScreen||recipe?.presentation==='blue-inferno')
const isStrong=event=>event.variant==='charged'||event.variant==='blue-inferno'
const point=(actor,feetOffset=null)=>({
  x:actor.x,
  y:actor.y+(feetOffset?.(actor.x)??0)-92,
})
function startOf(match){
  let newest=null
  for(const e of match.powerEffects??[]){
    if(e.kind!=='power-start'||!Number.isFinite(e.age)||e.age<0||e.age>=CUE_WINDOW||
      !Number.isFinite(e.sourceX)||!Number.isFinite(e.sourceY))continue
    if(match.powerSequence&&e.fighter!==match.powerSequence.fighter)continue
    if(!newest||e.age<=newest.age)newest=e
  }
  return newest
}
export function samplePowerCue(match,{reducedMotion=false,feetOffset=null}={}){
  if(!match||match.result!=null||match.ending>0)return null
  const start=startOf(match)
  if(start){
    const strong=isStrong(start)
    // One progressively decaying release, never restarted by impact/cast beats.
    const k=clamp(start.age/CUE_WINDOW)
    const motion=reducedMotion?0:1
    return {phase:'release',strong,fighter:start.fighter,char:start.character,x:start.sourceX,y:start.sourceY,
      accent:strong?'#ff525b':'#59b6ff',inner:PALETTES[start.character]??'#eaf3ff',
      radius:(strong?64:42)+(strong?61:33)*k*motion,
      alpha:(1-k)**1.8*(reducedMotion?(strong?.35:.24):(strong?.77:.53)),
      detail:!reducedMotion&&strong,progress:k}
  }
  if(match.powerSequence)return null
  const fighter=(match.players??[]).findIndex(p=>p.strike?.powerSpec&&p.swing>0&&p.hp>0)
  if(fighter<0)return null
  const actor=match.players[fighter],char=match.fighters?.[fighter]
  const recipe=actor.strike.powerSpec
  const strong=STRONG(recipe)
  const elapsed=actor.strike.stats.duration+(recipe.windup??0)-actor.swing
  const duration=(recipe.windup??0)+(actor.strike.stats.windup??.13)
  const k=clamp(elapsed/Math.max(.08,duration))
  const eased=k*k*(3-2*k)
  // An interrupted or blocked opener simply loses the soft gathering mark.
  // A strong variation gets a longer/heavier red lead-in, still without flashes.
  return {phase:'gather',strong,fighter,char,...point(actor,feetOffset),
    accent:strong?'#ff525b':'#59b6ff',inner:PALETTES[char]??'#eaf3ff',
    radius:reducedMotion?(strong?57:39):(strong?76:54)-eased*(strong?24:16),
    alpha:(.10+eased*(strong?.34:.21))*(reducedMotion?.66:1),
    detail:!reducedMotion&&strong,progress:k}
}
export function drawPowerCue(ctx,match,{compact=false,reducedMotion=false,feetOffset=null,effects='on'}={}){
  if(effects==='off')return null
  const s=samplePowerCue(match,{reducedMotion,feetOffset})
  if(!s||![s.x,s.y,s.alpha,s.radius].every(Number.isFinite)||s.alpha<=0)return null
  ctx.save()
  try{
    ctx.translate(s.x,s.y)
    const arcs=(r,ry,begin,end,width,color,a)=>{
      ctx.globalAlpha=s.alpha*a
      ctx.strokeStyle=color
      ctx.lineWidth=width
      ctx.beginPath()
      ctx.ellipse(0,0,r,ry,0,begin,end)
      ctx.stroke()
    }
    const r=s.radius
    // Two open crescents frame the character without obscuring the hitboxes.
    arcs(r,r*.68,.16,1.35,s.strong?4.2:2.8,s.accent,.76)
    arcs(r,r*.68,3.31,4.49,s.strong?4.2:2.8,s.accent,.76)
    arcs(r*.81,r*.55,.47,1.16,s.strong?2.1:1.55,s.inner,.82)
    arcs(r*.81,r*.55,3.61,4.32,s.strong?2.1:1.55,s.inner,.82)
    if(s.detail&&!compact){
      const small=s.phase==='gather'?7:11
      for(const [x,y,sign] of [[-r*.84,r*.52,-1],[r*.84,-r*.52,1]]){
        ctx.globalAlpha=s.alpha*.64
        ctx.strokeStyle=s.accent
        ctx.lineWidth=2
        ctx.beginPath()
        ctx.moveTo(x-small*sign,y+small*.44*sign)
        ctx.lineTo(x,y)
        ctx.lineTo(x+small*.50*sign,y-small*.66*sign)
        ctx.stroke()
      }
    }
  }finally{ctx.restore()}
  return s
}

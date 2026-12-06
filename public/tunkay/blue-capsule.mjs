import {fighterStandingHeight} from './fighter-scale.mjs'

const TAU=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const blend=(a,b,t)=>a+(b-a)*t
export const BLUE_CAPSULE_BREAK=2.07

export function blueCapsuleFrame(match,deck){
  const seq=match.powerSequence
  if(seq?.character!=='joziel'||seq.variant!=='blue-inferno')return null
  const [a,b]=[match.players[seq.fighter],match.players[seq.target]]
  const time=seq.time
  const power=ease((time-.21)/.38)*(1-ease((time-BLUE_CAPSULE_BREAK)/.28))
  if(power<=0)return null
  const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x)
  const center=(left+right)/2
  const edge=18+49*ease((time-.19)/.27)
  const ground=a.y+Math.max(deck?.(a.x)??0,deck?.(b.x)??0)+3
  const head=Math.max(fighterStandingHeight(match.fighters[seq.fighter]),fighterStandingHeight(match.fighters[seq.target]))
  const height=head+12+29*ease((time-.19)/.31)
  return {seq,a,b,time,power,center,ground,x0:left-edge,x1:right+edge,roof:ground-height,
    targetY:b.y+(deck?.(b.x)??0)-fighterStandingHeight(match.fighters[seq.target])*.58}
}

// The trails follow the authored beats. Only the engine applies damage.
export function blueCapsuleRain(frame){
  if(!frame)return []
  const {seq,time,roof,x0,x1,b,targetY}=frame
  return seq.recipe.beats.filter(beat=>beat.cue==='blue-inferno-rain')
    .flatMap(beat=>{
      const progress=(time-(beat.at-.37))/.37
      if(progress<0||progress>1)return []
      const direction=(beat.index%2===0?1:-1)*seq.direction
      return [-1,0,1].map((lane)=>{
        const primary=lane===0
        const t=primary?progress:clamp((progress-(lane===1?.10:.21))/(lane===1?.90:.79))
        const from=Math.max(x0+15,Math.min(x1-15,b.x+direction*(lane*49+14)))
        const to=b.x+direction*lane*12
        return {x:blend(from,to,ease(t)),y:blend(roof+8+Math.abs(lane)*6,targetY+Math.abs(lane)*11,t*t),t,primary}
      })
    })
}

function shellPath(ctx,f){
  const {x0,x1,roof,ground,center}=f,span=x1-x0
  const r=Math.min(46,span*.21)
  ctx.beginPath()
  ctx.moveTo(x0,roof+35)
  ctx.quadraticCurveTo(x0,roof,center-r*.42,roof)
  ctx.lineTo(center+r*.42,roof)
  ctx.quadraticCurveTo(x1,roof,x1,roof+35)
  ctx.lineTo(x1,ground-7)
  ctx.bezierCurveTo(x1,ground+16,x0,ground+16,x0,ground-7)
  ctx.closePath()
}

function paintRain(ctx,f,compact,reducedMotion){
  const streaks=blueCapsuleRain(f)
  if(!streaks.length)return
  ctx.save()
  shellPath(ctx,f)
  ctx.clip()
  ctx.globalCompositeOperation='screen'
  for(const s of streaks){
    const width=s.primary?11:6
    const length=s.primary?39:26
    const alpha=f.power*Math.sin(Math.PI*Math.min(.95,s.t*.75+.12))*(s.primary?.98:.67)
    const gradient=ctx.createLinearGradient(s.x,s.y-length,s.x,s.y+width*.45)
    gradient.addColorStop(0,'#1767ff00')
    gradient.addColorStop(.46,'#286fffad')
    gradient.addColorStop(.77,'#60cbff')
    gradient.addColorStop(1,'#e5fbff')
    ctx.globalAlpha=alpha*(reducedMotion?.65:1)
    ctx.fillStyle=gradient
    ctx.beginPath()
    ctx.moveTo(s.x,s.y+width*.45)
    ctx.bezierCurveTo(s.x-width*1.3,s.y-5,s.x-width*.35,s.y-length*.56,s.x+width*.28,s.y-length)
    ctx.bezierCurveTo(s.x+width*.06,s.y-length*.50,s.x+width*1.62,s.y-6,s.x,s.y+width*.45)
    ctx.fill()
    if(s.primary||!compact){
      ctx.strokeStyle='#d9faff'
      ctx.lineWidth=s.primary?2.1:1.25
      ctx.globalAlpha=alpha*.72
      ctx.beginPath()
      ctx.moveTo(s.x+.4,s.y-1)
      ctx.quadraticCurveTo(s.x-3,s.y-length*.25,s.x+1,s.y-length*.59)
      ctx.stroke()
    }
  }
  ctx.restore()
}

export function drawBlueCapsule(ctx,match,{front=false,deck=null,compact=false,reducedMotion=false}={}){
  const f=blueCapsuleFrame(match,deck)
  if(!f)return
  const {x0,x1,roof,ground,center,power}=f
  const radius=(x1-x0)/2
  const impact=(match.powerEffects??[]).findLast(e=>e.cue==='blue-inferno-rain'&&e.hit&&e.age<.19)
  const pulse=impact&&!reducedMotion?(1-impact.age/.19)*.27:0
  ctx.save()
  ctx.globalCompositeOperation='screen'
  if(!front){
    shellPath(ctx,f)
    const wash=ctx.createLinearGradient(x0,0,x1,0)
    wash.addColorStop(0,'#296cffe5');wash.addColorStop(.20,'#073f9692');wash.addColorStop(.5,'#08387033')
    wash.addColorStop(.80,'#073f9692');wash.addColorStop(1,'#296cffe5')
    ctx.fillStyle=wash
    ctx.globalAlpha=power*.32
    ctx.fill()
    for(const [color,width,alpha] of [['#1b5df7',12,.30],['#369eff',5,.71],['#b5eeff',1.65,.98]]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=power*Math.min(1,alpha+pulse)
      ctx.stroke()
    }
  }else{
    // Illuminate only the top and floor seams in front; bodies stay readable.
    for(const [color,width,alpha] of [['#2a72ff',9,.31],['#67d0ff',3.6,.83],['#e8fbff',1.30,1]]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=power*Math.min(1,alpha+pulse)
      ctx.beginPath()
      ctx.moveTo(center+radius-1,ground-2)
      ctx.ellipse(center,ground-2,radius-1,10,0,0,TAU)
      ctx.moveTo(center+radius*.72,roof+8)
      ctx.ellipse(center,roof+8,radius*.72,8,0,0,TAU)
      ctx.stroke()
    }
    paintRain(ctx,f,compact,reducedMotion)
  }
  ctx.restore()
}

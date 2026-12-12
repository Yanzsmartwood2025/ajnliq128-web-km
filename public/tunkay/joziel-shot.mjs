import {BLUE_SHOT_RELEASE,blueShotPose} from './joziel-shot-pose.mjs?v=flama-20261212-r2'
import {drawPlasmaOrb,drawPlasmaImpact} from './blue-plasma.mjs?v=2'

const clamp=t=>Math.max(0,Math.min(1,t))

function light(ctx,x,y,r,alpha){
  if(alpha<=.005)return
  ctx.globalAlpha=alpha
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#e2fbff');g.addColorStop(.25,'#60d5ff')
  g.addColorStop(.55,'#2774f577');g.addColorStop(1,'#2546f500')
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
}

export function drawBlueShotCharge(ctx,p,feet,reduced,impulse=false){
  if(p.state!=='shoot'||p.frame>=BLUE_SHOT_RELEASE)return
  const point=blueShotPose(p,feet)
  const charge=clamp((p.frame-.028)/(BLUE_SHOT_RELEASE-.06))
  if(charge<=0)return
  ctx.save();ctx.translate(point.x,point.y)
  ctx.globalCompositeOperation='screen'
  ctx.scale(p.facing,1)
  // Local spill and a small flame stay attached to the actual glove.
  light(ctx,-2,1,10+charge*(impulse?29:19),charge*(reduced?.66:.91))
  ctx.scale(.23+charge*(impulse?.43:.32),.29+charge*.40)
  drawPlasmaOrb(ctx,{x:5,y:0,t:.23+charge*.53,angle:-.32,index:1},charge*.86,reduced)
  ctx.restore()
}

export function drawBlueShotFlight(ctx,shot,reduced){
  const {age=0,direction}=shot
  const launch=clamp(age/.105)
  const size=(.67+launch*.70)*(shot.impulse?1.26:1)
  ctx.save();ctx.translate(shot.x,shot.y);ctx.scale(direction,1)
  ctx.globalCompositeOperation='screen'
  // A brief fan opens at release; the traveling asset then lengthens.
  if(launch<1){
    light(ctx,-10,0,20+launch*(shot.impulse?34:22),(1-launch)*.82)
    if(!reduced)for(const [i,angle] of [-.37,.19].entries()){
      ctx.save();ctx.rotate(angle);ctx.scale(.64+launch*.3,.78)
      drawPlasmaOrb(ctx,{x:-5-launch*17,y:0,t:.34+launch*.56,angle:0,index:i+5},(1-launch)*.74,false)
      ctx.restore()
    }
  }
  ctx.scale(size*(.83+launch*.29),size*(1.12-launch*.16))
  // A translucent cobalt underside gives the white-blue folds contrast, even
  // in a stage with a bright floor. Only the highlights are screen-blended.
  ctx.globalCompositeOperation='source-over'
  ctx.globalAlpha=.82
  const volume=ctx.createRadialGradient(0,0,2,0,0,22)
  volume.addColorStop(0,'#1669ecdc')
  volume.addColorStop(.48,'#114ac38d')
  volume.addColorStop(1,'#143ae800')
  ctx.fillStyle=volume
  ctx.fillRect(-23,-23,46,46)
  ctx.globalCompositeOperation='screen'
  drawPlasmaOrb(ctx,{x:12,y:0,t:.45+age*2.7,angle:0,index:2,core:true},reduced?.78:1,reduced)
  ctx.restore()
}

export function drawBlueShotAftermath(ctx,event,reduced){
  if(event.kind==='release'){
    const t=clamp(event.age/.12)
    ctx.save();ctx.globalCompositeOperation='screen'
    light(ctx,event.x,event.y,11+t*(event.impulse?38:23),(1-t)**2*(reduced?.56:.90))
    ctx.restore()
  }else{
    drawPlasmaImpact(ctx,event,{age:event.age,index:3},reduced)
    if(!reduced&&event.age<.25){
      const t=event.age/.25
      ctx.save();ctx.translate(event.x,event.y)
      ctx.globalCompositeOperation='screen';ctx.fillStyle='#65bdff';ctx.globalAlpha=(1-t)**1.7*.81
      for(let i=0;i<9;i++){
        const a=i*2.3999,d=5+t*(18+i*3)
        ctx.fillRect(Math.cos(a)*d,Math.sin(a)*d+t*t*8,1.1,1.1)
      }
      ctx.restore()
    }
  }
}

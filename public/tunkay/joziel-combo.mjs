// Opt-in lab rules; the ordinary game never sets jozielComboLab.
export const KNEE={duration:.49,windup:.235,reach:76,damage:17,zone:'body'}
export const KNEE_CUE={left:[[71,136],[65,156]],right:[[113,134],[118,155]]}
export function startKnee(p,other){
  p.blueStrike='air-kick'
  p.blueStrikeContact=null
  p.risingBlueHook=false
  p.comboKnee=true
  p.vy=Math.min(p.vy,-160)
  p.swing=KNEE.duration
  p.strike={target:other,direction:p.facing,stats:KNEE,move:'air-kick',comboKnee:true,beat:0}
}
export function kneeTravel(p,other,dt,clampX){
  // Small rising beat, then diagonal descent. Stop horizontal motion at contact range.
  if(p.frame<.105)return
  const swept=Math.max(0,(other.x-p.x)*p.facing-35)
  const speed=Math.min(420,367+Math.max(0,p.frame-.105)*960)
  p.x=clampX(p.x+p.facing*Math.min(swept,speed*dt))
  if(p.frame<.105+dt)p.vy=180
  p.vy=Math.max(p.vy,175)
}

// The demo-only takeoff has its own timing and calibrated source cells.
export const JOZIEL_HOOK_TAKEOFF=.225
export const JOZIEL_HOOK_HIT=.2833333333333333
export const JOZIEL_HOOK_DURATION=.835
export const JOZIEL_HOOK_LOW=.114
export const JOZIEL_HOOK_EXTENSION=.342
export const JOZIEL_HOOK_LIFT=405
export const JOZIEL_HOOK_ATLAS='hook-launch'
export const HOOK_FISTS={
  left:[[94,181],[64,142],[61,99],[63,75]],
  right:[[88,180],[124,136],[128,100],[128,74]],
}

export function risingHookPose(time){
  if(time<JOZIEL_HOOK_LOW){
    const cell=time<.024?0:time<.052?1:time<.083?2:3
    return {stem:'crouch',cell}
  }
  if(time<.54){
    const cell=time<.203?0:time<.258?1:time<JOZIEL_HOOK_EXTENSION?2:3
    return {stem:JOZIEL_HOOK_ATLAS,cell}
  }
  return {stem:'uppercut',cell:3}
}

export function hookRushDistance(from,to){
  const position=t=>{
    const p=Math.max(0,Math.min(1,(t-JOZIEL_HOOK_TAKEOFF)/.125))
    return 21*(1-(1-p)**2)
  }
  return Math.max(0,position(to)-position(from))
}

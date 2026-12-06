// Timeline for the Joziel-only showcase; normal uppercuts keep their timings.
export const JOZIEL_HOOK_TAKEOFF=.25
export const JOZIEL_HOOK_HIT=JOZIEL_HOOK_TAKEOFF+.075
export const JOZIEL_HOOK_DURATION=JOZIEL_HOOK_TAKEOFF+.585
export const JOZIEL_HOOK_LOW=.118
export const JOZIEL_HOOK_EXTENSION=JOZIEL_HOOK_TAKEOFF+.165
export const JOZIEL_HOOK_LIFT=372

export function risingHookPose(time){
  if(time<JOZIEL_HOOK_TAKEOFF){
    // Use the original low crouch art, keeping the soles on the ground.
    const cell=time<.024?0:time<.052?1:time<.083?2:time<JOZIEL_HOOK_LOW?3:time<.225?4:5
    return {stem:'crouch',cell}
  }
  const cell=time<JOZIEL_HOOK_TAKEOFF+.034?0:time<JOZIEL_HOOK_HIT-1e-8?1:time<JOZIEL_HOOK_TAKEOFF+.361?2:3
  return {stem:'uppercut',cell}
}
export function hookRushDistance(from,to){
  const position=t=>15*Math.max(0,Math.min(1,(t-JOZIEL_HOOK_TAKEOFF)/.16))
  return Math.max(0,position(to)-position(from))
}

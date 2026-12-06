// Timeline for the Joziel-only showcase; normal uppercuts keep their timings.
export const JOZIEL_HOOK_TAKEOFF=.135
export const JOZIEL_HOOK_HIT=.21
export const JOZIEL_HOOK_DURATION=.72
export const JOZIEL_HOOK_LIFT=372

export function risingHookCell(time){
  if(time<JOZIEL_HOOK_TAKEOFF)return 0 // crouch and load the legs
  if(time<JOZIEL_HOOK_HIT-1e-8)return 1 // rising fist, still bent
  if(time<.496)return 2 // extend through the ascent and apex
  return 3 // recover and land
}
export function hookRushDistance(from,to){
  const position=t=>15*Math.max(0,Math.min(1,(t-JOZIEL_HOOK_TAKEOFF)/.16))
  return Math.max(0,position(to)-position(from))
}

// Visual gait cadence tied to ground travelled, not clock time. Physics, stick
// response, reach and input stay unchanged; idle/guard never advance the gait.
const strides={
  aria:{walk:66,backstep:47,run:102},
  joziel:{walk:57,backstep:44,run:95},
  black:{walk:57,backstep:44,run:95},
  nayla:{walk:64,backstep:48,run:102},
  lore:{walk:62,backstep:48,run:98}
}
export const GAIT_STATES=new Set(['walk','backstep','run'])
export function gaitFrame(player,fighter,count,fps=8){
  const stride=strides[fighter]?.[player.state]
  return stride&&Number.isFinite(player.gaitDistance)
    ?Math.floor((player.gaitDistance%stride)*count/stride)
    :Math.floor(player.frame*fps)
}

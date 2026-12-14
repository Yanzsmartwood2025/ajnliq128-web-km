// Retiming only: the approved front/back get-up atlases, scale and floor
// anchor do not change. Hang a moment on the supported knee before standing.
export const ROUND_RISE_DURATION=.72
export const ROUND_RISE_READY=.16

export function roundRiseFrame(fighter,fall,elapsed){
  const back=fall==='back'
  // Sample existing renderer timelines, including their source pose overrides.
  const keys=fighter==='aria'?[0,.080,.151,.215]
    :fighter==='nayla'?(back?[0,.105,.194,.285]:[0,.080,.143,.205])
    :fighter==='lore'?(back?[0,.090,.174,.242]:[0,.110,.175,.260])
    // Joziel/Black front has three original recovery drawings, not four.
    :back?[0,.092,.184,.247]:[0,.083,.124,.183]
  return keys[elapsed<.12?0:elapsed<.28?1:elapsed<.54?2:3]
}

// Nayla's back atlas skips from seated to standing. Borrow her official
// forward recovery's knee drawing, never an altered/mirrored sprite.
export function roundRiseNaylaArt(player){
  return player.state==='back-rise'&&player.roundRiseElapsed!==undefined&&
    player.frame===roundRiseFrame('nayla','back',.4)?{move:'front-recovery',cell:2}:null
}

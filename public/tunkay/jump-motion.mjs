export const JUMP_PREP_TIME = .06
export const JUMP_IMPULSE = 515
export const SHORT_HOP_IMPULSE = 295
export const LANDING_TIME = .20
export const LANDING_MOVING_TIME = .085

export function jumpPhase(velocity, shortHop = false) {
  const impulse = shortHop ? SHORT_HOP_IMPULSE : JUMP_IMPULSE
  if (velocity < -impulse * .8) return 0
  if (velocity < -impulse * .36) return 1
  if (velocity < impulse * .37) return 2
  return 3
}

export function jumpFacing(fighter) {
  const {state, facing, takeoffFacing} = fighter
  return state === 'jump-prep' || state === 'jump' || state === 'short-hop'
    ? takeoffFacing ?? facing
    : facing
}

// Use the character's directional air artwork; only roll forward on a full first jump.
export function firstJumpSomersault(player, fighter) {
  if (player.state !== 'jump' || !player.groundFlipDirection) return null
  const direction = player.groundFlipDirection
  const progress = Math.max(0, Math.min(1, (player.frame - .035) / .43))
  if (fighter === 'joziel' || fighter === 'black') {
    return { stem:'double-jump', frame:Math.min(7, Math.floor(progress * 8)), rotation:0 }
  }
  if (!['aria','nayla','lore'].includes(fighter)) return null

  const turn = progress * progress * (3 - 2 * progress)
  const angle = direction * 2 * Math.PI * turn
  const wrapped = direction * 2 * Math.PI * (turn > .5 ? turn - 1 : turn)
  if (fighter === 'nayla') {
    // Her existing tucked pose has the correct hair, clothing and baquetas in each direction.
    return { stem:'double-jump', frame:progress < .10 ? 0 : progress > .88 ? 3 : 2, rotation:wrapped }
  }
  const inverted = turn >= .30 && turn <= .70
  return {
    stem:fighter === 'aria' ? 'flip' : 'double-jump',
    frame:progress < .12 ? 0 : progress > .86 ? 3 : inverted ? 2 : 1,
    rotation:inverted ? angle - direction * Math.PI : wrapped
  }
}

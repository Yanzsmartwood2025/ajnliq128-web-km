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

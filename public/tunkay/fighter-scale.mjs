export const SPRITE_CELL = 192
const WORLD_UNITS_PER_CM = .94

// Source heights are measured from head to soles in standing reference poses.
const joziel = {
  cm: 150,
  standingPixels: 153,
  soleRow: 192,
  widthRatio: 160 / 178,
  // Applies to the entire sheet so knees, hair and airborne frames still move naturally.
  referencePixels: {
    walk: 122, runstop: 121, intro: 137, ready: 143,
    hair: 135, 'flame-idle': 137, victory: 145
  }
}

const fighters = {
  joziel,
  black: joziel,
  aria: {
    cm: 170, standingPixels: 156, soleRow: 191, widthRatio: 218 / 178,
    referencePixels: {charge: 142}
  },
  nayla: {cm: 175, standingPixels: 166, soleRow: 184, widthRatio: 200 / 192},
  lore: {cm: 170, standingPixels: 154, soleRow: 188, widthRatio: 1}
}

export function fighterHeightCm(fighter) {
  return fighters[fighter]?.cm
}

export function fighterStandingHeight(fighter) {
  return (fighters[fighter] ?? joziel).cm * WORLD_UNITS_PER_CM
}

export function fighterSpriteScale(fighter, sheet) {
  const profile = fighters[fighter] ?? joziel
  const reference = profile.referencePixels?.[sheet] ?? profile.standingPixels
  const y = fighterStandingHeight(fighter) / reference
  return {x: y * profile.widthRatio, y, soleRow: profile.soleRow}
}

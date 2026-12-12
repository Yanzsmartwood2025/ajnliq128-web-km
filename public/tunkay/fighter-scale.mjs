export const SPRITE_CELL = 192
const WORLD_UNITS_PER_CM = .94

// Source heights are measured from head to soles in standing reference poses.
const joziel = {
  cm: 150,
  standingPixels: 153,
  soleRow: 192,
  widthRatio: 160 / 178,
  soleRows: {'idle-gesture': 191, walk: 191, intro: 191, ready: 191, runstop: 191, victory: 191},
  // Applies to the entire sheet so knees, hair and airborne frames still move naturally.
  referencePixels: {
    walk: 122, runstop: 121, intro: 137, ready: 143,
    hair: 135, 'flame-idle': 137, victory: 145
  }
}

// Visual source registration, measured from matching poses, not per-frame bounds.
// Values are source pixels at the shared Joziel standing scale, [right, left].
// Tucked poses, different head angles and movement keep their authored silhouette.
export const JOZIEL_DIRECTIONAL_REFERENCE = Object.freeze({
  airhit:[119,121], airkick:[137,152], airpunch:[122,150],
  backdash:[140,139], combo:[136,151], counter:[139,138],
  'crouch-control':[148,155], dodge:[135,154],
  'flame-idle':[139,140], hair:[136,136], hop:[138,139],
  'jump-full':[115,115], ko:[124,125], 'ko-supine':[153,153],
  spin:[137,137], throw:[137,138], uppercut:[134,151],
  'hook-launch':[132,132], recovery:[149,149]
})
const jozielSoleStems=new Set([
 'airhit','airkick','airpunch','backdash','combo','counter','crouch-control','dodge',
 'flame-idle','hair','hop','jump-full','ko','spin','throw','uppercut','hook-launch','landing'
])

const fighters = {
  joziel,
  black: joziel,
  aria: {
    cm: 175, standingPixels: 156, soleRow: 191, widthRatio: 218 / 178,
    soleRows: {'low-spin': 190},
    // These low silhouettes fill more of their sheets than the standing/walking art.
    // Use one uniform correction per whole sheet, shared by both directional rows.
    visualScales: {slide: .90, 'low-spin': .88},
    referencePixels: {walk: 152, backwalk: 149, intro: 149, ready: 149, victory: 150, charge: 142}
  },
  nayla: {cm: 178, standingPixels: 166, soleRow: 184, widthRatio: 200 / 192},
  lore: {cm: 170, standingPixels: 154, soleRow: 188, widthRatio: 1}
}

// A source sheet may be calibrated uniformly, but it may not choose a new
// horizontal body ratio, direction, or per-frame height. The build verifier
// records these values alongside approved original atlas bytes.
const configuredProfile = fighter => Object.hasOwn(fighters, fighter) ? fighters[fighter] : null

export function fighterGeometryProfile(fighter, sheet, side = null) {
  const profile = configuredProfile(fighter)
  if (!profile) return null
  return {
    cm: profile.cm,
    standingPixels: profile.standingPixels,
    referencePixels: (fighter==='joziel'&&side?JOZIEL_DIRECTIONAL_REFERENCE[sheet]?.[side==='left'||side<0?1:0]:null) || (profile.referencePixels?.[sheet] ?? profile.standingPixels),
    widthRatio: profile.widthRatio,
    fit: profile.visualScales?.[sheet] ?? 1,
    soleRow: profile.soleRows?.[sheet] ?? profile.soleRow,
  }
}

// Beat has a roster preview and a design reference only, not a combat atlas.
export function fighterHeightCm(fighter) {
  return fighter === 'beat' ? 190 : configuredProfile(fighter)?.cm
}

export function fighterStandingHeight(fighter) {
  return (fighterHeightCm(fighter) ?? joziel.cm) * WORLD_UNITS_PER_CM
}

export function fighterSpriteScale(fighter, sheet, side = null) {
  const profile = configuredProfile(fighter) ?? joziel
  const reference = fighterGeometryProfile(fighter,sheet,side)?.referencePixels ?? profile.referencePixels?.[sheet] ?? profile.standingPixels
  const y = profile.cm * WORLD_UNITS_PER_CM / reference * (profile.visualScales?.[sheet] ?? 1)
  return {x: y * profile.widthRatio, y, soleRow: fighter==='joziel'&&side?(sheet==='ko-supine'?190:jozielSoleStems.has(sheet)?191:profile.soleRows?.[sheet]??profile.soleRow):profile.soleRows?.[sheet]??profile.soleRow}
}

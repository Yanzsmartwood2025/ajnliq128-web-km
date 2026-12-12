import {JUMP_PREP_TIME} from './jump-motion.mjs?v=flama-20261212-r2'

// Artwork tracks only. Durations, input and collision belong to combat.mjs.
const jozielTracks = {
  'walk':{stem:'walk',frames:[0, 1, 2, 3],fps:8},
  'run-stop':{stem:'runstop',frames:[0, 1, 2, 3],fps:12,once:true},
  'backdash':{stem:'backdash',frames:[0, 1, 2, 3],fps:12,once:true},
  'crouch':{stem:'crouch',frames:[0,1,2,3,4],fps:20,once:true},
  'crouch-rise':{stem:'crouch',frames:[5,6,7],fps:20,once:true},
  'jump-prep':{stem:'crouch',frames:[1,2],fps:2/JUMP_PREP_TIME,once:true},
  'short-hop':{stem:'hop',frames:[0, 1, 2, 3],fps:12,once:true},
  'landing':{stem:'landing',frames:[0,1,2,3],fps:20,once:true},
  'melee-crouch-jab':{stem:'crouch-jab',frames:[0, 1, 2, 3],fps:15,once:true},
  'melee-sweep':{stem:'sweep',frames:[0, 1, 2, 3],fps:10,once:true},
  'melee-low-spin':{stem:'sweep',frames:[0, 1, 2, 3],fps:8,once:true},
  'melee-spin':{stem:'spin',frames:[0, 1, 2, 3],fps:8,once:true},
  'melee-air-kick':{stem:'airkick',frames:[0, 0, 1, 2, 3],fps:11,once:true},
  'melee-air-punch':{stem:'airpunch',frames:[0, 0, 1, 2, 3],fps:15,once:true},
  'melee-uppercut':{stem:'uppercut',frames:[0, 1, 2, 3],fps:12,once:true},
  'melee-combo':{stem:'combo',frames:[0, 1, 2, 3, 4, 5],fps:10,once:true},
  'roll-forward':{stem:'forwardroll',frames:[0, 1, 2, 3],fps:12,once:true},
  'roll-back':{stem:'backroll',frames:[0, 1, 2, 3],fps:12,once:true},
  'dodge':{stem:'dodge',frames:[0, 1, 2, 3],fps:12,once:true},
  'melee-counter':{stem:'counter',frames:[0, 1, 2, 3],fps:14,once:true},
  'melee-throw':{stem:'throw',frames:[0, 1, 2, 3],fps:10,once:true},
  'idle-hair':{stem:'hair',frames:[0, 1, 2, 3],fps:5,once:true},

  'idle-flame':{stem:'flame-idle',frames:[0,0,2,2],fps:3,once:true},
  intro:{stem:'intro',frames:[0,1,2,3],fps:4,once:true},
  ready:{stem:'ready',frames:[0,1,2,3],fps:8,once:true},
  victory:{stem:'victory',frames:[0,1,2,3],fps:5,once:true},
  idle: { stem:'idle-gesture', frames:[0,1,2,3,2,1], fps:2.5 },
  backstep: {stem:'backstep',frames:[0,1,2,3],fps:9},
  run: { stem:'run', cols:8, rows:2, frames:[5,6,7,8,9,10], rightFrames:[3,4,5,6,7,8], fps:12 },
  melee: { stem:'melee', cols:8, rows:1, frames:[0,1,2,3,4,5,6,7] },
  'melee-jab': {stem:'jab',frames:[0,1,2],fps:8,once:true},
  'melee-heavy-punch': {stem:'heavy-punch',frames:[0,1,2],fps:5,once:true},
  'melee-light-kick': {stem:'light-kick',frames:[0,1,2],fps:6,once:true},
  'melee-heavy-kick': {stem:'heavy-kick',frames:[0,1,2],fps:4.3,once:true},
  'hurt-body': {stem:'hurt-body',frames:[0,1,2],fps:10,once:true},
  'hurt-face': {stem:'hurt-face',frames:[0,1,2],fps:10,once:true},
  charge: { stem:'charge', frames:[0] },
  'charge-release': { stem:'charge', frames:[0] },
  hurt: { stem:'hurt-front', cols:9, rows:1, frames:[1,2,3], once:true },
  'front-fall': { stem:'hurt-front', frames:[1,2,3,4], once:true },
  'front-down': { stem:'hurt-front', frames:[5] },
  'front-rise': { stem:'hurt-front', frames:[6,7,8], once:true },
  'back-air': { stem:'hurt-back', frames:[1,2,3,4], once:true },
  'back-down': { stem:'hurt-back', frames:[5] },
  'back-rise': { stem:'hurt-back', frames:[6,7,8,9], once:true },
  'guard-low': { stem:'guard-low', frames:[0,1,2,3] },
  'guard-high': { stem:'guard-high', frames:[0,1,2,3] },
  'idle-gesture': { stem:'idle-gesture', frames:[0,1,2,3,4,5,5,6,7], fps:7.5, once:true },
  'double-jump': { stem:'double-jump', frames:[0,1,2,3,4,5,6,7], once:true },
  crawl: { stem:'crawl', frames:[0,1,2,3,4,5,6,7,8] },
  slide: { stem:'slide', frames:[5,6,7,7,8,9,10,11,12,13], once:true },
  shoot: { stem:'shoot', frames:[0,1,2,3,4,5], rightFrames:[0,1,2,3,4,5,6,7], once:true },
  'air-hit':{stem:'airhit',frames:[0,1,2,3],fps:14,once:true},
  'ko-fall':{stem:'ko',frames:[0,1,2,3],fps:10,once:true},
  'ko-down':{stem:'ko',frames:[3],once:true},
  ko:{stem:'ko',frames:[3],once:true}
}

const ariaIdle={stem:'idle',frames:[0,1,2,3],fps:3}
const ariaRun={stem:'run',frames:[0,1,2,3,4,5],fps:12}
const ariaHighGuard={stem:'guard',frames:[1,2],fps:12,once:true}
const ariaLowGuard={stem:'guard',frames:[3,4,5],fps:12,once:true}
const ariaTracks={
  'aria-power-windup':{stem:'charge',frames:[0],fps:1,once:true},
  'aria-portal-cast':{stem:'cast',frames:[0,1,2,3],fps:12,once:true},
  'melee-braid':{stem:'spin',frames:[0,1,0,3],fps:10,once:true},
  'portal-swing':{stem:'airhit',frames:[0,3],fps:4,once:true},
  'air-hit':{stem:'airhit',frames:[1, 2, 3],fps:14,once:true},
  'front-fall':{stem:'frontfall',frames:[0, 1, 2, 3],fps:12,once:true},
  'front-down':{stem:'frontfall',frames:[3],fps:1,once:true},
  'back-air':{stem:'backfall',frames:[0, 1, 2],fps:7,once:true},
  'back-down':{stem:'backfall',frames:[3],fps:1,once:true},
  'front-rise':{stem:'frontrise',frames:[0, 1, 2, 3],fps:15,once:true},
  'back-rise':{stem:'backrise',frames:[0, 1, 2, 3],fps:15,once:true},
  'ko-fall':{stem:'ko',frames:[0,1,2,3],fps:10,once:true},
  'ko-down':{stem:'ko',frames:[3],fps:8,once:true},
  'ko':{stem:'ko',frames:[3],fps:8,once:true},
  'idle-phone':{stem:'phone',frames:[0, 1, 2, 2, 3, 1, 0],fps:6,once:true},
  'idle-hair':{stem:'hair',frames:[0, 1, 2, 2, 3],fps:5,once:true},
  'ready':{stem:'ready',frames:[0, 1, 2, 3],fps:8,once:true},
  'intro':{stem:'intro',frames:[0, 1, 2, 3],fps:4,once:true},
  'victory':{stem:'victory',frames:[0, 1, 2, 3],fps:5,once:true},
  'charge':{stem:'charge',frames:[0],fps:1,once:true},
  'charge-release':{stem:'charge',frames:[0],fps:1,once:true},

  'melee-uppercut':{stem:'uppercut',frames:[0,1,2,3],fps:12,once:true},
  'melee-combo':{stem:'combo',frames:[0,1,2,3,4,5],fps:10,once:true},
  'melee-counter':{stem:'counter',frames:[0,1,2,3],fps:14,once:true},
  'melee-throw':{stem:'throw',frames:[0,1,2,3],fps:10,once:true},
  'roll-forward':{stem:'forwardroll',frames:[0,1,2,3],fps:12,once:true},
  'roll-back':{stem:'backroll',frames:[0,1,2,3],fps:12,once:true},
  'dodge':{stem:'dodge',frames:[0,1,2,3],fps:12,once:true},
  'hurt-light':{stem:'hurtlight',frames:[0,2,3],fps:13,once:true},
  'hurt-heavy':{stem:'hurtheavy',frames:[0,2,3,1],fps:13,once:true},

  'short-hop':{stem:'hop',frames:[0,1,2,3],fps:12,once:true},
  'jump-prep':{stem:'crouch',frames:[1,2],fps:2/JUMP_PREP_TIME,once:true},
  'crouch-rise':{stem:'crouch',frames:[3,1,0],fps:20,once:true},
  'melee-heavy-punch':{stem:'heavy-punch',frames:[0,1,2,3],fps:9,once:true},
  'melee-light-kick':{stem:'light-kick',frames:[0,1,2,3],fps:12,once:true},
  'melee-heavy-kick':{stem:'heavy-kick',frames:[0,1,2,3],fps:8,once:true},
  'melee-crouch-jab':{stem:'crouch-jab',frames:[0,1,2,3],fps:15,once:true},
  'melee-sweep':{stem:'sweep',frames:[0,1,2,3],fps:10,once:true},
  'melee-low-spin':{stem:'sweep',frames:[0,1,2,3],fps:8,once:true},
  'melee-spin':{stem:'spin',frames:[0,1,2,3],fps:8,once:true},
  'melee-air-kick':{stem:'airkick',frames:[0,0,1,2,3],fps:11,once:true},
  'melee-air-punch':{stem:'airpunch',frames:[0,0,1,2,3],fps:15,once:true},

  walk:{stem:'walk',frames:[0,1,2,3,4,5],fps:8},
  run:ariaRun, backstep:{stem:'backwalk',frames:[0,1,2,3],fps:9},
  'run-stop':{stem:'runstop',frames:[0,1,2,3],fps:12,once:true},
  backdash:{stem:'backdash',frames:[0,1,2,3],fps:12,once:true},
  'double-jump':{stem:'flip',frames:[0,1,2,3],fps:11,once:true},
  landing:{stem:'landing',frames:[1,2,3],fps:18,once:true},
  'melee-jab':{stem:'jab',frames:[0,1,2,3],fps:15,once:true},
  'guard-high':ariaHighGuard, 'guard-low':ariaLowGuard, crouch:{stem:'crouch',frames:[0,1,2],fps:14,once:true},
  crawl:ariaLowGuard, slide:{stem:'slide',frames:[0,1,2,3],fps:5.5,once:true},
  shoot:{stem:'cast',frames:[0,1,2,3],once:true}
}
export const DIRECTIONAL_TRACKS = Object.freeze({aria: ariaTracks, joziel: jozielTracks, black: jozielTracks})

export function directionalTrack(fighter, state) {
  if (!Object.hasOwn(DIRECTIONAL_TRACKS, fighter)) return null
  const library = DIRECTIONAL_TRACKS[fighter]
  return Object.hasOwn(library, state) ? library[state] : fighter === 'aria' ? ariaIdle : jozielTracks.idle
}

// Explicit visual precedence: reviewed grounded art and KO must never be
// covered by an attack, impact or airborne fallback in the same frame.
export function selectDirectionalTrack(fighter, state, {
  grounded = null, backKO = null, victory = null, hook = null, reaction = null, aerial = null
} = {}) {
  const pose = grounded ?? backKO ?? victory ?? hook ?? reaction ?? aerial
  if (!pose) return directionalTrack(fighter, state)
  const track = {stem:pose.stem,frames:[pose.cell]}
  if (pose !== aerial) track.once = true
  return track
}

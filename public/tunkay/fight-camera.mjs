import {FLOOR, WORLD_WIDTH, deckOffset} from './combat.mjs'
import {fighterStandingHeight} from './fighter-scale.mjs'

const STAGE_EDGE = 150
const SIDE_MARGIN = 96
const TOP_SAFE = .14
const BOTTOM_SAFE = .86
// 285 world units put the 175 cm fighter at about 58% of the screen.
const DEFAULT_VIEW_HEIGHT = 285
// A tight portrait frame loses proportionally more space to idle lead room.
const PORTRAIT_REST_LEAD = 6
const PORTRAIT_MAX_EXTRA_LEAD = 22
const PORTRAIT_SEPARATION_LOOKAHEAD = .055
// The original Joziel sheets peak at about 76 world units from center
// (low spin, both directions checked); leave 11 units of breathing room.
const wideAriaPoses = /^(?:ko|back-fall|back-rise|back-down|front-fall|front-rise|front-down|runstop|slide|melee-spin)/
function portraitRadius(fighter, player){
  if(fighter==='joziel'||fighter==='black')return 87
  // A few wide poses exceed the otherwise conservative legacy guard.
  if(fighter==='aria' && (wideAriaPoses.test(player.state)||player.downed))return 126
  return SIDE_MARGIN
}
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

export function makeCamera() {
  return {x: WORLD_WIDTH / 2, viewScale: 0, floor: 0, impact: 0, separation: null, separationSpeed: 0}
}

export function cueCameraImpact(camera, strength) {
  camera.impact = Math.max(camera.impact, clamp(strength, 0, 1))
}

export function frameFightCamera(camera, match, width, height, dt, reducedMotion = false) {
  const [a, b] = match.players
  const [first, second] = match.fighters ?? ['joziel', 'black']
  const firstHeight = fighterStandingHeight(first)
  const secondHeight = fighterStandingHeight(second)
  const step = clamp(dt || 0, 0, .05)
  const feetA = a.y - FLOOR + (match.flatArena ? 0 : deckOffset(a.x))
  const feetB = b.y - FLOOR + (match.flatArena ? 0 : deckOffset(b.x))
  // Keep the floor and room above a raised arm or an airborne rotation in view.
  const top = Math.min(feetA - firstHeight, feetB - secondHeight) - 14
  const bottom = Math.max(0, feetA, feetB)
  const aspect = width / height
  const portrait = aspect < 1
  const radiusA = portrait ? portraitRadius(first, a) : SIDE_MARGIN
  const radiusB = portrait ? portraitRadius(second, b) : SIDE_MARGIN
  const left = Math.min(a.x - radiusA, b.x - radiusB)
  const right = Math.max(a.x + radiusA, b.x + radiusB)
  const fit = Math.min(aspect / (right - left), (BOTTOM_SAFE - TOP_SAFE) / (bottom - top))
  const separation = Math.abs(a.x - b.x)
  let horizontalLead = 36
  if (portrait) {
    // Track sustained separation, not sprite frames, facing or individual feints.
    // Use motion lead only when retreating and never relax the hard edge guard.
    const rate = camera.separation != null && step > 0
      ? clamp((separation - camera.separation) / step, -850, 850) : 0
    camera.separationSpeed += (rate - camera.separationSpeed) * ease(8, step)
    horizontalLead = PORTRAIT_REST_LEAD + clamp(
      camera.separationSpeed * PORTRAIT_SEPARATION_LOOKAHEAD, 0, PORTRAIT_MAX_EXTRA_LEAD)
  } else {
    camera.separationSpeed = 0
  }
  camera.separation = separation
  const softFit = Math.min(aspect / (right - left + horizontalLead), (BOTTOM_SAFE - TOP_SAFE) / (bottom - top + 24))
  const impact = reducedMotion ? 0 : camera.impact
  const target = Math.min((1 + (portrait ? 0 : .075 * impact)) / DEFAULT_VIEW_HEIGHT, softFit)
  const initialized = camera.viewScale > 0
  const zoomRate = portrait ? (target < camera.viewScale ? 9 : 3.5)
    : (target < camera.viewScale ? 11 : impact > .01 ? 12 : 4)
  const stableTarget = portrait && initialized && Math.abs(target - camera.viewScale) < camera.viewScale * .008
    ? camera.viewScale : target
  camera.viewScale = Math.min(fit, initialized
    ? camera.viewScale + (stableTarget - camera.viewScale) * ease(zoomRate, step) : target)
  const scale = camera.viewScale * height
  const halfView = width / (2 * scale)

  const center = (a.x + b.x) / 2
  const panEase = ease(8, step)
  const deadBand = reducedMotion ? 0 : Math.min(14, halfView * .035)
  const deltaX = center - camera.x
  camera.x = initialized ? camera.x + (deltaX - clamp(deltaX, -deadBand, deadBand)) * panEase : center
  camera.x = halfView >= WORLD_WIDTH / 2 + STAGE_EDGE
    ? WORLD_WIDTH / 2
    : clamp(camera.x, Math.max(right - halfView, -STAGE_EDGE + halfView),
        Math.min(left + halfView, WORLD_WIDTH + STAGE_EDGE - halfView))

  const floor = match.arena === 'cloud' ? .76 : .79
  camera.floor = clamp(camera.floor ? camera.floor + (floor - camera.floor) * panEase : floor,
    TOP_SAFE - top * camera.viewScale, BOTTOM_SAFE - bottom * camera.viewScale)
  camera.impact = impact * Math.exp(-7 * step)
  return {scale, anchorY: camera.floor * height}
}

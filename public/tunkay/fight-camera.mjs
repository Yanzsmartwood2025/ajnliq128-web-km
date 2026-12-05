import {FLOOR, WORLD_WIDTH, deckOffset} from './combat.mjs'
import {fighterStandingHeight} from './fighter-scale.mjs'

const STAGE_EDGE = 150
const SIDE_MARGIN = 96
const TOP_SAFE = .14
const BOTTOM_SAFE = .86
// 285 world units put the 175 cm fighter at about 58% of the screen.
const DEFAULT_VIEW_HEIGHT = 285
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

export function makeCamera() {
  return {x: WORLD_WIDTH / 2, viewScale: 0, floor: 0, impact: 0}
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
  const left = Math.min(a.x, b.x) - SIDE_MARGIN
  const right = Math.max(a.x, b.x) + SIDE_MARGIN
  const aspect = width / height
  const fit = Math.min(aspect / (right - left), (BOTTOM_SAFE - TOP_SAFE) / (bottom - top))
  // Leave a little lead room before enforcing the hard framing bounds.
  const softFit = Math.min(aspect / (right - left + 36), (BOTTOM_SAFE - TOP_SAFE) / (bottom - top + 24))
  const impact = reducedMotion ? 0 : camera.impact
  const target = Math.min((1 + .075 * impact) / DEFAULT_VIEW_HEIGHT, softFit)
  const initialized = camera.viewScale > 0
  const zoomRate = target < camera.viewScale ? 11 : impact > .01 ? 12 : 4
  camera.viewScale = Math.min(fit, initialized ? camera.viewScale + (target - camera.viewScale) * ease(zoomRate, step) : target)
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

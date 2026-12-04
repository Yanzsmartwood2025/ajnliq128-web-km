import {FLOOR, WORLD_WIDTH, deckOffset} from './combat.mjs'
import {fighterStandingHeight} from './fighter-scale.mjs'

const STAGE_EDGE = 150
const SIDE_MARGIN = 96
const TOP_SAFE = .14
const BOTTOM_SAFE = .86
// 285 world units put the 175 cm fighter at about 58% of the screen.
const DEFAULT_VIEW_HEIGHT = 285
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function makeCamera() {
  return {x: WORLD_WIDTH / 2, viewScale: 0, floor: 0, impact: 0}
}

export function cueCameraImpact(camera, strength) {
  camera.impact = Math.max(camera.impact, strength)
}

export function frameFightCamera(camera, match, width, height, dt) {
  const [a, b] = match.players
  const [first, second] = match.fighters ?? ['joziel', 'black']
  const firstHeight = fighterStandingHeight(first)
  const secondHeight = fighterStandingHeight(second)
  const feetA = a.y - FLOOR + (match.flatArena ? 0 : deckOffset(a.x))
  const feetB = b.y - FLOOR + (match.flatArena ? 0 : deckOffset(b.x))
  // Keep the floor and room above a raised arm or an airborne rotation in view.
  const top = Math.min(feetA - firstHeight, feetB - secondHeight) - 14
  const bottom = Math.max(0, feetA, feetB)
  const left = Math.min(a.x, b.x) - SIDE_MARGIN
  const right = Math.max(a.x, b.x) + SIDE_MARGIN
  const fit = Math.min(width / height / (right - left), (BOTTOM_SAFE - TOP_SAFE) / (bottom - top))
  const targetScale = (1 + .19 * camera.impact) / DEFAULT_VIEW_HEIGHT
  const scaleEase = 1 - Math.exp(-(camera.impact > .01 ? 18 : 6) * dt)
  camera.viewScale = Math.min(fit, camera.viewScale
    ? camera.viewScale + (targetScale - camera.viewScale) * scaleEase
    : targetScale)
  const scale = camera.viewScale * height
  const halfView = width / (2 * scale)

  const center = (a.x + b.x) / 2
  const panEase = 1 - Math.exp(-10 * dt)
  camera.x += (center - camera.x) * panEase
  camera.x = halfView >= WORLD_WIDTH / 2 + STAGE_EDGE
    ? WORLD_WIDTH / 2
    : clamp(camera.x, Math.max(right - halfView, -STAGE_EDGE + halfView),
        Math.min(left + halfView, WORLD_WIDTH + STAGE_EDGE - halfView))

  const floor = match.arena === 'cloud' ? .76 : .79
  camera.floor = clamp(camera.floor ? camera.floor + (floor - camera.floor) * panEase : floor,
    TOP_SAFE - top * camera.viewScale, BOTTOM_SAFE - bottom * camera.viewScale)
  camera.impact *= Math.exp(-6 * dt)
  return {scale, anchorY: camera.floor * height}
}

import {FLOOR, WORLD_WIDTH, deckOffset} from './combat.mjs?v=flama-20261212-r2'
import {fighterStandingHeight} from './fighter-scale.mjs?v=flama-20261212-r2'

const STAGE_EDGE = 150
const SIDE_MARGIN = 96
const PORTRAIT_SIDE_MARGIN = 70
const PORTRAIT_WIDTH = 418
const PORTRAIT_RELEASE_DELAY = .30
const PORTRAIT_RELEASE_SPEED = .18
const TOP_SAFE = .14
const BOTTOM_SAFE = .86
// 285 world units put the 175 cm fighter at about 58% of the screen.
const DEFAULT_VIEW_HEIGHT = 285
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

export function makeCamera({ariaCinematic = false, stablePortrait = false} = {}) {
  return {x: WORLD_WIDTH / 2, viewScale: 0, floor: 0, impact: 0, ariaCinematic, stablePortrait,
    portraitSpan:0, portraitRelease:0, portraitActive:false}
}

function portraitViewScale(camera, aspect, horizontal, vertical, safeSpan, step, initialized){
  // The reference is canvas width, not height: Android's browser bars can
  // change the available height without magnifying either fighter.
  const target=Math.max(PORTRAIT_WIDTH,horizontal+42,aspect*(vertical+24)/safeSpan)
  const hardSpan=Math.max(horizontal,aspect*vertical/safeSpan)
  if(!initialized){
    camera.portraitSpan=target
    camera.portraitRelease=0
  }else if(target>camera.portraitSpan){
    camera.portraitSpan+=(target-camera.portraitSpan)*ease(11,step)
    camera.portraitRelease=PORTRAIT_RELEASE_DELAY
  }else if(camera.portraitRelease>0){
    camera.portraitRelease=Math.max(0,camera.portraitRelease-step)
  }else{
    // Widen when a fighter can leave the frame, then ease back once the
    // distance has actually closed. Never zoom for a close hit or short hop.
    const shrink=Math.min((camera.portraitSpan-target)*ease(2.8,step),
      camera.portraitSpan*PORTRAIT_RELEASE_SPEED*step)
    camera.portraitSpan-=shrink
  }
  camera.portraitSpan=Math.max(hardSpan,camera.portraitSpan)
  return aspect/camera.portraitSpan
}

function confirmedAriaFraming(camera, match, reducedMotion) {
  const sequence = match.powerSequence
  if (!camera.ariaCinematic || reducedMotion || sequence?.character !== 'aria' ||
      sequence.variant !== 'charged' || sequence.time >= .44) return 0
  // The sequence only exists after the short grab lands. Release the shot
  // before the launcher, rather than chasing the braid or cutting off feet.
  const release = clamp((sequence.time - .18) / .26, 0, 1)
  return 1 - release * release * (3 - 2 * release)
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
  const baseTop=Math.min(feetA-firstHeight,feetB-secondHeight)-14
  const orb=match.powerSequence?.ladder?.capture
  const orbAgo=orb?match.powerSequence.time-orb.start:0
  const orbGrowth=orb?Math.min(1,Math.max(0,orbAgo/.19)):0
  const overloadBall=match.powerSequence?.overloadWrap
  const wrapped=overloadBall&&!overloadBall.releasedAt
  const top=orb?Math.min(baseTop,(match.powerSequence.target===0?feetA:feetB)-172-37*orbGrowth):
    wrapped?Math.min(baseTop,(match.powerSequence.target===0?feetA:feetB)-173-20*overloadBall.count/3):baseTop
  const bottom = Math.max(0, feetA, feetB)
  const aspect = width / height
  const portrait = camera.stablePortrait && aspect < .90
  const initialized = camera.viewScale > 0 && portrait === camera.portraitActive
  camera.portraitActive = portrait
  const cinematic = portrait ? 0 : confirmedAriaFraming(camera, match, reducedMotion)
  const sideMargin = portrait ? PORTRAIT_SIDE_MARGIN : SIDE_MARGIN - 34 * cinematic
  const topSafe = TOP_SAFE - .06 * cinematic
  const bottomSafe = BOTTOM_SAFE + .08 * cinematic
  const safeSpan = bottomSafe - topSafe
  const retreat=match.result!==null&&Array.isArray(match.resetPositions)&&match.resetPositions.every(Number.isFinite)
  const retreatTargets=retreat?match.resetPositions:[]
  const left = Math.min(a.x,b.x,...retreatTargets) - sideMargin
  const right = Math.max(a.x,b.x,...retreatTargets) + sideMargin
  const fit = Math.min(aspect / (right - left), safeSpan / (bottom - top))
  // Leave a little lead room before enforcing the hard framing bounds.
  const softFit = Math.min(aspect / (right - left + 36 - 14 * cinematic), safeSpan / (bottom - top + 24 - 14 * cinematic))
  const impact = reducedMotion ? 0 : camera.impact
  const target = Math.min((1 + .075 * impact + .25 * cinematic) / DEFAULT_VIEW_HEIGHT, softFit)
  const zoomRate = cinematic > .01 ? 17 : target < camera.viewScale ? 11 : impact > .01 ? 12 : 4
  if(retreat){
    // Frame the whole visible retreat once. The characters otherwise appear
    // to shrink as they walk apart even though their world heights never change.
    const viewport=width+':'+height
    if(camera.retreatMatch!==match||camera.retreatViewport!==viewport){
      camera.retreatMatch=match
      camera.retreatViewport=viewport
      const room=portrait?aspect/Math.max(PORTRAIT_WIDTH,right-left+42,aspect*(bottom-top+24)/safeSpan):softFit
      camera.retreatScale=Math.min(initialized?camera.viewScale:target,room)
    }
    camera.viewScale=camera.retreatScale
    if(portrait){camera.portraitSpan=aspect/camera.viewScale;camera.portraitRelease=PORTRAIT_RELEASE_DELAY}
  }else{
    camera.retreatMatch=null
    camera.viewScale = portrait
      ? portraitViewScale(camera,aspect,right-left,bottom-top,safeSpan,step,initialized)
      : Math.min(fit, initialized ? camera.viewScale + (target - camera.viewScale) * ease(zoomRate, step) : target)
  }
  const scale = camera.viewScale * height
  const halfView = width / (2 * scale)

  const aria = match.players[match.powerSequence?.fighter ?? 0]
  const rival = aria === a ? b : a
  // Aria plants her trailing boot far behind her during the original grab.
  // Give that end of the two-shot a little more room on narrow streams.
  const leadRoom = aspect < .88 ? 17 * cinematic * Math.sign(aria.x - rival.x) : 0
  const center = (a.x + b.x) / 2 + leadRoom
  const panEase = ease(8, step)
  const deadBand = reducedMotion ? 0 : Math.min(14, halfView * .035)
  const deltaX = center - camera.x
  camera.x = initialized ? camera.x + (deltaX - clamp(deltaX, -deadBand, deadBand)) * panEase : center
  camera.x = halfView >= WORLD_WIDTH / 2 + STAGE_EDGE
    ? WORLD_WIDTH / 2
    : clamp(camera.x, Math.max(right - halfView, -STAGE_EDGE + halfView),
        Math.min(left + halfView, WORLD_WIDTH + STAGE_EDGE - halfView))

  const floor = match.arena === 'cloud' ? .76 : .79
  camera.floor = clamp(camera.floor && initialized ? camera.floor + (floor - camera.floor) * panEase : floor,
    topSafe - top * camera.viewScale, bottomSafe - bottom * camera.viewScale)
  camera.impact = impact * Math.exp(-7 * step)
  return {scale, anchorY: camera.floor * height}
}

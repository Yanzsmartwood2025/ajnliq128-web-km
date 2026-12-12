import { FLOOR, WORLD_WIDTH, deckOffset } from './combat.mjs?v=flama-20261212-r2'
import { fighterStandingHeight } from './fighter-scale.mjs?v=flama-20261212-r2'

const MAX_MARKS = 30
const MAX_DUST = 7
const DUST_LIFE = .32
const BLEED_GAP = .40
const MAX_DROPS = 20
const DROP_GRAVITY = 1450
const WET_TIME = 2.4
const BODY_FLOW_TIME = .48
const FLOOR_TOUCH = .5
const SETTLE_TIME = .16
const clamp = (n, low, high) => Math.max(low, Math.min(high, n))
const strength = (value, increment, limit) => Math.min(limit, value + increment)
const floorContact = p => p.y >= FLOOR - FLOOR_TOUCH && !(p.vy < 0 && p.y === FLOOR)
const fallenPose = state => ['front-fall', 'back-down', 'front-down', 'ko-fall', 'ko-down'].includes(state)
const freshFighter = () => ({ face: 0, body: 0, dust: 0 })
const freshTimer = () => ({ stain: 0, slide: 0, fallContact: false })
const seeded = (seed, index) => {
  const value = Math.imul(seed + 31 * (index + 1), 0x9e3779b1)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}

export function createFightWear() {
  return { fighters: [freshFighter(), freshFighter()], marks: [], dust: [], drops: [], timers: [freshTimer(), freshTimer()], seed: 0 }
}

function addMark(wear, type, x, weight) {
  if (wear.marks.length >= MAX_MARKS) wear.marks.shift()
  const seed = ++wear.seed
  wear.marks.push({ type, x: clamp(x, 1, WORLD_WIDTH - 1), weight, seed, age: 0 })
}

function addDust(wear, x, weight) {
  if (wear.dust.length >= MAX_DUST) wear.dust.shift()
  wear.dust.push({ x: clamp(x, 1, WORLD_WIDTH - 1), age: 0, weight, seed: ++wear.seed })
}

function launchSpray(wear, match, player, contact, index, visibleDamage) {
  const calibrated=Number.isFinite(contact?.contactX)&&Number.isFinite(contact?.contactY)
  const x = calibrated?contact.contactX:Number.isFinite(contact?.x)?contact.x:player.x
  const feet = Number.isFinite(contact?.feet)
    ? contact.feet : player.y + (match.flatArena ? 0 : deckOffset(player.x))
  const zone = contact?.zone ?? (player.state === 'hurt-face' ? 'face' : 'body')
  const h = fighterStandingHeight(match.fighters?.[index])
  const y = calibrated?contact.contactY:feet-h*(zone==='face'?.83:zone==='low'?.26:.59)
  const direction = Math.sign(contact?.direction || -player.facing || 1)
  const power = clamp(visibleDamage / 24, .46, 1)
  const count = visibleDamage >= 18 ? 6 : 4
  for (let i = 0; i < count; i++) {
    const seed = ++wear.seed
    if (wear.drops.length >= MAX_DROPS) wear.drops.shift()
    const core = i < 2
    wear.drops.push({
      x: clamp(x + direction * seeded(seed, 0) * 5, 1, WORLD_WIDTH - 1),
      y: y + (seeded(seed, 1) - .5) * 8,
      vx: direction * (core ? 76 + seeded(seed, 5) * 96 : 42 + seeded(seed, 5) * 165),
      vy: -52 - seeded(seed, 6) * (core ? 105 : 147),
      size: (core ? 1.65 + seeded(seed, 7) * 1.15 : .65 + seeded(seed, 7) * .9) * power,
      weight: (core ? .56 + seeded(seed, 8) * .44 : .18 + seeded(seed, 8) * .29) * power,
      seed,
    })
  }
}

function advanceSpray(wear, match, dt) {
  for (let i = wear.drops.length - 1; i >= 0; i--) {
    const drop = wear.drops[i]
    const initialX = drop.x
    const initialY = drop.y
    drop.x = clamp(drop.x + drop.vx * dt, 1, WORLD_WIDTH - 1)
    drop.y += drop.vy * dt + .5 * DROP_GRAVITY * dt * dt
    drop.vy += DROP_GRAVITY * dt
    if (drop.y < floorAt(drop.x, match)) continue
    // Interpolate across the ground crossing so a large simulation step does not scatter stamps beyond impact.
    const startGap = Math.max(0, floorAt(initialX, match) - initialY)
    const endGap = Math.max(0, drop.y - floorAt(drop.x, match))
    const blend = startGap / Math.max(.0001, startGap + endGap)
    const x = initialX + (drop.x - initialX) * blend
    const nearby = wear.marks.find(mark => mark.type === 'stain' && Math.abs(mark.x - x) < 5.5)
    if (nearby) {
      nearby.weight = Math.min(1.2, nearby.weight + drop.weight * .40)
      nearby.age = 0
    } else {
      addMark(wear, 'stain', x, drop.weight)
    }
    wear.drops.splice(i, 1)
  }
}

// The snapshots are from before the real simulation tick, not the last animation frame.
// This state is visual only: never changes HP, movement, hit-stop, or draw order of actors.
export function updateFightWear(wear, match, before, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return
  for (const mark of wear.marks) if (mark.type === 'stain') mark.age = Math.min(WET_TIME, mark.age + dt)
  advanceSpray(wear, match, dt)
  for (const burst of wear.dust) burst.age += dt
  while (wear.dust.length && wear.dust[0].age >= DUST_LIFE) wear.dust.shift()

  for (const [index, player] of match.players.entries()) {
    const prior = before[index]
    const fighter = wear.fighters[index]
    const timer = wear.timers[index]
    if (!prior || !fighter || !timer) continue
    if (fighter.surfaceFlow < 1) fighter.surfaceFlow = Math.min(1, fighter.surfaceFlow + dt / BODY_FLOW_TIME)
    timer.stain = Math.max(0, timer.stain - dt)
    timer.slide = Math.max(0, timer.slide - dt)
    if (!player.downed && !fallenPose(player.state)) timer.fallContact = false

    const damage = Math.max(0, prior.hp - player.hp)
    if (damage > 0) {
      // Blocking may create a contact burst too; HP loss above is authoritative.
      let contact
      for (const burst of match.hitBursts ?? []) {
        if (burst.age !== 0 || burst.blocked || burst.target !== index) continue
        if (!contact || burst.strength > contact.strength) contact = burst
      }
      const face = contact ? contact.zone === 'face' : player.state === 'hurt-face'
      // Exhibitions reduce HP loss for pacing, but their confirmed hits keep the same visual weight.
      const visibleDamage = match.exhibition
        ? Math.max(damage, contact ? (contact.knockout ? 24 : Math.round((contact.strength - .30) * 40)) : damage * 4)
        : damage
      fighter.body = strength(fighter.body, visibleDamage * (face ? .006 : .013), .62)
      if (!face || visibleDamage >= 13) fighter.surfaceFlow = 0
      if (face) fighter.face = strength(fighter.face, visibleDamage * .018, .62)

      // Ordinary taps and blocks do not emit liquid.
      if (visibleDamage >= 13 && !timer.stain) {
        launchSpray(wear, match, player, contact, index, visibleDamage)
        timer.stain = BLEED_GAP
      }
    }

    const touching = floorContact(player)
    const landed = prior.y < FLOOR - FLOOR_TOUCH && touching
    const settledFall = touching && !landed && fallenPose(player.state) &&
      (Number.isFinite(player.recovery) && Number.isFinite(prior.recovery)
        ? prior.recovery < SETTLE_TIME && player.recovery >= SETTLE_TIME
        : !fallenPose(prior.state))
    if (landed || settledFall) {
      const hard = Boolean(player.downed) || fallenPose(player.state)
      const descent = Number.isFinite(prior.vy) ? Math.max(0, prior.vy) : 0
      if (hard) {
        // Airborne takedowns make one ground contact; the later settling pose is not a second impact.
        if (!timer.fallContact) {
          timer.fallContact = true
          fighter.dust = strength(fighter.dust, .22, .66)
          addMark(wear, 'scuff', player.x, .80)
          addDust(wear, player.x, 1)
        }
      } else if (landed && descent > 125 && match.arena !== 'cloud') {
        fighter.dust = strength(fighter.dust, .035, .66)
        addDust(wear, player.x, .33)
      }
    }
    if (touching && player.state === 'slide' && prior.state !== 'slide' && !timer.slide) {
      addMark(wear, 'scuff', player.x, .40)
      addDust(wear, player.x, .44)
      timer.slide = .4
    }
  }
}

function floorAngle(x, match) {
  if (match.flatArena) return 0
  return Math.atan2(deckOffset(x + 1) - deckOffset(x - 1), 2)
}

const floorAt = (x, match) => FLOOR + (match.flatArena ? 0 : deckOffset(x))

export function drawFightSpray(ctx, wear, compact = false, reducedMotion = false, opacity = 1) {
  if (!wear?.drops.length || reducedMotion || opacity <= 0) return
  ctx.save()
  ctx.globalAlpha *= opacity
  for (const [i, drop] of wear.drops.entries()) {
    if (compact && i % 2 !== 0) continue
    const angle = Math.atan2(drop.vy, drop.vx)
    const length = drop.size + Math.hypot(drop.vx, drop.vy) * .0034
    ctx.save()
    ctx.translate(drop.x, drop.y)
    ctx.rotate(angle)
    ctx.fillStyle = '#831f36'
    ctx.beginPath()
    ctx.moveTo(-length * 1.5, 0)
    ctx.quadraticCurveTo(-length * .13, -drop.size * 1.05, length * .77, -drop.size * .54)
    ctx.quadraticCurveTo(length * 1.35, 0, length * .77, drop.size * .54)
    ctx.quadraticCurveTo(-length * .13, drop.size * 1.05, -length * 1.5, 0)
    ctx.fill()
    if (drop.size > 1.25) {
      ctx.fillStyle = '#dd7183'
      ctx.beginPath()
      ctx.ellipse(length * .48, -drop.size * .31, drop.size * .44, drop.size * .14, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  ctx.restore()
}

function drawLiquidStain(ctx, mark, cloud, compact, reducedMotion) {
  const size = mark.weight
  const wide = 2.2 + size * 9
  const thin = 1.05 + size * 2.75
  const wet = reducedMotion ? 0 : Math.max(0, 1 - mark.age / WET_TIME) ** 2
  const baseAlpha = ctx.globalAlpha
  const kink = (seeded(mark.seed, 5) - .5) * thin
  ctx.globalAlpha = baseAlpha * (cloud ? .58 : .72)
  ctx.fillStyle = '#481b25'
  ctx.beginPath()
  ctx.moveTo(-wide, .15)
  ctx.quadraticCurveTo(-wide * .76, -thin, -wide * .37, -thin * .76)
  ctx.quadraticCurveTo(wide * .02, -thin * 1.43, wide * .33, -thin * .65)
  ctx.quadraticCurveTo(wide * 1.11, -thin * .59 + kink, wide, thin * .19)
  ctx.quadraticCurveTo(wide * .62, thin * .49, wide * .14, thin * .58)
  ctx.quadraticCurveTo(-wide * .36, thin * 1.33, -wide * .44, thin * .50)
  ctx.quadraticCurveTo(-wide * .88, thin * .78, -wide, .15)
  ctx.fill()
  if (!compact && size > .45) {
    const side = seeded(mark.seed, 2) > .5 ? 1 : -1
    ctx.beginPath()
    ctx.ellipse(side * wide * 1.22, thin * .43, thin * .58, thin * .23, side * .17, 0, Math.PI * 2)
    ctx.fill()
  }
  if (wet > .03) {
    // The low-contrast core and a small specular crest sell liquid without a bright overlay.
    ctx.globalAlpha = baseAlpha * (.43 * wet)
    ctx.fillStyle = '#a3374c'
    ctx.beginPath()
    ctx.ellipse(-wide * .10, -thin * .14, wide * .62, thin * .46, kink * .07, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = baseAlpha * (.68 * wet)
    ctx.fillStyle = '#da8d98'
    ctx.beginPath()
    ctx.moveTo(-wide * .49, -thin * .20)
    ctx.quadraticCurveTo(-wide * .05, -thin * .97, wide * .39, -thin * .32)
    ctx.quadraticCurveTo(-wide * .10, -thin * .57, -wide * .49, -thin * .20)
    ctx.fill()
  }
}

export function drawFightWear(ctx, wear, match, compact = false, reducedMotion = false) {
  if (!wear || (!wear.marks.length && !wear.dust.length)) return
  const cloud = match.arena === 'cloud'
  const studio = match.arena === 'studio'
  ctx.save()
  for (const mark of wear.marks) {
    const scuff = mark.type === 'scuff'
    const size = mark.weight * (.85 + seeded(mark.seed, 0) * .3)
    const x = mark.x
    const tilt = floorAngle(x, match)
    ctx.save()
    const surfaceDepth = scuff ? 0 : (seeded(mark.seed, 12) - .25) * 4.5
    ctx.translate(x, floorAt(x, match) + 1.5 + surfaceDepth)
    ctx.rotate(tilt)
    if (scuff) {
      ctx.fillStyle = cloud ? '#677989' : studio ? '#2b2628' : '#372e22'
      ctx.globalAlpha *= cloud ? .15 : .35
      ctx.beginPath()
      ctx.ellipse(0, 0, 6 + size * 12, 1 + size * 1.15, 0, 0, Math.PI * 2)
      ctx.fill()
    } else {
      drawLiquidStain(ctx, mark, cloud, compact, reducedMotion)
    }
    ctx.restore()
  }
  if (!reducedMotion) {
    ctx.fillStyle = cloud ? '#edf4fa' : studio ? '#c2b5af' : '#baa58a'
    const first = compact ? Math.max(0, wear.dust.length - 3) : 0
    for (let i = first; i < wear.dust.length; i++) {
      const burst = wear.dust[i]
      const phase = clamp(burst.age / DUST_LIFE, 0, 1)
      const count = compact ? 3 : 6
      const fade = (1 - phase) ** 2
      const y = floorAt(burst.x, match)
      const alpha = ctx.globalAlpha
      ctx.globalAlpha = alpha * fade * burst.weight * .36
      ctx.beginPath()
      for (let j = 0; j < count; j++) {
        const side = j % 2 ? 1 : -1
        const travel = (5 + seeded(burst.seed, j + 1) * 24) * phase
        const radius = 1.4 + seeded(burst.seed, j + 11) * (2 + 3 * phase)
        const x = burst.x + side * (2 + travel)
        const height = y - radius * .5 - phase * (4 + seeded(burst.seed, j + 21) * 12)
        ctx.moveTo(x + radius, height)
        ctx.ellipse(x, height, radius, radius * .55, 0, 0, Math.PI * 2)
      }
      ctx.fill()
      ctx.globalAlpha = alpha
    }
  }
  ctx.restore()
}

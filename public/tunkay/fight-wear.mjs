import { FLOOR, WORLD_WIDTH, deckOffset } from './combat.mjs'

const MAX_MARKS = 30
const MAX_DUST = 7
const DUST_LIFE = .32
const BLEED_GAP = .85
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
  return { fighters: [freshFighter(), freshFighter()], marks: [], dust: [], timers: [freshTimer(), freshTimer()], seed: 0 }
}

function addMark(wear, type, x, weight) {
  if (wear.marks.length >= MAX_MARKS) wear.marks.shift()
  const seed = ++wear.seed
  wear.marks.push({ type, x: clamp(x, 1, WORLD_WIDTH - 1), weight, seed })
}

function addDust(wear, x, weight) {
  if (wear.dust.length >= MAX_DUST) wear.dust.shift()
  wear.dust.push({ x: clamp(x, 1, WORLD_WIDTH - 1), age: 0, weight, seed: ++wear.seed })
}

// The snapshots are from before the real simulation tick, not the last animation frame.
// This state is visual only: never changes HP, movement, hit-stop, or draw order of actors.
export function updateFightWear(wear, match, before, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return
  for (const burst of wear.dust) burst.age += dt
  while (wear.dust.length && wear.dust[0].age >= DUST_LIFE) wear.dust.shift()

  for (const [index, player] of match.players.entries()) {
    const prior = before[index]
    const fighter = wear.fighters[index]
    const timer = wear.timers[index]
    if (!prior || !fighter || !timer) continue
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
      if (face) fighter.face = strength(fighter.face, visibleDamage * .018, .62)

      // Restrained, matte stage marks. Ordinary taps and blocks never stain the stage.
      if (visibleDamage >= 13 && !timer.stain) {
        const x = Number.isFinite(contact?.x) ? contact.x : player.x
        addMark(wear, 'stain', x, clamp(visibleDamage / 30, .35, 1))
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
    ctx.translate(x, floorAt(x, match) + 1.5)
    ctx.rotate(tilt)
    ctx.fillStyle = scuff ? (cloud ? '#677989' : studio ? '#2b2628' : '#372e22') : '#742b35'
    ctx.globalAlpha *= scuff ? (cloud ? .15 : .35) : (cloud ? .44 : .57)
    ctx.beginPath()
    ctx.ellipse(0, 0, scuff ? 6 + size * 12 : 4.5 + size * 8,
      scuff ? 1 + size * 1.15 : .95 + size * 2.2, 0, 0, Math.PI * 2)
    if (!scuff && size > .43) {
      const side = seeded(mark.seed, 1) < .5 ? -1 : 1
      ctx.moveTo(side * (4 + size * 6) + 2, .8)
      ctx.ellipse(side * (4 + size * 6), .8, 2.1 + size * 1.5, 1.05, .20 * side, 0, Math.PI * 2)
      if(!compact){
        const offset=side*(8 + size*7)
        ctx.moveTo(offset + 1.35, -1.2)
        ctx.ellipse(offset, -1.2, 1.35, .63, 0, 0, Math.PI * 2)
      }
    }
    ctx.fill()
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

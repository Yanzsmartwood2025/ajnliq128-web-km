export const ROUND_SECONDS = 99
export const WORLD_WIDTH = 1200
export const FLOOR = 380
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

function fighter(x, facing) {
  return { x, y: FLOOR, vy: 0, facing, hp: 100, energy: 35, swing: 0, hurt: 0, recovery: 0, downed: false, knockback: 0, block: 0, wins: 0, state: 'idle', frame: 0 }
}

export function createMatch(seconds = ROUND_SECONDS) {
  return { players: [fighter(420, 1), fighter(780, -1)], seconds, time: seconds, round: 1, result: null, ending: 0, shots: [] }
}

export function nextRound(match) {
  const fresh = createMatch(match.seconds)
  if (match.players.some(p => p.wins === 2)) return fresh
  fresh.round = match.round + 1
  fresh.players.forEach((p, i) => { p.wins = match.players[i].wins })
  return fresh
}

export function tick(match, commands, dt) {
  if (match.result !== null) return
  if (match.ending > 0) {
    match.ending += dt
    match.players.forEach(p => {
      if (p.hp === 0) advanceFall(p, dt)
    })
    if (match.ending >= .75 && match.players.every(p => p.hp > 0 || p.state.endsWith('-down'))) {
      const [a, b] = match.players
      match.result = a.hp === b.hp ? 'draw' : a.hp > b.hp ? 0 : 1
      if (match.result !== 'draw') match.players[match.result].wins++
    }
    return
  }
  match.time = Math.max(0, match.time - dt)
  const [a, b] = match.players
  const hits = []
  match.players.forEach((p, i) => {
    const other = match.players[1-i]
    const c = commands[i]
    if (p.downed) {
      advanceFall(p, dt)
      return
    }
    if (!p.hurt && !p.block) p.facing = other.x === p.x ? p.facing : Math.sign(other.x - p.x)
    p.block = Math.max(0, p.block - dt)
    const back = c.move * p.facing < -.18
    p.hurt = Math.max(0, p.hurt - dt)
    p.swing = Math.max(0, p.swing - dt)
    let state = 'idle'
    if (p.hurt) state = 'hurt'
    else if (p.block) state = p.state
    else if (p.swing) state = 'melee'
    else if (c.fire && p.energy >= 25) {
      p.energy -= 25
      p.swing = .33
      state = 'melee'
      match.shots.push({ x:p.x + 28*p.facing, y:p.y-45, direction:p.facing, owner:i })
    }
    else if (c.attack) {
      p.swing = .39
      state = 'melee'
      const powered = p.energy >= 30
      if (powered) p.energy -= 30
      if (Math.abs(p.x-other.x) < (powered ? 151 : 94) && Math.abs(p.y-other.y) < 64) {
        hits.push({ target: other, damage: powered ? 18 : 9, launch: powered, direction: p.facing })
      }
    } else if (c.charge && p.y === FLOOR && !c.move) {
      p.energy = Math.min(100, p.energy + 36 * dt)
      state = 'charge'
    } else if (c.down && p.y === FLOOR) state = back ? 'guard-low' : 'crouch'
    else {
      p.x = clamp(p.x + c.move * 245 * dt, 110, WORLD_WIDTH-110)
      if (c.jump && p.y === FLOOR) p.vy = -475
      state = p.y < FLOOR || p.vy < 0 ? 'jump' : c.move ? 'run' : 'idle'
    }
    p.vy += 1350 * dt
    p.y = Math.min(FLOOR, p.y + p.vy * dt)
    if (p.y === FLOOR) p.vy = 0
    p.frame = state === p.state ? p.frame + dt : 0
    p.state = state
  })
  if (Math.abs(a.x-b.x) < 52 && Math.abs(a.y-b.y) < 55) {
    const mid = clamp((a.x+b.x)/2,136,WORLD_WIDTH-136)
    a.x = mid - 26*a.facing
    b.x = mid + 26*a.facing
  }
  match.shots = match.shots.filter(shot => {
    shot.x += shot.direction * 610 * dt
    const target = match.players[1-shot.owner]
    if (Math.abs(shot.x-target.x) < 26 && Math.abs(shot.y-(target.y-45)) < 45) {
      hits.push({ target, damage: 13, direction: shot.direction })
      return false
    }
    return shot.x > 66 && shot.x < WORLD_WIDTH-66
  })
  for (const {target, damage, direction, launch} of hits) {
    if (target.hp === 0 || (target.downed && target.y === FLOOR)) continue
    const input = commands[match.players.indexOf(target)]
    const guarding = target.y === FLOOR && !target.hurt && !target.swing &&
      target.state !== 'charge' && input.move * direction > .18
    if (guarding) {
      target.facing = -direction
      target.block = .2
      setPose(target, input.down ? 'guard-low' : 'guard-high')
      continue
    }
    target.hp = Math.max(0, target.hp - damage)
    target.swing = 0
    target.block = 0
    target.facing = -direction
    if (launch || target.y < FLOOR || target.hp === 0) {
      const alreadyFalling = target.downed
      target.downed = true
      target.fall = launch || target.y < FLOOR ? 'back' : 'front'
      target.knockback = direction * 205
      if (!alreadyFalling && target.fall === 'back') target.vy = Math.min(target.vy, -305)
      if (!alreadyFalling && target.fall === 'front') {
        target.knockback = 0
        target.x = clamp(target.x + direction * 18, 110, WORLD_WIDTH - 110)
      }
      target.recovery = 0
      setPose(target, target.fall + (target.fall === 'front' ? '-fall' : '-air'))
    } else {
      target.hurt = .19
      target.x = clamp(target.x + direction * 18, 110, WORLD_WIDTH - 110)
      setPose(target, 'hurt')
      target.frame = 0
    }
  }
  if (match.time === 0 || a.hp === 0 || b.hp === 0) {
    match.ending = Number.EPSILON
    match.shots = []
  }
}

function setPose(p, state, dt = 0) {
  p.frame = p.state === state ? p.frame + dt : 0
  p.state = state
}

function advanceFall(p, dt) {
  if (p.y < FLOOR || p.vy < 0) {
    p.x = clamp(p.x + p.knockback * dt, 110, WORLD_WIDTH - 110)
    p.vy += 1350 * dt
    p.y = Math.min(FLOOR, p.y + p.vy * dt)
    p.vy = p.y === FLOOR ? 0 : p.vy
    setPose(p, p.fall + '-air', dt)
    return
  }
  p.recovery += dt
  if (p.fall === 'front' && p.recovery < .29) setPose(p, 'front-fall', dt)
  else if (p.hp === 0 || p.recovery < .24) setPose(p, p.fall + '-down', dt)
  else if (p.recovery < .54) setPose(p, p.fall + '-rise', dt)
  else {
    p.downed = false
    p.hurt = 0
    setPose(p, 'idle')
  }
}

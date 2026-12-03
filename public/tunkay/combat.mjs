export const ROUND_SECONDS = 99
export const WORLD_WIDTH = 1200
export const FLOOR = 380
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

function fighter(x, facing) {
  return { x, y: FLOOR, vy: 0, facing, hp: 100, energy: 35, swing: 0, hurt: 0, wins: 0, state: 'idle', frame: 0 }
}

export function createMatch(seconds = ROUND_SECONDS) {
  return { players: [fighter(420, 1), fighter(780, -1)], seconds, time: seconds, round: 1, result: null, shots: [] }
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
  match.time = Math.max(0, match.time - dt)
  const [a, b] = match.players
  const hits = []
  match.players.forEach((p, i) => {
    const other = match.players[1-i]
    const c = commands[i]
    p.facing = other.x >= p.x ? 1 : -1
    p.hurt = Math.max(0, p.hurt - dt)
    p.swing = Math.max(0, p.swing - dt)
    let state = 'idle'
    if (p.hurt) state = 'hurt'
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
        hits.push({ target: other, damage: powered ? 18 : 9, direction: p.facing })
      }
    } else if (c.charge && p.y === FLOOR && !c.move) {
      p.energy = Math.min(100, p.energy + 36 * dt)
      state = 'charge'
    } else {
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
  for (const {target, damage, direction} of hits) {
    target.hp = Math.max(0,target.hp-damage)
    target.swing = 0
    target.hurt = .24
    target.x = clamp(target.x + direction * 21,110,WORLD_WIDTH-110)
  }
  if (match.time === 0 || a.hp === 0 || b.hp === 0) {
    match.result = a.hp === b.hp ? 'draw' : a.hp > b.hp ? 0 : 1
    if (match.result !== 'draw') match.players[match.result].wins++
  }
}

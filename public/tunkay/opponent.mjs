import {FLOOR, PROJECTILE_COST, WALK_EDGE, WORLD_WIDTH, availableFollowups, canPursue, deckOffset} from './combat.mjs'

const WAIT = {move:0}
const LOW_GUARDS = new Set(['crouch','crawl','guard-low'])
const THREATENING = new Set(['charge','run','slide','backdash'])

const GROUND_ATTACKS = [
  {id:'jab',reach:76,strike:'jab'},
  {id:'heavy-punch',reach:95,strike:'heavy-punch',zone:'high'},
  {id:'light-kick',reach:104,strike:'light-kick',zone:'low'},
  {id:'crouch-jab',reach:78,strike:'jab',down:true,zone:'low'},
  {id:'heavy-kick',reach:110,strike:'heavy-kick',zone:'high'},
  {id:'sweep',reach:105,strike:'light-kick',down:true,zone:'low'},
  {id:'spin',reach:110,strike:'spin'},
  {id:'low-spin',reach:119,strike:'heavy-kick',down:true,zone:'low'},
  {id:'throw',reach:74,strike:'heavy-punch',charge:true},
  {id:'combo',reach:111,strike:'heavy-kick',charge:true},
  {id:'powered-jab',reach:101,strike:'jab',charge:true,energy:45}
]

export function createOpponent(random = Math.random) {
  let assess = 0
  let attackCooldown = 0
  let specialCooldown = 0
  let jumpCooldown = 0
  let defenseCooldown = 0
  let chargeCooldown = 0
  let chargeTime = 0
  let lastAttack
  let movement = WAIT
  let airAttack = false
  let backdashTap = 0
  const recentlyUsed = []
  let pursuitConsidered=false

  function attack(move) {
    lastAttack = move.id
    recentlyUsed.push(move.id)
    if(recentlyUsed.length>4)recentlyUsed.shift()
    attackCooldown = .15 + random()*.25
    movement = WAIT
    return {move:0,attack:true,strike:move.strike,down:move.down,charge:move.charge}
  }

  return (target, fighter, dt, shots = [], index = 1, character = 'joziel', flatArena = true, remaining = Infinity) => {
    assess -= dt
    attackCooldown -= dt
    specialCooldown -= dt
    jumpCooldown -= dt
    defenseCooldown -= dt
    chargeCooldown -= dt
    const gap = target.x - fighter.x
    const direction = Math.sign(gap) || fighter.facing
    const distance = Math.abs(gap)
    const away = -direction
    const grounded = fighter.y === FLOOR
    const exhibition=Number.isFinite(remaining)
    const urgent=exhibition&&remaining<17&&fighter.hp<=target.hp
    if(fighter.cancelFrom!=='uppercut')pursuitConsidered=false
    const heightGap = target.y - fighter.y
    const retreatSpace = direction > 0 ? fighter.x - WALK_EDGE : WORLD_WIDTH - WALK_EDGE - fighter.x
    const projectileY = fighter.y + (flatArena ? 0 : deckOffset(fighter.x)) - 73
    const incoming = shots.some(shot => shot.owner !== index && !shot.hit && !shot.returning && !shot.drop &&
      (fighter.x - shot.x)*shot.direction > 0 && Math.abs(fighter.x - shot.x) < 205 &&
      Math.abs(projectileY - shot.y) < 48)
    const enemyStrike = target.strike?.stats
    const threatened = enemyStrike && !enemyStrike.throw &&
      distance < enemyStrike.reach + 13 && Math.abs(heightGap) < 49

    if (grounded && fighter.state !== 'jump-prep') airAttack = false
    if (fighter.downed || fighter.hurt || fighter.slide > 0 || fighter.portal || fighter.evadeTime > 0) {
      chargeTime = 0
      backdashTap = 0
      movement = WAIT
      return WAIT
    }

    if (fighter.block > 0) {
      if (attackCooldown <= 0 && grounded && distance < 82 && Math.abs(heightGap) < 42 && random() < (exhibition?.22:.15)) {
        return attack({id:'counter'})
      }
      return WAIT
    }

    if (fighter.swing > 0) {
      if(canPursue(fighter,target)&&!pursuitConsidered){
        pursuitConsidered=true
        if(random() < (exhibition?.74:.4)){
          airAttack=true
          const strike=character==='nayla'||character==='lore'?'heavy-kick':random()<.55?'heavy-kick':'heavy-punch'
          return {move:direction*.48,jump:true,attack:true,strike}
        }
      }
      const routes = availableFollowups(fighter,target).filter(move => grounded
        ? !move.startsWith('air-')
        : move.startsWith('air-'))
      if (routes.length) {
        const id = routes[Math.floor(random()*routes.length)]
        return attack(id === 'uppercut' ? {id,strike:'heavy-punch',down:true} : {id,strike:id})
      }
      return WAIT
    }

    if (fighter.state === 'jump-prep') return movement

    if (!grounded) {
      if (!airAttack && Math.abs(heightGap) < 41 && distance < 104) {
        airAttack = true
        const id = distance > 70 || random() < .55 ? 'air-kick' : 'air-punch'
        return attack({id,strike:id})
      }
      if (character === 'aria' && !airAttack && distance > 190 && distance < 310 &&
        fighter.energy >= PROJECTILE_COST && specialCooldown <= 0 && fighter.vy > 0) {
        specialCooldown = 2.25
        return {move:0,charge:true,fire:true}
      }
      if (!fighter.doubleJump && fighter.frame > .24 && fighter.vy > 38 &&
        distance > 95 && distance < 230 && random() < .14) {
        jumpCooldown = 1.4
        airAttack = false
        return {move:direction*.7,jump:true}
      }
      return {move:distance > 63 ? direction*.64 : 0}
    }

    if (incoming || threatened) {
      chargeTime = 0
      backdashTap = 0
      if (defenseCooldown <= 0 && (incoming || random() < .59)) {
        defenseCooldown = .35 + random()*.45
        assess = .16
        if (incoming && jumpCooldown <= 0 && (retreatSpace < 65 || random() < .48)) {
          jumpCooldown = 1.2
          movement = {move:direction*.62}
          return {...movement,jump:true}
        }
        if (!incoming && distance < 95 && retreatSpace > 90 && random() < .29) {
          movement = WAIT
          return {move:random() < .23 ? direction : away,down:true,fire:true}
        }
        movement = {move:away,down:enemyStrike?.zone === 'low'}
      }
      if (incoming) return {move:away}
      if (assess > 0) return movement
    }

    if (backdashTap > 0) {
      backdashTap--
      if (backdashTap) return WAIT
      movement = {move:away*.87}
      return movement
    }
    if (!urgent && chargeTime > 0 && distance > 205 && target.y === FLOOR && !THREATENING.has(target.state)) {
      chargeTime -= dt
      return {move:0,charge:true}
    }
    chargeTime = 0
    if (assess > 0) return movement

    assess = .12 + random()*.15
    const roll = random()
    movement = {move:direction*(distance > 150 ? 1 : .65)}

    if (attackCooldown <= 0 && distance < 81 && heightGap < -12 && heightGap > -78 && target.vy > 0) {
      return attack({id:'uppercut',strike:'heavy-punch',down:true})
    }
    if (attackCooldown <= 0 && distance < 119 && Math.abs(heightGap) < 39 && !target.downed) {
      const lowGuard = LOW_GUARDS.has(target.state)
      const highGuard = target.state === 'guard-high' || target.block > 0 && !lowGuard
      const options = GROUND_ATTACKS.filter(move => distance < move.reach && move.id !== lastAttack &&
        (move.id !== 'low-spin' || target.y === FLOOR) &&
        fighter.energy >= (move.energy ?? 0) &&
        (!lowGuard || move.zone === 'high' || move.id === 'throw') &&
        (!highGuard || move.zone === 'low' || move.id === 'throw') &&
        (!move.charge || move.id === 'combo' || highGuard || lowGuard || roll < .32))
      if (options.length) {
        const fresh=exhibition?options.filter(move=>!recentlyUsed.includes(move.id)):[]
        const pool=fresh.length?fresh:options
        const kicks = ['lore','nayla'].includes(character) ? pool.filter(move=>move.strike.endsWith('-kick')) : []
        const choices = kicks.length && roll<.64 ? kicks : pool
        return attack(choices[Math.floor(random()*choices.length)])
      }
    }

    if (specialCooldown <= 0 && Math.abs(heightGap) < 43) {
      if (character === 'aria' && distance > 107 && distance < 151 && roll < .45) {
        specialCooldown = 1.5
        return {move:0,charge:true,fire:true}
      }
      const hasBaqueta = character === 'nayla' && shots.some(shot => shot.owner === index && shot.baqueta)
      if (!hasBaqueta && fighter.energy >= PROJECTILE_COST && distance >= 142 && distance < 550 &&
        (target.state === 'charge' || roll < (distance > 210 ? .48 : .22))) {
        specialCooldown = 1.3 + random()*.85
        movement = WAIT
        return {move:0,fire:true,charge:character === 'nayla' && target.state === 'charge' && distance < 275}
      }
    }

    const canCharge = chargeCooldown <= 0 && fighter.energy < PROJECTILE_COST + 9
    if (!urgent && canCharge && distance > 225 && target.y === FLOOR && !THREATENING.has(target.state) && roll < .65) {
      chargeTime = .55 + random()*.75
      chargeCooldown = 3.5 + random()*1.7
      movement = WAIT
      return {move:0,charge:true}
    }

    if (jumpCooldown <= 0 && distance > 104 && distance < 245 && (roll > .77 || retreatSpace < 60)) {
      jumpCooldown = 1.3 + random()*.55
      movement = {move:direction*.75}
      return {...movement,jump:true,shortHop:distance < 155}
    }
    if (attackCooldown <= 0 && distance > 117 && distance < 166 && Math.abs(heightGap) < 27 && roll < .22) {
      attackCooldown = .65
      movement = WAIT
      return {move:direction,down:true,attack:true}
    }
    if (!urgent && distance < 215 && retreatSpace > 85 && (roll < .22 || canCharge && roll < .42)) {
      movement = {move:away*.87}
      if (retreatSpace > 145 && !fighter.backHeld && roll < .09) backdashTap = 2
    } else if (distance < 75) {
      movement = WAIT
    }
    return movement
  }
}

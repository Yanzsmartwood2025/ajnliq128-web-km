import { FLOOR, PROJECTILE_COST } from './combat.mjs'

export function createOpponent(random = Math.random) {
  let reconsider = 0
  let attackCooldown = 0
  let shotCooldown = 0
  let jumpCooldown = 0
  let chargeTime = 0
  let movement = {move:0}
  return (human, rival, dt, shots = [], rivalIndex = 1) => {
    reconsider -= dt
    attackCooldown -= dt
    shotCooldown -= dt
    jumpCooldown -= dt
    const gap = human.x-rival.x
    const direction = Math.sign(gap) || rival.facing
    const distance = Math.abs(gap)
    const grounded = rival.y === FLOOR
    const sameHeight = Math.abs(human.y-rival.y) < 38
    const retreatSpace = direction > 0 ? rival.x-46 : 1154-rival.x
    const incoming = shots.some(shot => shot.owner!==rivalIndex &&
      (rival.x-shot.x)*shot.direction > 0 && Math.abs(rival.x-shot.x)<185 &&
      Math.abs(rival.y-73-shot.y)<51)
    const threatened = human.swing>0 && distance<106 && sameHeight

    if (rival.downed || rival.hurt || rival.slide>0 || rival.swing>0) {
      chargeTime=0
      reconsider=0
      movement={move:0}
      return movement
    }
    if (grounded && incoming && jumpCooldown<=0) {
      jumpCooldown=1.05
      chargeTime=0
      reconsider=.19
      movement={move:direction*.65}
      return {...movement,jump:true}
    }
    if (incoming || threatened && distance<90 && grounded) {
      chargeTime=0
      movement={move:-direction, down:incoming && retreatSpace<60}
      reconsider=.12
      return movement
    }
    if (chargeTime>0 && grounded && distance>108 && rival.energy<86) {
      chargeTime-=dt
      return {move:0,charge:true}
    }
    chargeTime=0
    if (reconsider>0) return movement
    reconsider=.14+random()*.17
    movement={move:0}
    const choice=random()

    if (distance<77 && sameHeight && attackCooldown<=0) {
      attackCooldown=.65+random()*.44
      return {move:0,attack:true}
    }
    if (grounded && distance<85 && retreatSpace>48) {
      movement={move:-direction*.78}
      return movement
    }
    if (rival.energy>=PROJECTILE_COST && shotCooldown<=0 && sameHeight &&
      distance>111 && distance<650 && (distance>220 || choice<.31)) {
      shotCooldown=1.3+random()*.9
      return {move:0,fire:true}
    }
    if (grounded && rival.energy<PROJECTILE_COST+10 && distance>140) {
      chargeTime=1.25+random()*1.35
      return {move:0,charge:true}
    }
    if (grounded && attackCooldown<=0 && distance>=77 && distance<198 && sameHeight && choice<.58) {
      attackCooldown=1.2
      return {move:direction,down:true,attack:true}
    }
    if (grounded && jumpCooldown<=0 && distance>95 && distance<320 && (choice>.67 || retreatSpace<48)) {
      jumpCooldown=1.15+random()*.55
      movement={move:direction*.78}
      return {...movement,jump:true}
    }
    if (grounded && distance<132 && retreatSpace>90 && choice<.34) {
      movement={move:-direction*.7}
    } else if (distance>69) {
      movement={move:direction*(distance>230?1:.72)}
    }
    return movement
  }
}

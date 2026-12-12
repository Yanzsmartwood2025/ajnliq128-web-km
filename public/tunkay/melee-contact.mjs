import {fighterSpriteScale,fighterStandingHeight} from './fighter-scale.mjs?v=flama-20261212-r2'

// Native authored hit poses projected into the normal 192-unit source-cell space.
// Each pair is [leading hand/boot x, its y] for right, then left. Low-spin sheets
// were measured after the same two-to-one projection used by their renderer.
const POINTS={
  joziel:{
    jab:[[167,98],[19,100]],'heavy-punch':[[175,93],[13,98]],
    'light-kick':[[148,163],[41,164]],'heavy-kick':[[181,94],[17,93]],
    uppercut:[[124,82],[62,46]],'air-punch':[[132,109],[35,89]],
    'air-kick':[[152,139],[34,135]],'crouch-jab':[[143,135],[47,133]],
    sweep:[[163,166],[27,166]],'low-spin':[[186,167],[4,165]]
  },
  aria:{
    jab:[[167,67],[25,69]],'heavy-punch':[[159,67],[30,70]],
    'light-kick':[[150,104],[40,103]],'heavy-kick':[[167,68],[25,63]],
    uppercut:[[135,65],[54,66]],'air-punch':[[160,67],[30,69]],
    'air-kick':[[166,122],[25,123]],'crouch-jab':[[154,110],[36,111]],
    sweep:[[169,169],[25,167]],'low-spin':[[187,170],[4,173]]
  },
  nayla:{
    jab:[[165,48],[26,47]],'heavy-punch':[[159,50],[32,50]],
    'light-kick':[[176,123],[14,123]],'heavy-kick':[[170,37],[21,36]],
    uppercut:[[119,74],[63,48]],'air-punch':[[172,55],[20,56]],
    'air-kick':[[177,62],[14,61]],'crouch-jab':[[164,105],[27,105]],
    sweep:[[181,162],[12,163]],'low-spin':[[187,167],[4,167]]
  },
  lore:{
    jab:[[154,68],[36,68]],'heavy-punch':[[166,69],[22,70]],
    'light-kick':[[180,91],[10,90]],'heavy-kick':[[187,62],[4,62]],
    uppercut:[[133,54],[56,52]],'air-punch':[[159,64],[32,64]],
    'air-kick':[[173,111],[18,111]],'crouch-jab':[[142,134],[50,131]],
    sweep:[[173,176],[18,176]],'low-spin':[[187,175],[4,174]]
  }
}
const BODY_RADIUS={joziel:22,black:22,aria:26,nayla:24,lore:24}
const CONTACT_TOLERANCE=9
export const MELEE_STEP_LIMIT=24
export const MELEE_STEP_SPEED=220

const isAir=move=>move==='air-punch'||move==='air-kick'

export function aerialContactCell(fighter,direction) {
  if(fighter==='aria')return 1
  if(fighter==='joziel'||fighter==='black')return direction<0?1:2
  return 2
}

export function authoredMeleeTip(fighter,move,direction){
  const points=POINTS[fighter==='black'?'joziel':fighter]?.[move]
  if(!points)return null
  const [x,y]=points[direction<0?1:0]
  const scale=fighterSpriteScale(fighter,move)
  return {x:(x-96)*scale.x, y:(y-scale.soleRow)*scale.y}
}

export function authoredMeleeReach(fighter,defender,move,direction){
  const tip=authoredMeleeTip(fighter,move,direction)
  return tip?tip.x*direction+(BODY_RADIUS[defender]??24)+CONTACT_TOLERANCE:null
}

// Geometry is in stage units (projection/camera-independent) at the actual contact frame.
// For high overlap, light FX moves to the near part of the rival, not through their far edge.
export function authoredMeleeContact(attacker,victim,fighter,defender,move,direction,deckY){
  const tip=authoredMeleeTip(fighter,move,direction)
  if(!tip)return null
  const radius=BODY_RADIUS[defender]??24
  const forward=(victim.x-attacker.x)*direction
  const depth=Math.min(tip.x*direction,forward+radius*.20)
  return {
    contactX:attacker.x+depth*direction,
    contactY:attacker.y+deckY(attacker.x)+tip.y
  }
}

export function meleeOverlapsVertically(contact,victim,fighter,move,groundY,airborne){
  if(!contact)return true
  const crouched=!airborne&&['crouch','crawl','guard-low','melee-crouch-jab','melee-low-spin','slide'].includes(victim.state)
  const upper=groundY-fighterStandingHeight(fighter)*(crouched?.73:1)-(airborne?44:13)
  const lower=groundY+(airborne?24:10)
  // An uppercut can touch along the rising arm, not just at the very tip.
  const sweepHeight=move==='uppercut'?37:0
  return contact.contactY<=lower&&contact.contactY+sweepHeight>=upper
}

export const meleeStepBudget=move=>move==='low-spin'?0:MELEE_STEP_LIMIT
export function meleeApproach({fighter,defender,move,direction,separation,maximum,spent,feetGap,dt}){
  const visible=authoredMeleeReach(fighter,defender,move,direction)
  const budget=meleeStepBudget(move)
  if(!budget || visible===null || separation<=visible || separation>=maximum+6)return 0
  if(Math.abs(feetGap)>(isAir(move)||move==='uppercut'?83:49))return 0
  // A small animated step occurs only during the already-committed attack windup.
  return Math.max(0,Math.min(budget-spent,MELEE_STEP_SPEED*dt,separation-visible+1))
}

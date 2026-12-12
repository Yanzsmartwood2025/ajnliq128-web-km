import {STRIKES} from './combat.mjs?v=flama-20261212-r2'
import {aerialContactCell} from './melee-contact.mjs?v=flama-20261212-r2'

const timedNormalStates = new Set(['melee-jab','melee-heavy-punch','melee-light-kick','melee-heavy-kick'])
export const isTimedNormal = state => timedNormalStates.has(state)
const timedDirectionals = new Set(['melee-crouch-jab','melee-sweep','melee-air-punch','melee-air-kick'])
export const isTimedDirectional = state => timedDirectionals.has(state)
export function directionalContactFrame(fighter,state,elapsed,direction){
  const move=state.slice(6)
  const contact=move.startsWith('air-')?aerialContactCell(fighter,direction):2
  return strikeContactFrame(move,elapsed,4,contact)
}

// The authored contact pose follows combat's windup, regardless of strip length.
export function strikeContactFrame(move, frame, frameCount=4, contact=2) {
  const {windup,duration}=STRIKES[move]
  if(frame+1e-8<windup)return contact===1||frame<windup*.45?0:1
  const recovery=duration-windup
  if(frameCount-contact===3){
    if(frame<windup+recovery*.24)return contact
    if(frame<windup+recovery*.68)return contact+1
    return contact+2
  }
  return frame<windup+recovery*.28?contact:frameCount-1
}

import {STRIKES} from './combat.mjs'

const timedNormalStates = new Set(['melee-jab','melee-heavy-punch','melee-light-kick','melee-heavy-kick'])
export const isTimedNormal = state => timedNormalStates.has(state)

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

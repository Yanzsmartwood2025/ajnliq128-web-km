import {STRIKES} from './combat.mjs'

// The third pose in a four-frame strip is the point of contact.
export function strikeContactFrame(move, frame) {
  const {windup,duration}=STRIKES[move]
  // Combat counts down from duration while the pose clock counts up from zero.
  if(frame+1e-8<windup)return frame<windup*.45?0:1
  return frame<windup+(duration-windup)*.28?2:3
}

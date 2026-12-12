import {openingPresentation} from './gesture-art.mjs?v=flama-20261212-r2'

// A brief individual warm-up during the existing announcement, never during input.
export const ENTRY_SECONDS=1.25
export function fighterEntry(fighter,elapsed,length=ENTRY_SECONDS){
  const t=Math.max(0,Math.min(1,elapsed/Math.max(.1,length)))
  if(t>=1)return {state:'idle',frame:0}
  if(t>=.60)return {state:'ready',frame:.10+(t-.60)*.53}
  switch(fighter){
  case 'lore': return {state:'ready',frame:t*.39} // hand to hair, then guard
  case 'nayla': return {state:'idle-stick',frame:t*.88} // wrist and baqueta
  case 'aria': return {state:'intro',frame:t*1.43}
  case 'joziel': case 'black': return {state:'intro',frame:t*1.36}
  default: return {state:'ready',frame:t*.55}
  }
}

// A separate, visible beat before the announcer in every round (even round 1).
export const ROUND_GREETING_SECONDS=1.12
// Use the authored guard frames after the two rotating entrance gestures.
export function roundGuardFrame(elapsed,reducedMotion=false){
  if(reducedMotion)return .375
  const t=Math.max(0,elapsed)
  if(t<.45)return Math.min(.375,.125+t*.64)
  return .125*[3,2,1,2][Math.floor((t-.45)*6)%4]
}
export function roundGreetingPose(fighter,round,slot,elapsed){
  const presentationEntry=openingPresentation(elapsed,ROUND_GREETING_SECONDS,(round-1+slot)%2)
  const {state,frame}=fighterEntry(fighter,elapsed,ROUND_GREETING_SECONDS)
  return {state,frame,presentationEntry}
}

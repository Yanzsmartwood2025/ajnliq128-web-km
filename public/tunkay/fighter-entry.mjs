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

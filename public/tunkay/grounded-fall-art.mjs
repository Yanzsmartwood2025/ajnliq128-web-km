// Select approved art only. Match rules, hit reaction, and timing stay in combat.mjs.
export function groundedFallArt(fighter, player) {
  const {state, fall, hp, frame}=player
  if(fighter==='joziel'&& (state==='back-down'||state==='back-rise'&&frame<.065))
    return {stem:'ko-supine',cell:0}
  if(hp===0&&(fighter==='aria'||fighter==='joziel')&&
      (state==='front-down'||state==='front-fall'&&frame>=.22||state==='front-rise'&&frame<.065))
    return {stem:'ko',cell:3}
  return null
}

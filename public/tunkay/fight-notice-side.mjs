// Notices belong to their fighter, not the starting roster slot. Resolve the
// physical side of the arena once for both fighters; use a tiny deadband so
// nearly overlapping sprites don't make the notices jump back and forth.
export function fightNoticeSide(firstX, secondX, previous = 'left'){
  if(!Number.isFinite(firstX)||!Number.isFinite(secondX)||Math.abs(firstX-secondX)<=3)
    return previous==='right'?'right':'left'
  return firstX<secondX?'left':'right'
}

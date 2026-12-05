// Start times in seconds for poses already present in the original victory sheets.
const JOZIEL=[0,.18,.43,.78]
const SEQUENCES={
  joziel:JOZIEL,
  black:JOZIEL,
  aria:[0,.23,.46,.91],
  nayla:[0,.16,.38,.92],
  lore:[0,.27,.69]
}
export const VICTORY_BANNER_AT=1.15
export const VICTORY_FREEZE_AT=2.3

export function victoryPoseIndex(fighter,elapsed) {
  const times=SEQUENCES[fighter]
  if(!Array.isArray(times))return null
  let index=0
  while(index+1<times.length && elapsed>=times[index+1])index++
  return index
}

export const AIR_RECOVERY_WINDOW=.180
export const AIR_RECOVERY_DURATION=.245
export const AIR_RECOVERY_FIGHTERS=Object.freeze(['aria','joziel','nayla','lore'])
export function canAirRecover(match,index,floor){
  const p=match.players[index]
  return AIR_RECOVERY_FIGHTERS.includes(match.fighters?.[index]) && match.result===null && !match.ending &&
    !match.powerSequence && p.hp>0 && !p.finalKO && p.downed && !p.portal && !p.powerTumble && !p.airRecoveryUsed &&
    p.airRecoveryWindow>0 && (p.y<floor || p.vy<0) && !(p.breakerAction>0||p.breakerRecoil>0)
}
export function recoveryFrame(t){return t<.025?0:t<.071?1:t<.127?2:t<.190?3:4}

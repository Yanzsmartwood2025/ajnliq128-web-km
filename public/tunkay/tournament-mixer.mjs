export const defaultTournamentLevels=Object.freeze({master:100,game:100,voice:125,ads:90})
const caps={master:100,game:125,voice:175,ads:100}
export function safeTournamentLevels(input={}){
 const levels={...defaultTournamentLevels}
 for(const channel of Object.keys(levels)){
  if(Number.isFinite(input?.[channel]))levels[channel]=Math.min(caps[channel],Math.max(0,Math.round(input[channel])))
 }
 return levels
}
export function tournamentGain(levels,channel){
 return (levels.master/100)*(levels[channel]/100)
}
export const tournamentMixLimits=Object.freeze(caps)

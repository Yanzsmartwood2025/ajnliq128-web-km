// The spoken catalog is restricted to clips matched to the approved Cartesia masters.
// Round/one/two/three/four/final/fight sources: 15:03:35 / 15:05:09 / 15:05:33 /
// 15:05:55 / 15:06:08 / 15:07:27 / 15:09:15, Joziel Sonic 3.6 EN.
export const FIGHT_ANNOUNCEMENT = Object.freeze({file:'fight', duration:.92})

const spokenRounds=Object.freeze({
  1: {file:'round-one',fightAt:1.550875},
  2: {file:'round-two',fightAt:1.427167},
  3: {file:'round-three',fightAt:1.61},
  4: {file:'round-four',fightAt:1.72},
  // There is a verified generic “Round”, but no approved “Five” master.
  // Keep the number visible and never substitute an unrelated voice.
  5: {file:'round',fightAt:1.05},
  final: {file:'deciding-round',fightAt:1.18}
})
const roundCue=(key,label)=>({...spokenRounds[key],label})

export function roundAnnouncement(round,limit=null){
  if((limit===null&&round>=3)||(round===limit&&round>1)){
    return roundCue('final',limit===null?'FINAL ROUND':'FINAL ROUND · '+round)
  }
  return roundCue(round,'ROUND '+round)
}

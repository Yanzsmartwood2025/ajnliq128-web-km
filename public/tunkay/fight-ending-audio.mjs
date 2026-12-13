// Spoken result clips from the old announcer are not part of the approved
// character voices. Retain the round cues without making a second announcement
// over the final character victory line.
export const roundEndingAudio=(finished,kind)=>finished?[]:[kind]

const laughFinishers=new Set(['spiral-air-finish','overload-expel'])
const armed=new WeakSet()
const used=new WeakSet()

export function notePowerLaugh(sequence,beat){
  if(sequence?.character==='joziel'&&beat?.character==='joziel'&&beat.fighter===sequence.fighter&&
    beat.kind==='power-beat'&&beat.hit&&laughFinishers.has(beat.cue)){
    armed.add(sequence)
  }
}

export function takePowerLaugh(sequence,actor){
  if(!sequence||!armed.has(sequence)||used.has(sequence)||actor?.state!=='spiral-laugh')return false
  used.add(sequence)
  return true
}

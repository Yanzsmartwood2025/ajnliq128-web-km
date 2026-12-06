// Original Joziel effort: natural attack followed by its existing sustain region.
// Let the combat sequence, not the MP3 length or the final hit, end the voice.
export function createPowerVoice({context,buffer,destination}){
  let active=null, source=null, gain=null
  function stop(){
    active=null
    if(!source)return
    const now=source.context.currentTime
    if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(now)
    else{
      const level=gain.gain.value
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(level,now)
    }
    gain.gain.linearRampToValueAtTime(0,now+.08)
    source.stop(now+.085)
    source=null
    gain=null
  }
  function sync(sequence){
    if(sequence&&sequence===active)return true
    stop()
    if(!['joziel','black'].includes(sequence?.character))return false
    const ctx=context(), clip=buffer()
    if(ctx?.state!=='running'||!clip)return false
    const node=ctx.createBufferSource(),volume=ctx.createGain(),now=ctx.currentTime
    node.buffer=clip
    node.loop=true
    if(clip.duration>1.68){node.loopStart=1.56;node.loopEnd=Math.min(2.01,clip.duration-.012)}
    volume.gain.setValueAtTime(0,now)
    volume.gain.linearRampToValueAtTime(.92,now+.045)
    node.connect(volume).connect(destination()??ctx.destination)
    node.onended=()=>{node.disconnect();volume.disconnect()}
    const offset=Math.min(clip.duration-.02,.035+(sequence.time??0))
    node.start(now,Math.min(offset,node.loopEnd?node.loopEnd-.015:clip.duration-.02))
    source=node
    gain=volume
    active=sequence
    return true
  }
  return {sync,stop}
}

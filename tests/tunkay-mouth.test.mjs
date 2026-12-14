import assert from 'node:assert/strict'
import {test} from 'node:test'
import {access} from 'node:fs/promises'
import {mouthFrame} from '../public/tunkay/hud-speaking.mjs'
import {mouthEnvelope} from '../public/tunkay/mouth-envelope.mjs'
import {VOICE_V2_CATALOG} from '../public/tunkay/fighter-voice-catalog-v2.mjs'
import {COMBO_V3_CATALOG} from '../public/tunkay/combo-voice-catalog-v3.mjs'
import {createFighterVoiceV2} from '../public/tunkay/fighter-voice-v2.mjs'

test('all released voice files have measured mouth frames and all original HUD angles are covered',async()=>{
  for(const [key,ms] of Object.entries({...VOICE_V2_CATALOG,...COMBO_V3_CATALOG})){
    const cue=mouthEnvelope[key]
    assert.match(cue,/^[012]+$/,key)
    assert.ok(cue.includes('2'),key)
    assert.ok(Math.abs(cue.length*40-ms)<=150,key)
    assert.equal(mouthFrame(key,cue.length/25+.04),0)
  }
  for(const name of ['aria-hud-j1','aria-hud-j2','joziel-portrait'])
    for(const pose of ['soft','open'])
      await access(new URL('../public/tunkay/mouth-art/'+name+'-'+pose+'.webp',import.meta.url))
})
test('mouth follows the actual media clock and closes when audio pauses, ends or is interrupted',async()=>{
  const audio={readyState:4,paused:true,currentTime:0,volume:1,addEventListener(){},
    play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}}
  const voice=createFighterVoiceV2({create:()=>audio})
  const match={fighters:['joziel','aria']}
  assert.equal(voice.play(match,0,'charge'),true)
  assert.equal(voice.playbackPosition(match,0),null)
  await Promise.resolve()
  audio.currentTime=.85
  assert.deepEqual(voice.playbackPosition(match,0),{key:'joziel/und/charge.mp3',seconds:.85})
  audio.paused=true
  assert.equal(voice.playbackPosition(match,0),null)
  audio.paused=false;audio.ended=true
  assert.equal(voice.playbackPosition(match,0),null)
  voice.stop(match)
  assert.equal(voice.playbackPosition(match,0),null)
})
test('a trimmed laugh follows the first audible take and closes on hit',()=>{
  let at=6
  const voice=createFighterVoiceV2({clock:()=>at,transient:{play(){return {span:.64,stop(){}}}}})
  const match={fighters:['joziel','aria']}
  assert.equal(voice.play(match,0,'laugh'),true)
  at+=.16
  const sample=voice.playbackPosition(match,0)
  assert.equal(sample.key,'joziel/und/laugh.mp3')
  assert.ok(Math.abs(sample.seconds-4.07)<.001)
  assert.equal(voice.interruptLaugh(match,0),true)
  assert.equal(voice.playbackPosition(match,0),null)
})

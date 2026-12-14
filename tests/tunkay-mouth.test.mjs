import assert from 'node:assert/strict'
import {test} from 'node:test'
import {access} from 'node:fs/promises'
import {createHudSpeaking,mouthFrame} from '../public/tunkay/hud-speaking.mjs'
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

test('soft KO phrases in all six localized assets animate without relying on the louder scream',()=>{
  for(const [key,start] of Object.entries({
    'aria/es/ko.mp3':2.60,'aria/en/ko.mp3':1.64,'aria/ja/ko.mp3':1.25,
    'joziel/es/ko.mp3':2.58,'joziel/en/ko.mp3':2.58,'joziel/ja/ko.mp3':2.49
  })){
    const states=[...mouthEnvelope[key].slice(Math.ceil(start*25))].map(Number)
    assert.ok(states.filter(n=>n>0).length>=14,key)
    assert.ok(states.includes(2),key)
    assert.ok(states.includes(0),key)
  }
})
test('KO holds only the actual audible loser and releases on termination or bounded stall',async()=>{
  let at=0
  const media=[]
  const audio=()=>{const a={
    readyState:4,paused:true,ended:false,muted:false,currentTime:0,volume:1,duration:4.76,
    addEventListener(){},play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}
  };media.push(a);return a}
  const voices=createFighterVoiceV2({clock:()=>at,create:audio})
  const match={fighters:['aria','joziel']},another={fighters:match.fighters}
  assert.equal(voices.knockoutPending(match,0),false)
  assert.equal(voices.play(match,0,'ko'),true)
  assert.equal(voices.knockoutPending(match,1),false)
  assert.equal(voices.knockoutPending(another,0),false)
  await Promise.resolve()
  assert.equal(voices.knockoutPending(match,0),true)
  media[0].muted=true
  assert.equal(voices.knockoutPending(match,0),false)
  media[0].muted=false
  at=6.5
  assert.equal(voices.knockoutPending(match,0),false)
  voices.maintain(match)
  assert.equal(media[0].paused,true)
})
test('real lip overlay presents a face close-up through speech and clears on pause',()=>{
  const old=globalThis.document
  const node=(fighter)=>({
    dataset:{fighter},style:{setProperty(){}},parts:[],hidden:false,insertBefore(){},
    append(x){this.parts.push(x)},setAttribute(){}
  })
  globalThis.document={createElement:()=>node()}
  try{
    const hud=node(),stack=node('aria'),portrait=node()
    stack.querySelector=()=>portrait
    hud.querySelectorAll=()=>[stack]
    const sync=createHudSpeaking(hud),focus=hud.parts[0]
    const key='aria/es/ko.mp3',start=mouthEnvelope[key].indexOf('2',65)/25+.004
    const v={speakingCue:()=> 'ko',playbackPosition:()=>({key,seconds:start})}
    sync({},v,true)
    assert.equal(focus.hidden,false);assert.equal(focus.dataset.mouth,'2')
    assert.equal(focus.parts[0].parts[2].hidden,false)
    sync({},v,true,false)
    assert.equal(focus.hidden,false);assert.equal(focus.dataset.mouth,'0')
    sync({},v,false)
    assert.equal(focus.hidden,true)
  }finally{globalThis.document=old}
})

test('pausing cannot replay the opening exchange or queue the second half of a stopped one',async()=>{
  let starts=0
  const voice=createFighterVoiceV2({create:()=>({paused:true,readyState:4,currentTime:0,
    addEventListener(){},play(){starts++;this.paused=false;return Promise.resolve()},pause(){this.paused=true}})})
  const match={fighters:['joziel','aria'],round:1}
  voice.entry(match)
  await Promise.resolve()
  assert.equal(starts,1)
  voice.stop(match)
  voice.entry(match)
  await Promise.resolve()
  assert.equal(starts,1)
  voice.entry({...match})
  assert.equal(starts,2)
})
test('short re-triggers do not repeat the same recording, and laugh is once per fighter per round',()=>{
  let at=0
  const played=[]
  const voice=createFighterVoiceV2({clock:()=>at,transient:{play(key){played.push(key);return {span:.2,stop(){}}}}})
  const match={fighters:['joziel','aria']}
  assert.equal(voice.play(match,0,'attack'),true)
  at=.48;voice.maintain(match)
  assert.equal(voice.play(match,0,'attack'),false)
  at=.75
  assert.equal(voice.play(match,0,'attack'),true)
  at=1.5;voice.maintain(match)
  assert.equal(voice.play(match,0,'laugh'),true)
  assert.equal(voice.interruptLaugh(match,0),true)
  at=7
  assert.equal(voice.play(match,0,'laugh'),false)
  assert.equal(voice.play({...match},0,'laugh'),true)
  assert.equal(played.length,4)
})
test('an interrupted charge cannot launch a second voice in the same charge action',()=>{
  let time=0
  let count=0
  const voice=createFighterVoiceV2({clock:()=>time,create:()=>({paused:true,readyState:4,currentTime:0,
    addEventListener(){},play(){count++;this.paused=false;return Promise.resolve()},pause(){this.paused=true}})})
  const match={fighters:['joziel','aria']}
  assert.equal(voice.ensureCharge(match,0),true)
  time=.45
  assert.equal(voice.play(match,0,'hurt',{strength:.9,state:'hurt-body'}),true)
  time=2;voice.maintain(match)
  assert.equal(voice.ensureCharge(match,0),false)
  voice.release(match,0)
  assert.equal(voice.ensureCharge(match,0),true)
  assert.equal(count,3)
})

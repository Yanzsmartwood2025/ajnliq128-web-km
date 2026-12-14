import assert from 'node:assert/strict'
import {test} from 'node:test'
import {comboVoiceCue,comboVoiceKey,COMBO_V3_EVENTS,createComboProjectileVoice} from '../public/tunkay/combo-voice-v3.mjs'
import {createFighterVoiceV2,overloadVoiceStage} from '../public/tunkay/fighter-voice-v2.mjs'
const hit=(character,cue,opts={})=>({character,cue,kind:'power-beat',hit:true,damage:8,...opts})
test('only named contact beats; no duplicated ladder finale, laugh, misses or guards',()=>{
 assert.equal(comboVoiceCue(hit('joziel','ladder-shot-3')),null)
 assert.equal(comboVoiceCue(hit('joziel','spiral-laugh')),null)
 assert.equal(comboVoiceCue(hit('joziel','overload-energy-2')),null)
 assert.equal(comboVoiceCue(hit('joziel','overload-energy-1',{blocked:true})),null)
 assert.equal(comboVoiceCue(hit('aria','aria-portal-burst',{index:1,hit:false})),null)
 assert.equal(comboVoiceCue(hit('aria','aria-portal-burst',{index:2})),null)
 assert.equal(comboVoiceCue(hit('aria','aria-braid-aerial',{index:2})),null)
 assert.equal(comboVoiceCue(hit('aria','aria-portal-burst',{index:1})).line,'combo-portal-finish')
 assert.equal(comboVoiceCue(hit('joziel','overload-energy-1')),null)
 assert.equal(comboVoiceCue(hit('joziel','ladder-hook')).state,'melee-uppercut')
})
test('a confirmed combo may vocalize the zero-damage gather, not every portal cast',()=>{
 const e=hit('aria','aria-binary-gather',{variant:'charged',hit:false,damage:0})
 assert.deepEqual(comboVoiceCue(e),{line:'combo-binary-gather'})
 assert.equal(comboVoiceCue({...e,variant:'simple'}),null)
 assert.equal(comboVoiceCue({...e,cue:'aria-portal-cast',kind:'power-cast'}),null)
})
test('each pending file is an exact character and language; no silent substitutions',()=>{
 assert.equal(Object.values(COMBO_V3_EVENTS).flat().length*3,21)
 assert.equal(comboVoiceKey('aria','ja','combo-portal-finish',{}),null)
 const key='aria/ja/combo-portal-finish.mp3'
 assert.equal(comboVoiceKey('aria','ja','combo-portal-finish',{[key]:800}),key)
 assert.equal(comboVoiceKey('aria','ja','combo-portal-finish',{[key]:2600}),null)
 assert.equal(comboVoiceKey('aria','en','combo-portal-finish',{[key]:800}),null)
 assert.equal(comboVoiceKey('joziel','ja','combo-portal-finish',{[key]:800}),null)
})
class Fake extends EventTarget{
 paused=true;duration=.72;currentTime=0
 play(){this.paused=false;return Promise.resolve()}
 pause(){this.paused=true}
}
test('optional voices share the old slot: no extra request when absent, charge protected, KO preempts',async()=>{
 let now=0,media=[]
 const match={fighters:['aria','joziel']}
 const comboCatalog={'joziel/es/combo-spiral-finish.mp3':720}
 const voice=createFighterVoiceV2({language:'es',comboCatalog,clock:()=>now,create(){const a=new Fake;media.push(a);return a}})
 assert.equal(voice.playCombo(match,0,'combo-portal-finish'),false)
 assert.equal(media.length,0)
 assert.equal(voice.ensureCharge(match,1),true)
 assert.equal(voice.playCombo(match,1,'combo-spiral-finish'),false)
 assert.equal(voice.release(match,1),true)
 now=.62;voice.maintain(match)
 assert.equal(media[0].paused,true)
 now=.9
 assert.equal(voice.playCombo(match,1,'combo-spiral-finish'),true)
 assert.match(media[1].src,/combate\/v3\/joziel\/es\/combo-spiral-finish\.mp3$/)
 now=1.05
 assert.equal(voice.play(match,1,'ko'),true)
 assert.equal(media[1].paused,true)
 assert.match(media[2].src,/audio\/joziel-overload\/joziel\/es\/ko\.mp3$/)
 assert.equal(voice.play(match,1,'ko'),false)
 voice.stop(match)
 assert.equal(media[2].paused,true)
})
import {createMatch,tick,canStartPower} from '../public/tunkay/combat.mjs'
test('actual Joziel combo events route each named finish once',()=>{
 for(const [mode,expected] of [['spiral',['combo-spiral-finish']],['overload',[1,2,3,4]]]){
  const match=createMatch(60,'studio',true,1)
  match.fighters=['joziel','aria'];match.livePowers=true;match.jozielPower=mode
  const [p,q]=match.players;p.x=540;q.x=590;p.energy=100
  assert(canStartPower(match,0))
  const spoken=[]
  for(let i=0;i<750;i++){
   if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-1/60);continue}
   tick(match,[{move:0,power:i===0},{move:0}],1/60)
   for(const e of match.powerEvents??[]){const c=comboVoiceCue(e);if(c?.line)spoken.push(c.line);const stage=overloadVoiceStage(e);if(stage)spoken.push(stage)}
  }
  assert.deepEqual(spoken,expected)
 }
})
test('live Aria combo emits one charge line and one final portal; Joziel simple emits one final cry',()=>{
 for(const [character,variant,expected] of [
  ['aria','charged',['combo-binary-gather','combo-portal-finish']],
  ['joziel','simple',['combo-final-cry']]
 ]){
  const match=createMatch(60,'studio',true,1)
  match.fighters=[character,character==='aria'?'joziel':'aria'];match.livePowers=true
  const [p,q]=match.players;p.x=540;q.x=575;p.energy=100
  assert(canStartPower(match,0,variant))
  const spoken=[]
  for(let i=0;i<520;i++){
   if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-1/60);continue}
   tick(match,[{move:0,power:i===0,powerVariant:variant},{move:0}],1/60)
   for(const e of match.powerEvents??[]){const c=comboVoiceCue(e);if(c?.line)spoken.push(c.line)}
  }
  assert.deepEqual(spoken,expected)
 }
})

test('projectile voice is claimed once at spawn, not per frame or on a missed pose',()=>{
 const f=createComboProjectileVoice(), a={owner:0,binary:true}, j={owner:1,blueFire:true}
 assert.deepEqual(f([a,j,a,j,{owner:1,drop:true},{owner:1}],['aria','joziel']),[{i:0,cue:'shot'},{i:1,line:'combo-blue-shot'}])
 assert.deepEqual(f([a,j],['aria','joziel']),[])
})
test('Inferno speaks at the first rain hit and leaves more hits after the phrase',()=>{
 const match=createMatch(60,'studio',true,1)
 match.fighters=['joziel','aria'];match.livePowers=true
 const [p,q]=match.players;p.x=540;q.x=575;p.energy=100
 const lines=[]
 let heard=false,remaining=0
 for(let i=0;i<520;i++){
  if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-1/60);continue}
  tick(match,[{move:0,power:i===0,powerVariant:'charged'},{move:0}],1/60)
  for(const e of match.powerEvents??[]){
   if(heard&&e.hit)remaining++
   const c=comboVoiceCue(e)
   if(c?.line){lines.push(c.line);heard=true}
  }
 }
 assert.deepEqual(lines,['combo-blue-inferno'])
 assert(remaining>=2)
})

test('overload uses two increasingly strong Joziel efforts and holds the third until expulsion',()=>{
 let now=0;const plays=[],release=[]
 const slot=createFighterVoiceV2({clock:()=>now,transient:{play(key,amp,pan,{sustain}){plays.push({key,amp,sustain});return {span:sustain?Infinity:amp<.7?.26:.405,stop(){},release(){release.push(now)}}}}})
 const match={fighters:['joziel','aria']}
 assert.equal(slot.playOverload(match,1,1),false)
 assert.equal(slot.playOverload(match,0,1),true)
 now=.43;slot.maintain(match)
 assert.equal(slot.playOverload(match,0,2),true)
 now=.98;slot.maintain(match)
 assert.equal(slot.playOverload(match,0,3),true)
 now=2.7;slot.maintain(match)
 assert.equal(slot.speakingCue(match,0),'charge')
 assert.equal(slot.playOverload(match,0,4),true)
 assert.equal(slot.playOverload(match,0,4),false)
 now=2.85;slot.maintain(match)
 assert.equal(slot.speakingCue(match,0),'charge')
 now=3.3;slot.maintain(match)
 assert.equal(slot.speakingCue(match,0),null)
 assert.deepEqual(plays.map(x=>x.key.split('/').at(-1)),['effort-light.mp3','effort-heavy.mp3','charge.mp3'])
 assert(plays[0].amp<plays[1].amp&&plays[1].amp<plays[2].amp)
 assert.deepEqual(release,[2.7])
 assert.equal(overloadVoiceStage(hit('joziel','overload-energy-1',{presentation:'joziel-overload',contact:{kind:'block'}})),0)
})

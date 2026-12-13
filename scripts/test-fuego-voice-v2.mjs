import {test} from 'node:test'
import assert from 'node:assert/strict'
import {VOICE_V2_CATALOG} from '../public/tunkay/fighter-voice-catalog-v2.mjs'
import {createFighterVoiceV2,resolveVoiceV2Language,voiceV2Key,voiceV2Event,voiceV2Language,voiceReactionSlice,chargeReleaseLevel,FIGHTER_VOICE_V2_BASE} from '../public/tunkay/fighter-voice-v2.mjs'
import {createMatch} from '../public/tunkay/combat.mjs'
import {emitSignatureVoice} from '../public/tunkay/signature-routing.mjs'
class AudioFake extends EventTarget{
  paused=true;currentTime=0;duration=2.8
  play(){this.paused=false;return Promise.resolve()}
  pause(){this.paused=true}
  end(){this.dispatchEvent(new Event('ended'))}
}
const tick=()=>new Promise(resolve=>setImmediate(resolve))
function fixture(language='es',fighters=['aria','joziel']){
  let now=0
  const media=[],seen=[]
  const match=createMatch()
  match.fighters=fighters
  match.onFighterVocal=(...args)=>seen.push(args)
  const voices=createFighterVoiceV2({language,clock:()=>now,create(){const p=new AudioFake();media.push(p);return p}})
  return {match,voices,media,seen,set(time){now=time}}
}
test('catalogue: 88 keys across all three languages, no placeholder; preserve unsupported fighters',()=>{
  assert.equal(Object.keys(VOICE_V2_CATALOG).length,88)
  assert.equal(Object.keys(VOICE_V2_CATALOG).filter(x=>x.startsWith('aria/')).length,45)
  assert.equal(Object.keys(VOICE_V2_CATALOG).filter(x=>x.startsWith('joziel/')).length,43)
  assert.equal(voiceV2Language('ja-JP'),'ja')
  for(const id of ['aria','joziel'])for(const lng of ['es','en','ja'])
    for(const ev of ['intro','air-recover','ko','trouble','victory','charge'])
      assert.ok(voiceV2Key(id,lng,ev),[id,lng,ev].join('/'))
  const {match,voices}=fixture('ja',['lore','nayla'])
  assert.equal(voices.play(match,0,'ko'),undefined)
  assert.equal(voices.play(match,1,'attack'),undefined)
})
test('round-one Japanese VS lines do not overlap; next round does not repeat',async()=>{
  const {match,voices,media,seen,set}=fixture('ja')
  voices.entry(match)
  assert.equal(media.length,1)
  assert.ok(voices.tail(match,'entry')>0)
  await tick()
  assert.match(media[0].src,/aria\/ja\/vs-joziel-a\.mp3$/)
  set(3);media[0].end();await tick()
  assert.match(media[1].src,/joziel\/ja\/vs-aria-a\.mp3$/)
  assert.equal(media[0].paused,true)
  media[1].end();await tick()
  assert.equal(seen.length,2)
  assert.equal(voices.tail(match,'entry'),0)
  match.round=2
  voices.entry(match)
  assert.equal(media.length,2)
})
test('both fighters sustain the charge and keep the same playing clip on release',async()=>{
  for(const i of [0,1]){
    const {match,voices,media,set}=fixture('en')
    assert.equal(voices.play(match,i,'charge'),true)
    await tick()
    const a=media[0]
    assert.equal(a.loop,true)
    assert.match(a.src,/\/und\/charge\.mp3$/)
    set(7);a.currentTime=2.80;voices.maintain(match)
    assert.equal(a.paused,false);assert.ok(a.currentTime>0&&a.currentTime<.26)
    assert.equal(voices.release(match,i),true)
    set(7.11);voices.maintain(match);assert.equal(a.volume,.77)
    set(7.34);voices.maintain(match);assert.ok(a.volume>0&&a.volume<.77)
    set(7.54);voices.maintain(match);assert.equal(a.paused,true)
    assert.equal(media.length,1)
  }
  assert.equal(chargeReleaseLevel(.0),1)
  assert.equal(chargeReleaseLevel(.53),0)
})
test('combat routes KO once and gives it priority over ordinary reaction audio',async()=>{
  const {match,voices,media,seen,set}=fixture('en')
  const proxy={state:'running'}
  match.spanishCombatVoice=(i,c,o)=>voices.play(match,i,c,o)
  assert.equal(emitSignatureVoice(proxy,{},match,1,'hurt',{strength:.8}),true)
  await tick()
  set(.2)
  assert.equal(emitSignatureVoice(proxy,{},match,1,'ko',{strength:1}),true)
  assert.equal(emitSignatureVoice(proxy,{},match,1,'ko',{strength:1}),false)
  assert.equal(media[0].paused,true)
  assert.match(media[1].src,/joziel\/en\/ko\.mp3$/)
  assert.ok(voices.tail(match,'ko')>0)
  await tick()
  assert.equal(seen.filter(x=>x[3]==='ko').length,1)
})
test('localization and character-owned power/reaction keys',()=>{
  assert.equal(voiceV2Event('joziel','attack',{state:'melee-uppercut'}),'uppercut')
  assert.equal(voiceV2Event('aria','hurt',{state:'air-hit'}),'pain-launch')
  assert.equal(voiceV2Key('aria','en',voiceV2Event('aria','shot')),'aria/en/vortex.mp3')
  assert.equal(voiceV2Key('joziel','es',voiceV2Event('joziel','ladder')),'joziel/es/ladder-finish.mp3')
  assert.equal(voiceV2Key('joziel','ja',voiceV2Event('joziel','laugh')),'joziel/und/laugh.mp3')
  assert.equal(voiceV2Key('joziel','en','vs-aria-c'),'joziel/en/vs-aria-c.mp3')
  assert.equal(voiceV2Key('aria','en','laugh'),null)
})
test('cancelling the match stops the queue instead of playing a stale opponent line',async()=>{
  const {match,voices,media}=fixture()
  voices.entry(match);voices.stop(match);await tick()
  assert.equal(media.length,1)
  assert.equal(media[0].paused,true)
})
test('menu preference: Spanish fallback, phone preference, and explicit supported links',()=>{
  assert.equal(resolveVoiceV2Language(null,null),'es')
  assert.equal(resolveVoiceV2Language(null,'ja'),'ja')
  assert.equal(resolveVoiceV2Language('en-US','ja'),'en')
  assert.equal(resolveVoiceV2Language('fr','ja'),'ja')
})
test('changing the menu language selects the next fight voices without replacing the audio engine',async()=>{
  const {match,voices,media,set}=fixture()
  for(const [i,lang] of ['es','en','ja'].entries()){
    set(i*4)
    voices.setLanguage(lang)
    assert.equal(voices.play(match,0,'recovery'),true)
    assert.match(new URL(media[i].src).pathname,new RegExp('/aria/'+lang+'/air-recover\\.mp3$'))
    await tick()
    media[i].end()
  }
})

test('warm hurt cues use isolated measured windows; short repeats gate and stronger reactions can cut through',async()=>{
 let now=0,stops=0
 const calls=[]
 const match=createMatch();match.fighters=['aria','joziel']
 const v=createFighterVoiceV2({clock:()=>now,create:()=>new AudioFake(),transient:{play(key){
   const slice=voiceReactionSlice(key);calls.push([key,...slice]);return {span:slice[1],stop(){stops++}} 
 }}})
 assert(v.play(match,1,'hurt',{strength:.4}))
 assert.deepEqual(calls[0],['joziel/und/pain-light.mp3',.378,.275])
 now=.08;assert.equal(v.play(match,1,'hurt',{strength:.5}),false)
 now=.21;assert(v.play(match,1,'hurt',{strength:.85}))
 assert.match(calls[1][0],/pain-heavy/)
 now=.27;assert.equal(v.play(match,1,'hurt',{strength:.9}),false)
 assert.equal(stops,1)
 assert(v.play(match,1,'ko'))
 assert.equal(stops,2)
 assert.equal(calls.length,2) // KO uses the full approved clip, never a chopped transient.
})
test('held charge retries a blocked start and neither creates a second loop nor restarts the release',async()=>{
 const {match,voices,media,set}=fixture('es')
 assert(voices.play(match,0,'recovery'));await tick()
 assert.equal(voices.ensureCharge(match,0),false)
 set(.95);media[0].end()
 assert.equal(voices.ensureCharge(match,0),true)
 assert.equal(voices.ensureCharge(match,0),true)
 assert.equal(media.length,2)
 assert.equal(voices.release(match,0),true)
 assert.equal(voices.release(match,0),false)
})

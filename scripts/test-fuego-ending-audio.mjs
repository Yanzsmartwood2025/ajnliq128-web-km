import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {notePowerLaugh,takePowerLaugh} from '../public/tunkay/fight-ending-audio.mjs'
import {createMatch,tick,canStartPower} from '../public/tunkay/combat.mjs'
import {voiceReactionSlice,voiceV2Key} from '../public/tunkay/fighter-voice-v2.mjs'
import {roundAnnouncement,FIGHT_ANNOUNCEMENT} from '../public/tunkay/round-announcer.mjs'
for(const [mode,finisher] of [['spiral','spiral-air-finish'],['overload','overload-expel']]){
 test(mode+' gives one laugh in the visible laugh pose after a real hit',()=>{
  const match=createMatch(60,'studio',true,1)
  match.fighters=['joziel','aria'];match.livePowers=true;match.jozielPower=mode
  const [p,q]=match.players;p.x=540;q.x=590;p.energy=100
  assert(canStartPower(match,0))
  let starts=0, hitAt=null, laughAt=null, ended=false
  for(let i=0;i<1000&&!ended;i++){
   if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-1/60);continue}
   tick(match,[{move:0,power:i===0},{move:0}],1/60)
   const s=match.powerSequence
   for(const beat of match.powerEvents??[]){
    notePowerLaugh(s,beat)
    if(beat.cue===finisher&&beat.hit)hitAt=s?.time
    if(beat.kind==='power-end')ended=true
   }
   if(takePowerLaugh(s,p)){
    starts++;laughAt=s.time;assert.equal(p.state,'spiral-laugh')
   }
  }
  assert(ended&&hitAt!==null)
  assert.equal(starts,1)
  assert(laughAt>hitAt)
 })
}
test('no laugh on a miss, wrong pose, or wrong character; one trimmed chuckle',()=>{
 const s={character:'joziel',fighter:0}, a={state:'spiral-laugh'}
 const e={character:'joziel',fighter:0,kind:'power-beat',cue:'overload-expel',hit:false}
 notePowerLaugh(s,e)
 assert.equal(takePowerLaugh(s,a),false)
 notePowerLaugh(s,{...e,character:'aria',hit:true})
 assert.equal(takePowerLaugh(s,a),false)
 notePowerLaugh(s,{...e,hit:true})
 assert.equal(takePowerLaugh(s,{state:'ready'}),false)
 assert.equal(takePowerLaugh(s,a),true)
 assert.equal(takePowerLaugh(s,a),false)
 const key=voiceV2Key('joziel','es','laugh')
 assert.deepEqual(voiceReactionSlice(key),[3.91,.64])
})
test('only the approved Cartesia Fight cue is queued; there is no second result voice',()=>{
 const src=readFileSync(new URL('../public/tunkay/main.mjs',import.meta.url),'utf8')
 assert.match(src,/cues=Object\.fromEntries\(\[FIGHT_ANNOUNCEMENT\.file\]/)
 assert.doesNotMatch(src,/announceResult|roundEndingAudio|announcerAudioPath\(['"](?:ko|time)['"]\)/)
 assert.equal(FIGHT_ANNOUNCEMENT.file,'fight')
 assert.equal(roundAnnouncement(1).file,'round-one')
 for(const id of ['aria','joziel'])assert(voiceV2Key(id,'es','victory'))
})

import {interruptPowerLaughOnHits} from '../public/tunkay/fight-ending-audio.mjs'
import {createFighterVoiceV2} from '../public/tunkay/fighter-voice-v2.mjs'

test('live attacks interrupt only the struck Joziel, not guard, miss, or audio-only contacts',()=>{
 const match=createMatch(60,'studio',false,1)
 match.fighters=['joziel','aria'];match.livePowers=true
 const [p,q]=match.players
 const events=[]
 let time=0
 const voice=createFighterVoiceV2({clock:()=>time,transient:{play:(key)=>{
  events.push(key)
  return {span:10,stop(){events.push('stop:'+key)}}
 }}})
 assert.equal(voice.play(match,0,'laugh'),true)
 const laugh='joziel/und/laugh.mp3'
 assert.equal(voice.speakingCue(match,0),'laugh')
 const step=(attack,guard,x)=>{
  p.x=540;q.x=x;p.facing=1;q.facing=-1
  for(let i=0;i<38;i++){
   if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-1/120);continue}
   const hp=p.hp
   tick(match,[{move:guard?-1:0},{move:0,attack:i===0&&attack}],1/120);time+=1/120
   interruptPowerLaughOnHits(match,voice)
   if(match.impactAudioEvents.length)return {event:match.impactAudioEvents[0],hp}
  }
  return null
 }
 assert.equal(step(true,false,950),null)
 assert.equal(voice.speakingCue(match,0),'laugh')
 for(let i=0;i<100;i++)tick(match,[{move:0},{move:0}],1/120)
 const guard=step(true,true,580)
 assert(guard?.event.blocked)
 assert.equal(voice.speakingCue(match,0),'laugh')
 match.impactAudioEvents=[{target:0,audioOnly:true,contact:{kind:'hit'}}]
 interruptPowerLaughOnHits(match,voice)
 assert.equal(voice.speakingCue(match,0),'laugh')
 for(let i=0;i<100;i++)tick(match,[{move:0},{move:0}],1/120)
 match.hitStop=0
 const hit=step(true,false,580)
 assert(!hit?.event.blocked&&p.hp<hit?.hp)
 assert.equal(voice.speakingCue(match,0),null)
 assert.deepEqual(events,[laugh,'stop:'+laugh])
 assert.equal(voice.play(match,0,'hurt'),true)
})

test('same-tick real contact disarms pending laugh and leaves sustained charge and KO slots alone',()=>{
 const match={fighters:['joziel','aria']}, s={character:'joziel',fighter:0}
 const actor={state:'spiral-laugh'}
 const create=()=>({paused:true,addEventListener(){},play(){this.paused=false},pause(){this.paused=true}})
 const voice=createFighterVoiceV2({create})
 assert(voice.play(match,0,'charge'))
 match.impactAudioEvents=[{target:0,contact:{kind:'hit'},damage:4}]
 const struck=interruptPowerLaughOnHits(match,voice)
 assert.equal(voice.speakingCue(match,0),'charge')
 notePowerLaugh(s,{character:'joziel',fighter:0,kind:'power-beat',cue:'overload-expel',hit:true})
 assert.equal(takePowerLaugh(s,actor,struck),false)
 assert.equal(takePowerLaugh(s,actor),false)
 assert(voice.play(match,0,'ko'))
 interruptPowerLaughOnHits(match,voice)
 assert.equal(voice.speakingCue(match,0),'ko')
})

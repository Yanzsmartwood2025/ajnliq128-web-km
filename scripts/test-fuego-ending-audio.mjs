import test from 'node:test'
import assert from 'node:assert/strict'
import {roundEndingAudio,notePowerLaugh,takePowerLaugh} from '../public/tunkay/fight-ending-audio.mjs'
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
test('old result speech is absent from the final; original starts and mid-round cues are unchanged',()=>{
 assert.deepEqual(roundEndingAudio(true,'ko'),[])
 assert.deepEqual(roundEndingAudio(true,'time'),[])
 assert.deepEqual(roundEndingAudio(false,'ko'),['ko'])
 assert.deepEqual(roundEndingAudio(false,'time'),['time'])
 assert.equal(FIGHT_ANNOUNCEMENT.file,'fight')
 assert.equal(roundAnnouncement(1).file,'round-one')
 for(const id of ['aria','joziel'])assert(voiceV2Key(id,'es','victory'))
})

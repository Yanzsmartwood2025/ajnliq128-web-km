import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createContactVoice,contactVoicePriority} from '../public/tunkay/contact-voice.mjs'
const hit=(delta={})=>({target:0,source:1,damage:2,hit:true,contact:{kind:'hit',move:'jab'},...delta})
const flush=()=>new Promise(r=>setImmediate(r))
test('each hit runs a separately timed cry, even when the same fighter reels before the previous one ended',async()=>{
 const calls=[],requests=[],tracks=[],stops=[]
 const ctx={state:'running',currentTime:1,decodeAudioData:async file=>({duration:.8,file}),createBufferSource(){
   return {connect(){return this},disconnect(){},start(...a){tracks.push([this.buffer.file,...a])},stop(at){stops.push(at)}}},
  createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}},connect(){return this},disconnect(){}}}}
 const voice=createContactVoice({fetcher:async url=>{requests.push(url);return {ok:true,arrayBuffer:async()=>url}},onCue:(...a)=>calls.push(a)})
 voice.connect(ctx,{})
 await flush()
 for(const [i,id] of ['joziel','aria','nayla','lore','beat','black'].entries()){
   const h=hit()
   assert.equal(voice.play(h,i,id),true)
   assert.equal(voice.play(h,i,id),false)
   ctx.currentTime+=.085
   assert.equal(voice.play(hit({damage:6,contact:{kind:'hit',move:'uppercut'}}),i,id),true)
   assert.equal(voice.play(hit({contact:{kind:'block'},damage:0}),i,id),false)
   assert.equal(voice.play(hit({contact:null,hit:false}),i,id),false)
 }
 assert.equal(tracks.length,12)
 assert.equal(calls.length,12)
 for(const [i,id] of ['joziel','aria','nayla','lore','beat','black'].entries()){
  assert(tracks[i*2][0].includes(id));assert(tracks[i*2+1][0].includes(id))
  assert(tracks[i*2][3]<.21&&tracks[i*2+1][3]<=.28)
 }
 assert.equal(stops.length,6)
 assert(requests.every(x=>x.startsWith('file:')))
 voice.reset()
 assert.equal(stops.length,12)
})
test('low-HP overload still reacts to resolved contact, not phantom power events',()=>{
 assert.equal(contactVoicePriority(hit({damage:0,audioOnly:true})),null)
 assert.equal(contactVoicePriority(hit({damage:0,audioOnly:true,confirmedOverloadContact:true,cue:'overload-energy-3',contact:{kind:'hit',limb:'energy'}})),'air')
 assert.equal(contactVoicePriority(hit({blocked:true,confirmedOverloadContact:true})) ,null)
})

import {createMatch,tick,isFightFinished,nextRound,canStartPower} from '../public/tunkay/combat.mjs'
import {createOpponent} from '../public/tunkay/opponent.mjs'
import {emitCombatImpactSounds} from '../public/tunkay/signature-routing.mjs'
import {primeModernSounds} from '../public/tunkay/modern-sound.mjs?v=voice-catalog-12'
for(const pair of [['joziel','aria'],['lore','nayla']]){
 test(pair.join(' vs ')+' plays every resolved non-KO contact through a full CPU match',async()=>{
   let seed=9821, starts=0, missing=0
   const dt=1/60,random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),bots=[createOpponent(random),createOpponent(random)]
   const node=()=>({connect(x){return x},disconnect(){}})
   const g={setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}}
   const ctx={state:'running',currentTime:1,sampleRate:12000,decodeAudioData:async file=>({duration:4,file}),
     createBuffer(_c,n){return {getChannelData:()=>new Float32Array(n)}},
     createBufferSource(){return {...node(),playbackRate:{value:1},start(){},stop(){}}},
     createGain(){return {...node(),gain:{value:0,...g}}},createStereoPanner(){return {...node(),pan:{value:0}}},
     createBiquadFilter(){return {...node(),frequency:{value:0}}}}
   const fetcher=async url=>({ok:true,arrayBuffer:async()=>url,json:async()=>({})}),bus=node()
   await primeModernSounds(ctx,{fetcher,base:'https://game.test/'})
   const started=new Map()
   const voice=createContactVoice({fetcher,onCue:id=>started.set(id,(started.get(id)??0)+1)})
   voice.connect(ctx,bus);await flush()
   let m=createMatch(60,'bridge',true,3,true)
   m.fighters=pair;m.jozielPower='overload';m.livePowers=true
   const hook=()=>{m.emitContactHurt=(event,i,id,opts)=>{if(!voice.play(event,i,id,opts))missing++;return true}}
   hook()
   for(let f=0;f<24000&&!isFightFinished(m);f++){
     ctx.currentTime+=dt
     if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
     const cmds=bots.map((bot,i)=>bot(m.players[1-i],m.players[i],dt,m.shots,i,pair[i],m.flatArena,m.time,pair[1-i],canStartPower(m,i),true))
     tick(m,cmds,dt)
     const active=m.impactAudioEvents.filter(e=>!e.knockout&&contactVoicePriority(e)!==null)
     starts+=active.length
     emitCombatImpactSounds(ctx,bus,m)
     if(m.roundReady&&!isFightFinished(m)){m=nextRound(m);hook()}
   }
   assert(isFightFinished(m),'the real CPU engine reached the end of the match')
   assert.equal(missing,0)
   assert.equal([...started.values()].reduce((a,b)=>a+b,0),starts)
   assert(pair.every(id=>started.get(id)>3))
   console.log(pair.join(' vs '),Object.fromEntries(started), 'non-KO confirmed reactions',starts)
 })
}

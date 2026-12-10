import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MODERN_SOUND_IDS,primeModernSounds,modernSoundReady,playModernSound} from '../../public/tunkay/modern-sound.mjs?v=voice-catalog-12'
import {clearSignatureVoices,emitSignatureContact,emitSignatureFloor,emitSignatureHurt,emitSignatureVoice,modernContactSample} from '../../public/tunkay/signature-routing.mjs'
const root='https://sample.test/audio/'
const MK=(files,manifest={})=>{
  const played=[],requested=[]
  const node=()=>({connect(x){return x},disconnect(){}})
  const ctx={state:'running',currentTime:1,sampleRate:48000,
    async decodeAudioData(v){if(v==='bad')throw Error('bad');return {duration:typeof v==='object'?v.duration:.19,file:typeof v==='object'?v.filename:v}},
    createBuffer(){throw Error('synth should not be used')},
    createBufferSource(){return {...node(),playbackRate:{value:1},start(){played.push(this.buffer.file)}}},
    createGain(){return {...node(),gain:{value:1}}},createStereoPanner(){return {...node(),pan:{value:0}}}
  }
  const fetcher=async url=>{
    const file=url.slice(root.length);requested.push(file)
    if(file==='samples.json')return {ok:true,async json(){return manifest}}
    if(!(file in files))return {ok:false}
    return {ok:true,async arrayBuffer(){return files[file]}}
  }
  return {ctx,played,requested,fetcher}
}
const actors={fighters:['nayla','aria'],players:[]}
const hit={target:1,source:0,contact:{kind:'hit',x:610,move:'uppercut'}}
test('loads a local bank once, supports wav fallback and optional alternates',async()=>{
 const x=MK({'hit-heavy.mp3':'heavy','hurt-aria.mp3':'aria-1','hurt-aria-2.wav':'aria-2'},{'hurt-aria':2})
 const p=primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root})
 assert.equal(primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root}),p)
 assert.deepEqual(new Set(await p),new Set(['hit-heavy','hurt-aria']))
 assert.equal(x.requested.filter(a=>a==='samples.json').length,1)
 assert.equal(modernSoundReady(x.ctx,'hurt-nayla'),false)
 assert.equal(playModernSound(x.ctx,{},'hurt-aria'),true)
 assert.equal(playModernSound(x.ctx,{},'hurt-aria'),true)
 assert.equal(playModernSound(x.ctx,{},'hurt-aria'),true)
 assert.deepEqual(x.played,['aria-1','aria-2','aria-1'])
 assert.equal(MODERN_SOUND_IDS.filter(a=>a.startsWith('hurt-')).length,9)
})
test('recorded foley wins, hurt voice belongs only to the recipient, repeat does not replay',async()=>{
 const x=MK({'hit-heavy.mp3':'heavy','hurt-aria.mp3':'aria','hurt-nayla.mp3':'nayla'})
 await primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root})
 assert.equal(emitSignatureContact(x.ctx,{},actors,hit),true)
 assert.equal(emitSignatureContact(x.ctx,{},actors,hit),true)
 assert.deepEqual(x.played,['heavy','aria'])
 assert.equal(emitSignatureHurt(x.ctx,{},actors,1),false)
 x.ctx.currentTime+=.21
 assert.equal(emitSignatureHurt(x.ctx,{},actors,1),false)
 x.ctx.currentTime+=1.05
 assert.equal(emitSignatureHurt(x.ctx,{},actors,1),true)
 assert.deepEqual(x.played,['heavy','aria','aria'])
})
test('stick hits, floor ticks and launches stay separate',async()=>{
 const x=MK({'stick-hit.mp3':'wood-impact','stick-floor.mp3':'wood-floor','hurt-aria.mp3':'aria','fall.mp3':'fall','landing.mp3':'land'})
 await primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root})
 assert.equal(modernContactSample({cue:'baqueta-burst',contact:null}),null)
 assert.equal(emitSignatureContact(x.ctx,{},actors,{cue:'baqueta-burst',contact:null}),false)
 const block={...hit,baqueta:true,contact:{kind:'block',x:610}}
 assert.equal(emitSignatureContact(x.ctx,{},actors,block),true)
 const e={kind:'baqueta-floor',x:500}
 const landing={players:[{y:380,state:'landing',x:600}],fighters:['black'],baquetaEvents:[e]}
 assert.equal(emitSignatureFloor(x.ctx,{},landing,[{y:378,state:'jump'}],380),2)
 assert.equal(emitSignatureFloor(x.ctx,{},landing,[{y:380,state:'landing'}],380),0)
 assert.deepEqual(x.played,['wood-impact','land','wood-floor'])
})
test('a missing hurt file is truly silent, not synthesized',async()=>{
 const x=MK({'hit-heavy.mp3':'heavy'})
 await primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root})
 assert.equal(emitSignatureContact(x.ctx,{},actors,hit),true)
 assert.deepEqual(x.played,['heavy'])
 assert.equal(emitSignatureHurt(x.ctx,{},actors,1),false)
})
test('louder pain cries belong to Aria, Lore and Nayla on hard hits only',async()=>{
 const {hurtSample}=await import('../../public/tunkay/signature-routing.mjs')
 for(const who of ['aria','lore','nayla']){
   assert.equal(hurtSample(who,.45),'hurt-'+who)
   assert.equal(hurtSample(who,.89),'hurt-'+who+'-strong')
 }
 assert.equal(hurtSample('joziel',.9),'hurt-joziel')
})
test('Lore keeps the approved short clip and new strong separately from unchanged foley, without stacked cries',async()=>{
 const x=MK({'hit-light.mp3':'same-foley','hit-heavy.mp3':'same-heavy-foley','hurt-lore.mp3':'approved-short-voice','hurt-lore-strong.mp3':'new-strong-voice'})
 await primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root})
 const calls=[],match={fighters:['nayla','lore'],players:[],onHurtVocal:(...args)=>calls.push(args)}
 const contact={kind:'hit',x:613}
 assert.equal(emitSignatureContact(x.ctx,{},match,{source:0,target:1,strength:.4,move:'jab',contact}),true)
 x.ctx.currentTime+=.3
 assert.equal(emitSignatureHurt(x.ctx,{},match,1,{strength:.72}),false)
 x.ctx.currentTime+=.41
 assert.equal(emitSignatureContact(x.ctx,{},match,{source:0,target:1,strength:.8,move:'heavy-kick',contact}),true)
 assert.deepEqual(x.played,['same-foley','approved-short-voice','same-heavy-foley','new-strong-voice'])
 assert.deepEqual(calls,[['lore',1,'hurt-lore'],['lore',1,'hurt-lore-strong']])
})


test('same sound cannot repeat through a combo or borrow an unrelated voice',async()=>{
 const x=MK({'hurt-lore.mp3':'lore-short','hurt-lore-strong.mp3':'lore-strong','hurt-nayla.mp3':'nayla-short','hurt-joziel.mp3':'joziel-short'})
 await primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root})
 const match={fighters:['lore','nayla']}
 assert.equal(emitSignatureHurt(x.ctx,{},match,0,{strength:.42}),true)
 x.ctx.currentTime+=.71
 assert.equal(emitSignatureHurt(x.ctx,{},match,0,{strength:.42}),false)
 assert.equal(emitSignatureHurt(x.ctx,{},match,0,{strength:.89}),true)
 x.ctx.currentTime+=.71
 assert.equal(emitSignatureHurt(x.ctx,{},match,0,{strength:.89}),false)
 assert.equal(emitSignatureHurt(x.ctx,{},match,1,{strength:.89}),true)
 x.ctx.currentTime+=.78
 assert.equal(emitSignatureHurt(x.ctx,{},match,0,{strength:.42}),true)
 assert.deepEqual(x.played,['lore-short','lore-strong','nayla-short','lore-short'])
})
test('each rapid contact sounds; a strong reaction takes over the short voice without replaying it',async()=>{
 const x=MK({'hit-light.mp3':'light','hit-heavy.mp3':'heavy','hurt-lore.mp3':'lore-short','hurt-lore-strong.mp3':'lore-strong'})
 const stops=[],setup=x.ctx.createBufferSource.bind(x.ctx)
 x.ctx.createBufferSource=()=>{const n=setup();n.stop=()=>stops.push(n.buffer.file);return n}
 await primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root})
 const heard=[],m={fighters:['nayla','lore'],onImpactSound:x=>heard.push(x.mode)}
 const a={source:0,target:1,strength:.42,move:'jab',contact:{kind:'hit',zone:'body'}}
 const b={...a,strength:.83,move:'heavy-kick',contact:{kind:'hit',zone:'face'}}
 const c={...a}
 for(const e of [a,b,c]){assert.equal(emitSignatureContact(x.ctx,{},m,e),true);x.ctx.currentTime+=.12}
 assert.equal(emitSignatureContact(x.ctx,{},m,c),true)
 assert.deepEqual(heard,['hit-light','hit-heavy','hit-light'])
 assert.deepEqual(x.played,['light','lore-short','heavy','lore-strong','light'])
 assert.deepEqual(stops,['lore-short'])
})

test('catalog rotates available Lore takes and selects medium, fall and KO without cross-fighter borrowing',async()=>{
 const ids=['hurt-lore-light-2','hurt-lore-light-3','hurt-lore-medium','voice-lore-fall','voice-lore-ko','voice-lore-attack-1','voice-lore-attack-2','voice-nayla-ko']
 const files=Object.fromEntries(ids.map(id=>[id+'.mp3',id]))
 Object.assign(files,{'hurt-lore.mp3':'legacy-short','hurt-lore-strong.mp3':'legacy-strong','fall.mp3':'floor'})
 const x=MK(files,{voices:ids})
 await primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root})
 const m={fighters:['lore','aria'],players:[{x:610,y:380,hp:12,state:'back-down',downed:true}]}
 const play=(cue,strength=.5)=>{
  const played=emitSignatureVoice(x.ctx,{},m,0,cue,{strength})
  x.ctx.currentTime+=.80
  return played
 }
 assert.equal(play('hurt'),true)
 assert.equal(play('hurt'),true)
 assert.equal(play('hurt'),true)
 assert.equal(play('hurt',.62),true)
 assert.equal(play('hurt',.83),true)
 assert.equal(play('attack'),true)
 assert.equal(play('attack'),true)
 assert.equal(emitSignatureFloor(x.ctx,{},m,[{y:360,state:'back-air',downed:true}],380),1)
 x.ctx.currentTime+=.80
 assert.equal(play('ko',1),true)
 assert.equal(emitSignatureVoice(x.ctx,{},m,1,'ko',{strength:1}),false)
 assert.deepEqual(x.played,['legacy-short','hurt-lore-light-2','hurt-lore-light-3','hurt-lore-medium','legacy-strong','voice-lore-attack-1','voice-lore-attack-2','floor','voice-lore-fall','voice-lore-ko'])
})
test('duration prevents vocal overlap and KO can fade the lower priority clip',async()=>{
 const ids=['voice-lore-attack-1','voice-lore-ko']
 const x=MK({'voice-lore-attack-1.mp3':{duration:2,filename:'effort'},'voice-lore-ko.mp3':'ko'}, {voices:ids})
 const stops=[],setup=x.ctx.createBufferSource.bind(x.ctx)
 x.ctx.createBufferSource=()=>{const n=setup();n.stop=()=>stops.push(n.buffer.file);return n}
 await primeModernSounds(x.ctx,{fetcher:x.fetcher,base:root})
 const m={fighters:['lore']}
 assert.equal(emitSignatureVoice(x.ctx,{},m,0,'attack',{strength:.5}),true)
 x.ctx.currentTime+=1.5
 assert.equal(emitSignatureVoice(x.ctx,{},m,0,'attack',{strength:.5}),false)
 assert.equal(emitSignatureVoice(x.ctx,{},m,0,'ko',{strength:1,allowEscalation:true}),true)
 assert.deepEqual(x.played,['effort','ko'])
 assert.deepEqual(stops,['effort'])
 clearSignatureVoices(m)
 assert.deepEqual(stops,['effort','ko'])
})

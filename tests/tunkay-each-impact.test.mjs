import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,deckOffset,FLOOR} from '../public/tunkay/combat.mjs'
import {emitCombatImpactSounds} from '../public/tunkay/signature-routing.mjs'
import {primeModernSounds} from '../public/tunkay/modern-sound.mjs?v=voice-catalog-12'

const dt=1/60, PROJECTILE_HEIGHT=73
const idle={move:0}
const node=()=>({connect(x){return x},disconnect(){}})
async function fixture(attacker,defender='aria',side=1,distance=55,modern=true){
  const m=createMatch(99,'studio',false,3)
  m.fighters=[attacker,defender]
  const [a,b]=m.players
  a.x=600;b.x=600+distance*side
  a.facing=side;b.facing=-side
  a.energy=100
  const played=[],events=[],heard=[],voices=[],samples=[]
  const ctx={state:'running',currentTime:1,sampleRate:24000,
    async decodeAudioData(v){return {duration:.16,file:v}},
    createBuffer(channels,samples){return {getChannelData:()=>new Float32Array(samples)}},
    createBufferSource(){return {...node(),playbackRate:{value:1},start(at){samples.push({id:this.buffer.file??'body/guard-fallback',at})}}},
    createBiquadFilter(){return {...node(),frequency:{},Q:{}}},
    createGain(){return {...node(),gain:{value:1}}},createStereoPanner(){return {...node(),pan:{value:0}}}
  }
  const bus=node()
  const fetcher=async url=>{
    const id=new URL(url).pathname.split('/').pop().split('.')[0]
    if(id==='samples')return {ok:true,async json(){return {}}}
    return {ok:modern,async arrayBuffer(){return id}}
  }
  await primeModernSounds(ctx,{fetcher,base:'https://audio.test/'})
  m.onImpactSound=e=>played.push(e)
  m.onHurtVocal=(fighter,index,id)=>voices.push({fighter,index,id})
  function pulse(c0={},c1={}){
    ctx.currentTime+=dt
    if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);return}
    tick(m,[{...idle,...c0},{...idle,...c1}],dt)
    events.push(...m.powerEvents)
    heard.push(...emitCombatImpactSounds(ctx,bus,m))
    assert.deepEqual(emitCombatImpactSounds(ctx,bus,m),[],'same object must not ring twice')
  }
  function advance(n,c0={},c1={}){for(let i=0;i<n;i++)pulse(c0,c1)}
  return {m,a,b,played,events,heard,voices,samples,pulse,advance}
}

for(const who of ['aria','joziel','lore','nayla','beat']){
  test(who+' plays each landed jab; a guard has foley but no victim voice, a whiff has neither',async()=>{
    const defender=who==='aria'?'lore':'aria'
    const live=await fixture(who,defender)
    live.pulse({attack:true});live.advance(50)
    assert.equal(live.b.hp<100,true)
    assert.equal(live.heard.length,1);assert.equal(live.played.length,1)
    assert.equal(live.played[0].kind,'hit')
    assert.equal(live.samples[0].id,'hit-light')
    assert.ok(live.voices.every(c=>c.fighter===defender&&c.id.startsWith('hurt-'+defender)))
    const guard=await fixture(who,defender)
    guard.pulse({attack:true},{move:1});guard.advance(50,{}, {move:1})
    assert.equal(guard.b.hp,100)
    assert.equal(guard.heard.length,1)
    assert.equal(guard.played[0].kind,'block')
    assert.deepEqual(guard.voices,[])
    const whiff=await fixture(who,defender,1,480)
    whiff.pulse({attack:true});whiff.advance(45)
    assert.equal(whiff.b.hp,100)
    assert.deepEqual(whiff.heard,[])
    assert.deepEqual(whiff.samples,[])
  })
}

for(const [who,variant,expected] of [
  ['aria','simple',3],
  ['aria','charged',17],
  ['joziel','simple',4],
  ['joziel','charged',12],
  ['nayla','simple',8],
  ['lore','simple',5]
]){
  test(who+' '+variant+' connects and sounds each real power beat (including low-HP cap) both directions',async()=>{
    for(const direction of [-1,1])for(const hp of [100,1]){
      const f=await fixture(who,'nayla',direction)
      if(variant==='charged'){
        if(who==='aria')f.m.practiceAriaVariant='charged'
        else f.m.practiceJozielVariant='charged'
      }
      f.b.hp=hp
      f.pulse({power:true,powerVariant:variant})
      f.advance(540)
      assert.deepEqual(f.heard.map(e=>e.cue),f.events.filter(e=>['power-start','power-beat'].includes(e.kind)&&e.cue!=='aria-binary-gather').map(e=>e.cue))
      for(const heard of f.heard.filter(e=>!e.audioOnly))assert.ok(f.events.includes(heard),'normal power playback shares original event identity')
      assert.equal(f.heard.length,expected)
      assert.equal(f.played.length,expected)
      assert.ok(f.heard.every(e=>e.contact.direction===direction))
      assert.ok(f.voices.every(e=>e.fighter==='nayla'&&e.id.startsWith('hurt-nayla')))
      if(hp===1){
        assert.equal(f.b.hp,0)
        assert.equal(f.heard.filter(e=>e.audioOnly).length,expected-1)
      }
    }
  })
}

for(const [who,isStick] of [['joziel',false],['aria',false],['nayla',true]]){
  test(who+' projectile launch is silent on impact channel, actual guard/contact plays once',async()=>{
    for(const guard of [false,true]){
      const f=await fixture(who,'lore',1,180)
      const y=FLOOR+deckOffset(f.b.x)-PROJECTILE_HEIGHT
      f.m.shots=[{owner:0,x:f.b.x-120,y,direction:1,age:0,baqueta:isStick,binary:who==='aria'}]
      f.pulse({},guard?{move:1}:{})
      assert.deepEqual(f.heard,[])
      f.advance(25,{},guard?{move:1}:{})
      assert.equal(f.heard.length,1)
      assert.equal(f.heard[0].move,isStick?'baqueta':'projectile')
      assert.equal(f.heard[0].blocked,guard)
      assert.equal(f.b.hp<100,!guard)
      if(isStick)assert.equal(f.played[0].mode,'stick-hit')
    }
  })
}

test('a trade on the same tick keeps both contacts audible and separates their transients',async()=>{
  const f=await fixture('lore','nayla')
  const y=FLOOR+deckOffset(f.b.x)-PROJECTILE_HEIGHT
  f.m.shots=[{owner:0,x:f.b.x-3,y,direction:1,age:0},{owner:1,x:f.a.x+3,y,direction:-1,age:0}]
  f.pulse()
  assert.deepEqual(f.heard.map(e=>e.target),[1,0])
  const [first,second]=f.samples.filter(e=>e.id==='hit-heavy')
  assert.ok(Math.abs(second.at-first.at-.02)<1e-6)
})

test('regular kick has a heavy recorded impact; absent modern assets use existing body/guard fallback',async()=>{
  const f=await fixture('joziel','aria')
  f.pulse({strike:'heavy-kick',attack:true});f.advance(80)
  assert.equal(f.heard.length,1)
  assert.equal(f.heard[0].move,'heavy-kick')
  assert.equal(f.played[0].mode,'hit-heavy')
  const empty=await fixture('joziel','aria',1,55,false)
  empty.pulse({attack:true});empty.advance(50)
  assert.equal(empty.heard.length,1)
  assert.equal(empty.samples[0].id,'body/guard-fallback')
  assert.equal(empty.voices.length,0)
})

for(const [who,defender] of [['aria','lore'],['joziel','aria'],['nayla','joziel'],['lore','nayla']]){
  test(who+' confirmed uppercut and airborne followups each schedule one recorded impact on either side',async()=>{
    for(const direction of [-1,1]){
      const f=await fixture(who,defender,direction,60)
      const land=(command)=>{
        while(f.m.hitStop>0)f.pulse()
        const hp=f.b.hp
        f.pulse(command)
        for(let i=0;i<115&&f.b.hp===hp;i++)f.pulse()
        assert.ok(f.b.hp<hp,'expected confirmed contact for '+JSON.stringify(command))
      }
      land({down:true,attack:true,strike:'heavy-punch'})
      land({jump:true,attack:true,strike:'heavy-kick'})
      land({attack:true,strike:'jab'})
      land({attack:true,strike:'heavy-kick'})
      assert.deepEqual(f.heard.map(e=>e.move),['uppercut','air-kick','air-punch','air-kick'])
      assert.deepEqual(f.heard.map(e=>e.contact.targetAirborne),[false,true,true,true])
      assert.deepEqual(f.played.map(e=>e.mode),['hit-heavy','hit-heavy','hit-light','hit-heavy'])
      assert.equal(f.heard.length,4)
      assert.ok(f.voices.length>0)
      assert.ok(f.voices.every(e=>e.fighter===defender&&e.id.startsWith('hurt-'+defender)))
      const remaining=f.b.hp
      f.pulse({attack:true,strike:'jab'})
      f.advance(120)
      assert.equal(f.b.hp,remaining)
      assert.equal(f.heard.length,4,'rejected followup does not play a false hit')
    }
  })
}

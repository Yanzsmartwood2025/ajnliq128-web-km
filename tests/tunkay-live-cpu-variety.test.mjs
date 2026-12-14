import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createMatch,tick,isFightFinished,nextRound,canStartPower,canAirRecover,FLOOR,POWER_COST} from '../public/tunkay/combat.mjs'
import {createOpponent} from '../public/tunkay/opponent.mjs'
import {createJozielExhibitionRotation,requestedJozielShowcase,prepareDuelShowcase,showcaseOpeningCommands} from '../public/tunkay/duel-showcase.mjs'

function cpuFight(seed,arena,option,initial,preview=false){
  const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const dt=1/60,bots=[createOpponent(random),createOpponent(random)]
  let m=createMatch(60,arena,true,3,true)
  m.fighters=seed%2||preview?['joziel','aria']:['aria','joziel']
  m.jozielPower=option
  m.livePowers=true
  m.jozielPowerTurn=initial
  const j=m.fighters.indexOf('joziel'),a=1-j
  if(preview){prepareDuelShowcase(m);m.players[0].energy=POWER_COST}
  const started=[],actions=new Set(),spots={knee:0,portal:0},confirmed={}
  let hadPortal=false,done=false
  for(let frame=0;frame<24000;frame++){
    const opening=showcaseOpeningCommands(m)
    const commands=opening??bots.map((bot,i)=>bot(m.players[1-i],m.players[i],dt,m.shots,i,m.fighters[i],m.flatArena,m.time,m.fighters[1-i],canStartPower(m,i),true,{
      simple:canStartPower(m,i,'simple'),charged:canStartPower(m,i,'charged'),
      featured:m.fighters[i]==='joziel'&&['auto','ladder','spiral','overload','double-impact'].includes(option)
    }))
    if(!opening)for(let i=0;i<2;i++){
      const p=m.players[i]
      if(commands[i]&&!commands[i].breaker&&canAirRecover(m,i,FLOOR)&&p.airRecoveryWindow<=.112&&!p.airRecoveryTraitsDecided){
        p.airRecoveryTraitsDecided=true
        commands[i]={...commands[i],recover:random()<.58}
      }
    }
    tick(m,commands,dt)
    for(const x of m.powerEvents??[]){
      actions.add(x.cue)
      if(x.kind==='power-start'&&m.powerSequence){
        const k=x.character+':'+(m.powerSequence.variant??m.powerSequence.recipe.starter)
        started.push(k)
        confirmed[k]=(confirmed[k]??0)+1
      }
    }
    if(m.players[a].portal&&!hadPortal)spots.portal++
    hadPortal=Boolean(m.players[a].portal)
    for(const x of m.impactAudioEvents??[])if(x.source===j&&x.contact?.kind==='hit'&&x.move==='air-kick'&&m.players[j].comboKnee)spots.knee++
    assert.equal(Boolean(m.jozielComboLab||m.practiceLockedInfinite||m.reviewSequence),false)
    if(m.roundReady&&!isFightFinished(m))m=nextRound(m)
    if(isFightFinished(m)){done=true;break}
  }
  assert.ok(done,'CPU completes normal rounds')
  return {started,actions,spots,confirmed}
}
test('PC vs PC cycles its starting special, executes all Joziel featured combos, and keeps Aria powers distinct',()=>{
  const next=createJozielExhibitionRotation(()=>0)
  const first={},impactBeats=new Set()
  let knees=0,portals=0
  for(let seed=1;seed<=12;seed++){
    const r=cpuFight(seed,['studio','bridge','cloud'][seed%3],'auto',next())
    const selected=r.started.find(x=>x.startsWith('joziel:')&&x!=='joziel:jab')
    first[selected]=(first[selected]??0)+1
    for(const beat of r.actions)impactBeats.add(beat)
    knees+=r.spots.knee;portals+=r.spots.portal
  }
  for(const presentation of ['flame-ladder','spiral-super','joziel-overload'])
    assert.ok(first['joziel:'+presentation]>=3,JSON.stringify(first))
  for(const beat of ['ladder-shot-3','spiral-air-finish','overload-expel','aria-portal-burst','aria-braid-recoil'])
    assert.ok(impactBeats.has(beat),beat)
  assert.ok(knees>0,'real confirmed hook→knee contacts')
  assert.ok(portals>0,'production aerial portal uses the real movement')
  console.log({first,knees,portals})
})
test('all explicit PC vs PC technique links select a real finite recipe, not gallery or fake contact',()=>{
  const expected={ladder:'flame-ladder',spiral:'spiral-super',overload:'joziel-overload',inferno:'blue-inferno','double-impact':'double-impact'}
  for(const [type,name] of Object.entries(expected)){
    assert.equal(requestedJozielShowcase(type),type)
    const r=cpuFight(1,'studio',type,[0,0],true)
    assert.ok(r.confirmed['joziel:'+name]>0,type)
  }
  assert.equal(requestedJozielShowcase('infinite'),null)
  assert.equal(requestedJozielShowcase('double-impact'),'double-impact')
})

test('direct paired preview opens the selected technique through the real combat engine',()=>{
 for(const [actor,variant,preset] of [[0,'charged','double-impact'],[1,'triple-rebote','triple-rebote']]){
  const m=createMatch(60,'studio',true,3)
  m.livePowers=true;m.fighters=['joziel','aria']
  m.players[actor].energy=100
  if(actor===0)m.jozielPower=preset
  prepareDuelShowcase(m)
  m.demoSpecial={side:actor,variant}
  let hits=0
  for(let f=0;f<500;f++){
   if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-1/60);continue}
   tick(m,showcaseOpeningCommands(m,(i,v)=>canStartPower(m,i,v))??[{move:0},{move:0}],1/60)
   hits+=m.impactAudioEvents.filter(e=>e.fighter===actor&&e.hit&&!e.audioOnly&&
     (actor===0?e.cue?.startsWith('double-impact-palm-'):e.presentation==='aria-triple-rebote')).length
  }
  assert.equal(hits,actor===0?2:6)
  assert(m.players[1-actor].hp<100)
  assert.equal(m.demoSpecialStarted,true)
 }
})

test('explicit demo does not hand the opponent back to the blocking CPU in the windup',()=>{
 const m=createMatch(60,'studio',true,3)
 prepareDuelShowcase(m)
 m.demoSpecial={side:0,variant:'charged'}
 assert.equal(showcaseOpeningCommands(m,()=>true)[0].power,true)
 m.time-=.3
 assert.deepEqual(showcaseOpeningCommands(m,()=>false),[{move:0},{move:0}])
 m.time-=.7
 assert.equal(showcaseOpeningCommands(m,()=>false),null)
})

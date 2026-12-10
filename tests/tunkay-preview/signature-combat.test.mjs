import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick} from '../../public/tunkay/combat.mjs'
const dt=1/60, quiet={move:0}
function fixture(a,b,gap=58){
  const m=createMatch(60,'studio',false,1)
  m.fighters=[a,b];m.livePowers=true
  m.players[0].x=560;m.players[1].x=560+gap
  return m
}
function steps(m,command,guard=quiet,frames=100){
  const impacts=new Set(),falls=[]
  for(let f=0;f<frames;f++){
    if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
    tick(m,[f?quiet:command,guard],dt)
    for(const b of m.hitBursts??[]) impacts.add(b)
    falls.push(...m.baquetaEvents)
  }
  return [...impacts, ...falls]
}
test('Lore and Nayla tagged normal attacks land against every rival including mirror match',()=>{
  for(const a of ['lore','nayla']) for(const b of ['aria','joziel','black','lore','nayla']){
    const m=fixture(a,b), hit=steps(m,{move:0,attack:true,strike:'jab'}).find(e=>e.contact?.kind==='hit')
    assert.ok(hit,a+':'+b);assert.equal(hit.character,a);assert.equal(hit.defender,b);assert.equal(hit.powered,false)
    assert.ok(hit.contact.x>m.players[0].x)
  }
})
test('Lore imbue marks only the confirmed empowered contact',()=>{
  const m=fixture('lore','nayla')
  m.players[0].energy=20
  steps(m,{move:0,fire:true},quiet,2)
  const hit=steps(m,{move:0,attack:true,strike:'jab'}).find(e=>e.contact?.kind==='hit')
  assert.equal(hit?.powered,true)
})
test('Nayla baqueta hits the body once and creates no extra damage',()=>{
  const m=fixture('nayla','lore',195)
  const impacts=steps(m,{move:0,fire:true}).filter(e=>e.baqueta)
  assert.equal(impacts.length,1)
  assert.equal(impacts[0].contact.kind,'hit')
  assert.equal(impacts[0].character,'nayla')
  assert.equal(m.players[1].hp,89)
})
test('blocked baqueta gets one guard contact then one floor contact, no injury',()=>{
  const m=fixture('nayla','lore',195)
  const impacts=steps(m,{move:0,fire:true},{move:1},115)
  assert.equal(impacts.filter(e=>e.baqueta).length,1)
  assert.equal(impacts.find(e=>e.baqueta)?.contact.kind,'block')
  assert.equal(impacts.filter(e=>e.kind==='baqueta-floor').length,1)
  assert.equal(m.players[1].hp,100)
})
test('non-baqueta projectile publishes exactly one audio contact on hit or block and none on invulnerability',()=>{
  for(const [mode, guard] of [['hit',quiet],['block',{move:1}],['ignored',quiet]]){
    const m=fixture('joziel','lore',120)
    const target=m.players[1]
    if(mode==='ignored')target.breakerShield=.5
    m.shots.push({owner:0,x:target.x-10,y:target.y-73,direction:1,layered:true})
    tick(m,[quiet,guard],dt)
    assert.equal(m.extraAudioContacts.length,mode==='ignored'?0:1)
    if(mode==='ignored'){assert.equal(target.hp,100);continue}
    const event=m.extraAudioContacts[0]
    assert.deepEqual([event.source,event.target,event.move,event.contact.kind],[0,1,'projectile',mode])
    assert.equal(event.damage,mode==='block'?0:13)
    assert.equal(target.hp,mode==='block'?100:87)
    tick(m,[quiet,guard],dt)
    assert.deepEqual(m.extraAudioContacts,[])
  }
})

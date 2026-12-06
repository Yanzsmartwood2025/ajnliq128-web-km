import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,FLOOR,tick} from '../public/tunkay/combat.mjs'
import {receiverImpacts} from '../public/tunkay/receiver-impact.mjs'

test('live blue heavy attacks dissolve only where they land on the defender',()=>{
  for(const [victim,material] of [['aria','digital'],['lore','flame']]){
    const match=createMatch(99,'studio')
    match.livePowers=true;match.fighters=['joziel',victim]
    match.players[0].x=600;match.players[1].x=655
    tick(match,[{move:0,attack:true,strike:'heavy-punch'},{move:0}],1/120)
    for(let i=0;i<45&&!match.hitBursts.length;i++)tick(match,[{move:0},{move:0}],1/120)
    const [source,hit]=receiverImpacts(match)
    assert.equal(source,undefined)
    assert.equal(hit?.material,material)
    assert.equal(hit.blueFire,true)
    assert.ok(hit.y<FLOOR-28)
    assert.ok(Math.abs(hit.x-match.players[1].x)<=19)
    assert.ok(match.players[0].blueStrikeContact)
    for(const burst of match.hitBursts)burst.age=.26
    assert.deepEqual(receiverImpacts(match),[])
  }
})

test('remaining live binary contacts produce digits without dissolving unrelated fighters',()=>{
  const match=createMatch(99,'studio')
  match.livePowers=true;match.fighters=['aria','lore']
  const [a,b]=match.players
  match.blueShotFx=[{kind:'impact',target:1,age:0,style:'digital',binary:true,x:b.x-8,y:b.y-70}]
  assert.equal(receiverImpacts(match)[1]?.material,'bits')
  match.blueShotFx=[{kind:'blocked',target:1,age:0,style:'flame',x:b.x,y:b.y-70}]
  assert.deepEqual(receiverImpacts(match),[])
})

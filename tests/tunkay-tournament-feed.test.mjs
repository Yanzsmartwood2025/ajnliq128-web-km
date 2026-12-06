import test from 'node:test'
import assert from 'node:assert/strict'
import {createTournamentFeed} from '../public/tunkay/tournament-feed.mjs'

test('feed accepts bounded plain comments and keeps accent and emoji intact',()=>{
  const f=createTournamentFeed({now:()=>123})
  assert.deepEqual(f.push({author:' Ana\n  ',text:' ¡Aria!\u202e 👩🏻‍🎤 \t🎸 '}),{
    id:'manual:local:1',source:'manual',author:'Ana',text:'¡Aria! 👩🏻‍🎤 🎸',receivedAt:123,
  })
  const clipped=f.push({author:'é'.repeat(200),text:'x'.repeat(999)})
  assert.equal(clipped.author.length,40)
  assert.equal(clipped.text.length,180)
  assert.equal(f.push({text:'\u200b\u2060  '}),null)
  assert.equal(f.push({text:123}),null)
})
test('relay comments need a stable id, dedupe by source and never expand feed',()=>{
  const f=createTournamentFeed({limit:2})
  assert.equal(f.push({source:'other',text:'uno'}),null)
  assert.equal(f.push({source:'tiktok',text:'uno'}),null)
  const a=f.push({source:'tiktok',id:'1',author:'u',text:'uno'})
  assert.equal(f.push({source:'tiktok',id:'1',text:'duplicate'}),null)
  f.push({source:'youtube',id:'1',text:'dos'})
  f.push({text:'tres'})
  assert.ok(Object.isFrozen(a))
  assert.deepEqual(f.list().map(c=>c.text),['dos','tres'])
  const copy=f.list();copy.pop()
  assert.equal(f.list().length,2)
  f.clear()
  assert.deepEqual(f.list(),[])
})

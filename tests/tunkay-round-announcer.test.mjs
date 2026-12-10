import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import { FIGHT_ANNOUNCEMENT, roundAnnouncement } from '../public/tunkay/round-announcer.mjs'

test('all rounds route to the verified Cartesia catalog, with no legacy voice fallback',()=>{
  for(let n=1;n<=6;n++){
    const cue=roundAnnouncement(n,6)
    assert.equal(cue.label,n===6?'FINAL ROUND · 6':'ROUND '+n)
    assert.equal(cue.file,['round-one','round-two','round-three','round-four','round','deciding-round'][n-1])
    assert.ok(existsSync(new URL('../public/tunkay/audio/announcer/'+cue.file+'.mp3',import.meta.url)))
    assert.ok(cue.fightAt>0)
  }
  assert.equal(roundAnnouncement(2,2).label,'FINAL ROUND · 2')
  assert.equal(roundAnnouncement(1,1).label,'ROUND 1')
})

test('verified Fight master exists and has its own hold, independent of the round title',()=>{
  assert.equal(FIGHT_ANNOUNCEMENT.file,'fight')
  assert.ok(FIGHT_ANNOUNCEMENT.duration>.9)
  assert.ok(existsSync(new URL('../public/tunkay/audio/announcer/fight.mp3',import.meta.url)))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {fightNoticeSide} from '../public/tunkay/fight-notice-side.mjs'

test('notices track actual left and right even when roster slots cross',()=>{
  assert.equal(fightNoticeSide(100,350),'left')
  assert.equal(fightNoticeSide(650,320),'right')
  assert.equal(fightNoticeSide(101,140,'right'),'left')
})
test('when the fighters overlap, keep their last readable sides',()=>{
  assert.equal(fightNoticeSide(100,100,'right'),'right')
  assert.equal(fightNoticeSide(103,100,'left'),'left')
  assert.equal(fightNoticeSide(96,100,'right'),'left')
  assert.equal(fightNoticeSide(NaN,100,'right'),'right')
})

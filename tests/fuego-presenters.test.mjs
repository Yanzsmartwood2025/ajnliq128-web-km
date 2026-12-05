import assert from 'node:assert/strict'
import test from 'node:test'
import { fuegoPresenterTurns, fuegoBreakMoment } from '../public/tunkay/broadcast/fuego-presenters.mjs'

test('reviewed welcome makes clear that this is an event in preparation', () => {
  const turns = fuegoPresenterTurns('entrada')
  assert.deepEqual(turns.map(t=>t.presenter), ['Maia','Noa'])
  assert.match(turns[0].text, /preparando el evento.*secretos/i)
  assert.deepEqual(fuegoPresenterTurns('toString'), [])
  turns[0].text = 'changed'
  assert.notEqual(fuegoPresenterTurns('entrada')[0].text, 'changed')
})

test('only reviewed preparation, no invented release dates or confirmed new combatants', () => {
  for (const n of [0,1,2,3,4,5,6]) {
    const turns = fuegoPresenterTurns(fuegoBreakMoment(n))
    assert.equal(turns.length,2)
    assert.doesNotMatch(turns.map(t=>t.text).join(' '), /fatalit|\d{1,2} de |ya está disponible/i)
  }
  assert.equal(fuegoBreakMoment(3), 'taller')
})

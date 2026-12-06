import {test} from 'node:test'
import assert from 'node:assert/strict'
import {safeTournamentLevels,tournamentGain} from '../public/tunkay/tournament-mixer.mjs'
import {FUEGO_COMMENTATORS,DEFAULT_TOURNAMENT_VOICES,tournamentVoice} from '../public/tunkay/tournament-voices.mjs'
test('live mixer has independent, bounded channels and common master',()=>{
  const levels=safeTournamentLevels({master:80,game:125,voice:150,ads:0})
  assert.ok(Math.abs(tournamentGain(levels,'voice')-1.2)<1e-9)
  assert.equal(tournamentGain(levels,'game'),1)
  assert.equal(tournamentGain(levels,'ads'),0)
  assert.deepEqual(safeTournamentLevels({master:999,game:-12,voice:999,ads:NaN}),{master:100,game:0,voice:175,ads:90})
  assert.equal(tournamentGain(safeTournamentLevels({master:0}),'voice'),0)
})
test('Luciana and Emilia have valid Spanish voices distinct from the concert defaults',()=>{
  assert.deepEqual(Object.values(FUEGO_COMMENTATORS).map(v=>v.name),['Luciana','Emilia'])
  assert.match(tournamentVoice(FUEGO_COMMENTATORS.maia.voice).label,/Colombia/)
  assert.match(tournamentVoice(FUEGO_COMMENTATORS.noa.voice).label,/Argentina/)
  for(const v of Object.values(FUEGO_COMMENTATORS)){
    assert.equal(tournamentVoice(v.voice).group,'female')
    assert.ok(!Object.values(DEFAULT_TOURNAMENT_VOICES).includes(v.voice))
  }
})

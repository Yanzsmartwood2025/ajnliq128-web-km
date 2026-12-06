import {test} from 'node:test'
import assert from 'node:assert/strict'
import {selectTournamentGeminiKey,validTournamentLine,generateTournamentLine} from '../app/api/tunkay/torneo/providers/gemini-narration.mjs'
test('never takes the other account’s key if environment config is missing',()=>{
  const keys={GEMINI_API_KEY:'production',GEMINI_TEST_API_KEY:'preview'}
  assert.equal(selectTournamentGeminiKey({...keys,VERCEL_ENV:'production'}),'production')
  assert.equal(selectTournamentGeminiKey({...keys,VERCEL_ENV:'preview'}),'preview')
  assert.equal(selectTournamentGeminiKey({GEMINI_API_KEY:'production',VERCEL_ENV:'preview'}),'')
  assert.equal(selectTournamentGeminiKey({...keys}),'')
})
test('names and voice samples stay rooted in the actual cue',()=>{
  const base='Arranca el combate: Aria contra Joziel.'
  assert.equal(validTournamentLine('¡Qué duelo nos espera entre Aria y Joziel!',base,'fight'),'¡Qué duelo nos espera entre Aria y Joziel!')
  assert.equal(validTournamentLine('En este duelo Aria se enfrenta a Lore.',base,'fight'),null)
  assert.equal(validTournamentLine('Hola a todos a nuestra arena.',base,'sample'),null)
  assert.equal(validTournamentLine('<h1>Aria contra Joziel.</h1>',base,'fight'),null)
})
test('results stay scripted: a winner or a tie does not spend Gemini quota',async()=>{
  const fetchFn=async()=>{assert.fail('No Gemini requests for game results')}
  assert.deepEqual(await generateTournamentLine({key:'k',text:'Aria gana el combate.',kind:'win',fetchFn}),{line:null})
})

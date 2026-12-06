import { randomUUID } from 'node:crypto'
import { mkdir,writeFile } from 'node:fs/promises'
import { createTournamentMemory } from '../app/api/tunkay/torneo/providers/tournament-memory.mjs'

const armed=process.env.VERCEL_ENV==='production'&&
  process.env.VERCEL_GIT_COMMIT_MESSAGE?.includes('[fuego-memory-proof-20261206]')&&
  Date.now()<Date.parse('2026-12-06T19:00:00Z')
if(armed){
  const scope='fuego-build-check:'+randomUUID()
  const eventId=randomUUID()
  const writer=createTournamentMemory()
  const saved=await writer.remember(scope,{eventId,speaker:'maia',cue:'intro',text:'Comprobación técnica de la memoria de Fuego.'})
  // A separate instance cannot see the writer's temporary in-process memory.
  const checked=await createTournamentMemory().load(scope)
  const connected=saved==='supabase'&&checked.some(note=>note.eventId===eventId)
  await mkdir('public/tunkay',{recursive:true})
  await writeFile('public/tunkay/memory-signal-20261206.json',JSON.stringify({connected,checkedAt:new Date().toISOString()}))
  console.log('[Fuego memory] '+(connected?'verified':'temporary fallback'))
}

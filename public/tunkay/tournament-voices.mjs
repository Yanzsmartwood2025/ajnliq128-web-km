import {DEEPGRAM_PUBLISHED_PROGRAMME_VOICES} from './concert-voice-catalog.mjs'

export const DEFAULT_TOURNAMENT_VOICES=Object.freeze({maia:'aura-2-celeste-es',noa:'aura-2-estrella-es'})
export const TOURNAMENT_VOICES=Object.freeze(DEEPGRAM_PUBLISHED_PROGRAMME_VOICES.map(row=>Object.freeze({
  id:row.id,name:row.name,language:row.language,
  label:[row.name,row.accent,row.language,row.family].join(' · '),
  group:row.gender==='feminine'?'female':'male',
})))
const byId=new Map(TOURNAMENT_VOICES.map(voice=>[voice.id,voice]))
export const tournamentVoice=id=>typeof id==='string'?byId.get(id)??null:null

// Stage names and default performances for Fuego are independent of the concert.
export const FUEGO_COMMENTATORS=Object.freeze({
  maia:Object.freeze({name:'Luciana',voice:'aura-2-gloria-es'}),
  noa:Object.freeze({name:'Emilia',voice:'aura-2-antonia-es'}),
})

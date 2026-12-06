// Spanish subset of arIA-LLM's deepgramMaestra.ts and
// deepgramPublishedProgrammeVoices.ts. Provider IDs are public model names,
// never credentials. Spanish narration must not silently select another locale.
const personalAccents = {
  celeste:'Colombia',estrella:'México',carina:'España',diana:'España',
  selena:'Latinoamérica',agustina:'España',antonia:'Argentina',gloria:'Colombia',
  olivia:'México',silvia:'España',sirio:'México',nestor:'España',alvaro:'España',
  aquila:'Latinoamérica',javier:'México',luciano:'México',valerio:'México',
}
const families = {
  'aura-2': {
    female:'Celeste Estrella Carina Diana Selena Agustina Antonia Gloria Olivia Silvia',
    male:'Sirio Néstor Álvaro Áquila Javier Luciano Valerio',
  },
  flux:{
    female:'Aina Carmen Cecilia Fernanda Fiorella Patricia Pilar Valentina Ysabel',
    male:'Alfredo Duvan Eduardo Ernesto Gustavo Jaime Martin Mauricio Rafael Tomas',
  },
}
export const DEFAULT_TOURNAMENT_VOICES=Object.freeze({maia:'aura-2-celeste-es',noa:'aura-2-estrella-es'})
export const TOURNAMENT_VOICES=Object.freeze(Object.entries(families).flatMap(([family,groups])=>
  Object.entries(groups).flatMap(([group,names])=>names.split(' ').map(name=>{
    const slug=name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
    const familyLabel=family==='flux'?'Flux':'Aura-2'
    const accent=family==='aura-2'?personalAccents[slug]:null
    return Object.freeze({id:family+'-'+slug+'-es',name,label:[name,accent,familyLabel].filter(Boolean).join(' · '),group})
  }))))
const byId=new Map(TOURNAMENT_VOICES.map(voice=>[voice.id,voice]))
export const tournamentVoice=id=>typeof id==='string'?byId.get(id)??null:null

// Stage names and default performances for Fuego are independent of the concert.
export const FUEGO_COMMENTATORS=Object.freeze({
  maia:Object.freeze({name:'Luciana',voice:'aura-2-gloria-es'}),
  noa:Object.freeze({name:'Emilia',voice:'aura-2-antonia-es'}),
})

// Only structured, live game events can reach the concert voice provider.
// Viewer comments, names, raw text, URLs and model IDs are never forwarded.
import {DEFAULT_TOURNAMENT_VOICES,tournamentVoice} from '../../../../../public/tunkay/tournament-voices.mjs'

import {fighterStories} from '../../../../../public/tunkay/fighter-stories.mjs'
export const CONCERT_ORIGIN = 'https://aria-llm.vercel.app'
export const CONCERT_VOICES = DEFAULT_TOURNAMENT_VOICES
const roster = Object.freeze({aria:'Aria',joziel:'Joziel',black:'Black',nayla:'Nayla',lore:'Lore'})
const allowed = new Set(['speaker','cue','fighter','opponent','hp','voice','session','eventId'])
export const isNarrationUuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v)
const exact = (object,key) => typeof key==='string' && Object.hasOwn(object,key)
const two = (maia,noa) => ({maia,noa})
const fightersBody = (fighter,opponent) => fighter && opponent
const quick = {
  sample:two('Bienvenidos a Fuego. Todo está listo para el combate.','La arena está lista. Que comience el torneo Fuego.'),
  intro:two('Bienvenidos a Fuego. La arena está lista, pero todavía guarda sus secretos.','Unas peleas decidirán quién avanza. Lo demás, que lo cuente la arena.'),
  ads:two('Pausa de publicidad. Volvemos en un momento con Fuego.','No se vayan. Al regresar, seguimos con el torneo.'),
  return:two('Ya volvimos. Fuego continúa.','La pausa terminó. Vamos a la siguiente pelea.'),
  draw:two('El combate termina en empate.','Ninguno se lleva la victoria esta vez.'),
  end:two('Así termina el torneo Fuego. Gracias por acompañarnos.','La arena queda en silencio por ahora. Nos vemos en la próxima.'),
}

export function resolveSpokenCue(body){
  if(!body||typeof body!=='object'||Array.isArray(body)||!Object.keys(body).every(k=>allowed.has(k))
    ||!exact(CONCERT_VOICES,body.speaker)||typeof body.cue!=='string')return null
  if((body.session!==undefined||body.eventId!==undefined)&&
    (!isNarrationUuid(body.session)||!isNarrationUuid(body.eventId)||body.cue==='sample'))return null
  const voice=body.voice===undefined?CONCERT_VOICES[body.speaker]:tournamentVoice(body.voice)?.id
  if(!voice)return null
  for(const field of ['fighter','opponent'])if(body[field]!==undefined&&!exact(roster,body[field]))return null
  if(body.hp!==undefined&&(!Number.isInteger(body.hp)||body.hp<0||body.hp>100))return null
  const fighter=roster[body.fighter],opponent=roster[body.opponent]
  const pair= fightersBody(fighter,opponent)
  const one= Boolean(fighter)
  let lines
  switch(body.cue){
    case 'fight':
      if(pair)lines=two('Arranca el combate: '+fighter+' contra '+opponent+'.',opponent+' ya está en la arena. '+fighter+' tiene enfrente su siguiente prueba.')
      break
    case 'retrato':
      if(exact(fighterStories,body.fighter))lines=two(fighterStories[body.fighter],fighterStories[body.fighter])
      break
    case 'next':
      lines=pair?two('El próximo combate: '+fighter+' frente a '+opponent+'.',fighter+' y '+opponent+' ya se preparan.'):
        two('La arena se prepara para el siguiente combate.','Vuelve la acción en un momento.')
      break
    case 'hurt':
      if(one&&body.hp>0&&body.hp<=35)lines=two(fighter+' está en peligro: le queda poca vida.', 'Atención a '+fighter+'. Tiene poca vida, pero el combate sigue.')
      break
    case 'lead':
      if(pair)lines=two(fighter+' toma la ventaja frente a '+opponent+'.',opponent+' va por detrás, aunque todavía puede cambiar la pelea.')
      break
    case 'round-win':
      if(one)lines=two(fighter+' se lleva la ronda.','Esta ronda es para '+fighter+'.')
      break
    case 'win':
      if(one)lines=two(fighter+' gana el combate.','La victoria de este combate es para '+fighter+'.')
      break
    default:
      if(exact(quick,body.cue))lines=quick[body.cue]
  }
  if(!lines)return null
  return {provider:'deepgram',language:'es',voice,text:lines[body.speaker]}
}

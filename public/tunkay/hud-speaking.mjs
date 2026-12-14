import {mouthEnvelope} from './mouth-envelope.mjs?v=fuego-voz-visible-1'

export function mouthFrame(key,seconds){
  if(!Number.isFinite(seconds)||seconds<0)return 0
  return Number(mouthEnvelope[key]?.[Math.floor(seconds*25)]??0)
}

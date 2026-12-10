import {voiceHandler} from '../../tunkay/torneo/locucion/config'
import {stories} from '@/public/lumenfall-stories.mjs'
import {tournamentVoice} from '@/public/tunkay/tournament-voices.mjs'
import {isNarrationUuid} from '../../tunkay/torneo/locucion/contract.mjs'
export const runtime='nodejs'
export const POST=voiceHandler(body=>{
  if(!body||!Object.hasOwn(stories,body.cue)||!['maia','noa'].includes(body.speaker)
    ||!tournamentVoice(body.voice)||!isNarrationUuid(body.session)||!isNarrationUuid(body.eventId))return null
  return {provider:'deepgram',language:'es',voice:body.voice,text:stories[body.cue as keyof typeof stories][1]}
},'lumenfall:')

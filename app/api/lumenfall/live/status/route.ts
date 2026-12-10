import { authorizeLumenOperator } from '../operator'
import { selectTournamentGeminiKey } from '../../../tunkay/torneo/providers/gemini-narration.mjs'
import { relayVoiceIds, voiceModelIds } from '../narration/contract.mjs'
import { privateJson } from '../narration/service.mjs'

export const runtime = 'nodejs'
export async function POST(request: Request) {
  const status = await authorizeLumenOperator(request)
  if (!status.ok) return privateJson(status.status, { allowed: false })
  const direct = Boolean(process.env.TUNKAY_DEEPGRAM_API_KEY?.trim())
  const relay = process.env.TUNKAY_CONCERT_VOICE_ENABLED === 'true'
  return privateJson(200, {
    allowed: true,
    studio: process.env.LUMENFALL_LIVE_BUNDLE_READY === 'true',
    voice: direct || relay,
    gemini: Boolean(selectTournamentGeminiKey(process.env)),
    ads: true,
    locales: ['es', 'en'],
    voices: direct ? voiceModelIds : relay ? relayVoiceIds : [],
    mode: direct ? 'direct' : relay ? 'concert' : 'unconfigured',
  })
}

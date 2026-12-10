import { authorizeLumenOperator } from '../operator'
import { selectTournamentGeminiKey } from '../../../tunkay/torneo/providers/gemini-narration.mjs'
import { makeLumenNarrationHandler } from './service.mjs'

export const runtime = 'nodejs'
export const maxDuration = 15
export const POST = makeLumenNarrationHandler({
  authorize: authorizeLumenOperator,
  settings: () => ({
    deepgramKey: process.env.TUNKAY_DEEPGRAM_API_KEY,
    geminiKey: selectTournamentGeminiKey(process.env),
    relay: process.env.TUNKAY_CONCERT_VOICE_ENABLED === 'true',
  }),
})

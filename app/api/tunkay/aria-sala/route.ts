import { adminAuth } from '@/lib/firebase-admin'
import { resolveTournamentOperator } from '../torneo/live/operator.mjs'
import { selectTournamentGeminiKey } from '../torneo/providers/gemini-narration.mjs'
import { makeAriaRoom } from './service.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 30

const operatorSettings = () => ({
  operatorEmail: process.env.TUNKAY_LIVE_OPERATOR_EMAIL?.trim(),
  operatorUid: process.env.TUNKAY_LIVE_OPERATOR_UID?.trim(),
})
const handlers = makeAriaRoom({
  authorize: (request: Request) => resolveTournamentOperator(request, {
    settings: operatorSettings,
    verifyToken: (token: string) => adminAuth.verifyIdToken(token, true),
  }),
  settings: () => ({
    deepgram: process.env.TUNKAY_DEEPGRAM_API_KEY?.trim(),
    groq: process.env.TUNKAY_ARIA_GROQ_API_KEY?.trim() || process.env.GROQ_API_KEY?.trim(),
    gemini: selectTournamentGeminiKey(process.env),
  }),
})

export const GET = handlers.GET
export const POST = handlers.POST

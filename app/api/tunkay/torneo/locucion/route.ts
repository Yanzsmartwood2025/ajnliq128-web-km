import { adminAuth } from '@/lib/firebase-admin'
import { makeTournamentVoiceHandler } from './service.mjs'

export const runtime = 'nodejs'

export const POST = makeTournamentVoiceHandler({
  settings: () => ({
    enabled: process.env.TUNKAY_CONCERT_VOICE_ENABLED === 'true',
    operatorUid: (process.env.TUNKAY_LIVE_OPERATOR_UID || process.env.ARIA_LIVE_OPERATOR_UID || '').trim(),
  }),
  verifyToken: (token: string) => adminAuth.verifyIdToken(token, true),
})

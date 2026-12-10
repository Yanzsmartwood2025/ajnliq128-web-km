import { adminAuth } from '@/lib/firebase-admin'
import { resolveTournamentOperator } from '../live/operator.mjs'
import { selectTournamentGeminiKey } from '../providers/gemini-narration.mjs'
import { createTournamentMemory } from '../providers/tournament-memory.mjs'
import { makeTournamentVoiceHandler } from './service.mjs'

import {resolveSpokenCue} from './contract.mjs'

const memory=createTournamentMemory({env:process.env.VERCEL_ENV==='preview'?{}:process.env})

const operatorSettings = () => ({
  operatorEmail: (process.env.TUNKAY_LIVE_OPERATOR_EMAIL || '').trim(),
  operatorUid: (process.env.TUNKAY_LIVE_OPERATOR_UID || '').trim(),
})

export const voiceHandler = (resolveCue=resolveSpokenCue, namespace="") => makeTournamentVoiceHandler({
  resolveCue, namespace,
  memory,
  settings: () => {
    const deepgramKey = process.env.TUNKAY_DEEPGRAM_API_KEY?.trim()
    return {
      enabled: Boolean(operatorSettings().operatorEmail) && (Boolean(deepgramKey) || process.env.TUNKAY_CONCERT_VOICE_ENABLED === 'true'),
      deepgramKey,
      geminiKey: selectTournamentGeminiKey(process.env),
    }
  },
  authorizeOperator: async (_token: string, request: Request) => {
    const result = await resolveTournamentOperator(request, {
      settings: operatorSettings,
      verifyToken: (token: string) => adminAuth.verifyIdToken(token, true),
    })
    if (!result.ok && result.status === 401) throw new Error('INVALID_FIREBASE_SESSION')
    return result.ok?result.identity.uid:false
  },
})

import { adminAuth } from '@/lib/firebase-admin'
import { resolveTournamentOperator } from '../../tunkay/torneo/live/operator.mjs'

export const authorizeLumenOperator = (request: Request) => resolveTournamentOperator(request, {
  settings: () => {
    const game = process.env.LUMENFALL_LIVE_EMAIL?.trim().toLowerCase()
    const studio = process.env.TUNKAY_LIVE_OPERATOR_EMAIL?.trim().toLowerCase()
    // Reuse the official Tunkay operator when no override is set.
    // A conflicting override or missing Tunkay operator still fails closed.
    return {
      operatorEmail: studio && (!game || game === studio) ? studio : '',
      operatorUid: process.env.TUNKAY_LIVE_OPERATOR_UID,
    }
  },
  verifyToken: (token: string) => adminAuth.verifyIdToken(token, true),
})

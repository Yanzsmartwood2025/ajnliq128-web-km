import { adminAuth } from '@/lib/firebase-admin'
import { resolveTournamentOperator } from '../../tunkay/torneo/live/operator.mjs'

export const authorizeLumenOperator = (request: Request) => resolveTournamentOperator(request, {
  settings: () => {
    const game = process.env.LUMENFALL_LIVE_EMAIL?.trim().toLowerCase()
    const studio = process.env.TUNKAY_LIVE_OPERATOR_EMAIL?.trim().toLowerCase()
    // En vivo always belongs to the same verified operator as the existing
    // game and concert. A missing or different account fails closed.
    return {
      operatorEmail: game && game === studio ? game : '',
      operatorUid: process.env.TUNKAY_LIVE_OPERATOR_UID,
    }
  },
  verifyToken: (token: string) => adminAuth.verifyIdToken(token, true),
})

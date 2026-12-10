import { adminAuth } from '@/lib/firebase-admin'
import { resolveTournamentOperator } from '../../tunkay/torneo/live/operator.mjs'

export const authorizeLumenOperator = (request: Request) => resolveTournamentOperator(request, {
  settings: () => ({
    operatorEmail: process.env.TUNKAY_LIVE_OPERATOR_EMAIL,
    operatorUid: process.env.TUNKAY_LIVE_OPERATOR_UID,
  }),
  verifyToken: (token: string) => adminAuth.verifyIdToken(token, true),
})

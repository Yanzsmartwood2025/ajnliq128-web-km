import {adminAuth} from '@/lib/firebase-admin'
import {resolveTournamentOperator} from '../live/operator.mjs'
import {makeTournamentFacebookHandler} from './service.mjs'
export const runtime='nodejs'
export const maxDuration=20
export const POST=makeTournamentFacebookHandler({authorizeOperator:(request:Request)=>resolveTournamentOperator(request,{
  settings:()=>({operatorEmail:process.env.TUNKAY_LIVE_OPERATOR_EMAIL,operatorUid:process.env.TUNKAY_LIVE_OPERATOR_UID}),
  verifyToken:(token:string)=>adminAuth.verifyIdToken(token,true),
})})

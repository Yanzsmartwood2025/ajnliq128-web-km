import { adminAuth } from '@/lib/firebase-admin'
import { resolveTournamentOperator } from './operator.mjs'

export const runtime = 'nodejs'

export async function POST(request:Request){
  const result=await resolveTournamentOperator(request,{
    settings:()=>({
      operatorEmail:process.env.TUNKAY_LIVE_OPERATOR_EMAIL,
      operatorUid:process.env.TUNKAY_LIVE_OPERATOR_UID,
    }),
    verifyToken:token=>adminAuth.verifyIdToken(token,true),
  })
  return Response.json({allowed:result.ok},{
    status:result.ok?200:result.status,
    headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'},
  })
}

import 'server-only'
import { adminAuth } from '@/lib/firebase-admin'
import { supabaseAdminRest } from '@/lib/supabase-admin'
import { accountStateStore } from '@/lib/account-state/store.mjs'
import { makeAccountStateHandlers } from '@/lib/account-state/service.mjs'
import { validGameProgress } from '@/lib/owner-demo/game-progress-schema.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const handle = makeAccountStateHandlers({
  verifyToken: (token: string) => adminAuth.verifyIdToken(token, true),
  store: accountStateStore(supabaseAdminRest),
  validators: {
    'game/aria': (value: unknown) => validGameProgress('aria',value),
    'game/nayla': (value: unknown) => validGameProgress('nayla',value),
  },
})
type Params = { params: Promise<{module:string;slot:string}> }
export async function GET(request: Request, {params}: Params) {
  const {module,slot}=await params
  return handle(request,module,slot)
}
export async function PUT(request: Request, params: Params) { return GET(request,params) }

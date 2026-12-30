import { requireOwner } from '@/lib/security/owner-auth'
import { ownerStatusResponse } from '@/lib/security/owner-policy.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return ownerStatusResponse(await requireOwner(request))
}

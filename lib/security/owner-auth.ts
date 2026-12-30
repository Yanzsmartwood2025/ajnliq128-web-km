import 'server-only'
import { adminAuth } from '@/lib/firebase-admin'
import { resolveOwner } from './owner-policy.mjs'

export async function requireOwner(request: Request) {
  return resolveOwner(request, {
    settings: () => ({ ownerEmail: process.env.AJN_OWNER_EMAIL, ownerUid: process.env.AJN_OWNER_UID }),
    verifyToken: (token, checkRevoked) => adminAuth.verifyIdToken(token, checkRevoked),
    getUser: uid => adminAuth.getUser(uid),
  })
}

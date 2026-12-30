import 'server-only'
import { adminAuth } from '@/lib/firebase-admin'
import { authorizeOwnerMusicPlayback, makeOwnerMusicSessionHandlers } from './owner-music-session.mjs'

const settings = () => ({
  ownerEmail: process.env.AJN_OWNER_EMAIL,
  ownerUid: process.env.AJN_OWNER_UID,
  appOrigin: process.env.EORLIQ_OWNER_APP_ORIGIN,
})

export const ownerMusicSessionHandlers = makeOwnerMusicSessionHandlers({
  settings,
  verifyToken: (token, checkRevoked) => adminAuth.verifyIdToken(token, checkRevoked),
  getUser: uid => adminAuth.getUser(uid),
  createSessionCookie: (token, options) => adminAuth.createSessionCookie(token, options),
})

export async function requireOwnerMusicSession(request: Request) {
  return authorizeOwnerMusicPlayback(request, {
    settings,
    verifySessionCookie: (cookie, checkRevoked) => adminAuth.verifySessionCookie(cookie, checkRevoked),
    getUser: uid => adminAuth.getUser(uid),
  })
}

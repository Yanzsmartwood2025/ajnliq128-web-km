import 'server-only'
import { adminAuth } from '@/lib/firebase-admin'
import { makeOwnerDemoHandlers } from './service.mjs'

export const ownerDemoHandlers = makeOwnerDemoHandlers({
  verifyToken: (token: string) => adminAuth.verifyIdToken(token, true),
  getUser: (uid: string) => adminAuth.getUser(uid),
  readerSecret: () => process.env.AJN_OWNER_DEMO_READER_SECRET,
})

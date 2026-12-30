import { ownerMusicSessionHandlers } from '@/lib/security/owner-music-auth'

export const runtime='nodejs'
export const dynamic='force-dynamic'
export const maxDuration=30
export const POST=ownerMusicSessionHandlers.POST
export const DELETE=ownerMusicSessionHandlers.DELETE

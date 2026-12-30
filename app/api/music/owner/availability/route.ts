import {requireOwnerMusicSession} from '@/lib/security/owner-music-auth'
import {makeOwnerAvailabilityHandler} from '@/lib/music/owner-availability.mjs'
export const runtime='nodejs'
export const dynamic='force-dynamic'
export const GET=makeOwnerAvailabilityHandler({settings:()=>({
  appOrigin:process.env.EORLIQ_OWNER_APP_ORIGIN,
  readerEnvironment:process.env.VERCEL_ENV,
  readerOrigin:process.env.EORLIQ_FULL_READER_ORIGIN,
  readerSecret:process.env.EORLIQ_FULL_READER_SECRET,
  manifest:process.env.EORLIQ_FULL_MANIFEST_JSON,
  manifestSha256:process.env.EORLIQ_FULL_MANIFEST_SHA256,
}),authorize:requireOwnerMusicSession})

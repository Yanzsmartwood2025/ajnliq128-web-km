import { requireOwnerMusicSession } from '@/lib/security/owner-music-auth'
import { makeFullPlaybackHandler } from '@/lib/music/full-stream-policy.mjs'

export const runtime='nodejs'
export const dynamic='force-dynamic'
export const maxDuration=120

type Context={params:Promise<{artist:string,track:string,locale:string}>}
const playback=makeFullPlaybackHandler({
  settings:()=>({
    appOrigin:process.env.EORLIQ_OWNER_APP_ORIGIN,
    readerOrigin:process.env.EORLIQ_FULL_READER_ORIGIN,
    readerEnvironment:process.env.VERCEL_ENV,
    readerSecret:process.env.EORLIQ_FULL_READER_SECRET,
    manifest:process.env.EORLIQ_FULL_MANIFEST_JSON,
    manifestSha256:process.env.EORLIQ_FULL_MANIFEST_SHA256,
  }),
  authorize:requireOwnerMusicSession,
})
async function serve(request:Request,{params}:Context){return playback(request,await params)}
export const GET=serve
export const HEAD=serve

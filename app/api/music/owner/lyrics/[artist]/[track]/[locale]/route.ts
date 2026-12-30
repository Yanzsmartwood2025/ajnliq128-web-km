import { requireOwnerMusicSession } from '@/lib/security/owner-music-auth'
import { makeOwnerLyricsHandler } from '@/lib/music/owner-lyrics-policy.mjs'
import { makePrivateLyricsSource } from '@/lib/music/owner-lyrics-source.mjs'

export const runtime='nodejs'
export const dynamic='force-dynamic'

type Context={params:Promise<{artist:string,track:string,locale:string}>}
const readLyrics=makeOwnerLyricsHandler({
  settings:()=>({appOrigin:process.env.EORLIQ_OWNER_APP_ORIGIN}),
  authorize:requireOwnerMusicSession,
  source:makePrivateLyricsSource({settings:()=>({
    readerEnvironment:process.env.VERCEL_ENV,
    readerOrigin:process.env.EORLIQ_FULL_READER_ORIGIN,
    readerSecret:process.env.EORLIQ_LYRICS_READER_SECRET,
    manifest:process.env.EORLIQ_LYRICS_MANIFEST_JSON,
    manifestSha256:process.env.EORLIQ_LYRICS_MANIFEST_SHA256,
  })}),
})
export async function GET(request:Request,{params}:Context){return readLyrics(request,await params)}

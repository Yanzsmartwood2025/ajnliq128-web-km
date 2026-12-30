import { catalog,isArtistId,publicPlayback } from '@/lib/music/catalog'
import { isLocale } from '@/lib/i18n'
import { mediaManifest } from '@/lib/music/media-manifest'
import sources from '@/lib/music/r2-sample-sources.json'
import { denyPlayback,serveListeningCopy,isListeningRequest } from '@/lib/music/stream-policy.mjs'

export const dynamic='force-dynamic'
export const runtime='nodejs'
const origin='https://eorliq128-sample-reader.jusntrader38.workers.dev'
type Context={params:Promise<{artist:string;track:string;locale:string}>}
async function serve(request:Request,{params}:Context){
  if(!isListeningRequest(request))return denyPlayback(403)
  const {artist,track:id,locale}=await params
  if(!isArtistId(artist)||!isLocale(locale))return denyPlayback(404)
  const track=catalog[artist].tracks.find(entry=>entry.id===id)
  if(!track||publicPlayback(track,locale)?.kind!=='preview')return denyPlayback(404)
  const key=artist+'/'+id+'/'+locale
  const version=mediaManifest.tracks[artist+'/'+id]?.versions[locale]
  const entry=sources[key as keyof typeof sources]
  const secret=process.env.EORLIQ_R2_SAMPLE_READER_SECRET
  if(!version||!entry||version.kind!=='preview'||version.sha256!==entry.sha256||version.bytes!==entry.bytes||version.durationSeconds!==entry.durationSeconds)return denyPlayback(404)
  if(!secret||! /^[a-f0-9]{64}$/.test(secret)||!/^\/v1\/(aria|joziel|nayla)\/[a-z0-9-]+\.mp3$/.test(entry.path))return denyPlayback(503)
  return serveListeningCopy(request,{version,source:new URL(entry.path,origin),sourceHeaders:{Authorization:'Bearer '+secret}})
}
export const GET=serve
export const HEAD=serve

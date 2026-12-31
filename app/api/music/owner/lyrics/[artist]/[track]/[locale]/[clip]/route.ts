import {ownerKaraoke} from '@/lib/music/owner-karaoke-handlers'
export const dynamic='force-dynamic'
export const runtime='nodejs'
export async function GET(request:Request,{params}:{params:Promise<{artist:string;track:string;locale:string;clip:string}>}){
  const {artist,track,locale,clip}=await params
  return ownerKaraoke.record(request,artist,track,locale,clip)
}

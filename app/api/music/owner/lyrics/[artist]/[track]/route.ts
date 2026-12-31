import {ownerKaraoke} from '@/lib/music/owner-karaoke-handlers'
export const dynamic='force-dynamic'
export const runtime='nodejs'
export async function GET(request:Request,{params}:{params:Promise<{artist:string;track:string}>}){
  const {artist,track}=await params
  return ownerKaraoke.list(request,artist,track)
}

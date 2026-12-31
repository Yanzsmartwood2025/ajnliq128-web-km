import {ownerFullMusic} from '@/lib/music/owner-full-handlers'
export const dynamic='force-dynamic'
export const runtime='nodejs'
export async function GET(request:Request,{params}:{params:Promise<{artist:string;track:string;locale:string;part:string}>}){
  const {artist,track,locale,part}=await params
  return ownerFullMusic.part(request,artist+'/'+track+'/'+locale,part)
}

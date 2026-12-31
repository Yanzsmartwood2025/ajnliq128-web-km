import 'server-only'
import {adminAuth} from '@/lib/firebase-admin'
import {catalog,isArtistId} from './catalog'
import {makeOwnerFullMusicHandlers} from './owner-full-service.mjs'

const knownRoute=(id:string)=>{
  const [artist,track,locale,...rest]=id.split('/')
  return !rest.length&&(locale==='es'||locale==='en')&&isArtistId(artist)&&catalog[artist].tracks.some(t=>t.id===track)
}
export const ownerFullMusic=makeOwnerFullMusicHandlers({
  verifyToken:(token:string)=>adminAuth.verifyIdToken(token,true),
  getUser:(uid:string)=>adminAuth.getUser(uid),
  knownRoute,
  config:()=>({
    ownerOrigin:process.env.EORLIQ_OWNER_APP_ORIGIN,
    readerOrigin:process.env.EORLIQ_FULL_READER_ORIGIN,
    readerSecret:process.env.EORLIQ_FULL_READER_SECRET,
    manifest:process.env.EORLIQ_FULL_MANIFEST_JSON,
    manifestSha:process.env.EORLIQ_FULL_MANIFEST_SHA256,
  }),
})

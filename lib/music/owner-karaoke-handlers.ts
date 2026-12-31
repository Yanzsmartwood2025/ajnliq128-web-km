import 'server-only'
import {adminAuth} from '@/lib/firebase-admin'
import {catalog,isArtistId} from './catalog'
import {makeOwnerKaraokeHandlers} from './owner-karaoke-service.mjs'
export const ownerKaraoke=makeOwnerKaraokeHandlers({
  verifyToken:(token:string)=>adminAuth.verifyIdToken(token,true),
  getUser:(uid:string)=>adminAuth.getUser(uid),
  knownTrack:(artist:string,track:string)=>isArtistId(artist)&&catalog[artist].tracks.some(t=>t.id===track),
  config:()=>({
    ownerOrigin:process.env.EORLIQ_OWNER_APP_ORIGIN,
    readerOrigin:process.env.EORLIQ_FULL_READER_ORIGIN,
    readerSecret:process.env.EORLIQ_LYRICS_READER_SECRET,
    manifest:process.env.EORLIQ_KARAOKE_MANIFEST_JSON,
    manifestSha:process.env.EORLIQ_KARAOKE_MANIFEST_SHA256,
    fullManifest:process.env.EORLIQ_FULL_MANIFEST_JSON,
    fullManifestSha:process.env.EORLIQ_FULL_MANIFEST_SHA256,
  }),
})

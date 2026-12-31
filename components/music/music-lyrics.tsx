'use client'
import {useI18n} from '@/components/i18n-provider'
import type {Locale} from '@/lib/i18n'
import type {ArtistId,Track} from '@/lib/music/catalog'
import {useAuth} from '@/lib/auth-context'
import {auth} from '@/lib/firebase'
import {isOwnerCandidate,OWNER_APP_ORIGIN} from '@/lib/music/owner-full-client'
import {OwnerKaraoke,type KaraokePlayback} from './owner-karaoke'

// UI hint only. The server independently verifies the owner token and revocation.
export function usePrivateLyricsAccess(){
  const {user}=useAuth()
  return user&&isOwnerCandidate(user)&&auth?.currentUser?.uid===user.uid&&typeof window!=='undefined'&&window.location.origin===OWNER_APP_ORIGIN?user:null
}
export function LyricsLocked(){
  const {t}=useI18n()
  return <p className="music-lyrics-unavailable" data-lyrics-locked>{t('musicLyricsMemberPending')}</p>
}
/** No lyric text or private archive is transported in client catalog props. */
export function MusicLyrics({artist,track,preferred,playback,enabled=true}:{artist?:ArtistId;track:Track;preferred?:Locale;playback?:KaraokePlayback;enabled?:boolean}){
  const user=usePrivateLyricsAccess()
  const fallback=<LyricsLocked/>
  if(!enabled||!artist||!user)return fallback
  return <OwnerKaraoke key={user.uid+'/'+artist+'/'+track.id+'/'+(preferred??'')} user={user} artist={artist} track={track.id} preferred={preferred} playback={playback} fallback={fallback}/>
}

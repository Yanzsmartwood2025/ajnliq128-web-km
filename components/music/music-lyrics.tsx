'use client'
import {useI18n} from '@/components/i18n-provider'
import type {Locale} from '@/lib/i18n'
import {catalog,type ArtistId,type Track} from '@/lib/music/catalog'
import {useAuth} from '@/lib/auth-context'
import {auth} from '@/lib/firebase'
import {isOwnerEmail,OWNER_APP_ORIGIN} from '@/lib/music/owner-full-client'
import {OwnerKaraoke,type KaraokePlayback} from './owner-karaoke'

// UI hint only. The server independently verifies the owner token and revocation.
export function usePrivateLyricsAccess(){
  const {user}=useAuth()
  return user&&isOwnerEmail(user)&&isOwnerEmail(auth?.currentUser)&&auth?.currentUser?.uid===user.uid&&typeof window!=='undefined'&&window.location.origin===OWNER_APP_ORIGIN?user:null
}
export function LyricsLocked(){
  const {t}=useI18n()
  return <p className="music-lyrics-unavailable" data-lyrics-locked>{t('musicLyricsMemberPending')}</p>
}
/** No lyric text or private archive is transported in client catalog props. */
export function MusicLyrics({artist,track,preferred,playback,enabled=true,onLanguageChange,hasAudio}:{artist?:ArtistId;track:Track;preferred?:Locale;playback?:KaraokePlayback;enabled?:boolean;onLanguageChange?:(language:Locale)=>void;hasAudio?:(language:Locale)=>boolean}){
  const user=usePrivateLyricsAccess()
  const {user:session}=useAuth()
  const {t,locale}=useI18n()
  const fallback=<LyricsLocked/>
  if(!enabled||!artist)return fallback
  if(!user){
    if(session&&isOwnerEmail(session)&&typeof window!=='undefined'){
      return <p className="music-lyrics-unavailable" role="status">{window.location.origin===OWNER_APP_ORIGIN?t('sessionChecking'):<a href="https://ajnliq128.com/eorliq128">{new URL(OWNER_APP_ORIGIN).hostname}</a>}</p>
    }
    return fallback
  }
  return <OwnerKaraoke key={user.uid+'/'+artist+'/'+track.id+'/'+(preferred??'')} user={user} artist={artist} track={track.id} preferred={preferred} playback={playback} fallback={fallback} onLanguageChange={onLanguageChange} hasAudio={hasAudio} art={track.cover??catalog[artist].album?.localizedCovers?.[locale]??catalog[artist].album?.cover??catalog[artist].portrait}/>
}

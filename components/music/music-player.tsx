'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '@/components/i18n-provider'
import { publicPlayback } from '@/lib/music/catalog'
import { artistContext, canonicalSelection, resolvePublicTrack, selectionRef, trackDetails, type Selection } from '@/lib/music/player-catalog'
import { MusicTransport, initialPlayerSnapshot, favoriteKey, loadMusicPreferences, saveMusicPreferences, type PlayerSnapshot } from '@/lib/music/player-engine'
import { createMediaSessionBridge } from '@/lib/music/media-session'
import { MusicNowPlaying,type PlayerView } from './music-now-playing'

type Context = { selection: Selection|null; playing:boolean; favorites:string[]; select:(next:Selection)=>void; play:(next:Selection)=>void; toggle:()=>void; enqueue:(next:Selection)=>void; toggleFavorite:(next:Selection)=>void; showQueue:()=>void }
const noop=()=>{}
const MusicContext = createContext<Context>({ selection:null,playing:false,favorites:[],select:noop,play:noop,toggle:noop,enqueue:noop,toggleFavorite:noop,showQueue:noop })
export const useMusic = () => useContext(MusicContext)

export function MusicPlayerProvider({ children }: { children: ReactNode }) {
  const audio=useRef<HTMLAudioElement>(null)
  const transport=useRef<MusicTransport|null>(null)
  const session=useRef<ReturnType<typeof createMediaSessionBridge>|null>(null)
  const [snapshot,setSnapshot]=useState<PlayerSnapshot>(initialPlayerSnapshot)
  const [favorites,setFavorites]=useState<string[]>([])
  const [preferencesReady,setPreferencesReady]=useState(false)
  const [view,setView]=useState<PlayerView>(null)
  const {t,locale}=useI18n()
  const select=useCallback((next:Selection)=>{const ref=selectionRef(next);if(!canonicalSelection(ref))return;transport.current?.select(ref);setView('player')},[])
  const play=useCallback((next:Selection)=>{const ref=selectionRef(next);if(!canonicalSelection(ref))return;transport.current?.play(ref,artistContext(ref))},[])
  const toggle=useCallback(()=>{transport.current?.toggle()},[])
  const enqueue=useCallback((next:Selection)=>{const ref=selectionRef(next);if(!canonicalSelection(ref))return;if(transport.current?.enqueue(ref))setView('queue')},[])
  const toggleFavorite=useCallback((next:Selection)=>{
    const ref=selectionRef(next);if(!canonicalSelection(ref))return
    const key=favoriteKey(ref)
    setFavorites(old=>old.includes(key)?old.filter(value=>value!==key):[...old,key].slice(-200))
  },[])
  const showQueue=useCallback(()=>setView('queue'),[])
  useEffect(()=>{
    if(!audio.current)return
    const player=new MusicTransport(audio.current,resolvePublicTrack,setSnapshot)
    transport.current=player
    try{
      const pref=loadMusicPreferences(window.localStorage)
      setFavorites(pref.favorites)
      player.hydratePreferences(pref.volume,pref.muted)
    }catch{}
    setPreferencesReady(true)
    let nativeSession:MediaSession|null=null
    try{nativeSession='mediaSession' in navigator?navigator.mediaSession:null}catch{}
    const bridge=createMediaSessionBridge(nativeSession,{
      play:()=>{player.resume()},pause:()=>player.pause(),stop:()=>player.stop(),previous:()=>{player.previous()},next:()=>{player.next()},seek:value=>{player.seek(value)},seekBy:value=>{player.seekBy(value)}
    },init=>typeof MediaMetadata==='function'?new MediaMetadata(init):null)
    session.current=bridge
    return ()=>{
      bridge.destroy();session.current=null
      player.destroy();transport.current=null
    }
  },[])
  useEffect(()=>{
    if(preferencesReady){try{saveMusicPreferences(window.localStorage,{volume:snapshot.volume,muted:snapshot.muted,favorites})}catch{}}
  },[preferencesReady,snapshot.volume,snapshot.muted,favorites])
  const current=snapshot.current
  const selection=useMemo(()=>canonicalSelection(current?.ref??null),[current])
  useEffect(()=>{
    if(!session.current)return
    const info=selection&&snapshot.loaded&&publicPlayback(selection.track,selection.locale)?trackDetails(selection,locale):null
    session.current.update({
      track:info&&current?{key:String(current.id),title:info.originalTitle?info.title+' ('+info.originalTitle+')':info.title,artist:info.artist,album:info.album,artwork:info.cover.startsWith('/assets/')?new URL(info.cover,window.location.origin).href:undefined}:null,
      playing:snapshot.playing,duration:snapshot.duration,position:snapshot.position,playbackRate:audio.current?.playbackRate
    })
  },[selection,current,locale,snapshot.loaded,snapshot.playing,snapshot.duration,snapshot.position])
  const active=snapshot.playing||snapshot.pending
  const value=useMemo(()=>({selection,playing:active,favorites,select,play,toggle,enqueue,toggleFavorite,showQueue}),[selection,active,favorites,select,play,toggle,enqueue,toggleFavorite,showQueue])
  return <MusicContext.Provider value={value}>
    {children}
    <audio ref={audio} preload="none" controlsList="nodownload" onContextMenu={event=>event.preventDefault()} draggable={false} className="music-native-audio" aria-label={t('musicPlayer')} aria-hidden="true" tabIndex={-1} data-music-transport
      onPlay={()=>transport.current?.event('play')} onPlaying={()=>transport.current?.event('playing')} onPause={()=>transport.current?.event('pause')}
      onEnded={()=>transport.current?.event('ended')} onError={()=>transport.current?.event('error')} onTimeUpdate={()=>transport.current?.event('timeupdate')}
      onLoadedMetadata={()=>transport.current?.event('loadedmetadata')} onDurationChange={()=>transport.current?.event('durationchange')} onVolumeChange={()=>transport.current?.event('volumechange')}
      onWaiting={()=>transport.current?.event('waiting')} onSeeking={()=>transport.current?.event('seeking')} onSeeked={()=>transport.current?.event('seeked')}/>
    <MusicNowPlaying snapshot={snapshot} selection={selection} view={view} setView={setView} transport={transport.current}
      favorite={!!selection&&favorites.includes(favoriteKey(selectionRef(selection)))} onFavorite={()=>{if(selection)toggleFavorite(selection)}}/>
  </MusicContext.Provider>
}

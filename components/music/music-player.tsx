'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '@/components/i18n-provider'
import { artistContext, canonicalSelection, resolvePublicTrack, selectionRef, trackDetails, type Selection } from '@/lib/music/player-catalog'
import { MusicTransport, initialPlayerSnapshot, favoriteKey, loadMusicPreferences, saveMusicPreferences, type PlayerSnapshot,type PlaybackAsset,trackKey } from '@/lib/music/player-engine'
import { createMediaSessionBridge } from '@/lib/music/media-session'
import { MusicNowPlaying,type PlayerView } from './music-now-playing'
import {useOwnerMusic} from './owner-music'

type Context = { selection: Selection|null; playing:boolean; favorites:string[]; select:(next:Selection)=>void; play:(next:Selection)=>void; toggle:()=>void; enqueue:(next:Selection)=>void; toggleFavorite:(next:Selection)=>void; showQueue:()=>void; asset:(next:Selection)=>PlaybackAsset|null }
const noop=()=>{}
const MusicContext = createContext<Context>({ selection:null,playing:false,favorites:[],select:noop,play:noop,toggle:noop,enqueue:noop,toggleFavorite:noop,showQueue:noop,asset:()=>null })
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
  const owner=useOwnerMusic(),ownerRef=useRef(owner);ownerRef.current=owner
  const resolve=useCallback((ref:ReturnType<typeof selectionRef>)=>canonicalSelection(ref)?ownerRef.current.asset(trackKey(ref))??resolvePublicTrack(ref):null,[])
  const asset=useCallback((value:Selection)=>resolve(selectionRef(value)),[resolve])
  const select=useCallback((next:Selection)=>{const ref=selectionRef(next);if(!canonicalSelection(ref))return;ownerRef.current.expire();transport.current?.select(ref);setView('player')},[])
  const play=useCallback((next:Selection)=>{const ref=selectionRef(next);if(!canonicalSelection(ref))return;ownerRef.current.expire();transport.current?.play(ref,artistContext(ref,resolve))},[resolve])
  const toggle=useCallback(()=>{ownerRef.current.expire();transport.current?.toggle()},[])
  const enqueue=useCallback((next:Selection)=>{const ref=selectionRef(next);if(!canonicalSelection(ref))return;ownerRef.current.expire();if(transport.current?.enqueue(ref))setView('queue')},[])
  const toggleFavorite=useCallback((next:Selection)=>{
    const ref=selectionRef(next);if(!canonicalSelection(ref))return
    const key=favoriteKey(ref)
    setFavorites(old=>old.includes(key)?old.filter(value=>value!==key):[...old,key].slice(-200))
  },[])
  const showQueue=useCallback(()=>setView('queue'),[])
  useEffect(()=>{
    if(!audio.current)return
    const player=new MusicTransport(audio.current,resolve,setSnapshot)
    transport.current=player
    let prior=ownerRef.current.isActive()
    const unsubscribe=ownerRef.current.subscribe(()=>{
      const active=ownerRef.current.isActive()
      if(active!==prior){prior=active;player.resetAccess();setView(null)}
    })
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
      unsubscribe();bridge.destroy();session.current=null
      player.destroy();transport.current=null
    }
  },[resolve])
  useEffect(()=>{
    if(preferencesReady){try{saveMusicPreferences(window.localStorage,{volume:snapshot.volume,muted:snapshot.muted,favorites})}catch{}}
  },[preferencesReady,snapshot.volume,snapshot.muted,favorites])
  const current=snapshot.current
  const selection=useMemo(()=>canonicalSelection(current?.ref??null),[current])
  useEffect(()=>{
    if(!session.current)return
    const info=selection&&snapshot.loaded&&asset(selection)?trackDetails(selection,locale):null
    session.current.update({
      track:info&&current?{key:String(current.id),title:info.originalTitle?info.title+' ('+info.originalTitle+')':info.title,artist:info.artist,album:info.album,artwork:info.cover.startsWith('/assets/')?new URL(info.cover,window.location.origin).href:undefined}:null,
      playing:snapshot.playing,duration:snapshot.duration,position:snapshot.position,playbackRate:audio.current?.playbackRate
    })
  },[selection,current,locale,snapshot.loaded,snapshot.playing,snapshot.duration,snapshot.position,asset,owner.snapshot.active])
  const active=snapshot.playing||snapshot.pending
  const value=useMemo(()=>({selection,playing:active,favorites,select,play,toggle,enqueue,toggleFavorite,showQueue,asset}),[selection,active,favorites,select,play,toggle,enqueue,toggleFavorite,showQueue,asset,owner.snapshot.active])
  const audioEvent=(type:Parameters<MusicTransport['event']>[0])=>{
    ownerRef.current.expire();const player=transport.current;if(!player)return
    const wasOwner=player.isOwnerSource();player.event(type)
    if(wasOwner&&(type==='error'||player.getSnapshot().error==='invalid-media'))ownerRef.current.playbackFailed()
  }
  return <MusicContext.Provider value={value}>
    {children}
    <audio ref={audio} preload="none" controlsList="nodownload" onContextMenu={event=>event.preventDefault()} draggable={false} className="music-native-audio" aria-label={t('musicPlayer')} aria-hidden="true" tabIndex={-1} data-music-transport
      onPlay={()=>audioEvent('play')} onPlaying={()=>audioEvent('playing')} onPause={()=>audioEvent('pause')}
      onEnded={()=>audioEvent('ended')} onError={()=>audioEvent('error')} onTimeUpdate={()=>audioEvent('timeupdate')}
      onLoadedMetadata={()=>audioEvent('loadedmetadata')} onDurationChange={()=>audioEvent('durationchange')} onVolumeChange={()=>audioEvent('volumechange')}
      onWaiting={()=>audioEvent('waiting')} onSeeking={()=>audioEvent('seeking')} onSeeked={()=>audioEvent('seeked')}/>
    <MusicNowPlaying snapshot={snapshot} selection={selection} asset={selection?asset(selection):null} view={view} setView={setView} transport={transport.current}
      favorite={!!selection&&favorites.includes(favoriteKey(selectionRef(selection)))} onFavorite={()=>{if(selection)toggleFavorite(selection)}}/>
  </MusicContext.Provider>
}

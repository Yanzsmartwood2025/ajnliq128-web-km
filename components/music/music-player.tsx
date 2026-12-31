'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '@/components/i18n-provider'
import { useAuth } from '@/lib/auth-context'
import { auth } from '@/lib/firebase'
import { OwnerFullClient,isOwnerCandidate,OWNER_APP_ORIGIN } from '@/lib/music/owner-full-client'
import { publicPlayback } from '@/lib/music/catalog'
import { artistContext, canonicalSelection, resolvePublicTrack, selectionRef, trackDetails, type Selection } from '@/lib/music/player-catalog'
import { MusicTransport, initialPlayerSnapshot, favoriteKey, trackKey, loadMusicPreferences, saveMusicPreferences, type PlayerSnapshot } from '@/lib/music/player-engine'
import { createMediaSessionBridge } from '@/lib/music/media-session'
import { MusicNowPlaying,type PlayerView } from './music-now-playing'

type Context = { selection: Selection|null; playing:boolean; favorites:string[]; select:(next:Selection)=>void; play:(next:Selection)=>void; toggle:()=>void; enqueue:(next:Selection)=>void; toggleFavorite:(next:Selection)=>void; showQueue:()=>void; canOwnerFull:(next:Selection)=>boolean; prepareOwnerFull:(next:Selection)=>void; ownerFullActive:string|null; ownerFullLoading:string|null; ownerFullError:string|null }
const noop=()=>{}
const MusicContext = createContext<Context>({ selection:null,playing:false,favorites:[],select:noop,play:noop,toggle:noop,enqueue:noop,toggleFavorite:noop,showQueue:noop,canOwnerFull:()=>false,prepareOwnerFull:noop,ownerFullActive:null,ownerFullLoading:null,ownerFullError:null })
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
  const {user}=useAuth()
  const owner=useRef<OwnerFullClient|null>(null)
  const pendingOwner=useRef<string|null>(null)
  const [ownerCatalogReady,setOwnerCatalogReady]=useState(false)
  const [ownerFullActive,setOwnerFullActive]=useState<string|null>(null)
  const [ownerFullLoading,setOwnerFullLoading]=useState<string|null>(null)
  const [ownerFullError,setOwnerFullError]=useState<string|null>(null)
  const cancelOwnerLoad=useCallback(()=>{
    if(!pendingOwner.current)return
    pendingOwner.current=null;owner.current?.cancel();setOwnerFullLoading(null)
  },[])
  const canOwnerFull=useCallback((next:Selection)=>ownerCatalogReady&&!!owner.current?.has(selectionRef(next)),[ownerCatalogReady])
  const prepareOwnerFull=useCallback((next:Selection)=>{
    const ref=selectionRef(next),id=trackKey(ref),client=owner.current,player=transport.current
    if(!canonicalSelection(ref)||!client?.has(ref)||!player)return
    if(client.resolve(ref)){setView('player');return}
    cancelOwnerLoad()
    player.stop();client.release();setOwnerFullActive(null);player.select(ref)
    pendingOwner.current=id;setOwnerFullLoading(id);setOwnerFullError(null)
    void client.prepare(ref).then(ok=>{
      if(owner.current!==client||pendingOwner.current!==id||!client.allowed())return
      pendingOwner.current=null;setOwnerFullLoading(null)
      if(!ok||!player.prepareOwner(ref,artistContext(ref))){client.release();setOwnerFullError(id);return}
      setOwnerFullActive(id);setView('player')
      // No autoplay after asynchronous buffering: the existing play control
      // is the next user gesture, including on restrictive mobile browsers.
    })
  },[cancelOwnerLoad])
  const select=useCallback((next:Selection)=>{const ref=selectionRef(next);if(!canonicalSelection(ref))return;cancelOwnerLoad();transport.current?.select(ref);setView('player')},[cancelOwnerLoad])
  const play=useCallback((next:Selection)=>{const ref=selectionRef(next);if(!canonicalSelection(ref))return;cancelOwnerLoad();transport.current?.play(ref,artistContext(ref))},[cancelOwnerLoad])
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
    const player=new MusicTransport(audio.current,ref=>owner.current?.resolve(ref)??resolvePublicTrack(ref),state=>{
      const id=state.current?trackKey(state.current.ref):null
      if(pendingOwner.current&&pendingOwner.current!==id)cancelOwnerLoad()
      if(owner.current?.activeId&&owner.current.activeId!==id){owner.current.release();setOwnerFullActive(null)}
      setSnapshot(state)
    })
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
  },[cancelOwnerLoad])
  useEffect(()=>{
    setOwnerCatalogReady(false);setOwnerFullLoading(null);setOwnerFullActive(null);setOwnerFullError(null)
    if(!user||!isOwnerCandidate(user)||window.location.origin!==OWNER_APP_ORIGIN)return
    const client=new OwnerFullClient(user,()=>auth?.currentUser,()=>window.location.origin)
    owner.current=client
    void client.loadCatalog().then(ok=>{if(owner.current===client&&client.allowed())setOwnerCatalogReady(ok)})
    return ()=>{
      const wasActive=!!client.activeId
      client.destroy()
      if(owner.current===client){owner.current=null;pendingOwner.current=null}
      if(wasActive)transport.current?.stop()
    }
  },[user])
  useEffect(()=>{
    if(preferencesReady){try{saveMusicPreferences(window.localStorage,{volume:snapshot.volume,muted:snapshot.muted,favorites})}catch{}}
  },[preferencesReady,snapshot.volume,snapshot.muted,favorites])
  const current=snapshot.current
  const selection=useMemo(()=>canonicalSelection(current?.ref??null),[current])
  useEffect(()=>{
    if(!session.current)return
    const info=selection&&snapshot.loaded&&(publicPlayback(selection.track,selection.locale)||ownerFullActive===trackKey(selectionRef(selection)))?trackDetails(selection,locale):null
    session.current.update({
      track:info&&current?{key:String(current.id),title:info.title,artist:info.artist,album:info.album,artwork:info.cover.startsWith('/assets/')?new URL(info.cover,window.location.origin).href:undefined}:null,
      playing:snapshot.playing,duration:snapshot.duration,position:snapshot.position,playbackRate:audio.current?.playbackRate
    })
  },[selection,current,locale,snapshot.loaded,snapshot.playing,snapshot.duration,snapshot.position,ownerFullActive])
  const active=snapshot.playing||snapshot.pending
  const value=useMemo(()=>({selection,playing:active,favorites,select,play,toggle,enqueue,toggleFavorite,showQueue,canOwnerFull,prepareOwnerFull,ownerFullActive,ownerFullLoading,ownerFullError}),[selection,active,favorites,select,play,toggle,enqueue,toggleFavorite,showQueue,canOwnerFull,prepareOwnerFull,ownerFullActive,ownerFullLoading,ownerFullError])
  return <MusicContext.Provider value={value}>
    {children}
    <audio ref={audio} preload="none" controlsList="nodownload" onContextMenu={event=>event.preventDefault()} draggable={false} className="music-native-audio" aria-label={t('musicPlayer')} aria-hidden="true" tabIndex={-1} data-music-transport
      onPlay={()=>transport.current?.event('play')} onPlaying={()=>transport.current?.event('playing')} onPause={()=>transport.current?.event('pause')}
      onEnded={()=>transport.current?.event('ended')} onError={()=>transport.current?.event('error')} onTimeUpdate={()=>transport.current?.event('timeupdate')}
      onLoadedMetadata={()=>transport.current?.event('loadedmetadata')} onDurationChange={()=>transport.current?.event('durationchange')} onVolumeChange={()=>transport.current?.event('volumechange')}
      onWaiting={()=>transport.current?.event('waiting')} onSeeking={()=>transport.current?.event('seeking')} onSeeked={()=>transport.current?.event('seeked')}/>
    <MusicNowPlaying snapshot={snapshot} selection={selection} view={view} setView={setView} transport={transport.current}
      ownerFull={!!selection&&ownerFullActive===trackKey(selectionRef(selection))}
      ownerMasterSha256={owner.current?.activeMasterSha256??null}
      favorite={!!selection&&favorites.includes(favoriteKey(selectionRef(selection)))} onFavorite={()=>{if(selection)toggleFavorite(selection)}}/>
  </MusicContext.Provider>
}

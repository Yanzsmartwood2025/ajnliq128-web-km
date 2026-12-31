'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '@/components/i18n-provider'
import { useAuth } from '@/lib/auth-context'
import { auth } from '@/lib/firebase'
import { OwnerFullClient,isOwnerEmail,OWNER_APP_ORIGIN,type OwnerTransferFailure } from '@/lib/music/owner-full-client'
import { publicPlayback } from '@/lib/music/catalog'
import { artistContext, canonicalSelection, resolvePublicTrack, selectionRef, trackDetails, type Selection } from '@/lib/music/player-catalog'
import { MusicTransport, initialPlayerSnapshot, favoriteKey, trackKey, loadMusicPreferences, saveMusicPreferences, type PlayerSnapshot,type TrackRef } from '@/lib/music/player-engine'
import { createMediaSessionBridge } from '@/lib/music/media-session'
import { MusicNowPlaying,type PlayerView } from './music-now-playing'

type OwnerCatalogStatus='inactive'|'loading'|'ready'|'error'
type Context = {ownerCatalogError:'auth'|'verification'|'unavailable'|'origin'|null;ownerCatalogStatus:OwnerCatalogStatus;retryOwnerCatalog:()=>void;ownerDuration:(next:Selection)=>number|null; selection: Selection|null; playing:boolean; favorites:string[]; select:(next:Selection)=>void; changeVersion:(next:Selection)=>void; play:(next:Selection)=>void; toggle:()=>void; enqueue:(next:Selection)=>void; toggleFavorite:(next:Selection)=>void; showQueue:()=>void; canOwnerFull:(next:Selection)=>boolean; prepareOwnerFull:(next:Selection)=>void; ownerFullActive:string|null; ownerFullLoading:string|null; ownerFullError:string|null;ownerFullFailure:OwnerTransferFailure|null }
const noop=()=>{}
const MusicContext = createContext<Context>({ownerCatalogError:null,ownerCatalogStatus:'inactive',retryOwnerCatalog:noop,ownerDuration:()=>null, selection:null,playing:false,favorites:[],select:noop,changeVersion:noop,play:noop,toggle:noop,enqueue:noop,toggleFavorite:noop,showQueue:noop,canOwnerFull:()=>false,prepareOwnerFull:noop,ownerFullActive:null,ownerFullLoading:null,ownerFullError:null,ownerFullFailure:null })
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
  const [ownerCatalogError,setOwnerCatalogError]=useState<'auth'|'verification'|'unavailable'|'origin'|null>(null)
  const [ownerCatalogStatus,setOwnerCatalogStatus]=useState<OwnerCatalogStatus>('inactive')
  const catalogStatus=useRef<OwnerCatalogStatus>('inactive')
  const ownerExpected=useRef(false);ownerExpected.current=isOwnerEmail(user)
  const userEmailUnconfirmed=useRef(false);userEmailUnconfirmed.current=!!user&&!user.emailVerified
  const deferResume=useRef<(ref:TrackRef)=>boolean>(()=>false)
  const updateCatalogStatus=useCallback((status:OwnerCatalogStatus)=>{catalogStatus.current=status;setOwnerCatalogStatus(status)},[])
  const [ownerFullActive,setOwnerFullActive]=useState<string|null>(null)
  const [ownerFullLoading,setOwnerFullLoading]=useState<string|null>(null)
  const [ownerFullFailure,setOwnerFullFailure]=useState<OwnerTransferFailure|null>(null)
  const [ownerFullError,setOwnerFullError]=useState<string|null>(null)
  const cancelOwnerLoad=useCallback(()=>{
    if(!pendingOwner.current)return
    pendingOwner.current=null;owner.current?.cancel();setOwnerFullLoading(null)
  },[])
  const ownerDuration=useCallback((next:Selection)=>ownerCatalogStatus==='ready'?owner.current?.entry(selectionRef(next))?.durationSeconds??null:null,[ownerCatalogStatus])
  const canOwnerFull=useCallback((next:Selection)=>ownerDuration(next)!==null,[ownerDuration])
  const playbackContext=useCallback((ref:TrackRef)=>{
    const client=owner.current
    return catalogStatus.current==='ready'&&client?.allowed()&&client.has(ref)?artistContext(ref,item=>client.has(item)):artistContext(ref)
  },[])
  const prepareOwnerFull=useCallback((next:Selection)=>{
    const ref=selectionRef(next),id=trackKey(ref),client=owner.current,player=transport.current
    if(!canonicalSelection(ref)||!client?.has(ref)||!player)return
    if(client.resolve(ref)){player.play(ref,playbackContext(ref));return}
    if(pendingOwner.current===id)return
    cancelOwnerLoad()
    const sameCurrent=player.getSnapshot().current&&trackKey(player.getSnapshot().current!.ref)===id
    player.stop();client.release();setOwnerFullActive(null);player.select(ref)
    pendingOwner.current=id;setOwnerFullLoading(id);setOwnerFullError(null);setOwnerFullFailure(null)
    const entry=client.entry(ref);if(entry)player.setOwnerExpectedDuration(ref,entry.durationSeconds)
    void client.prepare(ref).then(ok=>{
      if(owner.current!==client||pendingOwner.current!==id||!client.allowed())return
      pendingOwner.current=null;setOwnerFullLoading(null)
      if(!ok||!(sameCurrent?player.refreshOwnerCurrent():player.prepareOwner(ref,playbackContext(ref)))){client.release();setOwnerFullError(id);setOwnerFullFailure(client.prepareFailure??'M-DEVICE');return}
      setOwnerFullActive(id)
      // The user explicitly requested playback; browsers permitting deferred media
      // gestures start now. If denied, the verified buffer remains ready for Play.
      player.resume()
    })
  },[cancelOwnerLoad,playbackContext])
  deferResume.current=(ref)=>{
    if(!ownerExpected.current)return false
    if(catalogStatus.current!=='ready')return true
    const client=owner.current
    if(!client?.has(ref)||client.resolve(ref))return false
    const next=canonicalSelection(ref)
    if(next)prepareOwnerFull(next)
    return true
  }
  const retryOwnerCatalog=useCallback(()=>{
    const client=owner.current
    if(!client?.allowed()){if(ownerExpected.current){setOwnerCatalogError(window.location.origin===OWNER_APP_ORIGIN?'auth':'origin');updateCatalogStatus('error')}return}
    setOwnerCatalogError(null);updateCatalogStatus('loading')
    void client.loadCatalog().then(ok=>{if(owner.current===client&&client.allowed()){setOwnerCatalogError(ok?null:client.catalogFailure==='auth'&&userEmailUnconfirmed.current?'verification':client.catalogFailure??'unavailable');updateCatalogStatus(ok?'ready':'error')}})
  },[updateCatalogStatus])
  const select=useCallback((next:Selection)=>{const ref=selectionRef(next);if(!canonicalSelection(ref))return;cancelOwnerLoad();transport.current?.select(ref);setView('player')},[cancelOwnerLoad])
  const play=useCallback((next:Selection)=>{
    const ref=selectionRef(next);if(!canonicalSelection(ref))return
    if(ownerExpected.current&&catalogStatus.current!=='ready')return
    if(pendingOwner.current===trackKey(ref))return
    cancelOwnerLoad()
    transport.current?.play(ref,playbackContext(ref))
  },[cancelOwnerLoad,playbackContext])
  // A deliberate language switch applies to this exact currently selected song,
  // never an unrelated song. Missing audio stops the old locale instead of
  // leaving its recording under the new lyrics.
  const changeVersion=useCallback((next:Selection)=>{
    const ref=selectionRef(next),player=transport.current,state=player?.getSnapshot(),current=state?.current?.ref
    if(!player||!current||!canonicalSelection(ref)||current.artist!==ref.artist||current.trackId!==ref.trackId||current.locale===ref.locale)return
    const wasActive=!!(state.playing||state.pending||pendingOwner.current)
    const available=!!publicPlayback(next.track,ref.locale)||!!owner.current?.has(ref)
    cancelOwnerLoad()
    if(wasActive&&available&&(!ownerExpected.current||catalogStatus.current==='ready')){player.play(ref,playbackContext(ref));return}
    player.stop();player.select(ref)
  },[cancelOwnerLoad,playbackContext])
  const toggle=useCallback(()=>{
    if(pendingOwner.current)return
    const player=transport.current,state=player?.getSnapshot()
    if(!player||!state?.current)return
    if(state.playing||state.pending)player.pause()
    else player.play(state.current.ref,playbackContext(state.current.ref))
  },[playbackContext])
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
    },undefined,ref=>deferResume.current(ref),ref=>catalogStatus.current==='ready'&&!!owner.current?.has(ref))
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
    setOwnerCatalogError(null);updateCatalogStatus('inactive');setOwnerFullLoading(null);setOwnerFullActive(null);setOwnerFullError(null);setOwnerFullFailure(null)
    if(!user||!isOwnerEmail(user))return
    if(window.location.origin!==OWNER_APP_ORIGIN){setOwnerCatalogError('origin');updateCatalogStatus('error');return}
    const client=new OwnerFullClient(user,()=>auth?.currentUser,()=>window.location.origin)
    owner.current=client
    retryOwnerCatalog()
    return ()=>{
      const wasActive=!!client.activeId
      client.destroy()
      if(owner.current===client){owner.current=null;pendingOwner.current=null}
      if(wasActive)transport.current?.stop()
    }
  },[user,retryOwnerCatalog,updateCatalogStatus])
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
  const value=useMemo(()=>({ownerCatalogError,ownerCatalogStatus,retryOwnerCatalog,ownerDuration,selection,playing:active,favorites,select,changeVersion,play,toggle,enqueue,toggleFavorite,showQueue,canOwnerFull,prepareOwnerFull,ownerFullActive,ownerFullLoading,ownerFullError,ownerFullFailure}),[ownerCatalogError,ownerCatalogStatus,retryOwnerCatalog,ownerDuration,selection,active,favorites,select,changeVersion,play,toggle,enqueue,toggleFavorite,showQueue,canOwnerFull,prepareOwnerFull,ownerFullActive,ownerFullLoading,ownerFullError,ownerFullFailure])
  return <MusicContext.Provider value={value}>
    {children}
    <audio ref={audio} preload="none" controlsList="nodownload" onContextMenu={event=>event.preventDefault()} draggable={false} className="music-native-audio" aria-label={t('musicPlayer')} aria-hidden="true" tabIndex={-1} data-music-transport
      onPlay={()=>transport.current?.event('play')} onPlaying={()=>transport.current?.event('playing')} onPause={()=>transport.current?.event('pause')}
      onEnded={()=>transport.current?.event('ended')} onError={()=>transport.current?.event('error')} onTimeUpdate={()=>transport.current?.event('timeupdate')}
      onLoadedMetadata={()=>transport.current?.event('loadedmetadata')} onDurationChange={()=>transport.current?.event('durationchange')} onVolumeChange={()=>transport.current?.event('volumechange')}
      onWaiting={()=>transport.current?.event('waiting')} onSeeking={()=>transport.current?.event('seeking')} onSeeked={()=>transport.current?.event('seeked')}/>
    <MusicNowPlaying snapshot={snapshot} selection={selection} view={view} setView={setView} transport={transport.current}
      onToggle={toggle}
      hasLyricAudio={language=>!!selection&&(!!publicPlayback(selection.track,language)||canOwnerFull({...selection,locale:language}))}
      onLyricLanguageChange={language=>{if(selection)changeVersion({...selection,locale:language})}}
      ownerPreparing={!!ownerFullLoading}
      ownerFailure={selection&&ownerFullError===trackKey(selectionRef(selection))?ownerFullFailure:null}
      ownerAvailable={!!selection&&canOwnerFull(selection)}
      ownerFull={!!selection&&ownerFullActive===trackKey(selectionRef(selection))}
      ownerMasterSha256={owner.current?.activeMasterSha256??null}
      favorite={!!selection&&favorites.includes(favoriteKey(selectionRef(selection)))} onFavorite={()=>{if(selection)toggleFavorite(selection)}}/>
  </MusicContext.Provider>
}

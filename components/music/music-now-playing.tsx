'use client'
import { useEffect, useRef } from 'react'
import { Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, ListMusic, Volume2, VolumeX, Heart, ChevronDown, Maximize2, X, ArrowUp, ArrowDown, Music2, CircleStop } from 'lucide-react'
import { useI18n } from '@/components/i18n-provider'
import { timeLabel, publicPlayback } from '@/lib/music/catalog'
import type { PlayerSnapshot, MusicTransport } from '@/lib/music/player-engine'
import { canonicalSelection, trackDetails, type Selection } from '@/lib/music/player-catalog'
import type {OwnerTransferFailure} from '@/lib/music/owner-full-client'
import type { Locale,MessageKey } from '@/lib/i18n'
import { MusicLyrics } from './music-lyrics'

export type PlayerView = 'player'|'queue'|null
type Props={snapshot:PlayerSnapshot; selection:Selection|null; view:PlayerView; setView:(view:PlayerView)=>void; transport:MusicTransport|null; favorite:boolean; onFavorite:()=>void;ownerPreparing?:boolean;ownerFailure?:OwnerTransferFailure|null;ownerAvailable?:boolean;onToggle:()=>void;ownerFull?:boolean;ownerMasterSha256?:string|null;onLyricLanguageChange?:(language:Locale)=>void;hasLyricAudio?:(language:Locale)=>boolean}
function IconButton({label,children,onClick,disabled=false,pressed,className=''}:{label:string;children:React.ReactNode;onClick:()=>void;disabled?:boolean;pressed?:boolean;className?:string}){
  return <button type="button" className={'music-icon-button '+className} aria-label={label} title={label} disabled={disabled} aria-pressed={pressed} onClick={onClick}>{children}</button>
}
export function MusicNowPlaying({snapshot,selection,view,setView,transport,favorite,onFavorite,ownerFull=false,ownerMasterSha256=null,ownerPreparing=false,ownerAvailable=false,ownerFailure=null,onToggle,onLyricLanguageChange,hasLyricAudio}:Props){
  const { t, locale }=useI18n()
  const dialog=useRef<HTMLDialogElement>(null)
  const opener=useRef<HTMLElement|null>(null)
  const meta=selection?trackDetails(selection,locale):null
  const asset=selection?publicPlayback(selection.track,selection.locale):null
  const canPlay=(!!asset||ownerFull||ownerAvailable)&&!!transport,active=snapshot.playing||snapshot.pending
  const canPrevious=canPlay&&(snapshot.history.length>0||snapshot.position>0)
  const canNext=!!transport&&(snapshot.queue.length>0||(snapshot.repeat==='all'&&(snapshot.history.length>0||canPlay)))
  const repeatLabel:MessageKey=snapshot.repeat==='off'?'musicRepeatOff':snapshot.repeat==='all'?'musicRepeatAll':'musicRepeatOne'
  const playLabel=t(active?'musicPause':'musicPlay')
  const close=()=>setView(null)
  useEffect(()=>{
    const el=dialog.current;if(!el)return
    if(view&&!el.open){opener.current=document.activeElement instanceof HTMLElement?document.activeElement:null;try{el.showModal()}catch{}}
    if(!view&&el.open){el.close();opener.current?.focus()}
  },[view])
  const playButton=(large=false)=><IconButton label={playLabel} disabled={!canPlay||ownerPreparing} onClick={onToggle} className={'music-play-toggle '+(large?'music-play-large':'')}>{active?<Pause size={large?30:21} fill="currentColor"/>:<Play size={large?30:21} fill="currentColor"/>}</IconButton>
  const timeline=(mini=false)=><div className={'music-timeline '+(mini?'music-timeline-mini':'')}>
    <span className="music-time">{timeLabel(snapshot.position)}</span>
    <input type="range" min={0} max={snapshot.duration>0?snapshot.duration:1} step=".1" value={Math.min(snapshot.position,snapshot.duration||0)}
      disabled={!snapshot.loaded||snapshot.duration<=0} aria-label={t('musicSeek')} aria-valuetext={timeLabel(snapshot.position)}
      onChange={e=>transport?.seek(Number(e.currentTarget.value))} />
    <span className="music-time">{timeLabel(snapshot.duration)}</span>
  </div>
  const queueList=()=> <>
    <div className="music-queue-head"><h3>{t('musicQueue')}</h3><button type="button" className="music-text-button" disabled={!snapshot.queue.length} onClick={()=>transport?.clearQueue()}>{t('musicClearQueue')}</button></div>
    {!snapshot.queue.length&&<p className="music-muted-copy">{t('musicQueueEmpty')}</p>}
    <ol className="music-queue-list">{snapshot.queue.map((item,i)=>{
      const song=canonicalSelection(item.ref);if(!song)return null
      const info=trackDetails(song,locale)
      return <li key={item.id} className="music-queue-row">
        <img src={info.cover} width={44} height={44} alt="" loading="lazy"/>
        <div className="music-queue-meta"><strong>{info.title}</strong><small>{info.artist} · {item.ref.locale.toUpperCase()}</small></div>
        <IconButton label={t('musicPlay')} onClick={()=>transport?.playQueued(item.id)}><Play size={17}/></IconButton>
        <IconButton label={t('musicMoveUp')} disabled={i===0} onClick={()=>transport?.reorder(item.id,-1)}><ArrowUp size={16}/></IconButton>
        <IconButton label={t('musicMoveDown')} disabled={i===snapshot.queue.length-1} onClick={()=>transport?.reorder(item.id,1)}><ArrowDown size={16}/></IconButton>
        <IconButton label={t('musicRemoveQueue')} onClick={()=>transport?.remove(item.id)}><X size={16}/></IconButton>
      </li>
    })}</ol>
  </>
  return <>
    <footer className="music-player music-player-v2" aria-label={t('musicPlayer')} data-artist={selection?.artist??''}>
      <button className="music-mini-meta" type="button" onClick={()=>setView('player')} aria-label={t('musicExpand')}>
        <span className="music-mini-cover">{meta?<img alt="" src={meta.cover} width={54} height={54}/>:<Music2 size={25}/>}</span>
        <span className="music-player-copy"><strong>{meta?.title??t('musicNoTrack')}</strong><small>{meta?meta.artist+' · '+meta.album:t('musicPlayer')}</small>{selection&&!asset&&!ownerFull&&!ownerAvailable&&<small>{t('musicAwaitingAudio')}</small>}</span>
      </button>
      <div className="music-mini-middle">
        <div className="music-mini-controls">
          <span className="music-mini-skip"><IconButton label={t('musicPrevious')} disabled={!canPrevious} onClick={()=>transport?.previous()}><SkipBack size={20}/></IconButton></span>
          {playButton()}
          <span className="music-mini-skip"><IconButton label={t('musicNext')} disabled={!canNext} onClick={()=>transport?.next()}><SkipForward size={20}/></IconButton></span>
        </div>
        {timeline(true)}
      </div>
      <div className="music-mini-right">
        <span className="music-desktop-extra"><IconButton label={t('musicQueue')} onClick={()=>setView('queue')}><ListMusic size={23}/>{snapshot.queue.length>0&&<sup>{snapshot.queue.length}</sup>}</IconButton></span>
        <IconButton label={t('musicExpand')} onClick={()=>setView('player')}><Maximize2 size={19}/></IconButton>
      </div>
      {ownerFailure?<p className="music-player-error" role="alert">{t('musicPlaybackError')} <small>{ownerFailure}</small> <button type="button" className="music-text-button" onClick={onToggle}>{t('retry')}</button></p>:snapshot.error&&snapshot.error!=='unavailable'&&<p className="music-player-error" role="alert">{t('musicPlaybackError')}</p>}
    </footer>
    <dialog className="music-expanded" ref={dialog} onCancel={close} onClose={()=>{if(view)setView(null)}} aria-labelledby="music-expanded-heading" data-artist={selection?.artist??''}>
      <div className="music-expanded-head">
        <IconButton label={t('musicCollapse')} onClick={close}><ChevronDown size={24}/></IconButton>
        <h2 id="music-expanded-heading">{t(view==='queue'?'musicQueue':'musicNowPlaying')}</h2>
        <IconButton label={t(view==='queue'?'musicNowPlaying':'musicQueue')} pressed={view==='queue'} onClick={()=>setView(view==='queue'?'player':'queue')}><ListMusic size={22}/>{snapshot.queue.length>0&&<sup>{snapshot.queue.length}</sup>}</IconButton>
      </div>
      {view==='queue'?queueList():<>
        <div className="music-expanded-cover">{meta?<img alt="" src={meta.cover} width={320} height={320}/>:<Music2 size={72}/>}</div>
        <div className="music-full-meta">
          <div><h3>{meta?.title??t('musicNoTrack')}</h3><p>{meta?meta.artist+' · '+meta.album:t('musicPlayer')}</p>
            {selection&&<span className="music-asset-status">{selection.locale.toUpperCase()} · {t(ownerFull||ownerAvailable?'musicOwnerFull':asset?.kind==='preview'?'musicPreview':asset?'musicFree':'musicAwaitingAudio')}</span>}
          </div>
          <IconButton label={t(favorite?'musicRemoveFavorite':'musicFavorite')} disabled={!selection} pressed={favorite} onClick={onFavorite}><Heart size={25} fill={favorite?'currentColor':'none'}/></IconButton>
        </div>
        {timeline()}
        <div className="music-full-transport">
          <IconButton label={t('musicShuffle')} pressed={snapshot.shuffle} onClick={()=>transport?.setShuffle(!snapshot.shuffle)}><Shuffle size={24}/></IconButton>
          <IconButton label={t('musicPrevious')} disabled={!canPrevious} onClick={()=>transport?.previous()}><SkipBack size={27}/></IconButton>
          {playButton(true)}
          <IconButton label={t('musicNext')} disabled={!canNext} onClick={()=>transport?.next()}><SkipForward size={27}/></IconButton>
          <IconButton label={t(repeatLabel)} pressed={snapshot.repeat!=='off'} onClick={()=>transport?.cycleRepeat()}>{snapshot.repeat==='one'?<Repeat1 size={24}/>:<Repeat size={24}/>}</IconButton>
        </div>
        <div className="music-volume-row">
          <IconButton label={t(snapshot.muted?'musicUnmute':'musicMute')} pressed={snapshot.muted} onClick={()=>transport?.toggleMuted()}>{snapshot.muted?<VolumeX size={23}/>:<Volume2 size={23}/>}</IconButton>
          <input aria-label={t('musicVolume')} type="range" min={0} max={1} step=".01" value={snapshot.volume} onChange={e=>transport?.setVolume(Number(e.currentTarget.value))}/>
          <IconButton label={t('musicStop')} disabled={!snapshot.loaded} onClick={()=>transport?.stop()}><CircleStop size={23}/></IconButton>
        </div>
        {ownerFull&&!snapshot.loaded&&!snapshot.pending&&<p className="music-muted-copy" role="status">{t('musicOwnerReady')}</p>}
        {(snapshot.pending||ownerPreparing)&&<p className="music-muted-copy" role="status">{t('musicBuffering')}</p>}
        {ownerFailure?<p className="music-player-error" role="alert">{t('musicPlaybackError')} <small>{ownerFailure}</small> <button type="button" className="music-text-button" onClick={onToggle}>{t('retry')}</button></p>:snapshot.error&&snapshot.error!=='unavailable'&&<p className="music-player-error" role="alert">{t('musicPlaybackError')}</p>}
        {selection && <section className="music-now-lyrics"><h3>{t('musicLyrics')}</h3><MusicLyrics key={selection.artist+'/'+selection.track.id+'/'+selection.locale} artist={selection.artist} track={selection.track} preferred={selection.locale} enabled={view==='player'} onLanguageChange={onLyricLanguageChange} hasAudio={hasLyricAudio} playback={{loaded:snapshot.loaded&&ownerFull,position:snapshot.position,masterSha256:ownerFull?ownerMasterSha256:null,locale:selection.locale}}/></section>}
        <p className="music-background-note">{t('musicBackgroundNote')}</p>
      </>}
    </dialog>
  </>
}

'use client'
import { useEffect, useId, useState } from 'react'
import Link from 'next/link'
import { Heart, ListPlus, Play, Pause, LockKeyhole } from 'lucide-react'
import { favoriteKey,trackKey } from '@/lib/music/player-engine'
import { useI18n } from '@/components/i18n-provider'
import { languages, type Locale } from '@/lib/i18n'
import { artistIds, catalog, publicPlayback, localizedTrackTitle, trackTitleLocale, defaultMusicLocale, timeLabel, type ArtistId, type Track } from '@/lib/music/catalog'
import { useMusic } from './music-player'
import { MusicDiscoveryCards } from './music-discovery'
import { MusicLyrics,usePrivateLyricsAccess } from './music-lyrics'

function TrackRow({ artist, track, number }: { artist: ArtistId; track: Track; number: number }) {
  const { t, locale } = useI18n()
  const { play, selection, playing, select, changeVersion, toggle, enqueue, favorites, toggleFavorite, canOwnerFull, ownerDuration, ownerCatalogStatus, ownerFullActive, ownerFullLoading, ownerFullError, ownerFullFailure } = useMusic()
  const canReadLyrics=!!usePrivateLyricsAccess()
  const versions = languages.filter(l => track.versions?.[l.code] || track.audio?.[l.code] || canOwnerFull({artist,track,locale:l.code}))
  const [choice, setChoice] = useState<Locale | null>(null)
  const [chosenAt,setChosenAt]=useState<Locale|null>(null)
  // A global language change wins for display; retain the chosen recording.
  useEffect(()=>setChosenAt(null),[locale])
  const language = choice ?? defaultMusicLocale(track, locale, versions.map(v => v.code))
  const [lyricsOpen, setLyricsOpen] = useState(false)
  const lyricId = useId()
  const asset = publicPlayback(track,language)
  const selectedTrack=selection?.artist===artist&&selection.track.id===track.id
  const selected = selectedTrack && selection.locale === language
  const hasAudio=(next:Locale)=>!!publicPlayback(track,next)||canOwnerFull({artist,track,locale:next})
  const chooseLanguage=(next:Locale,fromLyrics=false)=>{
    setChoice(next);setChosenAt(locale)
    // Explicit version choice may change this same track only; another track is untouched.
    if(fromLyrics&&selectedTrack&&selection.locale!==next)changeVersion({artist,track,locale:next})
  }
  const title = localizedTrackTitle(track, trackTitleLocale(locale,choice,chosenAt))
  const current = {artist,track,locale:language}
  const favorite = favorites.includes(favoriteKey({artist,trackId:track.id,locale:language}))
  const fullId=trackKey({artist,trackId:track.id,locale:language})
  const fullActive=ownerFullActive===fullId,fullAvailable=canOwnerFull(current),fullLoading=ownerFullLoading===fullId
  const canPlay=(!!asset||fullAvailable||fullActive)&&!fullLoading&&ownerCatalogStatus!=='loading'&&ownerCatalogStatus!=='error'
  const knownDuration = ownerDuration(current)??asset?.durationSeconds ?? track.versions?.[language]
  return <li className="music-track" data-selected={selected}>
    <div className="music-track-main">
      <span className="music-track-index">{String(number).padStart(2,'0')}</span>
      {track.cover && <img className="music-track-cover" src={track.cover} alt="" width={48} height={48} loading="lazy" />}
      <div className="music-track-name"><button className="music-track-title" type="button" onClick={()=>select(current)} title={t('musicTrackDetails')}>{title}</button>
        <span>{fullAvailable||fullActive?t('musicOwnerFull'):<>{t(track.access === 'free' && asset?.kind === 'free' ? 'musicFree' : 'musicAlbumOnly')} · {t(asset ? (asset.kind === 'preview' ? 'musicPreview' : 'musicFree') : track.mediaState === 'source-found' || track.mediaState === 'review-required' ? 'musicRightsPending' : 'musicAwaitingAudio')}</>}</span>
      </div>
      {knownDuration !== undefined && <span className="music-duration">{timeLabel(knownDuration)}</span>}
      <div className="music-row-controls">
      <button type="button" className="music-icon-button music-row-play" disabled={!canPlay} title={t(canPlay?(selected&&playing?'musicPause':'musicPlay'):'musicAwaitingAudio')} aria-label={t(canPlay?(selected&&playing?'musicPause':'musicPlay'):'musicAwaitingAudio')} onClick={()=>selected&&playing?toggle():play(current)}>{selected&&playing?<Pause size={20} fill="currentColor"/>:<Play size={20} fill="currentColor"/>}</button>
      <button type="button" className="music-icon-button" disabled={!asset&&!fullAvailable} aria-label={t('musicAddQueue')} title={t('musicAddQueue')} onClick={()=>enqueue(current)}><ListPlus size={19}/></button>
      <button type="button" className="music-icon-button" aria-pressed={favorite} aria-label={t(favorite?'musicRemoveFavorite':'musicFavorite')} title={t(favorite?'musicRemoveFavorite':'musicFavorite')} onClick={()=>toggleFavorite(current)}><Heart size={19} fill={favorite?'currentColor':'none'}/></button>
      <button type="button" aria-controls={lyricId} aria-expanded={lyricsOpen} className="music-text-button" onClick={() => setLyricsOpen(v => !v)}>{!canReadLyrics&&<LockKeyhole size={14} aria-hidden="true"/>}{canReadLyrics?t('musicLyrics'):t('musicLyricsLocked')}</button>
      </div>
    </div>
    {fullAvailable&&<button type="button" className="music-text-button" data-owner-full-button disabled={fullLoading} onClick={()=>play(current)}>{t(fullLoading?'musicBuffering':'musicOwnerPrepare')}</button>}
    {ownerFullError===fullId&&<p role="status" className="music-fine-print">{t('musicPlaybackError')} {ownerFullFailure&&<small>{ownerFullFailure}</small>} <button type="button" className="music-text-button" onClick={()=>play(current)}>{t('retry')}</button></p>}
    {versions.length > 0 && <div className="music-versions">
      <span>{t('musicVersions')}</span>
      {versions.map(v => <button key={v.code} type="button" aria-label={v.name} aria-pressed={language === v.code} onClick={() => chooseLanguage(v.code,true)}>{v.code.toUpperCase()}</button>)}
    </div>}
    <div id={lyricId} hidden={!lyricsOpen}>
      {lyricsOpen && <MusicLyrics artist={artist} track={track} preferred={language} onLanguageChange={next=>chooseLanguage(next,true)} hasAudio={hasAudio}/>}
    </div>
  </li>
}

export function MusicCatalog({ artist }: { artist?: ArtistId }) {
  const { t, locale } = useI18n()
  const { favorites,ownerCatalogError,ownerCatalogStatus,retryOwnerCatalog }=useMusic()
  const ownerStatus=ownerCatalogStatus==='loading'?<p role="status" className="music-fine-print">{t('musicBuffering')}</p>:ownerCatalogStatus==='error'?<p role="alert" className="music-fine-print">{t('musicOwnerFull')} · {ownerCatalogError==='origin'?<a href="https://ajnliq128.com/eorliq128">{new URL('https://ajnliq128.com').hostname}</a>:t(ownerCatalogError==='verification'?'musicOwnerEmailUnconfirmed':ownerCatalogError==='auth'?'musicOwnerAuthDenied':'temporarilyUnavailable')} <button type="button" className="music-text-button" onClick={retryOwnerCatalog}>{t('retry')}</button></p>:null
  const [favoritesOnly,setFavoritesOnly]=useState(false)
  const allFavorites=artistIds.flatMap(id=>catalog[id].tracks.filter(track=>favorites.includes(id+'/'+track.id)).map(track=>({artist:id,track})))
  if (!artist) return <main className="music-main">
    <div className="music-welcome-grid">
      <div className="music-intro"><p>{t('musicHub')}</p><h1>{t('musicDiscovery')}</h1><p>{t('musicFeaturedNote')}</p><p className="music-catalog-status">{t('musicPreview')}</p></div>
    </div>
    {ownerStatus}<MusicDiscoveryCards/>
    <section className="music-album music-favorites-section"><div className="music-album-header"><h2>{t('musicFavorites')}</h2></div>
      {!allFavorites.length?<p className="music-fine-print">{t('musicFavoritesEmpty')}</p>:<ol className="music-track-list">{allFavorites.map((item,index)=><TrackRow key={item.artist+'/'+item.track.id} artist={item.artist} track={item.track} number={index+1}/>)}</ol>}
    </section>
  </main>
  const item = catalog[artist]
  const albumTitle = item.album?.localizedTitles?.[locale] ?? item.album?.title
  const albumCover = item.album?.localizedCovers?.[locale] ?? item.album?.cover
  const featured = item.tracks[0]
  const featuredTitle = localizedTrackTitle(featured,locale)
  return <main className="music-main" data-artist={artist}>
    <section className="music-artist-hero">
      <img className="music-portrait" src={item.portrait} alt="" width={320} height={320} />
      <div><Link href={'/' + artist} className="music-return" prefetch={false}>{t('musicReturn')}</Link><h1>{item.name}</h1>
        <p>{t('musicFeatured')} · <strong>{featuredTitle}</strong></p>
        <p className="music-badge">{t(Object.values(featured.audio??{}).some(a=>a?.kind==='free')?'musicFree':featured.mediaState==='ready'?'musicPreview':'musicRightsPending')}</p>
      </div>
    </section>
    <section className="music-album" id="music-album">
      <div className="music-album-header">
        {albumCover && <img src={albumCover} alt="" width={120} height={120} loading="lazy" />}
        {item.album && !albumCover && <div aria-hidden="true" className="music-record-art"><span>◎</span></div>}
        <div><p>{t('musicAlbums')}</p><h2>{albumTitle ?? t('musicAlbumPending')}</h2>
          <span>{t('musicTracks')} · {item.tracks.length}</span>
          {item.album?.coverPendingApproval && <span className="music-cover-draft">{t('musicCoverDraft')}</span>}</div>
        {item.album && <button disabled type="button" className="music-buy">{t('musicBuySoon')}</button>}
      </div>
      <div className="music-track-filter"><button type="button" className="music-text-button" aria-pressed={favoritesOnly} onClick={()=>setFavoritesOnly(!favoritesOnly)}><Heart size={17} fill={favoritesOnly?'currentColor':'none'}/> {t('musicFavorites')}</button></div>
      {ownerStatus}<ol className="music-track-list">
        {item.tracks.map((track,i)=>!favoritesOnly||favorites.includes(artist+'/'+track.id)?<TrackRow key={track.id} artist={artist} track={track} number={i+1}/>:null)}
      </ol>
      {favoritesOnly&&!item.tracks.some(track=>favorites.includes(artist+'/'+track.id))&&<p className="music-fine-print">{t('musicFavoritesEmpty')}</p>}
      <p className="music-fine-print">{t('musicFeaturedNote')}</p>
    </section>
  </main>
}

'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Play, X, VolumeX } from 'lucide-react'
import { useI18n } from '@/components/i18n-provider'
import { readAmbientSilence } from '@/lib/ambient-audio'
import { musicBrand, musicBrandMark, introSource, introMuted } from '@/lib/music/brand'
import { loadMusicPreferences } from '@/lib/music/player-engine'
import { useMusic } from './music-player'

/** Optional, inline brand reel. Never downloads either video until the viewer taps play. */
export function MusicBrandIntro() {
  const { t } = useI18n()
  const { playing } = useMusic()
  const video = useRef<HTMLVideoElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const generation = useRef(0)
  const [active, setActive] = useState(false)
  const [silent,setSilent] = useState(true)
  const [error,setError] = useState(false)

  const stop = useCallback((restore = false) => {
    generation.current++
    const el = video.current
    if (el) {
      el.pause()
      if (el.hasAttribute('src')) { el.removeAttribute('src'); el.load() }
    }
    setActive(false)
    if (restore) requestAnimationFrame(() => trigger.current?.focus())
  }, [])

  useEffect(() => {
    const el = video.current
    return () => {
      generation.current++
      if (!el) return
      el.pause()
      if (el.hasAttribute('src')) { el.removeAttribute('src'); el.load() }
    }
  }, [])

  // A music track takes priority: do not interrupt or reset the persistent player.
  useEffect(() => { if (playing && active) stop() }, [active, playing, stop])

  function start() {
    const el = video.current
    if (!el || active || playing) return
    const run = ++generation.current
    let preferences = { muted: false, volume: 1 }
    let ambientSilent = false
    try {
      preferences = loadMusicPreferences(window.localStorage)
      ambientSilent = readAmbientSilence(window.localStorage)
    } catch {}
    // Check any remaining media, not only this app's own transport.
    const competing = [...document.querySelectorAll<HTMLMediaElement>('audio, video')].some(media =>
      media !== el && !media.paused && !media.ended && !media.muted && media.volume > 0)
    const muted = introMuted({ muted: preferences.muted, ambientSilent, competing, volume: preferences.volume })
    setSilent(muted)
    setError(false)
    setActive(true)
    el.muted = muted
    el.volume = preferences.volume
    // Choose orientation once. Rotation changes only layout, never reloads the video.
    el.src = introSource(window.matchMedia('(orientation: portrait)').matches)
    // Native play() is called directly within the user gesture. No automatic play effect.
    const attempt = el.play()
    attempt?.catch(() => {
      if (generation.current !== run) return
      stop()
      setError(true)
    })
  }

  return <section className="music-brand-intro" data-active={active} aria-label={musicBrand}>
    <img className="music-brand-hero-mark" src={musicBrandMark} alt={musicBrand} width={1024} height={1120} />
    <video ref={video} preload="none" playsInline className="music-intro-video" aria-hidden="true" tabIndex={-1}
      onEnded={() => stop(true)} onError={() => { if (video.current?.hasAttribute('src')) { stop();setError(true) } }} />
    <div className="music-intro-actions">
      {!active ? <button ref={trigger} type="button" className="music-intro-button" onClick={start}
        disabled={playing} aria-label={t('musicIntroPlay')}><Play size={17} fill="currentColor" />{t('musicIntroPlay')}</button>
        : <button type="button" className="music-intro-button music-intro-skip" onClick={() => stop(true)}><X size={17}/>{t('musicIntroSkip')}</button>}
      {active && silent && <span className="music-intro-muted"><VolumeX size={16} aria-hidden="true"/>{t('musicMute')}</span>}
      {error && <span role="status" className="music-intro-muted">{t('musicIntroUnavailable')}</span>}
    </div>
  </section>
}

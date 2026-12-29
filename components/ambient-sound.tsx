'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { ambientTrack, AMBIENT_VOLUME, isCompetingMedia, readAmbientSilence, saveAmbientSilence } from '@/lib/ambient-audio'
import { useI18n } from './i18n-provider'

type AudioStatus = 'off' | 'playing' | 'paused' | 'unavailable'
const AmbientContext = createContext<{ enabled: boolean; status: AudioStatus; toggle: () => void; entrySound: boolean; setEntrySound: (sound: boolean) => void; enter: () => void; suspendNavigation: () => void } | null>(null)
const noop = () => {}

export function useAmbientNavigation() { return useContext(AmbientContext)?.suspendNavigation ?? noop }
export function useAmbientWelcome() { return useContext(AmbientContext)?.enter ?? noop }

/** One audio element for the whole visit. Never assign a URL until an explicit user gesture. */
export function AmbientSoundProvider({ children }: { children: ReactNode }) {
  const path = usePathname()
  const player = useRef<HTMLAudioElement>(null)
  const wanted = useRef(false)
  const choiceMade = useRef(false)
  const leaving = useRef(false)
  const pending = useRef<Promise<void> | null>(null)
  const attempt = useRef(0)
  const [enabled, setEnabled] = useState(false)
  const [status, setStatus] = useState<AudioStatus>('off')
  // While the welcome is open, Options controls a proposed sound choice without playing.
  const entryPreference = useRef(true)
  const [entrySound, updateEntrySound] = useState(true)
  useEffect(() => {
    if (choiceMade.current) return
    try { entryPreference.current = !readAmbientSilence(window.localStorage) } catch { /* storage may be blocked */ }
    updateEntrySound(entryPreference.current)
  }, [])
  const setEntrySound = useCallback((sound: boolean) => {
    entryPreference.current = sound
    updateEntrySound(sound)
    try { saveAmbientSilence(window.localStorage, !sound) } catch { /* storage may be blocked */ }
  }, [])

  const stop = useCallback((unload: boolean) => {
    const audio = player.current
    if (!audio) return
    // Invalidate any earlier play promise so rapid navigation cannot restart a stale source.
    attempt.current++
    pending.current = null
    audio.pause()
    if (unload && audio.hasAttribute('src')) {
      audio.removeAttribute('src')
      audio.load()
    }
  }, [])

  const sync = useCallback(() => {
    const audio = player.current
    if (!audio) return
    const source = ambientTrack(window.location.pathname)
    if (!wanted.current || !source || leaving.current) {
      stop(true)
      setStatus(wanted.current ? 'paused' : 'off')
      return
    }
    const competing = [...document.querySelectorAll<HTMLMediaElement>('audio,video')].some(media => media !== audio && isCompetingMedia(media))
    if (document.hidden || competing || document.querySelector('.auth-panel,.hub-auth-modal')) {
      stop(false)
      setStatus('paused')
      return
    }
    if (audio.getAttribute('src') !== source) {
      stop(true)
      audio.src = source
    }
    audio.volume = AMBIENT_VOLUME
    if (!audio.paused || pending.current) return
    const id = ++attempt.current
    // Call play synchronously from toggle's click. Never retry denied autoplay automatically.
    const promise = audio.play()
    pending.current = promise
    void promise.then(() => {
      if (id !== attempt.current) return
      pending.current = null
      setStatus('playing')
    }).catch(() => {
      if (id !== attempt.current) return
      pending.current = null
      wanted.current = false
      setEnabled(false)
      stop(true)
      setStatus('unavailable')
    })
  }, [stop])

  const choose = useCallback((sound: boolean) => {
    choiceMade.current = true
    leaving.current = false
    wanted.current = sound
    setEnabled(sound)
    setEntrySound(sound)
    sync()
  }, [setEntrySound, sync])
  const enter = useCallback(() => choose(entryPreference.current), [choose])
  const toggle = useCallback(() => choose(!wanted.current), [choose])
  const suspendNavigation = useCallback(() => {
    leaving.current = true
    stop(true)
    if (wanted.current) setStatus('paused')
  }, [stop])

  // Exact path updates silence all program/game/editor pages. On same-document navigation,
  // the user's earlier opt-in remains in effect; a new page load starts off.
  useEffect(() => { leaving.current = false; if (wanted.current) sync() }, [path, sync])
  useEffect(() => {
    if (!enabled || !ambientTrack(path)) return
    let frame = 0
    const schedule = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => { frame = 0; sync() })
    }
    const onMedia = (event: Event) => { if (event.target !== player.current) sync() }
    const events = ['play', 'playing', 'pause', 'ended', 'volumechange', 'emptied']
    for (const event of events) document.addEventListener(event, onMedia, true)
    const onPageHide = () => { stop(true); setStatus('paused') }
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', sync)
    // A media element or authentication dialog can be removed without a pause event.
    const relevant = (node: Node) => node instanceof HTMLElement && (
      node.matches('audio,video,.auth-panel,.hub-auth-modal') || !!node.querySelector('audio,video,.auth-panel,.hub-auth-modal')
    )
    const observer = new MutationObserver(records => {
      if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(relevant))) schedule()
    })
    observer.observe(document.body, { childList: true, subtree: true })
    sync()
    return () => {
      observer.disconnect()
      if (frame) window.cancelAnimationFrame(frame)
      for (const event of events) document.removeEventListener(event, onMedia, true)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', sync)
    }
  }, [enabled, path, stop, sync])
  useEffect(() => () => stop(true), [stop])

  return <AmbientContext.Provider value={{ enabled, status, toggle, entrySound, setEntrySound, enter, suspendNavigation }}>
    {children}
    <audio ref={player} preload="none" loop aria-hidden="true" data-ambient-player
      onPause={() => { if (wanted.current) setStatus('paused') }}
      onError={event => {
        if (!wanted.current || !event.currentTarget.error) return
        wanted.current = false; setEnabled(false); stop(true); setStatus('unavailable')
      }} />
  </AmbientContext.Provider>
}

export function AmbientSoundButton({ className = '', entryMode = false }: { className?: string; entryMode?: boolean }) {
  const { t } = useI18n()
  const audio = useContext(AmbientContext)
  // Kept harmless for isolated component previews and tests without the root provider.
  if (!audio) return null
  if (entryMode) return <button type="button" className={className} data-ambient-entry-preference aria-pressed={audio.entrySound}
    onClick={() => audio.setEntrySound(!audio.entrySound)}>{t(audio.entrySound ? 'ambientSoundOn' : 'ambientSoundOff')}</button>
  const label = audio.enabled ? (audio.status === 'paused' ? t('ambientSoundPaused') : t('ambientSoundOn')) : t('ambientSoundOff')
  return <button type="button" className={className} data-ambient-toggle aria-pressed={audio.enabled}
    title={audio.status === 'unavailable' ? t('ambientSoundRetry') : label} onClick={audio.toggle}>
    {audio.status === 'unavailable' ? t('ambientSoundRetry') : label}
  </button>
}

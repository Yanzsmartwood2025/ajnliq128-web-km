'use client'

import Link from 'next/link'
import { useCallback, useEffect, useImperativeHandle, useRef, type MouseEvent, type Ref } from 'react'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/components/i18n-provider'
import { readAmbientSilence } from '@/lib/ambient-audio'
import { musicBrand, musicBrandMark, introSource, introMuted, hasSeenMusicIntro, markMusicIntroSeen } from '@/lib/music/brand'
import { loadMusicPreferences } from '@/lib/music/player-engine'
import { useAmbientNavigation } from '@/components/ambient-sound'

export type HomeMusicEntryHandle = { enter: (event: MouseEvent<HTMLAnchorElement>) => void }

/** Visible central entrance, independent of the four portals. Preserve the browser gesture for sound. */
export function HomeMusicEntry({ ref, onNavigate }: { ref?: Ref<HomeMusicEntryHandle>; onNavigate?: () => void }) {
  const router = useRouter()
  const { t } = useI18n()
  const suspendAmbient = useAmbientNavigation()
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const opening = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  const cleanup = useCallback(() => {
    if (timer.current !== undefined) window.clearTimeout(timer.current)
    timer.current = undefined
    const el = video.current
    if (el) {
      el.pause()
      if (el.hasAttribute('src')) { el.removeAttribute('src'); el.load() }
    }
    if (dialog.current?.open) dialog.current.close()
  }, [])
  useEffect(() => () => cleanup(), [cleanup])
  const finish = useCallback(() => {
    if (!opening.current) return
    opening.current = false
    cleanup()
    try { markMusicIntroSeen(window.sessionStorage) } catch {}
    onNavigate?.()
    router.push('/musica')
  }, [cleanup, onNavigate, router])

  const enter = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    // Preserve open-in-new-tab and normal anchor behavior.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    event.preventDefault()
    if (opening.current) return
    opening.current = true
    suspendAmbient()
    let seen = false
    try { seen = hasSeenMusicIntro(window.sessionStorage) } catch {}
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return }
    const modal = dialog.current, el = video.current
    if (!modal || !el || typeof modal.showModal !== 'function') { finish(); return }
    let preferences = { muted: false, volume: 1 }, ambientSilent = false
    try {
      preferences = loadMusicPreferences(window.localStorage)
      ambientSilent = readAmbientSilence(window.localStorage)
    } catch {}
    const competing = [...document.querySelectorAll<HTMLMediaElement>('audio, video')].some(media =>
      media !== el && !media.paused && !media.ended && !media.muted && media.volume > 0)
    el.muted = introMuted({ muted: preferences.muted, ambientSilent, competing, volume: preferences.volume })
    el.volume = preferences.volume
    try {
      modal.showModal()
      el.src = introSource(window.matchMedia('(orientation: portrait)').matches)
      timer.current = window.setTimeout(finish, 18000) // never strand navigation when media fails
      // Inside the visitor's click, not a route effect or autoplay on arrival.
      void el.play().catch(() => {
        if (!opening.current) return
        if (!el.muted) {
          el.muted = true
          void el.play().catch(finish)
        } else finish()
      })
    } catch { finish() }
  }, [finish, suspendAmbient])

  useImperativeHandle(ref, () => ({enter}), [enter])
  return <>
    <Link href="/musica" prefetch={false} className="home-music-entry" data-home-music-entry onClick={enter}>
      <img src={musicBrandMark} alt="" width={38} height={42}/>
      <span>{t('musicNavBrand')}</span>
    </Link>
    <dialog className="home-music-intro" ref={dialog} aria-label={musicBrand}
      onCancel={event => { event.preventDefault(); finish() }}>
      <img className="home-music-intro-poster" src={musicBrandMark} width={1024} height={1120} alt="" />
      <video ref={video} preload="none" playsInline className="home-music-intro-video"
        onEnded={finish} onError={finish} aria-hidden="true" />
      <button type="button" className="home-music-intro-skip" onClick={finish}>{t('musicIntroSkip')}</button>
    </dialog>
  </>
}

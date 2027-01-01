'use client'

import { MusicEntryLink } from './music/music-entry-link'
import { musicPath } from '@/lib/music/routes'
import { useEffect, useId, useRef, useState } from 'react'
import { LanguageSelector, useI18n } from './i18n-provider'
import { AmbientSoundButton } from './ambient-sound'
import { PrivacyPreferencesButton } from './privacy-consent'
import { PortalFullscreenButton } from './portal-fullscreen-button'

type AccountSummary = { photoURL?: string | null; email?: string | null }
type Props = {
  user: AccountSummary | null
  loading: boolean
  entryMode?: boolean
  onSignIn: () => void
  onSceneOptions: () => void
  onSignOut: () => Promise<void>
}

/** One discreet avatar for guest and authenticated account options. */
export function HomeAccountOptions({ user, loading, entryMode = false, onSignIn, onSceneOptions, onSignOut }: Props) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()

  const close = (restore: boolean) => {
    setOpen(false)
    if (restore) trigger.current?.focus()
  }
  useEffect(() => {
    if (!open) return
    panel.current?.focus()
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  return (
    <div className="home-account-options" ref={root}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false)
      }}
      onKeyDown={event => {
        // The nested language listbox handles its own Escape first.
        if (event.key === 'Escape' && open && !event.defaultPrevented) {
          event.preventDefault()
          close(true)
        }
      }}>
      <button ref={trigger} type="button" data-account-trigger className="home-account-avatar"
        aria-label={t('openAccountOptions')} title={t('accountOptions')}
        aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined}
        onClick={() => setOpen(current => !current)}>
        {user?.photoURL ? (
          <img src={user.photoURL} alt={t('profile')} referrerPolicy="no-referrer" />
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="8" r="3.25" />
            <path d="M5.5 20c.65-3.15 2.85-5 6.5-5s5.85 1.85 6.5 5" />
          </svg>
        )}
      </button>
      {open && (
        <div ref={panel} id={id} role="dialog" tabIndex={-1} data-account-menu aria-label={t('accountOptions')}>
          <div className="home-account-session" aria-live="polite">
            <strong>{loading ? t('sessionChecking') : user ? t('sessionActive') : t('sessionInactive')}</strong>
            {user?.email && <span>{user.email}</span>}
          </div>
          {!entryMode && <LanguageSelector />}
          <AmbientSoundButton className="home-account-action" entryMode={entryMode} />
          <PortalFullscreenButton className="home-account-action" />
          {!entryMode && <MusicEntryLink className="home-account-action" href={musicPath} onBeforeNavigate={() => close(false)}>{t('musicNavBrand')}</MusicEntryLink>}
          <PrivacyPreferencesButton className="home-account-action" onOpen={() => close(true)} />
          {!loading && (user ? (
            <>
              <button type="button" className="home-account-action" onClick={() => { close(true); onSceneOptions() }}>
                {t('options')}
              </button>
              <button type="button" className="home-account-action" onClick={() => { close(true); void onSignOut() }}>
                {t('signOut')}
              </button>
            </>
          ) : (
            <button type="button" className="home-account-action" onClick={() => { close(true); onSignIn() }}>
              {t('signIn')}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

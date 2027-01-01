'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import type { Character } from '@/lib/character-assets'
import type { CharacterSceneSettings } from '@/lib/character-scene-settings'
import { AuthForm } from './auth-form'
import { CharacterSceneSettingsDialog } from './character-scene-settings'
import { LanguageSelector, useI18n } from './i18n-provider'
import { AmbientSoundButton } from './ambient-sound'
import { PrivacyPreferencesButton } from './privacy-consent'
import { PortalFullscreenButton } from './portal-fullscreen-button'

export function CharacterMenu({
  character,
  sceneSettings,
  onSceneSettingsChange,
}: {
  character: Character | 'nayla'
  sceneSettings?: CharacterSceneSettings
  onSceneSettingsChange?: (settings: CharacterSceneSettings) => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const closeMenu = () => { setOpen(false); trigger.current?.focus() }
  useEffect(() => { if (open) closeButton.current?.focus() }, [open])
  const [sceneOpen, setSceneOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null)
  const { user, loading, signOut } = useAuth()
  const usesGoogle = Boolean(user?.providerData?.some((provider) => provider.providerId === 'google.com'))

  const handleSignOut = async () => {
    await signOut()
    setOpen(false)
  }

  const openSceneSettings = () => {
    setOpen(false)
    setSceneOpen(true)
  }

  const openLogin = () => {
    setOpen(false)
    setAuthMode('login')
  }

  return (
    <>
      {character !== 'nayla' && sceneSettings && onSceneSettingsChange && <CharacterSceneSettingsDialog
        character={character}
        open={sceneOpen}
        onOpenChange={setSceneOpen}
        settings={sceneSettings}
        onChange={onSceneSettingsChange}
      />}

      <header className="hub-header hub-header-clean">
        <button
          type="button"
          ref={trigger}
          className="fuego-menu-button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-label={t('openOptions')}
        >
          <img src="/assets/home/fuego.png" alt="" aria-hidden="true" />
        </button>
      </header>

      {open && (
        <>
          <button
            className="hub-menu-scrim"
            tabIndex={-1}
            type="button"
            aria-label={t('closeOptions')}
            onClick={closeMenu}
          />
          <aside className="hub-menu hub-menu-crystal" data-channel={character} role="dialog" aria-modal="true" aria-label={t('channelOptions')} onKeyDown={event => {
            if (event.key === 'Escape') { event.preventDefault(); closeMenu() }
            if (event.key === 'Tab' && !event.defaultPrevented) {
              const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]):not([disabled]), a[href]')]
              const first = controls[0], last = controls[controls.length - 1]
              if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
              else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
            }
          }}>
            <div className="hub-menu-topline">
              <div className="hub-menu-brand" aria-hidden="true">
                <img src="/assets/home/fuego.png" alt="" />
              </div>
              <button
                type="button"
                ref={closeButton}
                className="hub-menu-close"
                aria-label={t('closeMenu')}
                onClick={closeMenu}
              >
                ×
              </button>
            </div>

            <div className="hub-session-card" aria-live="polite">
              <span className="hub-session-avatar" aria-hidden="true">
                {user?.photoURL ? (
                  <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
                ) : usesGoogle ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M21.35 12.23c0-.71-.06-1.4-.18-2.05H12v3.88h5.24a4.48 4.48 0 0 1-1.94 2.94v2.44h3.14c1.84-1.69 2.91-4.18 2.91-7.21Z" />
                    <path fill="#34A853" d="M12 21.6c2.63 0 4.84-.87 6.45-2.36l-3.14-2.44c-.87.58-1.98.92-3.31.92-2.54 0-4.69-1.72-5.46-4.03H3.3v2.52A9.74 9.74 0 0 0 12 21.6Z" />
                    <path fill="#FBBC05" d="M6.54 13.69a5.86 5.86 0 0 1 0-3.38V7.79H3.3a9.76 9.76 0 0 0 0 8.42l3.24-2.52Z" />
                    <path fill="#EA4335" d="M12 6.28c1.43 0 2.71.49 3.72 1.46l2.79-2.79C16.84 3.27 14.63 2.4 12 2.4a9.74 9.74 0 0 0-8.7 5.39l3.24 2.52c.77-2.31 2.92-4.03 5.46-4.03Z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="hub-session-email-icon">
                    <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
                    <path d="m4.5 7 7.5 5.7L19.5 7" />
                  </svg>
                )}
              </span>

              <span className="hub-session-copy">
                <strong>{loading ? t('sessionChecking') : user ? t('sessionActive') : t('sessionInactive')}</strong>
                {!loading && user?.email && <span>{user.email}</span>}
                {!loading && !user && <span className="ajn-guest-description">{t('syncAccount')}</span>}
              </span>
            </div>

            <LanguageSelector />
            <AmbientSoundButton />
            <PortalFullscreenButton />
            <PrivacyPreferencesButton onOpen={closeMenu} />
            {sceneSettings && onSceneSettingsChange && <button type="button" onClick={openSceneSettings}>{t('channelSettings')}</button>}
            <Link href={'/musica/' + character} prefetch={false} onClick={() => setOpen(false)}>{t('musicNavBrand')}</Link>
            <Link href="/?skipIntro=1" onClick={() => setOpen(false)}>{t('home')}</Link>

            {!loading && !user && (
              <button type="button" onClick={openLogin}>{t('signIn')}</button>
            )}

            {!loading && user && (
              <button type="button" onClick={handleSignOut}>{t('signOut')}</button>
            )}
          </aside>
        </>
      )}

      {authMode && (
        <div className="hub-auth-modal" role="dialog" aria-modal="true" aria-label={t('access')}>
          <button
            type="button"
            className="hub-auth-scrim"
            aria-label={t('closeAccess')}
            onClick={() => setAuthMode(null)}
          />
          <div className="hub-auth-panel">
            <AuthForm
              mode={authMode}
              onClose={() => setAuthMode(null)}
              onSwitchMode={setAuthMode}
            />
          </div>
        </div>
      )}
    </>
  )
}

'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { Analytics } from '@vercel/analytics/next'
import type { BeforeSendEvent } from '@vercel/analytics'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/lib/auth-context'
import {
  CONSENT_KEY, OPTIONAL_OFF, hasSensitiveUrl, isConsentBannerPath, isPublicAnalyticsPath,
  persistConsent, readConsent, redactPageview, type PrivacyChoices, type PrivacyConsent,
} from '@/lib/privacy-consent'
import { useI18n } from './i18n-provider'

type PrivacyContextValue = {
  choices: PrivacyChoices
  openPreferences: () => void
  grantMedia: () => boolean
  storageError: boolean
}
const PrivacyContext = createContext<PrivacyContextValue>({
  choices: OPTIONAL_OFF, openPreferences: () => {}, grantMedia: () => false, storageError: false,
})
export const usePrivacyConsent = () => useContext(PrivacyContext)

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const pathname = usePathname()
  const { user, loading: authLoading } = useAuth()
  const [consent, setConsent] = useState<PrivacyConsent | null>(null)
  const [ready, setReady] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const [draft, setDraft] = useState<PrivacyChoices>(OPTIONAL_OFF)
  const choices = consent ?? OPTIONAL_OFF
  const initialSensitivePath = useRef<string | null>(typeof window !== 'undefined' && hasSensitiveUrl(new URL(window.location.href)) ? window.location.pathname : null)
  const allowed = useRef(false)
  const guest = useRef(false)
  guest.current = !authLoading && !user
  // The SDK can retain its script after unmount. Gate every event against the
  // currently persisted preference, including revocation in another tab.
  const beforeSend = useCallback((event: BeforeSendEvent) => {
    const authSurface = document.querySelector('.hub-auth-modal,.auth-panel')
    return redactPageview(event, window.location.href,
      allowed.current && guest.current && !authSurface && readConsent()?.analytics === true)
  }, [])

  useEffect(() => {
    const saved = readConsent()
    setConsent(saved)
    allowed.current = saved?.analytics === true
    setReady(true)
    const onStorage = (event: StorageEvent) => {
      if (event.key !== CONSENT_KEY && event.key !== null) return
      const current = readConsent()
      allowed.current = current?.analytics === true
      setConsent(current)
      setDismissed(false)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const save = useCallback((next: PrivacyChoices, closePanel = true) => {
    const previous = readConsent()
    // Fail closed even while persisting, before any rendering or reload.
    if (!next.analytics) allowed.current = false
    const saved = persistConsent(next)
    if (!saved && !next.analytics && !next.externalMedia) {
      // Attempt to remove only the failed preference. Never clear storage or auth.
      try { localStorage.removeItem(CONSENT_KEY) } catch {}
    }
    allowed.current = saved?.analytics === true
    setConsent(saved)
    setStorageError(!saved)
    setDismissed(Boolean(saved) || (!next.analytics && !next.externalMedia))
    if (closePanel && saved) setPreferencesOpen(false)
    // Vercel's SDK does not provide a full unload. In the tab where the
    // visitor explicitly revokes, remove loaded script state with a refresh.
    // Other tabs immediately veto sends via the same stored choice.
    if (previous?.analytics && saved && !saved.analytics &&
        document.querySelector('script[src*="/insights/script.js"], script[src*="vercel-scripts.com"]')) {
      window.location.reload()
    }
    return Boolean(saved)
  }, [])

  const openPreferences = useCallback(() => {
    setDraft(readConsent() ?? OPTIONAL_OFF)
    setPreferencesOpen(true)
  }, [])

  const grantMedia = useCallback(() => save({
    analytics: readConsent()?.analytics === true,
    externalMedia: true,
  }, false), [save])

  // A direct login bridge can remove its query before auth restoration. Keep
  // that initial location ineligible until the visitor changes route.
  useEffect(() => {
    if (initialSensitivePath.current && initialSensitivePath.current !== pathname) initialSensitivePath.current = null
  }, [pathname])

  const banner = ready && !consent && !dismissed && isConsentBannerPath(pathname)
  // Guard both route and the live query/hash. No analytics for signed-in
  // accounts; no script mounting on private or authentication routes.
  let allowedLocation = false
  if (typeof window !== 'undefined') {
    allowedLocation = isPublicAnalyticsPath(pathname) && pathname !== initialSensitivePath.current &&
      !hasSensitiveUrl(new URL(window.location.href)) && !document.querySelector('.hub-auth-modal,.auth-panel')
  }

  return (
    <PrivacyContext.Provider value={{ choices, openPreferences, grantMedia, storageError }}>
      {children}
      {ready && consent?.analytics && guest.current && allowedLocation && process.env.NODE_ENV === 'production' &&
        <Analytics beforeSend={beforeSend} />}
      {banner && (
        <aside className="privacy-banner" aria-label={t('privacyPreferences')}>
          <p>{t('privacyBannerText')}</p>
          {storageError && <p role="status">{t('privacyStorageError')}</p>}
          <div className="privacy-actions">
            <button type="button" onClick={() => save(OPTIONAL_OFF)}>{t('privacyReject')}</button>
            <button type="button" onClick={() => save({ analytics: true, externalMedia: true })}>{t('privacyAccept')}</button>
          </div>
          <button type="button" className="privacy-text-button" onClick={openPreferences}>{t('privacyCustomize')}</button>
        </aside>
      )}
      <Dialog open={preferencesOpen} onOpenChange={setPreferencesOpen}>
        <DialogContent className="privacy-panel">
          <DialogHeader>
            <DialogTitle>{t('privacyPreferences')}</DialogTitle>
            <DialogDescription>{t('privacyPanelIntro')}</DialogDescription>
          </DialogHeader>
          <section className="privacy-essential">
            <strong>{t('privacyEssential')}</strong>
            <p>{t('privacyEssentialShort')}</p>
          </section>
          <label className="privacy-choice">
            <span><strong>{t('privacyAnalytics')}</strong><span>{t('privacyAnalyticsShort')}</span></span>
            <input type="checkbox" checked={draft.analytics} onChange={event => { const checked = event.currentTarget.checked; setDraft(value => ({ ...value, analytics: checked })) }} />
          </label>
          <label className="privacy-choice">
            <span><strong>{t('privacyMedia')}</strong><span>{t('privacyMediaShort')}</span></span>
            <input type="checkbox" checked={draft.externalMedia} onChange={event => { const checked = event.currentTarget.checked; setDraft(value => ({ ...value, externalMedia: checked })) }} />
          </label>
          <p className="privacy-note">{t('privacyRevocationShort')}</p>
          {storageError && <p role="status" className="privacy-note">{t('privacyStorageError')}</p>}
          <div className="privacy-actions">
            <button type="button" onClick={() => save(OPTIONAL_OFF)}>{t('privacyReject')}</button>
            <button type="button" onClick={() => save({ analytics: true, externalMedia: true })}>{t('privacyAccept')}</button>
          </div>
          <button type="button" className="privacy-save" onClick={() => save(draft)}>{t('privacySave')}</button>
          <a className="privacy-text-button" href="/cookies" onClick={() => setPreferencesOpen(false)}>{t('privacyCookieInfo')}</a>
        </DialogContent>
      </Dialog>
    </PrivacyContext.Provider>
  )
}

export function PrivacyPreferencesButton({ onOpen, className = '' }: { onOpen?: () => void; className?: string }) {
  const { openPreferences } = usePrivacyConsent()
  const { t } = useI18n()
  return <button className={className} type="button" onClick={() => { onOpen?.(); openPreferences() }}>{t('privacyPreferences')}</button>
}

'use client'

import Link from 'next/link'
import { PrivacyPreferencesButton } from '@/components/privacy-consent'
import { useI18n } from '@/components/i18n-provider'

/** Technical controls and explanation; not a substitute for a legal notice. */
export default function CookiesPage() {
  const { t } = useI18n()
  return (
    <main className="privacy-document">
      <Link href="/?skipIntro=1" className="privacy-text-button">{t('home')}</Link>
      <h1>{t('privacyCookieInfo')}</h1>
      <p>{t('privacyPanelIntro')}</p>
      <h2>{t('privacyEssential')}</h2>
      <p>{t('privacyEssentialText')}</p>
      <h2>{t('privacyAnalytics')}</h2>
      <p>{t('privacyAnalyticsText')}</p>
      <h2>{t('privacyMedia')}</h2>
      <p>{t('privacyMediaText')}</p>
      <p>{t('privacyRevocation')}</p>
      <PrivacyPreferencesButton className="privacy-save" />
    </main>
  )
}

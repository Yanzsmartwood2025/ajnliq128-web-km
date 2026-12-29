'use client'

import Link from 'next/link'
import { useI18n } from './i18n-provider'

export function RouteErrorState({ reset, label }: { reset: () => void; label?: string }) {
  const { t } = useI18n()
  return (
    <main className="module-error-state" role="alert">
      <div className="module-error-card">
        <img src="/assets/home/fuego.png" alt="" aria-hidden="true" />
        <strong>{t('cannotOpen', {name: label ?? t('thisModuleLabel')})}</strong>
        <span>{t('restAvailable')}</span>
        <div>
          <button type="button" onClick={reset}>{t('retry')}</button>
          <Link href="/?skipIntro=1">{t('home')}</Link>
        </div>
      </div>
    </main>
  )
}

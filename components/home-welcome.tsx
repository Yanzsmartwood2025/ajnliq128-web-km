'use client'

import { LanguageSelector, useI18n } from './i18n-provider'
import { HomeWelcomeFlame } from './home-welcome-flame'

// Versioned local art; no external requests or audible pre-entry playback.
const welcomePortraitArt = "/assets/home/welcome-cast-portrait-v4.webp"
const welcomeLandscapeArt = "/assets/home/welcome-cast-landscape-v4.webp"

export function HomeWelcome({ onEnter }: { onEnter: () => void }) {
  const { t } = useI18n()
  return (
    <section className="home-welcome" aria-labelledby="welcome-heading" data-home-welcome>
      <div className="home-welcome-art" aria-hidden="true">
        <picture className="home-welcome-picture">
          <source media="(orientation: landscape)" srcSet={welcomeLandscapeArt} type="image/webp" />
          <img className="home-welcome-trio" src={welcomePortraitArt} alt="" fetchPriority="high" decoding="async" />
        </picture>
      </div>
      <div className="home-welcome-copy">
        <div className="home-welcome-brand">
          <HomeWelcomeFlame />
          <h1 id="welcome-heading">
            <span>{t('homeWelcomeTitle')}</span>
            <span className="home-welcome-wordmark">
              <img src="/assets/home/ajnliq128.png" width={1817} height={1118} alt="AJNLIQ128" decoding="async" />
            </span>
          </h1>
        </div>
        <p>{t('homeWelcomeSubtitle')}</p>
        <div className="home-welcome-actions">
          <LanguageSelector className="home-welcome-language" />
          <button type="button" className="home-welcome-cta" data-welcome-enter onClick={onEnter}>
            {t('homeWelcomeEnter')}
          </button>
        </div>
      </div>
    </section>
  )
}

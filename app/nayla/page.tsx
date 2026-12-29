'use client'

import { LanguageSelector, useI18n } from '@/components/i18n-provider'
import { naylaProgramLabels } from '@/lib/i18n/nayla'
import SideRays from '@/components/SideRays'
import { FlameMark, Wordmark } from '@/components/galaxy-background'
import Link from 'next/link'
import { EditorRedirectButton } from '@/components/EditorRedirectButton'
import { NAYLA_PROGRAMS } from '@/lib/nayla-programs'
import styles from './nayla.module.css'

export default function NaylaPage() {
  const { t } = useI18n()
  return (
    <main className={styles.hub}>
      <div className={styles.rays} aria-hidden="true">
        <SideRays
          speed={2.5}
          rayColor1="#ffffff"
          rayColor2="#ffffff"
          intensity={2}
          spread={2}
          origin="top-right"
          tilt={0}
          saturation={0}
          blend={0.5}
          falloff={2.0}
          opacity={1.0}
        />
      </div>

      <header className={`${styles.header} ajn-nayla-header`}>
        <Link href="/" className="back-link"><FlameMark /> <span>FUEGO</span></Link>
        <LanguageSelector />
      </header>

      <div className={styles.content}>
        <section className={styles.intro} aria-labelledby="nayla-title">
          <p className={styles.kicker}>AJNLIQ128 · {t('singerDrummer')}</p>
          <h1 id="nayla-title" className={styles.title}><Wordmark name="NAYLA" /></h1>
          <p className={styles.tagline}>{t('musicImagesWords')}</p>
        </section>

        <section aria-labelledby="nayla-programs-title" className={styles.programs}>
          <div className={styles.sectionIntro}>
            <div>
              <p className={styles.kicker}>{t('programming')}</p>
              <h2 id="nayla-programs-title">{t('programsOf', {name: 'Nayla'})}</h2>
            </div>
            <p className={styles.status}>{t('inPreparation')}</p>
          </div>
          <p id="nayla-catalog-note" className={styles.note}>{t('catalogNote')}</p>
          <ul className={styles.catalog} tabIndex={0} role="list" aria-label={t('programCatalog')} aria-describedby="nayla-catalog-note">
            {NAYLA_PROGRAMS.map((program, index) => (
              <li key={program.slug} className={styles.card}>
                <article aria-labelledby={`nayla-${program.slug}`}>
                  <h3 className="sr-only" id={`nayla-${program.slug}`}>{program.title}</h3>
                  <Link
                    href={`/nayla/${program.slug}`}
                    prefetch={false}
                    className={styles.posterLink}
                    aria-label={t('openProgram', {name: program.title})}
                  >
                    <div className={styles.poster} data-program={program.slug}>
                      {program.cover ? (
                        <img src={program.cover.src} alt={program.cover.alt} lang="es" width={720} height={1280} loading={index === 0 ? 'eager' : 'lazy'} decoding="async" />
                      ) : (
                        <div className={styles.posterDraft} aria-hidden="true">
                          <span className={styles.draftMark}>NAYLA</span>
                          <span className={styles.draftTitle}>{program.title}</span>
                          <span className={styles.draftFormat}>{naylaProgramLabels[program.slug] ? t(naylaProgramLabels[program.slug].format) : program.format}</span>
                          <span className={styles.draftBadge}>{t('coverPreparing')}</span>
                        </div>
                      )}
                    </div>
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.editor} aria-labelledby="nayla-editor-title">
          <div>
            <p className={styles.kicker}>{t('independentTool')}</p>
            <h2 id="nayla-editor-title">Nayla Editor</h2>
            <p>{t('editorAccess')}</p>
          </div>
          <EditorRedirectButton />
        </section>
      </div>
    </main>
  )
}

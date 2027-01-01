'use client'

import { useI18n } from '@/components/i18n-provider'
import { naylaProgramLabels } from '@/lib/i18n/nayla'
import SideRays from '@/components/SideRays'
import { Wordmark } from '@/components/galaxy-background'
import Link from 'next/link'
import { CharacterMenu } from '@/components/character-menu'
import { SocialDock } from '@/components/social-dock'
import { EditorRedirectButton } from '@/components/EditorRedirectButton'
import { NAYLA_PROGRAMS } from '@/lib/nayla-programs'
import styles from './nayla.module.css'
import { demoPhoto, ownerDemoCardEntry, useOwnerDemoAccess } from '@/components/owner-demo'

export default function NaylaPage() {
  const { t } = useI18n()
  const ownerDemo=useOwnerDemoAccess()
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

      <div className={`${styles.header} ajn-nayla-header`}>
        <CharacterMenu character="nayla" />
      </div>

      <div className={styles.content}>
        <section className="sr-only" aria-labelledby="nayla-title">
          <p className={styles.kicker}>AJNLIQ128 · {t('singerDrummer')}</p>
          <h1 id="nayla-title" className={styles.title}><Wordmark name="NAYLA" /></h1>
          <p className={styles.tagline}>{t('musicImagesWords')}</p>
        </section>

        <section aria-labelledby="nayla-programs-title" className={styles.programs}>
          <div className="sr-only">
            <div>
              <p className={styles.kicker}>{t('programming')}</p>
              <h2 id="nayla-programs-title">{t('programsOf', {name: 'Nayla'})}</h2>
            </div>
            <p className={styles.status}>{t('inPreparation')}</p>
          </div>
          <p id="nayla-catalog-note" className="sr-only">{t('catalogNote')}</p>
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
            {ownerDemo && <li className={styles.card}>
              <article aria-labelledby="nayla-owner-demo">
                <h3 className="sr-only" id="nayla-owner-demo">{t('demoTitle')}</h3>
                <Link href="/nayla/demo" prefetch={false} onClick={event=>ownerDemoCardEntry(event,'nayla')} className={styles.posterLink} aria-label={t('openProgram',{name:t('demoTitle')})}>
                  <div className={styles.poster} data-program="owner-demo">
                    <img src={demoPhoto('nayla')} alt="" loading="lazy" decoding="async" width={720} height={1280} />
                    <span className={styles.demoLabel}>{t('demoTitle')}</span>
                  </div>
                </Link>
              </article>
            </li>}
          </ul>
          <SocialDock character="nayla" />
        </section>

        <section className={styles.editor} aria-labelledby="nayla-editor-title">
          <div className="sr-only">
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

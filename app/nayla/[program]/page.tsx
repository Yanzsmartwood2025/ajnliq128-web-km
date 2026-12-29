import Link from 'next/link'
import { T } from '@/components/i18n-provider'
import { naylaProgramLabels } from '@/lib/i18n/nayla'
import { notFound } from 'next/navigation'
import { NAYLA_PROGRAMS } from '@/lib/nayla-programs'
import styles from '../nayla.module.css'

// Pre-render the six known programs; the explicit lookup returns 404 for any unknown slug.
export function generateStaticParams() {
  return NAYLA_PROGRAMS.map(program => ({ program: program.slug }))
}

export default async function NaylaProgramPage({ params }: { params: Promise<{ program: string }> }) {
  const { program: slug } = await params
  const program = NAYLA_PROGRAMS.find(entry => entry.slug === slug)
  if (!program) notFound()

  return (
    <main className={`program-page ${styles.detailPage}`}>
      <Link href="/nayla" className="program-page-back">← <T id="backTo" values={{name: "NAYLA"}} /></Link>
      <section className={`program-placeholder ${styles.detailCard}`} aria-labelledby="nayla-detail-title">
        <p className="program-placeholder-kicker">NAYLA / <T id="program" /></p>
        <h1 id="nayla-detail-title" className={program.logo ? 'sr-only' : undefined}>{program.title}</h1>
        {program.logo ? (
          <img className={styles.detailLogo} src={program.logo.src} alt="" aria-hidden="true" width={1200} height={420} />
        ) : null}
        <p className={styles.detailFormat}>{naylaProgramLabels[program.slug] ? <T id={naylaProgramLabels[program.slug].format} /> : program.format} · {naylaProgramLabels[program.slug] ? <T id={naylaProgramLabels[program.slug].schedule} /> : program.schedule}</p>
        <p lang="es">{program.description}</p>
        <div className={styles.pendingModule}>
          <button type="button" disabled className={styles.pendingButton} aria-describedby="nayla-pending-note">
            <T id="contentPreparing" />
          </button>
          <p id="nayla-pending-note"><T id="episodesUnavailable" /></p>
        </div>
        {program.gallery?.length ? (
          <section className={styles.detailGallery} aria-labelledby="nayla-gallery-title">
            <h2 id="nayla-gallery-title"><T id="gallery" /></h2>
            <ul className={styles.gallery} role="list">
              {program.gallery.map(photo => (
                <li key={photo.src}>
                  <img src={photo.src} alt={photo.alt} lang="es" width={714} height={1280} loading="lazy" decoding="async" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </section>
    </main>
  )
}

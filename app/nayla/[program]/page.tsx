import Link from 'next/link'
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
      <Link href="/nayla" className="program-page-back">← Volver a NAYLA</Link>
      <section className={`program-placeholder ${styles.detailCard}`} aria-labelledby="nayla-detail-title">
        <p className="program-placeholder-kicker">NAYLA / PROGRAMA</p>
        <h1 id="nayla-detail-title" className={program.logo ? 'sr-only' : undefined}>{program.title}</h1>
        {program.logo ? (
          <img className={styles.detailLogo} src={program.logo.src} alt="" aria-hidden="true" width={1200} height={420} />
        ) : null}
        <p className={styles.detailFormat}>{program.format} · {program.schedule}</p>
        <p>{program.description}</p>
        <div className={styles.pendingModule}>
          <button type="button" disabled className={styles.pendingButton} aria-describedby="nayla-pending-note">
            Contenido en preparación
          </button>
          <p id="nayla-pending-note">Los episodios todavía no están disponibles.</p>
        </div>
        {program.gallery?.length ? (
          <section className={styles.detailGallery} aria-labelledby="nayla-gallery-title">
            <h2 id="nayla-gallery-title">Galería de fotografías</h2>
            <ul className={styles.gallery} role="list">
              {program.gallery.map(photo => (
                <li key={photo.src}>
                  <img src={photo.src} alt={photo.alt} width={714} height={1280} loading="lazy" decoding="async" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </section>
    </main>
  )
}

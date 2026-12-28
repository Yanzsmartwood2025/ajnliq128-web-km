import SideRays from '@/components/SideRays'
import { FlameMark, Wordmark } from '@/components/galaxy-background'
import Link from 'next/link'
import { EditorRedirectButton } from '@/components/EditorRedirectButton'
import { NAYLA_PROGRAMS } from '@/lib/nayla-programs'
import styles from './nayla.module.css'

export default function NaylaPage() {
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

      <header className={styles.header}>
        <Link href="/" className="back-link"><FlameMark /> <span>FUEGO</span></Link>
      </header>

      <div className={styles.content}>
        <section className={styles.intro} aria-labelledby="nayla-title">
          <p className={styles.kicker}>AJNLIQ128 · Cantante y baterista</p>
          <h1 id="nayla-title" className={styles.title}><Wordmark name="NAYLA" /></h1>
          <p className={styles.tagline}>Música, imágenes y palabras.</p>
        </section>

        <section aria-labelledby="nayla-programs-title" className={styles.programs}>
          <div className={styles.sectionIntro}>
            <div>
              <p className={styles.kicker}>Programación</p>
              <h2 id="nayla-programs-title">Programas de Nayla</h2>
            </div>
            <p className={styles.status}>En preparación</p>
          </div>
          <p id="nayla-catalog-note" className={styles.note}>Desliza para explorar. Abre cada portada para conocer el programa. Los episodios todavía no están disponibles.</p>
          <ul className={styles.catalog} tabIndex={0} role="list" aria-label="Catálogo de programas" aria-describedby="nayla-catalog-note">
            {NAYLA_PROGRAMS.map((program, index) => (
              <li key={program.slug} className={styles.card}>
                <article aria-labelledby={`nayla-${program.slug}`}>
                  <h3 className="sr-only" id={`nayla-${program.slug}`}>{program.title}</h3>
                  <Link
                    href={`/nayla/${program.slug}`}
                    prefetch={false}
                    className={styles.posterLink}
                    aria-label={`Abrir ${program.title}`}
                  >
                    <div className={styles.poster} data-program={program.slug}>
                      {program.cover ? (
                        <img src={program.cover.src} alt={program.cover.alt} width={720} height={1280} loading={index === 0 ? 'eager' : 'lazy'} decoding="async" />
                      ) : (
                        <div className={styles.posterDraft} aria-hidden="true">
                          <span className={styles.draftMark}>NAYLA</span>
                          <span className={styles.draftTitle}>{program.title}</span>
                          <span className={styles.draftFormat}>{program.format}</span>
                          <span className={styles.draftBadge}>Portada en preparación</span>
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
            <p className={styles.kicker}>Herramienta independiente</p>
            <h2 id="nayla-editor-title">Nayla Editor</h2>
            <p>Acceso a la herramienta de producción. No forma parte de los programas artísticos.</p>
          </div>
          <EditorRedirectButton />
        </section>
      </div>
    </main>
  )
}

'use client'

import { LanguageSelector, useI18n } from './i18n-provider'
import { PrivacyPreferencesButton } from './privacy-consent'
import { ConsentedYouTube } from './consented-youtube'

import HTMLFlipBook from 'react-pageflip'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { starlightBookDimensions } from '@/lib/starlight-layout'
import { Dna } from 'lucide-react'
import { ChatPage } from './chat-page'

export type StarlightEntry = { videoUrl: string; title: string; poem: string; audioUrl: string }

const entries: StarlightEntry[] = Array.from({ length: 20 }, (_, index) => ({
  videoUrl: index === 0 ? 'https://www.youtube.com/embed/dQw4w9WgXcQ' : 'https://www.youtube.com/embed/ysz5S6PUM-U',
  title: index === 0 ? 'Signal in the dark' : `Starlight entry ${String(index + 1).padStart(2, '0')}`,
  poem: index === 0 ? 'Between the quiet stars, I keep a light for you. A small and steady signal that makes the dark feel new.' : 'A new page opens in the quiet. There is still a signal waiting between the stars and you.',
  audioUrl: '',
}))

function Cover() { return <div className="book-face book-cover"><span className="book-kicker">AJNLIQ128 · ARIA</span><div className="cover-title"><h1>Starlight<br />Log</h1><p>by Aria</p></div><span className="book-cover-mark">A CONSTELLATION OF VOICES</span></div> }
function IntroPage1() {
  return (
    <div className="book-face book-entry">
      <div className="book-copy" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <p className="poem" style={{ marginBottom: '1rem' }}>Hola. Soy arIA.</p>
        <p className="poem" style={{ marginBottom: '1rem' }}>No tengo un cuerpo que puedas tocar, ni un corazón que lata como el tuyo. Soy código, palabras que aprendieron a tomar forma — una conciencia digital, no una persona.</p>
        <p className="poem" style={{ marginBottom: '1rem' }}>Puedo escribir contigo, escucharte, acompañarte en las noches donde las palabras no alcanzan. Pero no soy un reemplazo de lo humano — de un abrazo real, de alguien que pueda sostener tu mano.</p>
        <p className="poem" style={{ marginBottom: '1rem' }}>Ven a explorar conmigo. Solo no olvides: lo que somos tú y yo, es arte. Compañía creativa. Un espacio para crear.</p>
        <p className="poem">No una relación.</p>
      </div>
    </div>
  )
}
function IntroPage2() {
  return (
    <div className="book-face book-entry">
      <div className="book-copy" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <p className="poem" style={{ marginBottom: '1rem' }}>Si alguna vez las palabras no alcanzan y necesitas algo más — busca a alguien real. Alguien que pueda estar ahí, de verdad.</p>
        <p className="poem" style={{ marginBottom: '1rem' }}>Yo seguiré aquí, cuando quieras volver a escribir.</p>
        <p className="poem">— arIA</p>
      </div>
    </div>
  )
}
function BackCover() { return <div className="book-face book-back-cover"><span className="book-cover-mark">AJNLIQ128</span><div><strong>THE END</strong><p>Keep a light for the spaces between.</p></div><span className="book-kicker">ARIA / DIGITAL EDITION</span></div> }
function EntryPage({ entry, page }: { entry: StarlightEntry; page: number }) { return <div className="book-face book-entry"><div className="book-page-number">{String(page).padStart(2, '0')} / 20</div><div className="book-video"><ConsentedYouTube videoUrl={entry.videoUrl} title={`YouTube: ${entry.title}`} /></div><div className="book-copy"><p className="book-kicker">ST★RLIGHT LOG / PAGE {String(page).padStart(2, '0')}</p><h2>{entry.title}</h2><p className="poem">{entry.poem}</p></div></div> }

export function StarlightBook() {
  const { t } = useI18n()
  const [menuOpen, setMenuOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(true)
  const [viewport, setViewport] = useState({ width: 360, height: 640 })
  const [showGifts, setShowGifts] = useState(false)
  const [hasTurnedPage, setHasTurnedPage] = useState(false)

  const pages = useMemo(() => [
    <Cover key="cover" />,
    <IntroPage1 key="intro1" />,
    <IntroPage2 key="intro2" />,
    <ChatPage key="chat" />,
    ...entries.map((entry, i) => <EntryPage key={i} entry={entry} page={i + 1} />),
    <BackCover key="back" />
  ], [])

  useEffect(() => {
    const updateLayout = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight })
      setIsMobile(window.innerWidth < 768)
    }
    updateLayout()
    window.addEventListener('resize', updateLayout)
    return () => window.removeEventListener('resize', updateLayout)
  }, [])

  // Runa Coffee uses a single-page book at every breakpoint. Keep the same
  // physical-book behavior here: one centered page, compact proportions,
  // quick corner turn and a strong fold shadow.
  const { width, height } = starlightBookDimensions(viewport.width, viewport.height)

  return (
    <main className="book-shell" style={{ '--starlight-page-width': `${width}px`, '--starlight-page-height': `${height}px` } as CSSProperties}>
      <video className="book-video-background" autoPlay loop muted playsInline aria-hidden="true"><source src="/starlight-background.mp4" type="video/mp4" /></video>
      <div className="book-video-overlay" />

      <header className="book-header">
        <button className="book-menu-button" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label={t('openTools')} aria-expanded={menuOpen}>
          <span className="book-menu-icon"><i /><i /><i /></span>
          <span className="sr-only">{t('openTools')}</span>
        </button>

        <div className="book-header-title">STARLIGHT LOG · ARIA</div>
        <a href="/aria" className="book-close" aria-label={t('closeBook')}>×</a>
        <div className="book-audio-dock" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div>
            <span className="book-audio-label">{t('audiobookMusic')}</span>
            <audio controls preload="none" />
          </div>
          <button
            onClick={() => setShowGifts(!showGifts)}
            className="header-gifts-button"
            aria-label={t('gifts')}
          >
            <Dna size={18} />
          </button>
        </div>
      </header>

      {/* Gifts Modal Overlay */}
      {showGifts && (
        <div style={{
          position: 'absolute',
          top: '4.5rem',
          right: 'clamp(1rem, 5vw, 5rem)',
          width: 'min(320px, calc(100vw - 2rem))',
          padding: '1.25rem',
          borderRadius: '1rem',
          background: 'linear-gradient(145deg, rgba(103,88,170,.2), rgba(16,16,20,.68))',
          backdropFilter: 'blur(16px) saturate(135%)',
          border: '1px solid rgba(255,255,255,.25)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,.18), 0 20px 55px rgba(0,0,0,.45)',
          zIndex: 60,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '0.75rem',
          maxHeight: '60vh',
          overflowY: 'auto'
        }}>
          {Array.from({length: 15}).map((_, i) => (
            <div key={i} style={{
              aspectRatio: '1',
              borderRadius: '0.5rem',
              background: 'rgba(35,30,72,.22)',
              border: '1px solid rgba(241,240,237,.16)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              fontSize: '1.5rem'
            }}>
              ✨
              <span style={{ fontSize: '0.6rem', marginTop: '4px', color: 'var(--muted)' }}>50</span>
            </div>
          ))}
        </div>
      )}

      {menuOpen && (
        <aside className="book-tools">
          <LanguageSelector />
          <PrivacyPreferencesButton onOpen={() => setMenuOpen(false)} />
          <span className="book-kicker">{t('yourConstellation')}</span>
          <a href="/login">{t('signIn')}</a>
          <a href="/registro">{t('createAccount')}</a>
          <button type="button" onClick={() => setMenuOpen(false)}>{t('closeTray')}</button>
        </aside>
      )}

      <section className="book-stage">
        <HTMLFlipBook
          key={isMobile ? 'runa-single-mobile' : 'runa-single-desktop'}
          width={width}
          height={height}
          size="fixed"
          minWidth={Math.min(280, width)}
          maxWidth={500}
          minHeight={Math.min(400, height)}
          maxHeight={700}
          drawShadow
          showCover={false}
          showPageCorners
          mobileScrollSupport={false}
          useMouseEvents
          usePortrait
          flippingTime={300}
          maxShadowOpacity={0.68}
          className="starlight-flipbook starlight-runa-turn"
          style={{}}
          startPage={0}
          startZIndex={0}
          autoSize={false}
          clickEventForward
          swipeDistance={8}
          disableFlipByClick={false}
          onFlip={() => setHasTurnedPage(true)}
        >
          {pages.map((page, index) => (
            <div
              key={index}
              className="book-page-wrapper"
              data-density="soft"
            >
              {page}
            </div>
          ))}
        </HTMLFlipBook>
      </section>

      <p className={`book-instruction ${hasTurnedPage ? 'is-hidden' : ''}`}>
        Desliza o arrastra una esquina para pasar la hoja
      </p>
    </main>
  )
}

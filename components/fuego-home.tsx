'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState, useTransition } from 'react'
import { useAuth } from '@/lib/auth-context'
import { resolveEditorUrl } from '@/lib/editor-origin.mjs'
import { LoginHeader } from './auth-form'
import { motion, AnimatePresence } from 'framer-motion'
import { BackgroundSettings } from './BackgroundSettings'
import { mediaUrl } from '@/lib/media-urls'
import { BubbleWrapper } from './BubbleWrapper'
import { WhiteFlameVideo } from './WhiteFlameVideo'
import { AuthForm } from './auth-form'
import dynamic from 'next/dynamic'
import { LanguageSelector, useI18n } from './i18n-provider'

const PhysicsBubbles = dynamic(() => import('./PhysicsBubbles'), { ssr: false })

type HomeModule = 'ARIA' | 'JOZIEL' | 'NAYLA' | 'FLAME'

export function FuegoHome() {
  const { t } = useI18n()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [splash, setSplash] = useState(() => searchParams.get('skipIntro') !== '1')
  const [selectedModule, setSelectedModule] = useState<HomeModule | null>(null)
  const [showAuthModal, setShowAuthModal] = useState<'login' | 'register' | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [homeMenuOpen, setHomeMenuOpen] = useState(false)
  const [openingModule, setOpeningModule] = useState<HomeModule | null>(null)
  const [navigationPending, startNavigation] = useTransition()
  const { user, signOut, loading: authLoading } = useAuth()

  useEffect(() => {
    // Only this known local destination can be resumed after central login.
    if (!authLoading && user && searchParams.get('next') === '/aria/aria') {
      setShowAuthModal(null)
      const studio = searchParams.get('studio')
      const query = studio && /^[a-z-]{1,32}$/.test(studio) ? `?studio=${encodeURIComponent(studio)}` : ''
      router.replace('/aria/aria' + query)
    }
    if (!authLoading && user && searchParams.get('next') === '/joziel/lumenfall') {
      setShowAuthModal(null)
      const moduleQuery = searchParams.get('mode') === 'live'
        ? '?mode=live'
        : searchParams.get('preview') === 'door-i' ? '?preview=door-i' : ''
      router.replace('/joziel/lumenfall' + moduleQuery)
    }
    if (!authLoading && user && ['/juegos/fuego', '/juegos/tunkay'].includes(searchParams.get('next') || '')) {
      setShowAuthModal(null)
      router.replace('/juegos/fuego')
    }
    if (!authLoading && user && ['/juegos/fuego/aria-sala', '/juegos/tunkay/aria-sala'].includes(searchParams.get('next') || '')) {
      setShowAuthModal(null)
      router.replace('/juegos/fuego/aria-sala')
    }
    const requestId = searchParams.get('requestId') || ''
    if (!authLoading && user && searchParams.get('next') === '/aria/session' && /^[A-Za-z0-9-]{16,80}$/.test(requestId)) {
      setShowAuthModal(null)
      router.replace('/aria/session?requestId=' + encodeURIComponent(requestId) + (searchParams.get('flow') === 'redirect' ? '&flow=redirect' : ''))
    }
  }, [authLoading, user, searchParams, router])

  useEffect(() => {
    if (searchParams.get('skipIntro') !== '1' || typeof window === 'undefined') return
    const url = new URL(window.location.href)
    url.searchParams.delete('skipIntro')
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
  }, [searchParams])

  useEffect(() => {
    if (!authLoading && searchParams.get('login') === 'true' && !user) {
      setShowAuthModal(searchParams.get('register') === '1' ? 'register' : 'login')

      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href)
        url.searchParams.delete('login')
        window.history.replaceState({}, '', url)
      }
    }
  }, [searchParams, user, authLoading])

  useEffect(() => {
    if (!user || typeof window === 'undefined') return
    if (['/aria/aria', '/aria/session', '/joziel/lumenfall', '/juegos/fuego', '/juegos/fuego/aria-sala', '/juegos/tunkay', '/juegos/tunkay/aria-sala'].includes(searchParams.get('next') || '')) return

    const pendingRedirect = localStorage.getItem('pendingEditorRedirect')
    if (!pendingRedirect) return
    localStorage.removeItem('pendingEditorRedirect')

    const getAuthTokenAndRedirect = async () => {
      try {
        const idToken = await user.getIdToken()
        const res = await fetch('/api/auth/token', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        })
        if (!res.ok) return

        const data = await res.json()
        if (!data.customToken) return

        const editorUrl = resolveEditorUrl(window.location.hostname, process.env.NEXT_PUBLIC_EDITOR_URL)
        window.location.href = `${editorUrl}/#authToken=${data.customToken}`
      } catch (error) {
        console.error('Error in pending redirect:', error)
      }
    }

    void getAuthTokenAndRedirect()
  }, [user, searchParams])

  useEffect(() => {
    if (!splash) return
    const timer = window.setTimeout(() => setSplash(false), 6000)
    return () => window.clearTimeout(timer)
  }, [splash])

  const enterModule = useCallback((module: HomeModule) => {
    if (openingModule) return
    setOpeningModule(module)
    startNavigation(() => {
      router.push(module === 'ARIA' ? '/aria' : module === 'JOZIEL' ? '/joziel' : module === 'NAYLA' ? '/nayla' : '/juegos/fuego')
    })
  }, [router, openingModule])

  useEffect(() => {
    router.prefetch('/aria')
    router.prefetch('/joziel')
    router.prefetch('/nayla')
    router.prefetch('/juegos/fuego')
  }, [router])

  const handleModuleSelect = useCallback((module: HomeModule) => {
    if (openingModule) return
    if (selectedModule === module) enterModule(module)
    else setSelectedModule(module)
  }, [enterModule, openingModule, selectedModule])

  const handleFlameSelect = useCallback(() => handleModuleSelect('FLAME'), [handleModuleSelect])

  const handleFocusedBubbleClick = useCallback((event: React.MouseEvent, module: HomeModule) => {
    event.stopPropagation()
    handleModuleSelect(module)
  }, [handleModuleSelect])

  const handleTouchOutside = useCallback(() => {
    if (openingModule) return
    setSelectedModule(null)
  }, [openingModule])

  const handleSignOut = useCallback(async () => {
    setHomeMenuOpen(false)
    setSettingsOpen(false)
    await signOut()
  }, [signOut])

  return (
    <main className={`home ${splash ? 'is-splashing' : 'is-ready'} ${selectedModule ? 'is-transitioning' : ''}`}>
      {splash && (
        <section className="splash" aria-label="Fuego" style={{ backgroundColor: 'black', padding: 0, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <video
            src={mediaUrl('fuego/videos/fuego-intro.mp4')}
            autoPlay
            muted
            playsInline
            onEnded={() => setSplash(false)}
            style={{ width: '100%', maxWidth: '400px', height: 'auto', objectFit: 'contain' }}
          />
        </section>
      )}

      <section className="home-content" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%' }}>
        {!splash && (
          <div className="home-login" style={{ display: 'flex', alignItems: 'center' }}>
            <LanguageSelector />
            <BackgroundSettings open={settingsOpen} onOpenChange={setSettingsOpen} hideTrigger />
            {user ? (
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setHomeMenuOpen((current) => !current)}
                  data-account-trigger aria-label={t('openAccountOptions')}
                  aria-expanded={homeMenuOpen}
                  title={t('accountOptions')}
                  style={{
                    width: '3rem',
                    height: '3rem',
                    padding: '0.2rem',
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: '999px',
                    border: '1px solid rgba(255,255,255,.34)',
                    background: 'linear-gradient(145deg, rgba(255,255,255,.18), rgba(255,255,255,.06))',
                    backdropFilter: 'blur(20px) saturate(135%)',
                    WebkitBackdropFilter: 'blur(20px) saturate(135%)',
                    boxShadow: '0 12px 34px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.3)',
                    cursor: 'pointer',
                  }}
                >
                  {user.photoURL ? (
                    <img src={user.photoURL} alt={t('profile')} referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: '1.35rem', height: '1.35rem', fill: 'none', stroke: 'white', strokeWidth: '1.5' }}>
                      <circle cx="12" cy="8" r="3.25" />
                      <path d="M5.5 20c.65-3.15 2.85-5 6.5-5s5.85 1.85 6.5 5" />
                    </svg>
                  )}
                </button>

                {homeMenuOpen && (
                  <div
                    role="menu"
                    data-account-menu aria-label={t('accountOptions')}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + .55rem)',
                      right: 0,
                      zIndex: 60,
                      width: 'min(220px, calc(100vw - 2rem))',
                      padding: '.55rem',
                      borderRadius: '1rem',
                      border: '1px solid rgba(255,255,255,.25)',
                      background: 'linear-gradient(145deg, rgba(32,32,40,.84), rgba(10,10,14,.74))',
                      backdropFilter: 'blur(22px) saturate(135%)',
                      WebkitBackdropFilter: 'blur(22px) saturate(135%)',
                      boxShadow: '0 18px 54px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.18)',
                    }}
                  >
                    <div style={{ padding: '.55rem .65rem .65rem', borderBottom: '1px solid rgba(255,255,255,.10)', marginBottom: '.35rem', textAlign: 'left' }}>
                      <div style={{ fontSize: '.72rem', fontWeight: 600, color: 'rgba(255,255,255,.92)' }}>{t('sessionActive')}</div>
                      {user.email && <div style={{ marginTop: '.18rem', fontSize: '.68rem', color: 'rgba(255,255,255,.62)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</div>}
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setHomeMenuOpen(false)
                        setSettingsOpen(true)
                      }}
                      style={{ width: '100%', padding: '.68rem .7rem', border: 0, borderRadius: '.75rem', background: 'transparent', color: 'white', textAlign: 'left', cursor: 'pointer' }}
                    >
                      {t('options')}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleSignOut()}
                      style={{ width: '100%', padding: '.68rem .7rem', border: 0, borderRadius: '.75rem', background: 'transparent', color: 'rgba(255,255,255,.88)', textAlign: 'left', cursor: 'pointer' }}
                    >
                      {t('signOut')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <LoginHeader onLoginClick={() => setShowAuthModal('login')} />
            )}
          </div>
        )}

        <img
          src="/assets/home/ajnliq128.png"
          alt="AJNLIQ128"
          style={{
            width: 'clamp(190px, 32vw, 260px)',
            height: 'auto',
            objectFit: 'contain',
            display: 'block',
            position: 'relative',
            zIndex: 4,
          }}
        />

        <AnimatePresence>
          {showAuthModal && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 50,
                display: 'grid',
                placeItems: 'center',
                background: 'rgba(0,0,0,0.4)',
                backdropFilter: 'blur(4px)',
                padding: '1.25rem',
              }}
            >
              <div style={{ position: 'relative', width: '100%', maxWidth: '430px' }}>
                <AuthForm
                  mode={showAuthModal}
                  onClose={() => {
                    setShowAuthModal(null)
                    localStorage.removeItem('pendingEditorRedirect')
                  }}
                  onSwitchMode={setShowAuthModal}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {selectedModule && (
          <div
            onClick={handleTouchOutside}
            style={{ position: 'fixed', inset: 0, zIndex: 5, background: 'rgba(0,0,0,0.27)', backdropFilter: 'blur(2px)' }}
          />
        )}

        <div style={{ position: 'relative', width: '100%', height: '80vh', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <AnimatePresence>
            {selectedModule === 'ARIA' && (
              <motion.div
                key="aria-focused"
                className="floating-bubble-container"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ scale: 1.5, opacity: 1, x: 0, y: 0, zIndex: 10, marginLeft: 0, marginTop: 0 }}
                exit={{ opacity: 0, scale: 0.8 }}
                style={{ position: 'absolute' }}
              >
                <BubbleWrapper className="floating-bubble" label={t('openProgram', {name: 'ARIA'})} loading={openingModule === 'ARIA' && navigationPending} onClick={(event) => handleFocusedBubbleClick(event, 'ARIA')}>
                  <div className="bubble-video-container" style={{ opacity: 0.82, transition: 'opacity 0.5s ease' }}>
                    <video src={mediaUrl('fuego/botones/aria-preview.mp4')} autoPlay loop muted playsInline className="bubble-video" />
                  </div>
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16%', zIndex: 20 }}>
                    <img src={mediaUrl('aria/imagenes/aria-logo.png')} alt="ARIA" style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none', userSelect: 'none' }} />
                  </div>
                </BubbleWrapper>
              </motion.div>
            )}

            {selectedModule === 'JOZIEL' && (
              <motion.div
                key="joziel-focused"
                className="floating-bubble-container"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ scale: 1.5, opacity: 1, x: 0, y: 0, zIndex: 10, marginLeft: 0, marginTop: 0 }}
                exit={{ opacity: 0, scale: 0.8 }}
                style={{ position: 'absolute' }}
              >
                <BubbleWrapper className="floating-bubble" label={t('openProgram', {name: 'JOZIEL'})} loading={openingModule === 'JOZIEL' && navigationPending} onClick={(event) => handleFocusedBubbleClick(event, 'JOZIEL')}>
                  <div className="bubble-video-container" style={{ opacity: 0.82, transition: 'opacity 0.5s ease' }}>
                    <video src={mediaUrl('fuego/botones/joziel-preview.mp4')} autoPlay loop muted playsInline className="bubble-video" />
                  </div>
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16%', paddingBottom: '28%', zIndex: 20 }}>
                    <img src={mediaUrl('joziel/imagenes/joziel-logo.png')} alt="JOZIEL" style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none', userSelect: 'none' }} />
                  </div>
                </BubbleWrapper>
              </motion.div>
            )}

            {selectedModule === 'NAYLA' && (
              <motion.div
                key="nayla-focused"
                className="floating-bubble-container"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ scale: 1.5, opacity: 1, x: 0, y: 0, zIndex: 10, marginLeft: 0, marginTop: 0 }}
                exit={{ opacity: 0, scale: 0.8 }}
                style={{ position: 'absolute' }}
              >
                <BubbleWrapper className="floating-bubble" label={t('openProgram', {name: 'NAYLA'})} loading={openingModule === 'NAYLA' && navigationPending} onClick={(event) => handleFocusedBubbleClick(event, 'NAYLA')}>
                  <div className="bubble-video-container" style={{ opacity: 0.82, transition: 'opacity 0.5s ease' }}>
                    <video src={mediaUrl('fuego/botones/nayla-preview.mp4')} autoPlay loop muted playsInline className="bubble-video" />
                  </div>
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16%', zIndex: 20 }}>
                    <img src={mediaUrl('nayla/imagenes/nayla-logo.png')} alt="NAYLA" style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none', userSelect: 'none' }} />
                  </div>
                </BubbleWrapper>
              </motion.div>
            )}
            {selectedModule === 'FLAME' && (
              <motion.div
                key="flame-focused"
                className="floating-bubble-container"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ scale: 1.5, opacity: 1, x: 0, y: 0, zIndex: 10, marginLeft: 0, marginTop: 0 }}
                exit={{ opacity: 0, scale: 0.8 }}
                style={{ position: 'absolute' }}
              >
                <BubbleWrapper className="floating-bubble" label={t('openProgram', {name: 'FUEGO'})} loading={openingModule === 'FLAME' && navigationPending} onClick={(event) => handleFocusedBubbleClick(event, 'FLAME')}>
                  <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: '16%' }}><WhiteFlameVideo /></div>
                </BubbleWrapper>
              </motion.div>
            )}
          </AnimatePresence>

          {!selectedModule && <PhysicsBubbles onSelectModule={handleModuleSelect} onSelectFlame={handleFlameSelect} />}
        </div>
      </section>
    </main>
  )
}

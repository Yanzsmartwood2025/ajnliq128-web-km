'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { useAuth } from '@/lib/auth-context'
import { resolveEditorUrl } from '@/lib/editor-origin.mjs'
import { motion, AnimatePresence } from 'framer-motion'
import { BackgroundSettings } from './BackgroundSettings'
import { mediaUrl } from '@/lib/media-urls'
import { BubbleWrapper } from './BubbleWrapper'
import { WhiteFlameVideo } from './WhiteFlameVideo'
import { AuthForm } from './auth-form'
import dynamic from 'next/dynamic'
import { useI18n } from './i18n-provider'
import { HomeAccountOptions } from './home-account-options'
import { useAmbientNavigation, useAmbientWelcome } from './ambient-sound'
import { HomeWelcome } from './home-welcome'
import { HomeMusicEntry, type HomeMusicEntryHandle } from './music/home-music-entry'
import { hasSeenWelcome, markWelcomeSeen, shouldSkipWelcome } from '@/lib/home-welcome'

const PhysicsBubbles = dynamic(() => import('./PhysicsBubbles'), { ssr: false })

type HomeModule = 'ARIA' | 'JOZIEL' | 'NAYLA' | 'FLAME'

export function FuegoHome() {
  const { t } = useI18n()
  const router = useRouter()
  const suspendAmbient = useAmbientNavigation()
  const beginWelcomeAudio = useAmbientWelcome()
  const searchParams = useSearchParams()
  const [splash, setSplash] = useState(() => !shouldSkipWelcome(searchParams))
  const [selectedModule, setSelectedModule] = useState<HomeModule | null>(null)
  const [showAuthModal, setShowAuthModal] = useState<'login' | 'register' | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const authDialog = useRef<HTMLDivElement>(null)
  useEffect(() => { if (showAuthModal) authDialog.current?.focus?.() }, [showAuthModal])
  const [openingModule, setOpeningModule] = useState<HomeModule | null>(null)
  const [navigationPending, startNavigation] = useTransition()
  const [welcomeResolved, setWelcomeResolved] = useState(!splash)
  const focusEntrance = useRef(false)
  const wordmark = useRef<HTMLDivElement>(null)
  const musicEntry = useRef<HomeMusicEntryHandle>(null)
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
    if (!authLoading && user && searchParams.get('next') === '/musica') {
      setShowAuthModal(null)
      router.replace('/musica')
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
    if (['/aria/aria', '/aria/session', '/joziel/lumenfall', '/juegos/fuego', '/juegos/fuego/aria-sala', '/juegos/tunkay', '/juegos/tunkay/aria-sala', '/musica'].includes(searchParams.get('next') || '')) return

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
    try { if (hasSeenWelcome(window.sessionStorage)) setSplash(false) } catch { /* storage may be blocked */ }
    setWelcomeResolved(true)
  }, [])

  useEffect(() => {
    if (!splash && focusEntrance.current) {
      focusEntrance.current = false
      wordmark.current?.focus()
    }
  }, [splash])

  const dismissWelcome = useCallback(() => {
    try { markWelcomeSeen(window.sessionStorage) } catch { /* storage may be blocked */ }
    setSplash(false)
  }, [])
  const enterWelcome = useCallback(() => {
    // The gesture starts the configured quiet ambience unless the visitor opted out.
    beginWelcomeAudio()
    focusEntrance.current = true
    dismissWelcome()
  }, [beginWelcomeAudio, dismissWelcome])

  const enterModule = useCallback((module: HomeModule) => {
    if (openingModule) return
    setOpeningModule(module)
    startNavigation(() => {
      router.push(module === 'ARIA' ? '/aria' : module === 'JOZIEL' ? '/joziel' : module === 'NAYLA' ? '/nayla' : '/juegos/fuego')
    })
  }, [router, openingModule])

  useEffect(() => {
    if (splash) return
    router.prefetch('/aria')
    router.prefetch('/joziel')
    router.prefetch('/nayla')
    router.prefetch('/juegos/fuego')
  }, [router, splash])

  const handleModuleSelect = useCallback((module: HomeModule) => {
    if (openingModule) return
    if (selectedModule === module) enterModule(module)
    else setSelectedModule(module)
  }, [enterModule, openingModule, selectedModule])

  const handleFlameSelect = useCallback(() => {
    if (openingModule) return
    suspendAmbient()
    enterModule('FLAME')
  }, [enterModule, openingModule, suspendAmbient])

  const handleFocusedBubbleClick = useCallback((event: React.MouseEvent, module: HomeModule) => {
    event.stopPropagation()
    handleModuleSelect(module)
  }, [handleModuleSelect])

  const handleTouchOutside = useCallback(() => {
    if (openingModule) return
    setSelectedModule(null)
  }, [openingModule])

  const handleSignOut = useCallback(async () => {
    setSettingsOpen(false)
    await signOut()
  }, [signOut])

  const accountControl = (
    <div className="home-login" style={{ display: 'flex', alignItems: 'center' }}>
      <BackgroundSettings open={settingsOpen} onOpenChange={setSettingsOpen} hideTrigger />
      <HomeAccountOptions user={user} loading={authLoading} entryMode={splash}
        onMusicEnter={event => musicEntry.current?.enter(event)}
        onSignIn={() => { if (splash) dismissWelcome(); setShowAuthModal('login') }}
        onSceneOptions={() => { if (splash) dismissWelcome(); setSettingsOpen(true) }}
        onSignOut={handleSignOut} />
    </div>
  )

  return (
    <main className={`home ${splash ? 'is-splashing is-welcoming' : 'is-ready'} ${selectedModule ? 'is-transitioning' : ''}`}>
      {welcomeResolved && <HomeMusicEntry ref={musicEntry} onNavigate={() => {
        try { markWelcomeSeen(window.sessionStorage) } catch {}
      }} />}
      {splash && welcomeResolved && <>
        {accountControl}
        <HomeWelcome onEnter={enterWelcome} />
      </>}
      {!splash && (
      <section className="home-content" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%' }}>
        {accountControl}

        <div ref={wordmark} tabIndex={-1} className="home-wordmark-anchor">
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
        </div>

        <AnimatePresence>
          {showAuthModal && (
            <motion.div
              ref={authDialog} role="dialog" aria-modal="true" aria-label={t('access')} tabIndex={-1}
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
                    document.querySelector<HTMLButtonElement>('[data-account-trigger]')?.focus()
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
      )}
    </main>
  )
}

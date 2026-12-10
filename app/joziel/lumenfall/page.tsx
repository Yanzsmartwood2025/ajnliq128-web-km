'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '@/lib/auth-context'

const LUMENFALL_URL =
  process.env.NEXT_PUBLIC_LUMENFALL_URL || 'https://lumen-fall-official.vercel.app/'

const DOOR_I_PREVIEW_URL = 'https://lumenfall-puerta-i-pruebas.pages.dev/'

function liveMode() {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'live'
}

function selectedModuleUrl() {
  return !liveMode() && new URLSearchParams(window.location.search).get('preview') === 'door-i' ? DOOR_I_PREVIEW_URL : LUMENFALL_URL
}

function buildLumenfallUrl(moduleBase: string) {
  const target = new URL(moduleBase)
  const params = new URLSearchParams()
  params.set('source', 'ajnliq128')
  if (target.origin === new URL(LUMENFALL_URL).origin && target.pathname === '/') {
    target.pathname = '/Lumenfall-juego/'
  }
  params.set('v', 'cinematic-menu')
  if (liveMode()) {
    params.set('mode', 'live')
  }
  params.set('returnTo', `${window.location.origin}/joziel`)
  params.set('loginUrl', `${window.location.origin}/?login=true`)
  target.search = params.toString()
  target.hash = '' // Identity is transferred only to the validated child window.
  return target.toString()
}

export default function LumenfallBridgePage() {
  const { user, loading, signOut } = useAuth()
  const [module, setModule] = useState<{ url: string; uid: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [studioOwner, setStudioOwner] = useState<string | null>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const lastHapticRef = useRef(-Infinity)
  const ready = useMemo(() => !loading && Boolean(user), [loading, user])

  useEffect(() => {
    if (!ready || !user) return
    const currentUser = user
    let cancelled = false

    async function openModule() {
      try {
        if (liveMode()) {
          const liveToken = await currentUser.getIdToken(true)
          const access = await fetch('/api/lumenfall/session?mode=live', {
            method: 'POST',
            headers: { Authorization: `Bearer ${liveToken}` },
          })
          if (access.status === 403) throw new Error('El en vivo está reservado para la cuenta de prueba del concierto.')
          if (!access.ok || (await access.json()).mode !== 'live') throw new Error('No se pudo verificar el acceso al en vivo.')
        }
        const currentToken = await currentUser.getIdToken()
        const response = await fetch('/api/auth/token', {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}` },
        })
        if (!response.ok) throw new Error('No se pudo preparar la sesión central de Lumenfall.')
        await currentUser.getIdToken(true)
        if (!cancelled) {
          setError(null)
          setModule({ url: buildLumenfallUrl(selectedModuleUrl()), uid: currentUser.uid })
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No se pudo abrir Lumenfall.')
        }
      }
    }

    openModule()
    return () => { cancelled = true }
  }, [ready, user])

  useEffect(() => {
    setStudioOwner(null)
    if (!ready || !user) return
    const currentUser = user
    const controller = new AbortController()
    async function checkStudio() {
      try {
        const token = await currentUser.getIdToken()
        if (controller.signal.aborted) return
        const response = await fetch('/api/lumenfall/live/status', {
          method: 'POST',
          cache: 'no-store',
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!response.ok) return
        const access = await response.json()
        if (access.allowed === true && access.studio === true && !controller.signal.aborted) {
          setStudioOwner(currentUser.uid)
        }
      } catch {
        // Loading the ordinary game must not depend on the studio.
      }
    }
    void checkStudio()
    return () => controller.abort()
  }, [ready, user])

  useEffect(() => {
    if (!user) return
    const lumenfallOrigin = new URL(selectedModuleUrl()).origin

    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== lumenfallOrigin || event.source !== iframeRef.current?.contentWindow) return

      if (event.data?.type === 'AJN_LUMENFALL_VIBRATE') {
        const reply = event.ports[0]
        const duration = event.data.duration
        const now = performance.now()
        let delivered = false
        if (module?.uid === user.uid && document.visibilityState === 'visible'
          && Number.isInteger(duration) && duration >= 0 && duration <= 250
          && (duration === 0 || now - lastHapticRef.current >= 35)) {
          try {
            delivered = navigator.vibrate?.(duration) === true
            if (delivered && duration > 0) lastHapticRef.current = now
          } catch {
            // Some devices expose the API while disallowing vibration.
          }
        }
        reply?.postMessage(delivered)
        reply?.close()
        return
      }

      if (event.data?.type === 'AJN_LUMENFALL_TOKEN_REQUEST') {
        try {
          const requestId = event.data?.requestId
          if (module?.uid !== user.uid) return
          if (typeof requestId !== 'string' || requestId.length > 128) return
          const token = await user.getIdToken(Boolean(event.data?.forceRefresh))
          iframeRef.current?.contentWindow?.postMessage(
            {
              type: 'AJN_LUMENFALL_TOKEN_RESPONSE',
              token,
              requestId: event.data?.requestId,
            },
            lumenfallOrigin,
          )
        } catch {
          iframeRef.current?.contentWindow?.postMessage(
            {
              type: 'AJN_LUMENFALL_TOKEN_RESPONSE',
              error: 'token_refresh_failed',
              requestId: event.data?.requestId,
            },
            lumenfallOrigin,
          )
        }
      }

      if (event.data?.type === 'AJN_LUMENFALL_LOGOUT_REQUEST') {
        await signOut()
        window.location.href = '/?login=true'
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [user, signOut, module])

  if (loading) {
    return (
      <main className="min-h-[100svh] bg-black text-white grid place-items-center">
        Conectando con Lumenfall…
      </main>
    )
  }

  if (!user) {
    return (
      <main className="min-h-[100svh] bg-black text-white grid place-items-center px-6 text-center">
        <div className="max-w-md space-y-4">
          <h1 className="text-2xl font-semibold">Lumenfall pertenece a AJNLIQ128 / Joziel</h1>
          <p className="text-white/70">
            Inicia sesión en AJNLIQ128 para entrar con la misma identidad y progreso.
          </p>
          <Link
            href={`/?login=true&skipIntro=1&next=%2Fjoziel%2Flumenfall${liveMode() ? '&mode=live' : typeof window !== 'undefined' && selectedModuleUrl() === DOOR_I_PREVIEW_URL ? '&preview=door-i' : ''}`}
            className="inline-flex rounded-full border border-white/30 px-5 py-3 hover:bg-white hover:text-black transition"
          >
            Iniciar sesión
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="fixed inset-0 bg-black text-white">
      {studioOwner === user.uid && (
        <Link href="/joziel/lumenfall/en-vivo"
          className="absolute right-3 top-3 z-10 rounded-full border border-amber-300/60 bg-black/90 px-4 py-2 font-semibold text-amber-100 hover:bg-amber-100 hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200">
          En vivo
        </Link>
      )}
      {error ? (
        <div className="h-full grid place-items-center px-6 text-center">
          <div className="max-w-md space-y-3">
            <p className="text-lg">{error}</p>
            <button
              className="rounded-full border border-white/30 px-5 py-2"
              onClick={() => window.location.reload()}
            >
              Reintentar
            </button>
          </div>
        </div>
      ) : module && module.uid === user.uid ? (
        <iframe
          ref={iframeRef}
          title={liveMode() ? "Lumenfall en vivo" : "Lumenfall"}
          src={module.url}
          className="h-full w-full border-0 bg-black"
          allow="fullscreen; gamepad; autoplay"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <div className="h-full grid place-items-center text-white/70">Preparando Lumenfall…</div>
      )}
    </main>
  )
}


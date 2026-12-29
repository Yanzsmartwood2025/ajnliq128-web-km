'use client'

import Link from 'next/link'
import { FormEvent, useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail
} from 'firebase/auth'
import { getClientAuth } from '@/lib/firebase'
import { useAuth } from '@/lib/auth-context'
import { useToastManager } from '@/components/ui/toast'
import { FirebaseError } from 'firebase/app'
import { useRouter } from 'next/navigation'
import { useI18n } from './i18n-provider'

export function AuthForm({ mode, onClose, onSwitchMode }: { mode: 'login' | 'register', onClose?: () => void, onSwitchMode?: (mode: 'login' | 'register') => void }) {
  const { t } = useI18n()
  const isRegister = mode === 'register'
  const [error, setError] = useState('')
  const [emailValue, setEmailValue] = useState('')
  const [loading, setLoading] = useState(false)
  const toast = useToastManager()
  const { user } = useAuth()
  const router = useRouter()

  function getErrorMessage(code: string) {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return t('invalidCredentials')
      case 'auth/email-already-in-use':
        return t('emailUsed')
      case 'auth/weak-password':
        return t('weakPassword')
      case 'auth/popup-closed-by-user':
        return t('googleClosed')
      case 'auth/too-many-requests':
        return t('tooManyAttempts')
      default:
        return t('errorRetry')
    }
  }

  async function handleGoogleAuth() {
    setError('')
    setLoading(true)
    const provider = new GoogleAuthProvider()
    try {
      await signInWithPopup(getClientAuth(), provider)
      toast.add({
        title: t('welcome'),
        description: t('signInSuccess'),
        type: 'success'
      })
    } catch (err: unknown) {
      console.error(err)
      if (err instanceof FirebaseError) {
        toast.add({
          title: t('authError'),
          description: getErrorMessage(err.code),
          type: 'error'
        })
      } else {
        toast.add({
          title: t('error'),
          description: t('googleError'),
          type: 'error'
        })
      }
    } finally {
      setLoading(false)
    }
  }

  async function handlePasswordReset() {
    const email = emailValue.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError(t('resetEmailRequired')); return }
    setLoading(true); setError('')
    try {
      await sendPasswordResetEmail(getClientAuth(), email)
      toast.add({ title: t('recoverPassword'), description: t('resetSent'), type: 'success' })
    } catch (err) {
      if (err instanceof FirebaseError && err.code === 'auth/user-not-found') {
        toast.add({ title: t('recoverPassword'), description: t('resetSent'), type: 'success' })
      } else { setError(t('resetFailed')) }
    } finally { setLoading(false) }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '')
    const password = String(form.get('password') || '')
    const confirmation = String(form.get('confirmation') || '')

    setError('')

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError(t('validEmail'))
    if (isRegister && password.length < 8) return setError(t('passwordEight'))
    if (isRegister && password !== confirmation) return setError(t('passwordMismatch'))

    setLoading(true)

    try {
      if (isRegister) {
        await createUserWithEmailAndPassword(getClientAuth(), email, password)
        toast.add({
          title: t('accountCreated'),
          description: t('accountCreatedDesc'),
          type: 'success'
        })
      } else {
        await signInWithEmailAndPassword(getClientAuth(), email, password)
        toast.add({
          title: t('welcomeBack'),
          description: t('signInSuccess'),
          type: 'success'
        })
      }
    } catch (err: unknown) {
      console.error(err)
      if (err instanceof FirebaseError) {
        toast.add({
          title: isRegister ? t('registerError') : t('signInError'),
          description: getErrorMessage(err.code),
          type: 'error'
        })
      } else {
        toast.add({
          title: t('error'),
          description: t('unexpectedError'),
          type: 'error'
        })
      }
    } finally {
      setLoading(false)
    }
  }

  // Si ya está logueado, podríamos mostrar un mensaje diferente en este componente
  if (user) {
    return (
      <div className={onClose ? '' : 'auth-page'}>
        <section className="auth-panel" aria-labelledby="auth-title" style={{ background: 'transparent', textAlign: 'center' }}>
          <h1 id="auth-title" style={{ marginBottom: '1rem' }}>{t('alreadyConnected')}</h1>
          <p className="auth-lede" style={{ marginBottom: '2rem' }}>{t('signedInAs', {email: user.email ?? ''})}</p>
          {onClose ? (
            <button type="button" onClick={onClose} className="auth-submit" style={{ display: 'inline-block', textDecoration: 'none', textAlign: 'center' }}>{t('close')}</button>
          ) : (
            <Link href="/" className="auth-submit" style={{ display: 'inline-block', textDecoration: 'none', textAlign: 'center' }}>{t('goHome')}</Link>
          )}
        </section>
      </div>
    )
  }

  return (
    <div className={onClose ? '' : 'auth-page'}>
      <section className="auth-panel" aria-labelledby="auth-title" style={{ background: 'transparent' }}>
        <div className="auth-panel-topline">
          <p className="auth-kicker">AJNLIQ128 / FUEGO</p>
          {onClose ? (
            <button type="button" onClick={onClose} className="auth-back" aria-label={t('backTo', {name: 'FUEGO'})} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}>← {t('back')}</button>
          ) : (
            <Link href="/" className="auth-back" aria-label={t('backTo', {name: 'FUEGO'})}>← {t('back')}</Link>
          )}
        </div>
        <h1 id="auth-title">{isRegister ? t('createAccount') : t('signIn')}</h1>
        <p className="auth-lede">{isRegister ? t('enterConstellation') : t('returnFrequency')}</p>
        <button className="google-auth-button" type="button" onClick={handleGoogleAuth} disabled={loading}>
          <svg className="google-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.35 12.23c0-.71-.06-1.4-.18-2.05H12v3.88h5.24a4.48 4.48 0 0 1-1.94 2.94v2.44h3.14c1.84-1.69 2.91-4.18 2.91-7.21Z"/><path fill="#34A853" d="M12 21.6c2.63 0 4.84-.87 6.45-2.36l-3.14-2.44c-.87.58-1.98.92-3.31.92-2.54 0-4.69-1.72-5.46-4.03H3.3v2.52A9.74 9.74 0 0 0 12 21.6Z"/><path fill="#FBBC05" d="M6.54 13.69a5.86 5.86 0 0 1 0-3.38V7.79H3.3a9.76 9.76 0 0 0 0 8.42l3.24-2.52Z"/><path fill="#EA4335" d="M12 6.28c1.43 0 2.71.49 3.72 1.46l2.79-2.79C16.84 3.27 14.63 2.4 12 2.4a9.74 9.74 0 0 0-8.7 5.39l3.24 2.52c.77-2.31 2.92-4.03 5.46-4.03Z"/></svg>
          {t('continueGoogle')}
        </button>
        <div className="auth-divider" aria-hidden="true"><span>{t('or')}</span></div>
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {isRegister && <label>{t('name')}<input name="name" type="text" autoComplete="name" placeholder={t('yourName')} required disabled={loading} /></label>}
          <label>{t('email')}<input name="email" type="email" value={emailValue} onChange={event => setEmailValue(event.target.value)} autoComplete="email" placeholder={t('emailPlaceholder')} required disabled={loading} /></label>
          <label>{t('password')}<input name="password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder="••••••••" required disabled={loading} /></label>
          {isRegister && <label>{t('confirmPassword')}<input name="confirmation" type="password" autoComplete="new-password" placeholder="••••••••" required disabled={loading} /></label>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={loading}>{loading ? t('loading') : (isRegister ? t('createAccount') : t('enter'))}</button>
        </form>
        {!isRegister ? (
          <div className="auth-links">
            <button type="button" disabled={loading} onClick={() => void handlePasswordReset()} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, color: 'inherit', textDecoration: 'underline' }}>{t('forgotPassword')}</button>
            {onSwitchMode ? (
              <button type="button" onClick={() => onSwitchMode('register')} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, color: 'inherit', textDecoration: 'underline' }}>{t('createAccount')}</button>
            ) : (
              <Link href="/?login=true&register=1&skipIntro=1">{t('createAccount')}</Link>
            )}
          </div>
        ) : (
          <p className="auth-switch">
            {t('haveAccount')}{' '}
            {onSwitchMode ? (
              <button type="button" onClick={() => onSwitchMode('login')} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, color: 'inherit', textDecoration: 'underline' }}>{t('signIn')}</button>
            ) : (
              <Link href="/?login=true&skipIntro=1">{t('signIn')}</Link>
            )}
          </p>
        )}
      </section>
    </div>
  )
}

export function LoginHeader({ onLoginClick }: { onLoginClick?: () => void }) {
  const { t } = useI18n()
  const { user, signOut, loading } = useAuth()
  const router = useRouter()
  const [isExpanded, setIsExpanded] = useState(true)

  useEffect(() => {
    if (user) {
      setIsExpanded(true)
      const timer = setTimeout(() => setIsExpanded(false), 3000)
      return () => clearTimeout(timer)
    }
  }, [user])

  if (loading) return null

  if (user) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' }}>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          style={{
            display: 'flex',
            alignItems: 'center',
            background: 'rgba(35, 30, 72, 0.28)',
            padding: isExpanded ? '0.2rem 0.6rem 0.2rem 0.2rem' : '0.2rem',
            borderRadius: '999px',
            border: '1px solid rgba(255, 255, 255, 0.25)',
            backdropFilter: 'blur(14px)',
            cursor: 'pointer',
            transition: 'padding 0.3s ease'
          }}
        >
          {user.photoURL ? (
            <img src={user.photoURL} alt={t('profile')} style={{ width: '1.75rem', height: '1.75rem', borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: '1.75rem', height: '1.75rem', borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg viewBox="0 0 24 24" style={{ width: '1rem', height: '1rem', fill: 'none', stroke: 'currentColor', strokeWidth: '1.5' }}>
                <circle cx="12" cy="8" r="3.25" />
                <path d="M5.5 20c.65-3.15 2.85-5 6.5-5s5.85 1.85 6.5 5" />
              </svg>
            </div>
          )}
          <span style={{
            fontSize: '0.75rem',
            color: 'var(--foreground)',
            maxWidth: isExpanded ? '200px' : '0px',
            opacity: isExpanded ? 1 : 0,
            overflow: 'hidden',
            marginLeft: isExpanded ? '0.5rem' : '0px',
            transition: 'max-width 0.3s ease, opacity 0.3s ease, margin-left 0.3s ease',
            whiteSpace: 'nowrap'
          }}>
            {user.email}
          </span>
        </button>
        <AnimatePresence>
          {isExpanded && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8, width: 0, marginLeft: 0 }}
              animate={{ opacity: 1, scale: 1, width: '2.35rem', marginLeft: '0.75rem' }}
              exit={{ opacity: 0, scale: 0.8, width: 0, marginLeft: 0 }}
              transition={{ duration: 0.3 }}
              onClick={async () => {
                await signOut()
                router.push('/')
              }}
              className="login-button"
              aria-label={t('signOut')}
              title={t('signOut')}
              style={{ height: '2.35rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <svg className="login-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    )
  }

  if (onLoginClick) {
    return (
      <button onClick={onLoginClick} className="login-button" aria-label={t('signIn')} title={t('signIn')} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,.25)' }}>
        <svg className="login-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="8" r="3.25" />
          <path d="M5.5 20c.65-3.15 2.85-5 6.5-5s5.85 1.85 6.5 5" />
        </svg>
      </button>
    )
  }

  return (
    <Link href="/?login=true&skipIntro=1" className="login-button" aria-label={t('signIn')} title={t('signIn')}>
      <svg className="login-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="8" r="3.25" />
        <path d="M5.5 20c.65-3.15 2.85-5 6.5-5s5.85 1.85 6.5 5" />
      </svg>
    </Link>
  )
}

export function SiteHeader() {
  return <header className="site-header"><Link href="/" className="site-wordmark">AJNLIQ128</Link><LoginHeader /></header>
}

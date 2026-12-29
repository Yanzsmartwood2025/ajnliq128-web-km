'use client'

import { usePathname } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { defaultLocale, defaultMessages, formatMessage, isLocale, languages, loadMessages, matchLocale, storageKey, type Locale, type MessageKey, type Messages, type Values } from '@/lib/i18n'

type I18nContextValue = {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: MessageKey, values?: Values) => string
}
const fallback: I18nContextValue = {
  locale: defaultLocale,
  setLocale: () => {},
  t: (key, values) => formatMessage(defaultMessages, key, values),
}
const I18nContext = createContext(fallback)

export function I18nProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [state, setState] = useState<{ locale: Locale; messages: Messages }>({ locale: defaultLocale, messages: defaultMessages })
  const sequence = useRef(0)

  const selectLocale = useCallback(async (locale: Locale, persist: boolean) => {
    const request = ++sequence.current
    try {
      const messages = await loadMessages(locale)
      if (request !== sequence.current) return
      setState({ locale, messages })
      if (persist) {
        try { localStorage.setItem(storageKey, locale) } catch {}
      }
    } catch {
      if (request !== sequence.current) return
      // Keep the interface usable on a slow/offline connection; never make
      // navigation depend on a remote translation API.
      setState({ locale: defaultLocale, messages: defaultMessages })
    }
  }, [])

  useEffect(() => {
    let stored: string | null = null
    try { stored = localStorage.getItem(storageKey) } catch {}
    void selectLocale(isLocale(stored) ? stored : matchLocale(navigator.languages?.length ? navigator.languages : [navigator.language]), false)
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== storageKey) return
      void selectLocale(isLocale(event.newValue) ? event.newValue : matchLocale(navigator.languages), false)
    }
    window.addEventListener('storage', handleStorage)
    return () => { sequence.current += 1; window.removeEventListener('storage', handleStorage) }
  }, [selectLocale])

  // Private tools, games and original-language applications keep their existing
  // document language; the selected preference remains available when returning.
  useEffect(() => {
    const excluded = /^\/(?:juegos|burbuja|aria\/aria|aria\/session|joziel\/lumenfall)(?:\/|$)/.test(pathname)
    document.documentElement.lang = excluded ? 'es' : state.locale === 'zh' ? 'zh-Hans' : state.locale
  }, [state.locale, pathname])
  const value = useMemo<I18nContextValue>(() => ({
    locale: state.locale,
    setLocale: locale => { void selectLocale(locale, true) },
    t: (key, values) => formatMessage(state.messages, key, values),
  }), [state, selectLocale])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useI18n = () => useContext(I18nContext)

export function T({ id, values }: { id: MessageKey; values?: Values }) {
  return <>{useI18n().t(id, values)}</>
}

// Native select: no menu library, popover portal or network service needed.
export function LanguageSelector({ className = '' }: { className?: string }) {
  const { locale, setLocale, t } = useI18n()
  return (
    <label className={`ajn-language ${className}`}>
      <span>{t('language')}</span>
      <select value={locale} onChange={event => { if (isLocale(event.currentTarget.value)) setLocale(event.currentTarget.value) }}>
        {languages.map(language => <option key={language.code} value={language.code} lang={language.code === 'zh' ? 'zh-Hans' : language.code}>{language.name}</option>)}
      </select>
    </label>
  )
}

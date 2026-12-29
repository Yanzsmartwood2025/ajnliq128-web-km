'use client'

import { usePathname } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useId, type ReactNode, type KeyboardEvent } from 'react'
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

// Accessible in-page listbox: the browser never opens a native select dialog.
export function LanguageSelector({ className = '' }: { className?: string }) {
  const { locale, setLocale, t } = useI18n()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const selected = languages.findIndex(language => language.code === locale)
  const focusOption = (index: number) => {
    const options = list.current?.querySelectorAll<HTMLButtonElement>('[role="option"]')
    options?.[index]?.focus()
  }
  const close = (restore = false) => {
    setOpen(false)
    if (restore) trigger.current?.focus()
  }
  useEffect(() => {
    if (!open) return
    focusOption(selected)
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open, selected])

  function onListKey(event: KeyboardEvent<HTMLDivElement>) {
    const options = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])
    const index = options.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); close(true)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 :
        (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
      focusOption(next)
    } else if (event.key === 'Tab') {
      // Return to the normal tab sequence, without trapping focus in a widget.
      close(true)
    }
  }
  return (
    <div ref={root} className={`ajn-language ${className}`} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false)
    }}>
      <span id={`${id}-label`}>{t('language')}</span>
      <button ref={trigger} className="ajn-language-trigger" type="button"
        aria-labelledby={`${id}-label ${id}-value`} aria-expanded={open}
        aria-haspopup="listbox" aria-controls={open ? id : undefined}
        onClick={() => setOpen(value => !value)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setOpen(true) }
          if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); close(true) }
        }}>
        <span id={`${id}-value`} lang={locale === 'zh' ? 'zh-Hans' : locale}>{languages[selected]?.name}</span>
        <span aria-hidden="true" className="ajn-language-chevron" />
      </button>
      {open && <div ref={list} id={id} className="ajn-language-options" role="listbox" aria-labelledby={`${id}-label`} onKeyDown={onListKey}>
        {languages.map(language => <button type="button" key={language.code} role="option" tabIndex={-1}
          aria-selected={language.code === locale} lang={language.code === 'zh' ? 'zh-Hans' : language.code}
          onClick={() => { setLocale(language.code); close(true) }}>
          {language.name}
          {language.code === locale && <span aria-hidden="true">✓</span>}
        </button>)}
      </div>}
    </div>
  )
}

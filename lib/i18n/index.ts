import spanish from './messages/es.json'

export const languages = [
  { code: 'es', name: 'Español' }, { code: 'en', name: 'English' },
  { code: 'pt', name: 'Português' }, { code: 'fr', name: 'Français' },
  { code: 'it', name: 'Italiano' }, { code: 'de', name: 'Deutsch' },
  { code: 'ru', name: 'Русский' }, { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' }, { code: 'zh', name: '简体中文' },
] as const
export type Locale = typeof languages[number]['code']
export type MessageKey = keyof typeof spanish
export type Messages = Record<MessageKey, string>
export type Values = Readonly<Record<string, string | number>>
export const defaultLocale: Locale = 'es'
export const defaultMessages: Messages = spanish
export const storageKey = 'ajnliq128_language_v1'

const loaders: Record<Locale, () => Promise<Messages>> = {
  es: async () => spanish,
  en: () => import('./messages/en.json').then(m => m.default),
  pt: () => import('./messages/pt.json').then(m => m.default),
  fr: () => import('./messages/fr.json').then(m => m.default),
  it: () => import('./messages/it.json').then(m => m.default),
  de: () => import('./messages/de.json').then(m => m.default),
  ru: () => import('./messages/ru.json').then(m => m.default),
  ja: () => import('./messages/ja.json').then(m => m.default),
  ko: () => import('./messages/ko.json').then(m => m.default),
  zh: () => import('./messages/zh.json').then(m => m.default),
}
export function matchLocale(values: readonly string[]): Locale {
  for (const value of values) {
    const base = value.toLowerCase().split(/[-_]/)[0]
    const match = languages.find(item => item.code === base)
    if (match) return match.code
  }
  return defaultLocale
}
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && languages.some(item => item.code === value)
}
export async function loadMessages(locale: Locale): Promise<Messages> {
  return loaders[locale]()
}
export function formatMessage(messages: Messages, key: MessageKey, values: Values = {}): string {
  const text = messages[key] || defaultMessages[key]
  return text.replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g, (token, name: string) => String(values[name] ?? token))
}

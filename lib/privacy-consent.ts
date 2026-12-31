/** Versioned, per-origin preference. No account identifier, fingerprint or server call. */
export const CONSENT_KEY = 'ajnliq128_privacy_v1'
export const CONSENT_VERSION = 1 as const
export type PrivacyChoices = { analytics: boolean; externalMedia: boolean }
export type PrivacyConsent = PrivacyChoices & { version: typeof CONSENT_VERSION; decidedAt: number }

export const OPTIONAL_OFF: PrivacyChoices = { analytics: false, externalMedia: false }

export function parseConsent(raw: string | null): PrivacyConsent | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const v = value as Partial<PrivacyConsent>
    if (v.version !== CONSENT_VERSION || typeof v.analytics !== 'boolean' || typeof v.externalMedia !== 'boolean' ||
        typeof v.decidedAt !== 'number' || !Number.isFinite(v.decidedAt) || v.decidedAt <= 0 ||
        Object.keys(value).sort().join(',') !== 'analytics,decidedAt,externalMedia,version') return null
    return { version: CONSENT_VERSION, analytics: v.analytics, externalMedia: v.externalMedia, decidedAt: v.decidedAt }
  } catch { return null }
}

export function readConsent(): PrivacyConsent | null {
  try { return parseConsent(localStorage.getItem(CONSENT_KEY)) } catch { return null }
}

export function persistConsent(choices: PrivacyChoices): PrivacyConsent | null {
  try {
    const state: PrivacyConsent = { version: CONSENT_VERSION, analytics: choices.analytics === true,
      externalMedia: choices.externalMedia === true, decidedAt: Date.now() }
    localStorage.setItem(CONSENT_KEY, JSON.stringify(state))
    const saved = readConsent()
    return saved?.analytics === state.analytics && saved.externalMedia === state.externalMedia && saved.decidedAt === state.decidedAt ? saved : null
  } catch { return null }
}

/** Known public content only. Never auto-track the Starlight book (contains
 * chat), editor, auth, games or arbitrary dynamic segments. */
const publicAnalyticsPaths = new Set([
  '/', '/aria', '/joziel', '/nayla',
  '/aria/arias-anthem', '/aria/synthetic-soul', '/aria/code-and-conscience', '/aria/real-world-quests', '/aria/lyrical-resonance',
  '/joziel/midnight-mantras', '/joziel/dark-siren', '/joziel/night-strategy', '/joziel/sonic-autopsy', '/joziel/shadow-files', '/joziel/joziels-grimoire',
  '/nayla/naylas-echo', '/nayla/behind-the-melody', '/nayla/silver-notes', '/nayla/white-iris-diary', '/nayla/behind-the-beat', '/nayla/beyond-the-silence',
])
export const isPublicAnalyticsPath = (pathname: string) => publicAnalyticsPaths.has(pathname)
export const isConsentBannerPath = (pathname: string) => ['/', '/aria', '/joziel', '/nayla'].includes(pathname)

const sensitiveKey = /(?:auth|token|session|requestid|nonce|login|register|next|redirect|code|email|password|secret|uid|credential|ticket|signature|key|state)/i
export function hasSensitiveUrl(url: URL) {
  if (url.username || url.password || url.hash) return true
  let sensitive = false
  url.searchParams.forEach((_, key) => { if (sensitiveKey.test(key)) sensitive = true })
  return sensitive
}

type TelemetryEvent = { type: 'pageview' | 'event'; url: string }
export function redactPageview(event: TelemetryEvent, currentUrl: string, allow: boolean): TelemetryEvent | null {
  if (!allow || event.type !== 'pageview') return null
  try {
    const current = new URL(currentUrl)
    const target = new URL(event.url, current.origin)
    if (!['https:', 'http:'].includes(current.protocol) || target.origin !== current.origin ||
        !isPublicAnalyticsPath(current.pathname) || !isPublicAnalyticsPath(target.pathname) ||
        hasSensitiveUrl(current) || hasSensitiveUrl(target)) return null
    return { type: 'pageview', url: target.origin + target.pathname }
  } catch { return null }
}

/** Accept only the existing explicit embed form, preserve content ID, never autoplay. */
export function privateYoutubeEmbed(raw: string): string | null {
  try {
    const u = new URL(raw)
    const id = u.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})$/)?.[1]
    return u.protocol === 'https:' && ['www.youtube.com','www.youtube-nocookie.com'].includes(u.hostname) &&
      !u.username && !u.password && !u.port && id ? 'https://www.youtube-nocookie.com/embed/' + id : null
  } catch { return null }
}

/** Conservative exclusion ahead of broad service-worker caching rules. */
export function shouldAvoidRuntimeCache(url: URL, authorized: boolean) {
  const host = url.hostname.toLowerCase()
  const path = url.pathname
  if (authorized || hasSensitiveUrl(url)) return true
  if (/^\/(?:api|_vercel|cdn-cgi\/rum|login|registro|auth|burbuja)(?:\/|$)/i.test(path) ||
      /^\/(?:aria\/(?:aria|session|demo)|nayla\/demo|joziel\/lumenfall|juegos\/(?:fuego|tunkay)\/aria-sala)(?:\/|$)/i.test(path)) return true
  return /(?:^|\.)(?:cloudflareinsights\.com|vercel-scripts\.com|youtube\.com|youtube-nocookie\.com|googlevideo\.com|ytimg\.com|doubleclick\.net)$/.test(host)
}

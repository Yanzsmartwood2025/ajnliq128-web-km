import type { Locale } from '@/lib/i18n'
import raw from './media-manifest.json'

/** Public metadata only; no private keys, URLs, master files, or source IDs. */
export type MediaState = 'needs-source' | 'source-found' | 'review-required' | 'ready'
export type MediaAccess = 'free' | 'album'
export type AudioAsset = { kind: 'free' | 'preview'; url: string; durationSeconds: number; verified: true }
type ReleaseVersion = {
  state: 'ready'
  kind: 'free' | 'preview'
  sourceRightsVerified: true
  publicationApproved: true
  exactVersionVerified: true
  sha256: string
  bytes: number
  durationSeconds: number
}
type MediaRecord = { state: MediaState; versions: Partial<Record<Locale, ReleaseVersion>> }
export const mediaManifest = raw as { schemaVersion: number; tracks: Record<string, MediaRecord> }
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const locales = new Set(['es','en','pt','fr','it','de','ru','ja','ko','zh'])
const artists = new Set(['aria','joziel','nayla'])
export function resolveMedia(artist: string, track: string, access: MediaAccess): {
  mediaState: MediaState; rights: 'pending'|'verified-free'|'verified-preview'; audio: Partial<Record<Locale, AudioAsset>>
} {
  const empty = { mediaState: 'needs-source' as const, rights: 'pending' as const, audio: {} }
  if (!artists.has(artist) || !slug.test(track)) return empty
  const item = mediaManifest.tracks[artist + '/' + track]
  if (!item) return empty
  if (item.state !== 'ready') return { ...empty, mediaState: item.state }
  const entries = Object.entries(item.versions).flatMap(([locale, version]) => {
    if (!locales.has(locale) || !version || version.state !== 'ready' ||
        version.sourceRightsVerified !== true || version.publicationApproved !== true ||
        version.exactVersionVerified !== true || !/^[a-f0-9]{64}$/.test(version.sha256) ||
        !Number.isSafeInteger(version.bytes) || version.bytes <= 0 ||
        !Number.isFinite(version.durationSeconds) || version.durationSeconds <= 0) return []
    const kind = version.kind
    if (kind !== 'preview' || version.durationSeconds > 60 || version.bytes > 2_000_000) return []
    return [[locale, {kind, url: '/api/music/play/' + artist + '/' + track + '/' + locale, durationSeconds: version.durationSeconds, verified: true} satisfies AudioAsset]]
  })
  if (!entries.length) return { ...empty, mediaState: 'review-required' }
  return { mediaState: 'ready', rights: 'verified-preview', audio: Object.fromEntries(entries) }
}

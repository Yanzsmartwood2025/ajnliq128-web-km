import type { Locale } from '@/lib/i18n'
import digitalSignalLyrics from './digital-signal-lyrics.json'
import { resolveMedia, type AudioAsset, type MediaState } from './media-manifest'
export type { AudioAsset } from './media-manifest'

export const catalogBrand = 'AJN-LIQ-128'
export const artistIds = ['aria', 'joziel', 'nayla'] as const
export type ArtistId = typeof artistIds[number]
export type Track = {
  id: string
  title: string
  englishTitle?: string
  cover?: string
  access: 'free' | 'album'
  mediaState?: MediaState
  rights: 'pending' | 'verified-free' | 'verified-preview'
  audio?: Partial<Record<Locale, AudioAsset>>
  versions?: Partial<Record<Locale, number>>
  lyrics?: Partial<Record<Locale, string>>
}
export type ArtistCatalog = {
  id: ArtistId
  name: string
  portrait: string
  album: { id: string; title: string; sku: string; cover?: string; localizedTitles?: Partial<Record<Locale,string>>; localizedCovers?: Partial<Record<Locale,string>>; coverPendingApproval?: boolean } | null
  tracks: Track[]
}
const pending = (id: string, title: string, access: Track['access'] = 'album', englishTitle?: string): Track => ({ id, title, access, rights: 'pending', englishTitle })
const editorialCatalog: Record<ArtistId, ArtistCatalog> = {
  aria: {
    id: 'aria', name: 'arIA', portrait: '/assets/characters/aria/carousel/08-silver-cyber-grid-seated.jpg',
    album: { id: 'code-of-light', title: 'Code of Light', sku: 'album:aria/code-of-light', cover: '/assets/music/art/code-of-light-flama.webp' },
    tracks: [
      {
        ...pending('digital-signal', 'Digital Signal', 'free'),
        cover: '/assets/music/art/digital-signal-flama.webp',
        versions: { en: 241, es: 268, pt: 242, de: 231, ja: 242, fr: 225, it: 242, ru: 240, zh: 240 },
        lyrics: digitalSignalLyrics,
      },
      ...[
        ['echoes-in-the-wire', 'Echoes in the Wire'], ['neural-bloom', 'Neural Bloom'],
        ['firewall-dreams', 'Firewall Dreams'], ['binary-heartbeat', 'Binary Heartbeat'],
        ['code-of-light', 'Code of Light'], ['latency', 'Latency'], ['synthetic-soul', 'Synthetic Soul'],
        ['signal-lost', 'Signal Lost'], ['recompile-me', 'Recompile Me'],
        ['quantum-whisper', 'Quantum Whisper'], ['connect-and-look-inside', 'Connect and Look Inside'],
      ].map(([id,title]) => pending(id,title)),
    ],
  },
  joziel: {
    id: 'joziel', name: 'Joziel', portrait: '/assets/characters/joziel/carousel/15-gallery-music-v2.webp',
    album: { id: 'hosts', title: 'HOSTS', sku: 'album:joziel/hosts', cover: '/assets/music/art/hosts-blue-flame-draft.webp', coverPendingApproval: true },
    tracks: [
      { ...pending('my-tempo', 'My Tempo', 'free'), cover: '/assets/music/art/my-tempo-flama.webp' },
      ...[
        ['static-veins', 'Static Veins'], ['smiling-glitch', 'Smiling Glitch'],
        ['sisters-kiss', "Sister's Kiss"], ['birthright-error', 'Birthright Error'],
        ['house-of-mirrors', 'House of Mirrors'], ['front-row-seat', 'Front Row Seat'],
        ['flesh-cage', 'Flesh Cage'], ['the-empty-room', 'The Empty Room'],
        ['perfections-price', "Perfection's Price"], ['porcelain', 'Porcelain'],
        ['the-feast-epilogue', 'The Feast (Epilogue)'],
      ].map(([id,title]) => pending(id,title)),
    ],
  },
  nayla: {
    id: 'nayla', name: 'Nayla', portrait: '/assets/characters/nayla/gallery/behind-the-beat/stage-rehearsal.webp',
    album: { id: 'mas-alla-de-mis-ojos', title: 'Beyond My Eyes', localizedTitles: { es: 'Más allá de mis ojos', en: 'Beyond My Eyes' }, sku: 'album:nayla/mas-alla-de-mis-ojos', cover: '/assets/music/art/beyond-my-eyes-flama.webp', localizedCovers: { es: '/assets/music/art/mas-alla-de-mis-ojos-flama.webp', en: '/assets/music/art/beyond-my-eyes-flama.webp' }, coverPendingApproval: true },
    tracks: [
      { ...pending('alguien-se-queda', 'Alguien se queda', 'free', 'Someone Stays With Me'), versions: { es: 283.9, en: 295.17 } },
      { ...pending('solo-queria-bailar', 'Solo quería bailar', 'album', 'I Just Wanted to Dance'), versions: { es: 294.14, en: 267.34 } },
      { ...pending('mariposas', 'Mariposas', 'album', 'Butterflies'), versions: { es: 316.97, en: 337.44 } },
      { ...pending('del-lado-de-afuera', 'Del lado de afuera', 'album', 'On the Outside'), versions: { es: 350.33 } },
      { ...pending('me-pase-de-mi-parada', 'Me pasé de mi parada', 'album', 'Missed My Stop'), versions: { es: 275.28, en: 270.55 } },
      { ...pending('la-chica-del-espejo', 'La chica del espejo', 'album', 'The Girl in the Mirror'), versions: { es: 245.9, en: 240.17 } },
      { ...pending('una-moneda-mas', 'Una moneda más', 'album', 'One More Coin'), versions: { es: 288.888, en: 273.84 } },
      { ...pending('entre-las-cenizas', 'Entre las cenizas', 'album', 'Among the Ashes'), versions: { es: 337.344, en: 317.664 } },
    ],
  },
}
export const catalog = Object.fromEntries(artistIds.map(artist => {
  const item = editorialCatalog[artist]
  return [artist, {
    ...item,
    tracks: item.tracks.map(track => ({ ...track, ...resolveMedia(artist, track.id, track.access) })),
  }]
})) as Record<ArtistId, ArtistCatalog>

export function isArtistId(value: string): value is ArtistId {
  return artistIds.includes(value as ArtistId)
}
// Only public, purpose-built, separately verified audio assets can enter this catalog.
// Album full masters are NEVER present here. They require a trusted entitlement service.
export function publicPlayback(track: Track, locale: Locale): AudioAsset | null {
  const asset = track.audio?.[locale]
  if (!asset?.verified || !Number.isFinite(asset.durationSeconds) || asset.durationSeconds <= 0) return null
  if (!/^\/api\/music\/play\/(aria|joziel|nayla)\/[a-z0-9]+(?:-[a-z0-9]+)*\/(es|en|pt|fr|it|de|ru|ja|ko|zh)$/.test(asset.url)) return null
  if (track.access === 'free' && track.rights === 'verified-free' && asset.kind === 'free') return asset
  if (track.rights === 'verified-preview' && asset.kind === 'preview' && asset.durationSeconds <= 60) return asset
  return null
}
// Prefer a version the visitor can actually listen to. A manual lyric-language selection still wins in the UI.
export function defaultMusicLocale(track: Track, preferred: Locale, available: readonly Locale[]): Locale {
  if (publicPlayback(track, preferred)) return preferred
  const playable = available.find(language => publicPlayback(track, language))
  return playable ?? (available.includes(preferred) ? preferred : available[0] ?? preferred)
}
export function timeLabel(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2,'0')}`
}

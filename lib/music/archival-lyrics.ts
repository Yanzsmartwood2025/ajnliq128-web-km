import type { ArtistId } from './catalog'
import type { Locale } from '@/lib/i18n'
/** Exact owner-supplied lyric records. Never equivalent to a synced final recording. */
export type ArchivalLyric = {
  sourceTitle: string; lines: string[]; language?: Locale
  status: 'archival'|'duration-matched'|'approved'|'candidate'|'approved-missing-local-audio'
}
export type ArchivalArtistLyrics = Record<string,ArchivalLyric[]>
export type ArchivalLyrics = Partial<Record<ArtistId,ArchivalArtistLyrics>>

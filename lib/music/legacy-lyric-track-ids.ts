import type { ArtistId } from './catalog'

/**
 * The private archival lyric documents were filed using the original source
 * numbering, before the owner revised the editorial track order. Preserve that
 * historical mapping; never derive a lyric identity from the visible row index.
 * Track 12 in the historical HOSTS outline was a different unresolved title.
 */
const sourceTrackIds: Record<ArtistId, readonly (string | null)[]> = {
  aria: [
    'digital-signal', 'echoes-in-the-wire', 'neural-bloom', 'firewall-dreams',
    'binary-heartbeat', 'code-of-light', 'latency', 'synthetic-soul',
    'signal-lost', 'recompile-me', 'quantum-whisper', 'connect-and-look-inside',
  ],
  joziel: [
    'my-tempo', 'static-veins', 'smiling-glitch', 'sisters-kiss',
    'birthright-error', 'house-of-mirrors', 'front-row-seat', 'flesh-cage',
    'the-empty-room', 'perfections-price', 'porcelain', null,
  ],
  nayla: [
    'alguien-se-queda', 'solo-queria-bailar', 'mariposas', 'del-lado-de-afuera',
    'me-pase-de-mi-parada', 'la-chica-del-espejo', 'una-moneda-mas', 'entre-las-cenizas',
  ],
}
export function legacyLyricTrackId(artist: ArtistId, sourceTrackNumber: number): string | undefined {
  if (!Number.isInteger(sourceTrackNumber) || sourceTrackNumber < 1) return undefined
  return sourceTrackIds[artist]?.[sourceTrackNumber - 1] ?? undefined
}

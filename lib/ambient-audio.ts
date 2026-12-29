/** Public, user-authored ambient clips. Exact root routes only; no program, editor or game audio. */
const origin = 'https://pub-a13328795bd948f88f03c7671a60d6c7.r2.dev/portales/audio/v1/'
export const AMBIENT_VOLUME = 0.14
const tracks: Readonly<Record<string, string>> = Object.freeze({
  '/': origin + 'central.mp3',
  '/aria': origin + 'aria.mp3',
  '/joziel': origin + 'joziel.mp3',
  '/nayla': origin + 'nayla.mp3',
})
export function ambientTrack(pathname: string): string | null {
  return Object.hasOwn(tracks, pathname) ? tracks[pathname] : null
}

/** Muted looping decorations (the bubbles and flame) aren't competing content. */
export function isCompetingMedia(media: Pick<HTMLMediaElement, 'paused' | 'ended' | 'muted' | 'volume' | 'loop' | 'tagName'>): boolean {
  return !media.paused && !media.ended && !(media.tagName === 'VIDEO' && media.loop && (media.muted || media.volume === 0))
}

/** Remember explicit silence only. A saved sound choice never causes autoplay on a new visit. */
export const AMBIENT_SILENCE_KEY = 'ajnliq128_ambient_silence_v1'
export function readAmbientSilence(storage: Pick<Storage, 'getItem'>): boolean {
  try { return storage.getItem(AMBIENT_SILENCE_KEY) === 'silent' } catch { return false }
}
export function saveAmbientSilence(storage: Pick<Storage, 'setItem' | 'removeItem'>, silent: boolean): void {
  try {
    if (silent) storage.setItem(AMBIENT_SILENCE_KEY, 'silent')
    else storage.removeItem(AMBIENT_SILENCE_KEY)
  } catch { /* Sound remains a per-visit choice when storage is unavailable. */ }
}

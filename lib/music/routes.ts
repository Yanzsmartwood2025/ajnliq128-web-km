/** Public brand route; /musica remains the underlying implementation and legacy URL. */
export const musicPath = '/eorliq128'
export const legacyMusicPath = '/musica'
export function musicArtistPath(artist: 'aria' | 'joziel' | 'nayla') {
  return musicPath + '/' + artist
}
export function canonicalMusicPath(pathname: string | null) {
  const path = (pathname ?? '').replace(/\/$/, '')
  return path === legacyMusicPath || path.startsWith(legacyMusicPath + '/')
    ? musicPath + path.slice(legacyMusicPath.length)
    : path
}

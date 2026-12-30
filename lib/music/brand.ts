/** Brand masters approved by Juan. A single source is selected on explicit playback. */
export const musicBrand = 'eORLiq128'
export const musicBrandMark = '/assets/music/art/eorliq128-mark.png'
export const musicBrandIntro = {
  portrait: '/assets/music/intro/eorliq128-portrait.mp4',
  landscape: '/assets/music/intro/eorliq128-landscape.mp4',
} as const
export function introSource(portrait: boolean) {
  return musicBrandIntro[portrait ? 'portrait' : 'landscape']
}
export function introMuted({ muted, ambientSilent, competing, volume }: {
  muted: boolean; ambientSilent: boolean; competing: boolean; volume: number
}) {
  return muted || ambientSilent || competing || volume <= 0
}

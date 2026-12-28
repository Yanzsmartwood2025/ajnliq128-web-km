export type Character = 'aria' | 'joziel'

export const CHARACTER_PROGRAMS: Record<Character, readonly string[]> = {
  aria: [
    "Aria's Anthem",
    'Synthetic Soul',
    'Starlight Log',
    'Code & Conscience',
    'Real World Quests',
    'Lyrical Resonance',
    'arIA',
  ],
  joziel: [
    'Midnight Mantras',
    'Dark Siren',
    'Night Strategy',
    'Sonic Autopsy',
    'Shadow Files',
    "Joziel's Grimoire",
    'Lumenfall',
  ],
}

export const CHARACTER_CARD_IMAGES: Record<Character, Record<string, string>> = {
  aria: {
    'arias-anthem': '/assets/characters/aria/cards/arias-anthem-cover-v2.webp',
    'synthetic-soul': '/assets/characters/aria/cards/synthetic-soul-cover-v2.webp',
    'starlight-log': '/assets/characters/aria/cards/starlight-log-cover-v2.webp',
    'code-and-conscience': '/assets/characters/aria/cards/code-and-conscience-cover-v2.webp',
    'real-world-quests': '/assets/characters/aria/cards/real-world-quests-cover-v2.webp',
    'lyrical-resonance': '/assets/characters/aria/cards/lyrical-resonance-cover-v2.webp',
    aria: '/assets/characters/aria/cards/aria-main-cover-v2.webp',
  },
  joziel: {
    'midnight-mantras': '/assets/characters/joziel/cards/midnight-mantras-cover-v2.webp',
    'dark-siren': '/assets/characters/joziel/cards/dark-siren-cover-v2.webp',
    'night-strategy': '/assets/characters/joziel/cards/night-strategy-cover-v2.webp',
    'sonic-autopsy': '/assets/characters/joziel/cards/sonic-autopsy-cover-v2.webp',
    'shadow-files': '/assets/characters/joziel/cards/shadow-files-cover-v2.webp',
    'joziels-grimoire': '/assets/characters/joziel/cards/joziels-grimoire-cover-v2.webp',
    lumenfall: '/assets/characters/joziel/cards/lumenfall-cover-v2.webp',
  },
}

export const CHARACTER_BACKGROUNDS: Record<Character, readonly string[]> = {
  aria: [
    '/assets/characters/aria/carousel/10-gallery-conservatory-v2.webp',
    '/assets/characters/aria/carousel/11-gallery-rooftop-v2.webp',
    '/assets/characters/aria/carousel/12-gallery-digital-library-v2.webp',
    '/assets/characters/aria/carousel/13-gallery-train-braid-v3.webp',
  ],
  joziel: [
    '/assets/characters/joziel/carousel/16-gallery-tattoo-studio-v3.webp',
    '/assets/characters/joziel/carousel/17-gallery-beanie-snow-v3.webp',
    '/assets/characters/joziel/carousel/18-gallery-black-skirt-v3.webp',
    '/assets/characters/joziel/carousel/19-gallery-strong-v3.webp',
  ],
}

// Per-scene vertical composition protects the portrait face when cover crops a wide viewport.
const CHARACTER_BACKGROUND_FOCUS: Readonly<Record<string, string>> = {
  '/assets/characters/aria/carousel/10-gallery-conservatory-v2.webp': '51%',
  '/assets/characters/aria/carousel/11-gallery-rooftop-v2.webp': '28%',
  '/assets/characters/aria/carousel/12-gallery-digital-library-v2.webp': '28%',
  '/assets/characters/aria/carousel/13-gallery-train-braid-v3.webp': '38%',
  '/assets/characters/joziel/carousel/16-gallery-tattoo-studio-v3.webp': '16%',
  '/assets/characters/joziel/carousel/17-gallery-beanie-snow-v3.webp': '27%',
  '/assets/characters/joziel/carousel/18-gallery-black-skirt-v3.webp': '13%',
  '/assets/characters/joziel/carousel/19-gallery-strong-v3.webp': '40%',
}

export function getCharacterBackgroundPosition(src: string) {
  return `center ${CHARACTER_BACKGROUND_FOCUS[src] ?? '50%'}`
}

// On narrow portrait screens, keep the eyes above the card rail.
const CHARACTER_BACKGROUND_MOBILE_FOCUS: Readonly<Record<string, string>> = {
  '/assets/characters/aria/carousel/10-gallery-conservatory-v2.webp': '92%',
  '/assets/characters/aria/carousel/11-gallery-rooftop-v2.webp': '55%',
  '/assets/characters/aria/carousel/12-gallery-digital-library-v2.webp': '73%',
  '/assets/characters/aria/carousel/13-gallery-train-braid-v3.webp': '67%',
  '/assets/characters/joziel/carousel/16-gallery-tattoo-studio-v3.webp': '24%',
  '/assets/characters/joziel/carousel/17-gallery-beanie-snow-v3.webp': '44%',
  '/assets/characters/joziel/carousel/18-gallery-black-skirt-v3.webp': '9%',
  '/assets/characters/joziel/carousel/19-gallery-strong-v3.webp': '73%',
}

export function getCharacterBackgroundMobileFocus(src: string) {
  return CHARACTER_BACKGROUND_MOBILE_FOCUS[src] ?? '50%'
}

export const CHARACTER_SOCIAL_ICONS: Record<Character, readonly string[]> = {
  aria: [
    '/assets/characters/aria/social/facebook-neon.png',
    '/assets/characters/aria/social/instagram-neon.png',
    '/assets/characters/aria/social/tiktok-neon.png',
    '/assets/characters/aria/social/x-neon.png',
    '/assets/characters/aria/social/youtube-neon.png',
  ],
  joziel: [
    '/assets/characters/joziel/social/facebook-blue-flame.png',
    '/assets/characters/joziel/social/instagram-blue-flame.png',
    '/assets/characters/joziel/social/tiktok-blue-flame.png',
    '/assets/characters/joziel/social/x-blue-flame.png',
    '/assets/characters/joziel/social/youtube-blue-flame.png',
  ],
}

export function getCharacterFallbackPhoto(character: Character) {
  return character === 'aria'
    ? '/assets/characters/aria/cards/aria-main.jpg'
    : '/assets/characters/joziel/cards/lumenfall.jpg'
}

export function getCharacterCardSources(character: Character) {
  return Object.values(CHARACTER_CARD_IMAGES[character])
}

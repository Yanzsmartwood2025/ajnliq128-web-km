'use client'

import { useI18n } from './i18n-provider'
import { CHARACTER_SOCIAL_ICONS, type Character } from '@/lib/character-assets'

type SocialChannel = { index: number; platform: string; handle?: string; href?: string; asset?: string }
const channels: Record<Character | 'nayla', readonly SocialChannel[]> = {
  aria: [
    { index: 2, platform: 'TikTok', handle: '@aria_.381', href: 'https://www.tiktok.com/@aria_.381' },
    { index: 0, platform: 'Facebook' },
    { index: 4, platform: 'YouTube', handle: '@aria38000', href: 'https://www.youtube.com/@aria38000' },
  ],
  joziel: [
    { index: 2, platform: 'TikTok', handle: '@joziel_official', href: 'https://www.tiktok.com/@joziel_official' },
    { index: 0, platform: 'Facebook' },
  ],
  nayla: [
    { index: 2, platform: 'TikTok', asset: '/assets/characters/nayla/social/tiktok-white-pearl-v1.webp' },
    { index: 0, platform: 'Facebook', asset: '/assets/characters/nayla/social/facebook-white-pearl-v1.webp' },
    { index: 4, platform: 'YouTube', asset: '/assets/characters/nayla/social/youtube-white-pearl-v1.webp' },
  ],
}

// Only confirmed public account URLs are clickable. Existing icon artwork is
// retained for Aria/Joziel; Nayla uses her approved pearl-white identity.
export function SocialDock({ character }: { character: Character | 'nayla' }) {
  const { t } = useI18n()
  const icons = CHARACTER_SOCIAL_ICONS[character === 'nayla' ? 'aria' : character]
  return (
    <nav className={`social-dock social-dock-${character}`} data-channel={character} aria-label={t('social')}>
      {channels[character].map(channel => channel.href ? (
        <a className="social-dock-item" key={channel.platform} href={channel.href} target="_blank" rel="noopener noreferrer"
          aria-label={`${channel.platform} ${channel.handle}`}>
          <img src={channel.asset ?? icons[channel.index]} alt="" loading="lazy" decoding="async" />
        </a>
      ) : (
        <span key={channel.platform} role="img" className="social-dock-item social-dock-pending"
          aria-label={`${channel.platform}: ${t('comingSoon')}`} title={`${channel.platform}: ${t('comingSoon')}`}>
          <img src={channel.asset ?? icons[channel.index]} alt="" loading="lazy" decoding="async" />
        </span>
      ))}
    </nav>
  )
}

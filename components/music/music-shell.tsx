'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { House } from 'lucide-react'
import { LanguageSelector, useI18n } from '@/components/i18n-provider'
import { artistIds, catalog } from '@/lib/music/catalog'
import { MusicPlayerProvider } from './music-player'
import { musicBrand, musicBrandMark } from '@/lib/music/brand'
import { canonicalMusicPath, musicArtistPath, musicPath } from '@/lib/music/routes'

export function MusicShell({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const path = canonicalMusicPath(usePathname())
  return <div className="music-shell">
    <header className="music-header">
      <div className="music-brand-group">
        <Link href="/?skipIntro=1" prefetch={false} className="music-home-link" aria-label={t('home')}><House size={21}/></Link>
        <Link href={musicPath} prefetch={false} className="music-brand" aria-label={musicBrand}>
          <img src={musicBrandMark} alt="" width={48} height={52} />
          <span>{musicBrand}</span>
        </Link>
      </div>
      <LanguageSelector />
    </header>
    <nav className="music-nav" aria-label={t('musicAllArtists')}>
      <Link href={musicPath} prefetch={false} aria-current={path === musicPath ? 'page' : undefined}>{t('musicAllArtists')}</Link>
      {artistIds.map(id => <Link key={id} prefetch={false} href={musicArtistPath(id)} aria-current={path === musicArtistPath(id) ? 'page' : undefined}>{catalog[id].name}</Link>)}
    </nav>
    <MusicPlayerProvider>{children}</MusicPlayerProvider>
  </div>
}

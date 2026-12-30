'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { House } from 'lucide-react'
import { LanguageSelector, useI18n } from '@/components/i18n-provider'
import { artistIds, catalog } from '@/lib/music/catalog'
import { MusicPlayerProvider } from './music-player'
import { OwnerMusicControls,OwnerMusicProvider } from './owner-music'
import { musicBrand, musicBrandMark } from '@/lib/music/brand'

export function MusicShell({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const path = usePathname()
  return <OwnerMusicProvider><div className="music-shell">
    <header className="music-header">
      <div className="music-brand-group">
        <Link href="/?skipIntro=1" prefetch={false} className="music-home-link" aria-label={t('home')}><House size={21}/></Link>
        <Link href="/musica" prefetch={false} className="music-brand" aria-label={musicBrand}>
          <img src={musicBrandMark} alt="" width={48} height={52} />
          <span>{musicBrand}</span>
        </Link>
      </div>
      <LanguageSelector />
    </header>
    <nav className="music-nav" aria-label={t('musicAllArtists')}>
      <Link href="/musica" prefetch={false} aria-current={path === '/musica' ? 'page' : undefined}>{t('musicAllArtists')}</Link>
      {artistIds.map(id => <Link key={id} prefetch={false} href={'/musica/' + id} aria-current={path === '/musica/' + id ? 'page' : undefined}>{catalog[id].name}</Link>)}
    </nav>
    <OwnerMusicControls/>
    <MusicPlayerProvider>{children}</MusicPlayerProvider>
  </div></OwnerMusicProvider>
}

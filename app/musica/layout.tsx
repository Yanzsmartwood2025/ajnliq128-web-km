import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { MusicShell } from '@/components/music/music-shell'
import './music.css'
import { musicBrand, musicBrandMark } from '@/lib/music/brand'

export const metadata: Metadata = { title: musicBrand, openGraph: { title: musicBrand, images: [musicBrandMark] }, twitter: { card: 'summary', title: musicBrand, images: [musicBrandMark] } }

export default function Layout({ children }: { children: ReactNode }) {
  return <MusicShell>{children}</MusicShell>
}

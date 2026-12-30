import { notFound } from 'next/navigation'
import { MusicCatalog } from '@/components/music/music-catalog'
import { artistIds, isArtistId } from '@/lib/music/catalog'
import { readPrivateArchivalLyrics } from '@/lib/music/private-archival-lyrics'

export const dynamicParams = false
export function generateStaticParams() { return artistIds.map(artist => ({ artist })) }
export default async function Page({ params }: { params: Promise<{artist: string}> }) {
  const { artist } = await params
  if (!isArtistId(artist)) notFound()
  const privateLyrics = await readPrivateArchivalLyrics()
  return <MusicCatalog artist={artist} archive={privateLyrics[artist]} />
}

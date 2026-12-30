import { notFound } from 'next/navigation'
import { MusicCatalog } from '@/components/music/music-catalog'
import { artistIds, isArtistId } from '@/lib/music/catalog'

export const dynamicParams = false
export function generateStaticParams() { return artistIds.map(artist => ({ artist })) }
export default async function Page({ params }: { params: Promise<{artist: string}> }) {
  const { artist } = await params
  if (!isArtistId(artist)) notFound()
  return <MusicCatalog artist={artist} />
}

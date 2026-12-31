import { notFound } from 'next/navigation'
import { MusicCatalog } from '@/components/music/music-catalog'
import { artistIds, isArtistId } from '@/lib/music/catalog'
import { musicArtistPath } from '@/lib/music/routes'

export const dynamicParams = false
export function generateStaticParams() { return artistIds.map(artist => ({ artist })) }
export async function generateMetadata({params}:{params:Promise<{artist:string}>}) {
  const {artist}=await params
  return isArtistId(artist)?{alternates:{canonical:musicArtistPath(artist)}}:{}
}
export default async function Page({ params }: { params: Promise<{artist: string}> }) {
  const { artist } = await params
  if (!isArtistId(artist)) notFound()
  return <MusicCatalog artist={artist} />
}

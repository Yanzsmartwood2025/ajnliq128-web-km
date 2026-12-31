import { MusicCatalog } from '@/components/music/music-catalog'
import { musicPath } from '@/lib/music/routes'
export const metadata = { alternates: { canonical: musicPath } }
export default function Page() { return <MusicCatalog /> }

'use client'
import Link from 'next/link'
import { musicArtistPath } from '@/lib/music/routes'
import { ArrowUpRight, Music2 } from 'lucide-react'
import { useI18n } from '@/components/i18n-provider'
import { artistIds, catalog, publicPlayback, type ArtistId } from '@/lib/music/catalog'

/** Distinct artist and release cards. Data remains canonical in the artist catalog. */
export function MusicDiscoveryCards() {
  const { t, locale } = useI18n()
  return <>
    <section aria-labelledby="music-discovery-artists" className="music-discovery-section">
      <div className="music-section-heading"><h2 id="music-discovery-artists">{t('musicAllArtists')}</h2></div>
      <div className="music-artists">
        {artistIds.map(id => {
          const artist=catalog[id], track=artist.tracks[0]
          const playable=Object.keys(track.audio??{}).map(key=>publicPlayback(track,key as typeof locale)).find(Boolean)
          return <Link href={musicArtistPath(id)} key={id} prefetch={false} className="music-artist-card" data-artist={id}>
            <img src={artist.portrait} alt="" loading="lazy" width={360} height={360} />
            <div className="music-card-copy"><span>{t('musicFeatured')}</span><h3>{artist.name}</h3>
              <p>{locale==='en' && track.englishTitle ? track.englishTitle : track.title}</p>
              <span className="music-badge">{t(playable?.kind==='free'?'musicFree':playable?.kind==='preview'?'musicPreview':'musicRightsPending')}</span>
              <span className="music-card-arrow" aria-hidden="true"><ArrowUpRight size={20}/></span>
            </div>
          </Link>
        })}
      </div>
    </section>
    <section aria-labelledby="music-discovery-releases" className="music-discovery-section">
      <div className="music-section-heading"><h2 id="music-discovery-releases">{t('musicAlbums')}</h2></div>
      <div className="music-release-grid">
        {artistIds.map(id=><MusicReleaseCard key={id} artist={id}/>)}
      </div>
    </section>
  </>
}

export function MusicReleaseCard({ artist }: { artist: ArtistId }) {
  const { t, locale }=useI18n()
  const item=catalog[artist], album=item.album
  const title=album?.localizedTitles?.[locale]??album?.title??t('musicAlbumPending')
  const cover=album?.localizedCovers?.[locale]??album?.cover
  return <Link href={musicArtistPath(artist)+'#music-album'} prefetch={false} className="music-release-card" data-artist={artist}>
    <div className="music-release-cover">
      {cover?<img src={cover} alt="" width={320} height={320} loading="lazy"/>:<Music2 size={40}/>}
      <span className="music-release-arrow" aria-hidden="true"><ArrowUpRight size={20}/></span>
    </div>
    <div className="music-release-copy"><h3>{title}</h3><p>{item.name} · {item.tracks.length} {t('musicTracks')}</p>
      {album?.coverPendingApproval&&<small>{t('musicCoverDraft')}</small>}
    </div>
  </Link>
}

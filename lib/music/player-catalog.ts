import { catalog, isArtistId, publicPlayback, localizedTrackTitle, type ArtistId, type Track } from './catalog'
import { isLocale, type Locale } from '@/lib/i18n'
import { type TrackRef } from './player-engine'
export type Selection={artist:ArtistId;track:Track;locale:Locale}
export function canonicalSelection(ref:TrackRef|null):Selection|null{
  if(!ref||!isArtistId(ref.artist)||!isLocale(ref.locale))return null
  const track=catalog[ref.artist].tracks.find(track=>track.id===ref.trackId)
  return track?{artist:ref.artist,track,locale:ref.locale}:null
}
export const selectionRef=(selection:Selection):TrackRef=>({artist:selection.artist,trackId:selection.track.id,locale:selection.locale})
export function resolvePublicTrack(ref:TrackRef){
  const selection=canonicalSelection(ref)
  return selection?publicPlayback(selection.track,selection.locale):null
}
export function artistContext(ref:TrackRef,include:(item:TrackRef)=>boolean=item=>!!resolvePublicTrack(item)):TrackRef[]{
  if(!isArtistId(ref.artist)||!isLocale(ref.locale))return []
  return catalog[ref.artist].tracks.map(track=>({artist:ref.artist,trackId:track.id,locale:ref.locale})).filter(include)
}
export function trackDetails(selection:Selection,language:Locale){
  const artist=catalog[selection.artist],album=artist.album
  return {
    title:localizedTrackTitle(selection.track,language),
    artist:artist.name,
    album:album?.localizedTitles?.[language]??album?.title??artist.name,
    cover:selection.track.cover??album?.localizedCovers?.[language]??album?.cover??artist.portrait
  }
}

import { catalog, isArtistId, publicPlayback, defaultMusicLocale, displayTrackTitle, displayOriginalTrackTitle, type ArtistId, type Track } from './catalog'
import { isLocale, languages, type Locale } from '@/lib/i18n'
import { type TrackRef,type PlaybackAsset } from './player-engine'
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
export function defaultPlaybackLocale(artist:ArtistId,track:Track,preferred:Locale,available:readonly Locale[],resolve:(ref:TrackRef)=>PlaybackAsset|null=resolvePublicTrack):Locale{
  const playable=(locale:Locale)=>!!resolve({artist,trackId:track.id,locale})
  if(playable(preferred))return preferred
  return available.find(playable)??defaultMusicLocale(track,preferred,available)
}
export function artistContext(ref:TrackRef,resolve:(ref:TrackRef)=>PlaybackAsset|null=resolvePublicTrack):TrackRef[]{
  if(!isArtistId(ref.artist)||!isLocale(ref.locale))return []
  // Walk the official album order. If a title has no sample in the preferred audio language,
  // use the same explicit fallback as its list row instead of silently skipping that title.
  return catalog[ref.artist].tracks.map(track=>({
    artist:ref.artist, trackId:track.id,
    locale:defaultPlaybackLocale(ref.artist,track,ref.locale,languages.map(language=>language.code),resolve),
  })).filter(item=>!!resolve(item))
}
export function trackDetails(selection:Selection,language:Locale){
  const artist=catalog[selection.artist],album=artist.album
  return {
    title:displayTrackTitle(selection.track,language),
    originalTitle:displayOriginalTrackTitle(selection.track,language),
    artist:artist.name,
    album:album?.localizedTitles?.[language]??album?.title??artist.name,
    cover:selection.track.cover??album?.localizedCovers?.[language]??album?.cover??artist.portrait
  }
}

// No audio from the music catalog (including samples and any future restricted media)
// belongs in install precache or Cache Storage. Artwork remains cacheable.
export function avoidMusicMediaCache(value){
  try{
    const url=value instanceof URL?value:new URL(String(value),'https://local.invalid')
    const pathname=decodeURIComponent(url.pathname)
    return /^\/api\/music(?:\/|$)/i.test(pathname)||/^\/assets\/music(?:\/|$)/i.test(pathname)&&!/^\/assets\/music\/art\/[a-z0-9_./-]+\.(webp|png|jpe?g|svg)$/i.test(pathname)
  }catch{return true}
}
export function filterMusicPrecache(entries){
  return entries?.filter(entry=>!avoidMusicMediaCache(typeof entry==='string'?entry:entry.url))
}

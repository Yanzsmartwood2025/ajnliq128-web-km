// Server-only local review. No archival document is imported into the production
// client catalog or emitted to a production page; release requires version review.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { catalog } from './catalog'
import { legacyLyricTrackId } from './legacy-lyric-track-ids'
import type { ArtistId } from './catalog'
import type { ArchivalLyrics, ArchivalArtistLyrics, ArchivalLyric } from './archival-lyrics'
export async function readPrivateArchivalLyrics(): Promise<ArchivalLyrics> {
  if (process.env.NODE_ENV !== 'development' || process.env.EORLIQ_PRIVATE_LYRICS_PREVIEW !== '1') return {}
  const docs: [ArtistId,string][]=[['aria','aria-code-of-light-source.json'],['nayla','nayla-beyond-my-eyes-source.json'],['joziel','joziel-hosts-source.json']]
  const result:ArchivalLyrics={}
  for(const [artist,name] of docs){
    try {
      const file=path.join(process.cwd(),'docs/projects/lyrics',name)
      const sources: unknown=JSON.parse(await readFile(file,'utf8'))
      if (!Array.isArray(sources)) continue
      const records: ArchivalArtistLyrics={}
      for (const item of sources) {
        if (!item || item.artist!==artist) continue
        const trackId=legacyLyricTrackId(artist,item.trackNumber)
        if (!trackId) continue
        let status:ArchivalLyric['status']
        if(artist==='aria'){
          if(trackId==='digital-signal' || item.sourceState!=='archival lyric; recorded-version confirmation pending')continue
          status='archival'
        }else if(artist==='joziel'){
          if(item.sourceState!=='duration-matched owner master; verify sung wording before public release' || item.language!=='en')continue
          status='duration-matched'
        }else{
          if(!['approved','candidate','approved-missing-local-audio'].includes(item.sourceState)||!['es','en'].includes(item.language))continue
          status=item.sourceState
        }
        const track=catalog[artist].tracks.find(candidate=>candidate.id===trackId)
        if (track && typeof item.sourceTitle==='string' && Array.isArray(item.lines) && item.lines.length && item.lines.every((line:unknown)=>typeof line==='string')) {
          (records[track.id]??=[]).push({sourceTitle:item.sourceTitle,lines:item.lines,status,language:artist==='aria'?undefined:item.language})
        }
      }
      result[artist]=records
    } catch { /* Missing documents must not be fabricated. */ }
  }
  return result
}

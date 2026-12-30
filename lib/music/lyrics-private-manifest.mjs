import {sha256Hex} from './full-manifest.mjs'
export const LYRICS_ARTISTS=['aria','joziel','nayla']
const hash=/^[a-f0-9]{64}$/u
/** @typedef {{key:string,bytes:number,sha256:string,rawSha256:string}} LyricsReaderEntry */
/** @param {unknown} raw @param {unknown} digest @returns {Promise<Map<string,LyricsReaderEntry>|null>} */
export async function parseLyricsReaderManifest(raw,digest){
  if(typeof raw!=='string'||raw.length>2048||typeof digest!=='string'||!hash.test(digest))return null
  try{
    if(await sha256Hex(new TextEncoder().encode(raw))!==digest)return null
    const doc=JSON.parse(raw)
    if(!Array.isArray(doc)||doc.length<1||doc.length>LYRICS_ARTISTS.length)return null
    const lookup=new Map()
    for(const entry of doc){
      if(!entry||Object.getPrototypeOf(entry)!==Object.prototype||Object.keys(entry).sort().join(',')!=='artist,bytes,key,rawSha256,sha256')return null
      const {artist,key,bytes,sha256,rawSha256}=entry
      if(!LYRICS_ARTISTS.includes(artist)||lookup.has(artist)||key!==`lyrics/${artist}.json.gz`||!Number.isSafeInteger(bytes)||bytes<1||bytes>72000||typeof sha256!=='string'||!hash.test(sha256)||typeof rawSha256!=='string'||!hash.test(rawSha256))return null
      lookup.set(artist,{key,bytes,sha256,rawSha256})
    }
    return lookup
  }catch{return null}
}

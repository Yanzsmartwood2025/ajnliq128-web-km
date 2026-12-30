import { exactHttpsOrigin } from '../security/owner-music-session.mjs'
import {sha256Hex} from './full-manifest.mjs'
import {parseLyricsReaderManifest} from './lyrics-private-manifest.mjs'
import {FULL_READER_ORIGIN,FULL_READER_PREVIEW_ORIGIN} from './full-stream-policy.mjs'
const secretPattern=/^[a-f0-9]{64}$/u

/**
 * Server-only source adapter: never exposes the reader endpoint, only compressed
 * bytes to the protected route. Secret and allowed environment are independent
 * of full/samples audio readers. No client URLs or headers are accepted.
 * @param {{settings:()=>{readerEnvironment?:string,readerOrigin?:string,readerSecret?:string,manifest?:string,manifestSha256?:string},fetcher?:typeof fetch}} deps
 */
export function makePrivateLyricsSource({settings,fetcher=fetch}){
  /** @param {string} artist @returns {Promise<{gzipBase64?:string,sha256?:string}>} */
  return async artist=>{
    const config=settings()
    const expectedOrigin=config.readerEnvironment==='production'?FULL_READER_ORIGIN:config.readerEnvironment==='preview'?FULL_READER_PREVIEW_ORIGIN:null
    if(!expectedOrigin||exactHttpsOrigin(config.readerOrigin)!==expectedOrigin||typeof config.readerSecret!=='string'||!secretPattern.test(config.readerSecret))return {}
    const manifest=await parseLyricsReaderManifest(config.manifest,config.manifestSha256)
    const entry=manifest?.get(artist)
    if(!entry)return {}
    const response=await fetcher(new URL('/lyrics/v1/'+artist,expectedOrigin),{method:'GET',headers:{Authorization:'Bearer '+config.readerSecret},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)})
    if(response.status!==200||!response.body||response.headers.get('content-type')!=='application/gzip'||response.headers.get('content-length')!==String(entry.bytes)||response.headers.has('content-encoding')||response.headers.has('content-range')){
      await response.body?.cancel().catch(()=>{});throw Error('lyrics_reader_unavailable')
    }
    const bytes=new Uint8Array(entry.bytes),reader=response.body.getReader();let offset=0
    try{while(true){const item=await reader.read();if(item.done)break;if(offset+item.value.length>entry.bytes){await reader.cancel().catch(()=>{});throw Error('lyrics_reader_integrity')};bytes.set(item.value,offset);offset+=item.value.length}}
    catch{await reader.cancel().catch(()=>{});throw Error('lyrics_reader_integrity')}
    if(offset!==entry.bytes||await sha256Hex(bytes)!==entry.sha256)throw Error('lyrics_reader_integrity')
    return {gzipBase64:Buffer.from(bytes).toString('base64'),sha256:entry.rawSha256}
  }
}

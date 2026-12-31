import {gunzipSync} from 'node:zlib'
import {authorizeFullMusic,OWNER_ORIGIN,READER_ORIGIN} from './owner-full-service.mjs'
import {verifyFullManifest} from './full-manifest.mjs'
import {parseKaraokeManifest,validKaraokeTrack,validKaraokeClip,karaokeRoute,karaokeSha256,validateKaraokeRecord,MAX_CLIP_RAW,MAX_CLIP_GZIP} from './karaoke-private-manifest.mjs'
const secret=/^[a-f0-9]{64}$/u
const noStore={'Cache-Control':'private, no-store, max-age=0, must-revalidate, no-transform','CDN-Cache-Control':'no-store','Cloudflare-CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store','Pragma':'no-cache','Vary':'Authorization','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; sandbox"}
const deny=status=>new Response(null,{status,headers:noStore})
const privateJson=value=>Response.json(value,{headers:noStore})
function exactOrigin(value,expected){try{const url=new URL(value);return url.origin===expected&&url.pathname==='/'&&!url.username&&!url.password&&!url.search&&!url.hash}catch{return false}}
function validRequest(request){const url=new URL(request.url),site=request.headers.get('sec-fetch-site'),dest=request.headers.get('sec-fetch-dest');return request.method==='GET'&&!request.headers.has('range')&&!url.search&&!url.pathname.includes('%')&&(!site||site==='same-origin')&&(!dest||dest==='empty')}
const summary=e=>({clipId:e.clipId,language:e.language,sourceTitle:e.sourceTitle,sourceDuration:e.sourceDuration,match:e.match})
async function linkedMaster(e,c){
  if(!e.masterLink)return null
  const full=await verifyFullManifest(c.fullManifest,c.fullManifestSha)
  const exact=full?.get(e.artist+'/'+e.track+'/'+e.language)
  // The proof must assert identical source timing. The narrow duration check
  // is defense in depth, not evidence of recording identity.
  return exact?.sha256===e.masterLink.masterSha256&&Math.abs(exact.durationSeconds-e.actualDuration)<=0.25?exact.sha256:null
}
/** Separate owner-only lyric endpoints. No server routes return all lyrics, a
 * storage URL, provider credential, or unverified karaoke timestamps. */
export function makeOwnerKaraokeHandlers({verifyToken,getUser,config,knownTrack,fetcher=fetch}){
  async function access(request){
    if(!validRequest(request))return {error:deny(403)}
    const status=await authorizeFullMusic(request,{verifyToken,getUser})
    if(status!==200)return {error:deny(status)}
    try{
      const c=config()
      if(!exactOrigin(c?.ownerOrigin,OWNER_ORIGIN)||!exactOrigin(c?.readerOrigin,READER_ORIGIN)||typeof c?.readerSecret!=='string'||!secret.test(c.readerSecret))return {error:deny(503)}
      const entries=await parseKaraokeManifest(c.manifest,c.manifestSha)
      if(!entries)return {error:deny(503)}
      return {entries,c}
    }catch{return {error:deny(503)}}
  }
  async function list(request,artist,track){
    const a=await access(request);if(a.error)return a.error
    if(!validKaraokeTrack(artist,track)||!knownTrack(artist,track))return deny(404)
    const choices=[...a.entries.values()].filter(e=>e.artist===artist&&e.track===track).map(summary)
    return privateJson({choices})
  }
  async function record(request,artist,track,language,clipId){
    const a=await access(request);if(a.error)return a.error
    if(!validKaraokeClip(artist,track,language,clipId)||!knownTrack(artist,track))return deny(404)
    const route=karaokeRoute(artist,track,language,clipId),e=a.entries.get(route)
    if(!e)return deny(404)
    const ctrl=new AbortController(),abort=()=>ctrl.abort()
    const timer=setTimeout(abort,12_000)
    request.signal.addEventListener('abort',abort,{once:true})
    let reader=null
    try{
      if(request.signal.aborted)return deny(499)
      const response=await fetcher(new URL(route,READER_ORIGIN),{method:'GET',redirect:'error',cache:'no-store',signal:ctrl.signal,headers:{Authorization:'Bearer '+a.c.readerSecret}})
      const declared=response.headers.get('content-length')
      if(response.status!==200||!response.body||response.headers.get('content-encoding')||(declared!==null&&declared!==String(e.bytes))||!/^application\/gzip(?:;|$)/i.test(response.headers.get('content-type')||'')){await response.body?.cancel();return deny(502)}
      const compressed=new Uint8Array(e.bytes)
      reader=response.body.getReader()
      let n=0
      while(true){
        const {done,value}=await reader.read();if(done)break
        if(ctrl.signal.aborted||n+value.byteLength>e.bytes||n+value.byteLength>MAX_CLIP_GZIP){await reader.cancel();return deny(502)}
        compressed.set(value,n);n+=value.byteLength
      }
      if(n!==e.bytes||await karaokeSha256(compressed)!==e.sha256)return deny(502)
      const raw=gunzipSync(compressed,{maxOutputLength:Math.min(e.rawBytes,MAX_CLIP_RAW)})
      if(raw.byteLength!==e.rawBytes||await karaokeSha256(raw)!==e.rawSha256)return deny(502)
      const source=validateKaraokeRecord(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)),e)
      if(!source||request.signal.aborted)return deny(502)
      const masterSha256=await linkedMaster(e,a.c)
      if(request.signal.aborted)return deny(499)
      // Recheck revoked/changed owner immediately before yielding the private text.
      if(await authorizeFullMusic(request,{verifyToken,getUser})!==200)return deny(403)
      return privateJson({...summary(e),artist,track,sourceText:source.lyrics,masterSha256,
        words:masterSha256?source.words.filter(w=>w.success).map(w=>({word:w.word,start:w.start_s,end:w.end_s})):[]})
    }catch{return deny(502)}finally{clearTimeout(timer);request.signal.removeEventListener('abort',abort);try{reader?.releaseLock()}catch{}}
  }
  return {list,record}
}

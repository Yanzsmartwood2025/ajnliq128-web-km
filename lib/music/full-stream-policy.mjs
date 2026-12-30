import { exactHttpsOrigin,isPrivateListeningRequest } from '../security/owner-music-session.mjs'
import { sha256Hex,validFullRouteKey,verifyFullManifest } from './full-manifest.mjs'

// Proposed private reader hostname, not deployed. Never reuse the sample reader.
export const FULL_READER_ORIGIN='https://eorliq128-full-reader.jusntrader38.workers.dev'
export const FULL_READER_PREVIEW_ORIGIN='https://eorliq128-full-reader-preview.jusntrader38.workers.dev'
const secretPattern=/^[a-f0-9]{64}$/u
const headersBase={
  'Cache-Control':'private, no-store, max-age=0',
  'Vary':'Cookie, Origin, Range, Sec-Fetch-Site, Sec-Fetch-Dest',
  'X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin',
  'X-Robots-Tag':'noindex, nofollow, noarchive',
}
/** @param {number} status */
export const denyFull=status=>new Response(null,{status,headers:headersBase})

/** @param {string|null} value @param {number} size @returns {[number,number]|null} */
export function fullByteRange(value,size){
  if(value===null)return [0,size-1]
  if(value.length>80)return null
  const match=/^bytes=(\d*)-(\d*)$/.exec(value)
  if(!match||(!match[1]&&!match[2]))return null
  let start,end
  if(!match[1]){
    const suffix=Number(match[2]);if(!Number.isSafeInteger(suffix)||suffix<=0)return null
    start=Math.max(0,size-suffix);end=size-1
  }else{
    start=Number(match[1]);const last=match[2]?Number(match[2]):size-1
    if(!Number.isSafeInteger(last))return null
    end=Math.min(size-1,last)
  }
  if(!Number.isSafeInteger(start)||start<0||end<start||start>=size)return null
  return [start,end]
}

/** @param {Response} upstream @param {number} length */
async function readExactBody(upstream,length){
  if(upstream.status!==200||!upstream.body||!/^audio\/(?:mpeg|mp3)(?:;|$)/i.test(upstream.headers.get('content-type')??'')){
    await upstream.body?.cancel().catch(()=>{})
    return null
  }
  // Reader returns a whole object, never compression or an upstream range.
  if(upstream.headers.get('content-range')||upstream.headers.get('content-encoding')&&upstream.headers.get('content-encoding')!=='identity'||upstream.headers.get('content-length')!==String(length)){
    await upstream.body.cancel().catch(()=>{})
    return null
  }
  const buffer=new Uint8Array(length),reader=upstream.body.getReader()
  let offset=0
  try{
    while(true){
      const item=await reader.read()
      if(item.done)break
      if(offset+item.value.length>length){await reader.cancel().catch(()=>{});return null}
      buffer.set(item.value,offset);offset+=item.value.length
    }
    return offset===length?buffer:null
  }catch{await reader.cancel().catch(()=>{});return null}
}

/**
 * Only stream the already-verified in-memory bytes. Keeping a ReadableStream body avoids
 * Vercel's non-streamed 4.5 MB limit while still never streaming unverified source data.
 * @param {Uint8Array} bytes @param {number} first @param {number} last
 */
function verifiedRangeStream(bytes,first,last){
  let offset=first
  return new ReadableStream({pull(controller){
    if(offset>last){controller.close();return}
    const end=Math.min(offset+131072,last+1)
    controller.enqueue(bytes.subarray(offset,end));offset=end
    if(offset>last)controller.close()
  }})
}

/**
 * Auth for each GET/HEAD BEFORE looking up metadata or calling the full reader.
 * No upstream bytes are forwarded until the whole object hash and size match.
 * @param {{settings:()=>{appOrigin?:string,readerOrigin?:string,readerEnvironment?:string,readerSecret?:string,manifest?:string,manifestSha256?:string},authorize:(request:Request)=>Promise<{ok:true}|{ok:false,status:number}>,fetcher?:typeof fetch}} deps
 */
export function makeFullPlaybackHandler({settings,authorize,fetcher=fetch}){
  /** @param {Request} request @param {{artist:string,track:string,locale:string}} params */
  return async (request,{artist,track,locale})=>{
    if(!['GET','HEAD'].includes(request.method))return denyFull(405)
    const config=settings()
    const appOrigin=exactHttpsOrigin(config.appOrigin)
    if(!appOrigin)return denyFull(503)
    if(!isPrivateListeningRequest(request,appOrigin))return denyFull(403)
    let permission
    try{permission=await authorize(request)}catch{return denyFull(401)}
    if(!permission.ok)return denyFull([401,403,503].includes(permission.status)?permission.status:403)

    const routeId=artist+'/'+track+'/'+locale
    if(!validFullRouteKey(routeId)||new URL(request.url).search)return denyFull(404)
    const expectedOrigin=config.readerEnvironment==='production'?FULL_READER_ORIGIN:config.readerEnvironment==='preview'?FULL_READER_PREVIEW_ORIGIN:null
    if(!expectedOrigin||exactHttpsOrigin(config.readerOrigin)!==expectedOrigin||typeof config.readerSecret!=='string'||!secretPattern.test(config.readerSecret))return denyFull(503)
    const manifest=await verifyFullManifest(config.manifest,config.manifestSha256)
    if(!manifest)return denyFull(503)
    const entry=manifest.get(routeId)
    if(!entry)return denyFull(404)
    const rawRange=request.headers.get('range'),range=fullByteRange(rawRange,entry.bytes)
    if(!range)return new Response(null,{status:416,headers:{...headersBase,'Content-Range':`bytes */${entry.bytes}`}})
    const [first,last]=range,partial=rawRange!==null
    const headers={...headersBase,'Content-Type':'audio/mpeg','Content-Disposition':'inline','Accept-Ranges':'bytes','Content-Length':String(last-first+1)}
    if(partial)headers['Content-Range']=`bytes ${first}-${last}/${entry.bytes}`
    try{
      const source=new URL('/'+entry.key,expectedOrigin)
      // No request cookies, user token, client headers, query or path forwarded.
      const upstream=await fetcher(source,{method:'GET',cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+config.readerSecret},signal:AbortSignal.timeout(18000)})
      const body=await readExactBody(upstream,entry.bytes)
      if(!body||await sha256Hex(body)!==entry.sha256)return denyFull(502)
      return new Response(request.method==='HEAD'?null:verifiedRangeStream(body,first,last),{status:partial?206:200,headers})
    }catch{return denyFull(502)}
  }
}

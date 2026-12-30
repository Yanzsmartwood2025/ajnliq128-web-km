import { createHash } from 'node:crypto'

const MAX_PREVIEW_BYTES=2_000_000
const MAX_FREE_BYTES=16_000_000
const noCache={
  'Cache-Control':'private, no-store, max-age=0',
  'X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin',
}
export function denyPlayback(status=403) {
  return new Response(null,{status,headers:noCache})
}
// Fetch Metadata discourages direct saving and embedding; it is NOT authorization.
export function isListeningRequest(request) {
  const site=request.headers.get('sec-fetch-site')
  const dest=request.headers.get('sec-fetch-dest')
  return (!site||site==='same-origin') && (!dest||['audio','empty'].includes(dest))
}
function rangeFor(value,size) {
  if(!value)return [0,size-1]
  const match=/^bytes=(\d*)-(\d*)$/.exec(value)
  if(!match||(!match[1]&&!match[2]))return null
  let start,end
  if(!match[1]){
    const suffix=Number(match[2]); if(!Number.isSafeInteger(suffix)||suffix<=0)return null
    start=Math.max(0,size-suffix);end=size-1
  }else{
    start=Number(match[1]);end=match[2]?Math.min(size-1,Number(match[2])):size-1
  }
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||start>=size)return null
  return [start,end]
}
export function approvedSource(rawOrigin,rawMap,key) {
  try{
    const root=new URL(rawOrigin)
    if(root.protocol!=='https:'||root.username||root.password||root.search||root.hash||root.pathname!=='/')return null
    const map=JSON.parse(rawMap)
    if(!map||typeof map!=='object'||!Object.hasOwn(map,key))return null
    const url=new URL(map[key])
    if(url.origin!==root.origin||url.username||url.password||url.search||url.hash||!/\.mp3$/i.test(url.pathname))return null
    return url
  }catch{return null}
}
// Dedicated service identity may only access the two preview directories. It is
// never forwarded to a public link or to the Bodega dashboard/full album.
export function bodegaPreviewHeaders(source,clientId,clientSecret) {
  if(!source||source.origin!=='https://bodega.ajnliq128.com'||!/^\/media\/projects\/eorliq128-(?:aria-code-of-light|joziel-hosts)\/muestras-60s\/[a-z0-9-]+-muestra\.mp3$/.test(source.pathname)||
     !clientId||!clientSecret||typeof clientId!=='string'||typeof clientSecret!=='string')return null
  return {'CF-Access-Client-Id':clientId,'CF-Access-Client-Secret':clientSecret}
}
export async function serveListeningCopy(request,{version,source,fetcher=fetch,sourceHeaders={}}) {
  if(!isListeningRequest(request))return denyPlayback()
  const cap=version?.kind==='preview'?MAX_PREVIEW_BYTES:version?.kind==='free'?MAX_FREE_BYTES:0
  if(!version||version.state!=='ready'||version.sourceRightsVerified!==true||version.publicationApproved!==true||version.exactVersionVerified!==true||!cap||
     !Number.isSafeInteger(version.bytes)||version.bytes<1||version.bytes>cap||
     !Number.isFinite(version.durationSeconds)||version.durationSeconds<=0||(version.kind==='preview'&&version.durationSeconds>60)||
     !/^[a-f0-9]{64}$/.test(version.sha256)||!source)return denyPlayback(503)
  const range=rangeFor(request.headers.get('range'),version.bytes)
  if(!range)return new Response(null,{status:416,headers:{...noCache,'Content-Range':`bytes */${version.bytes}`}})
  const [start,end]=range, partial=!!request.headers.get('range')
  const headers={...noCache,'Content-Type':'audio/mpeg','Content-Disposition':'inline','Accept-Ranges':'bytes','Content-Length':String(end-start+1)}
  if(partial)headers['Content-Range']=`bytes ${start}-${end}/${version.bytes}`
  // The source is a separate reviewed copy (never a paid full master).
  // Verify the exact approved bytes before returning any part. No redirects or caching.
  try{
    const upstream=await fetcher(source,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000),headers:sourceHeaders})
    if(!upstream.ok||!upstream.body||!/^audio\/(mpeg|mp3)(?:;|$)/i.test(upstream.headers.get('content-type')??''))return denyPlayback(502)
    const declared=upstream.headers.get('content-length')
    if(declared!==null&&Number(declared)!==version.bytes){await upstream.body.cancel();return denyPlayback(502)}
    const reader=upstream.body.getReader(),bytes=new Uint8Array(version.bytes)
    let offset=0
    while(true){
      const result=await reader.read()
      if(result.done)break
      if(offset+result.value.length>bytes.length){await reader.cancel();return denyPlayback(502)}
      bytes.set(result.value,offset);offset+=result.value.length
    }
    if(offset!==bytes.length||createHash('sha256').update(bytes).digest('hex')!==version.sha256)return denyPlayback(502)
    return new Response(request.method==='HEAD'?null:bytes.slice(start,end+1),{status:partial?206:200,headers})
  }catch{return denyPlayback(502)}
}

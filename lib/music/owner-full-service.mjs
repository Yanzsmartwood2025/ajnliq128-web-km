import {createHash} from 'node:crypto'
import {verifyFullManifest,validFullRouteKey,MAX_FULL_BYTES} from './full-manifest.mjs'
export const OWNER_EMAIL='yanzsmartwood@gmail.com'
export const OWNER_ORIGIN='https://ajnliq128.com'
export const READER_ORIGIN='https://eorliq128-full-reader.jusntrader38.workers.dev'
export const FULL_PART_BYTES=2_000_000
const jwt=/^Bearer ([A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})$/u
const secret=/^[a-f0-9]{64}$/u
const noStore={'Cache-Control':'private, no-store, max-age=0, must-revalidate, no-transform','CDN-Cache-Control':'no-store','Cloudflare-CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store','Pragma':'no-cache','Vary':'Authorization','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; sandbox"}
const deny=status=>new Response(null,{status,headers:noStore})
const email=value=>typeof value==='string'?value.trim().toLowerCase():''
function exactOrigin(value,expected){try{const url=new URL(value);return url.origin===expected&&url.pathname==='/'&&!url.username&&!url.password&&!url.search&&!url.hash}catch{return false}}
export async function authorizeFullMusic(request,{verifyToken,getUser}){
  const header=request.headers.get('authorization')||''
  const bearer=header.length<4200?jwt.exec(header)?.[1]:null
  if(!bearer)return 401
  try{
    const identity=await verifyToken(bearer)
    if(typeof identity?.uid!=='string'||!identity.uid||identity.email_verified!==true||email(identity.email)!==OWNER_EMAIL)return 403
    const user=await getUser(identity.uid)
    return user?.uid===identity.uid&&user.emailVerified===true&&user.disabled===false&&email(user.email)===OWNER_EMAIL?200:403
  }catch{return 401}
}
function acceptableRequest(request){
  const site=request.headers.get('sec-fetch-site'),dest=request.headers.get('sec-fetch-dest')
  return request.method==='GET'&&!request.headers.has('range')&&!new URL(request.url).search&&(!site||site==='same-origin')&&(!dest||dest==='empty')
}
/** Server-only: one pinned manifest, same dedicated reader, no request-derived URLs or public master paths. */
export function makeOwnerFullMusicHandlers({verifyToken,getUser,config,knownRoute,fetcher=fetch}){
  async function access(request){
    if(!acceptableRequest(request))return {error:deny(403)}
    const status=await authorizeFullMusic(request,{verifyToken,getUser})
    if(status!==200)return {error:deny(status)}
    try{
      const c=config()
      if(!exactOrigin(c?.ownerOrigin,OWNER_ORIGIN)||!exactOrigin(c?.readerOrigin,READER_ORIGIN)||typeof c?.readerSecret!=='string'||!secret.test(c.readerSecret))return {error:deny(503)}
      const manifest=await verifyFullManifest(c.manifest,c.manifestSha)
      if(!manifest)return {error:deny(503)}
      return {manifest,readerSecret:c.readerSecret}
    }catch{return {error:deny(503)}}
  }
  async function catalog(request){
    const a=await access(request);if(a.error)return a.error
    const entries=[...a.manifest].filter(([id])=>knownRoute(id)).map(([id,e])=>({id,bytes:e.bytes,durationSeconds:e.durationSeconds,sha256:e.sha256}))
    return Response.json({entries,partBytes:FULL_PART_BYTES},{headers:noStore})
  }
  async function part(request,id,index){
    const a=await access(request);if(a.error)return a.error
    if(!validFullRouteKey(id)||!knownRoute(id)||typeof index!=='string'||!/^(?:0|[1-9][0-9]?)$/.test(index))return deny(404)
    const entry=a.manifest.get(id),i=Number(index)
    if(!entry||i<0||i>=Math.ceil(entry.bytes/FULL_PART_BYTES))return deny(404)
    const start=i*FULL_PART_BYTES,end=Math.min(entry.bytes,start+FULL_PART_BYTES)
    let reader=null
    const controller=new AbortController(),abort=()=>controller.abort()
    request.signal.addEventListener('abort',abort,{once:true})
    const timeout=setTimeout(abort,20_000)
    try{
      if(request.signal.aborted)return deny(499)
      // The already deployed reader verifies the entire immutable object, does
      // not support ranges. Also hash the complete stream here before returning
      // the exact bounded part. Retain only the requested ≤2MB in server memory.
      const response=await fetcher(new URL('/'+entry.key,READER_ORIGIN),{method:'GET',redirect:'error',cache:'no-store',signal:controller.signal,headers:{Authorization:'Bearer '+a.readerSecret}})
      const declared=response.headers.get('content-length')
      if(response.status!==200||!response.body||(declared!==null&&declared!==String(entry.bytes))||!/^audio\/(?:mpeg|mp3)(?:;|$)/i.test(response.headers.get('content-type')||'')){await response.body?.cancel();return deny(502)}
      const digest=createHash('sha256'),out=new Uint8Array(end-start)
      reader=response.body.getReader();let offset=0,copied=0
      while(true){
        const {done,value}=await reader.read();if(done)break
        if(offset+value.byteLength>entry.bytes||offset+value.byteLength>MAX_FULL_BYTES){await reader.cancel();return deny(502)}
        digest.update(value)
        const lo=Math.max(start,offset),hi=Math.min(end,offset+value.byteLength)
        if(lo<hi){out.set(value.subarray(lo-offset,hi-offset),lo-start);copied+=hi-lo}
        offset+=value.byteLength
      }
      if(offset!==entry.bytes||copied!==out.byteLength||digest.digest('hex')!==entry.sha256)return deny(502)
      return new Response(out,{status:200,headers:{...noStore,'Content-Type':'application/octet-stream','Content-Length':String(out.byteLength),'X-AJN-Music-Part':String(i)}})
    }catch{return deny(502)}finally{clearTimeout(timeout);request.signal.removeEventListener('abort',abort);try{reader?.releaseLock()}catch{}}
  }
  return {catalog,part}
}

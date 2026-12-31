// Transport for owner-only prototypes. No prototype bytes are in this public repo.
import { createHash } from 'node:crypto'
import manifest from './manifest.json' with { type: 'json' }

export const OWNER_EMAIL = 'yanzsmartwood@gmail.com'
const readerOrigin = 'https://ajn-owner-game-demo-reader.jusntrader38.workers.dev'
const token = /^Bearer ([A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})$/u
const noStore = {
  'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
  'CDN-Cache-Control': 'no-store',
  'Cloudflare-CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
  'Pragma': 'no-cache',
  'Vary': 'Authorization',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
}
const deny = status => new Response(null, { status, headers: noStore })
const normalizedEmail = email => typeof email === 'string' ? email.trim().toLowerCase() : ''
const ownerIdentity = identity => !!identity?.uid && identity?.email_verified === true && normalizedEmail(identity.email) === OWNER_EMAIL
const ownerRecord = (user, uid) => user?.uid === uid && user.emailVerified === true && user.disabled !== true && normalizedEmail(user.email) === OWNER_EMAIL

export async function authorizeOwnerDemo(request,{verifyToken,getUser}) {
  const header=request.headers.get('authorization')||''
  const bearer=header.length<4200 ? token.exec(header)?.[1] : null
  if(!bearer) return 401
  try {
    const identity=await verifyToken(bearer)
    if(!ownerIdentity(identity))return 403
    const user=await getUser(identity.uid)
    return ownerRecord(user,identity.uid)?200:403
  } catch { return 401 }
}
export const readerConfigured = secret => typeof secret==='string' && /^[a-f0-9]{64}$/.test(secret)
const configuration = (entries,artist) => Object.prototype.hasOwnProperty.call(entries,artist)?entries[artist]:null
const validEntry = (entry,artist) => entry && /^V[1-9][0-9]{0,3}$/.test(entry.version) &&
  entry.path === '/v1/'+artist+'/'+entry.version.toLowerCase()+'.html' &&
  Number.isSafeInteger(entry.bytes)&&entry.bytes>0&&entry.bytes<=4_000_000&&/^[a-f0-9]{64}$/.test(entry.sha256)

export function makeOwnerDemoHandlers({verifyToken,getUser,readerSecret,fetcher=fetch,entries=manifest}) {
  const authorize=request=>authorizeOwnerDemo(request,{verifyToken,getUser})
  async function access(request) {
    const status=await authorize(request); if(status!==200)return deny(status)
    if(!readerConfigured(readerSecret()))return deny(503)
    return Response.json({available:true},{headers:noStore})
  }
  async function artifact(request,artist) {
    const status=await authorize(request); if(status!==200)return deny(status)
    const entry=configuration(entries,artist)
    if(!validEntry(entry,artist))return deny(404)
    const secret=readerSecret()
    if(!readerConfigured(secret))return deny(503)
    try {
      const source=new URL(entry.path,readerOrigin)
      const result=await fetcher(source,{
        method:'GET', headers:{Authorization:'Bearer '+secret,Accept:'application/octet-stream'},
        cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10_000),
      })
      if(!result.ok||!result.body||Number(result.headers.get('content-length'))!==entry.bytes)return deny(502)
      // Hard byte cap; do not trust upstream content length alone.
      const chunks=[];let total=0
      const reader=result.body.getReader()
      while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>entry.bytes){await reader.cancel();return deny(502)}chunks.push(value)}
      if(total!==entry.bytes)return deny(502)
      const data=Buffer.concat(chunks,total)
      if(createHash('sha256').update(data).digest('hex')!==entry.sha256)return deny(502)
      // Return inert text to an authenticated fetch, not a navigable HTML document.
      return new Response(data,{status:200,headers:{...noStore,'Content-Type':'text/plain; charset=utf-8','Content-Length':String(total)}})
    }catch{return deny(502)}
  }
  return {access,artifact}
}

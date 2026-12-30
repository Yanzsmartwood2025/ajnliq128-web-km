import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { exactHttpsOrigin } from '../security/owner-music-session.mjs'
import { validFullRouteKey } from './full-manifest.mjs'

const MAX_COMPRESSED_BASE64=96000, MAX_DECOMPRESSED=160000
const digestPattern=/^[a-f0-9]{64}$/u
const base64Pattern=/^[A-Za-z0-9+/]+={0,2}$/u
const artists=new Set(['aria','joziel','nayla'])
const statuses=new Set(['exact-audio','duration-matched','documented-composition-duration','documented-composition','documented-combined-source','documented-lyrics-only','probable-composition','documented-title-composition'])
const invalidControls=/[\u0000-\u0008\u000a-\u001f\u007f]/u
const headers={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie, Origin, Sec-Fetch-Site, Sec-Fetch-Dest','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow, noarchive'}
/** @param {number} status */
const deny=status=>new Response(null,{status,headers})
/** @param {Request} request @param {string|null} origin */
function isOwnerLyricsRequest(request,origin){
  const sentOrigin=request.headers.get('origin'),site=request.headers.get('sec-fetch-site'),dest=request.headers.get('sec-fetch-dest')
  return Boolean(origin&&(!sentOrigin||sentOrigin===origin)&&(!site||site==='same-origin')&&(!dest||dest==='empty'))
}

/** @typedef {{sourceTitle:string,lines:string[],provenance:string}} LyricEntry */
/**
 * Validate one artist's privately configured, compressed JSON against its pinned digest.
 * No private IDs or arbitrary fields allowed. The source has no verified timings.
 * @param {unknown} encoded @param {unknown} expectedDigest @param {string} artist
 * @returns {Map<string,LyricEntry>|null}
 */
export function parseOwnerLyrics(encoded,expectedDigest,artist){
  if(!artists.has(artist)||typeof encoded!=='string'||encoded.length<4||encoded.length>MAX_COMPRESSED_BASE64||encoded.length%4!==0||!base64Pattern.test(encoded)||typeof expectedDigest!=='string'||!digestPattern.test(expectedDigest))return null
  try{
    const compressed=Buffer.from(encoded,'base64')
    if(compressed.toString('base64')!==encoded||compressed[0]!==0x1f||compressed[1]!==0x8b)return null
    const raw=gunzipSync(compressed,{maxOutputLength:MAX_DECOMPRESSED})
    if(createHash('sha256').update(raw).digest('hex')!==expectedDigest)return null
    const decoded=new TextDecoder('utf-8',{fatal:true}).decode(raw)
    const doc=JSON.parse(decoded)
    if(!Array.isArray(doc)||doc.length<1||doc.length>128)return null
    const lookup=new Map()
    for(const record of doc){
      if(!record||Object.getPrototypeOf(record)!==Object.prototype||Object.keys(record).sort().join(',')!=='id,lines,provenance,sourceTitle')return null
      const {id,lines,provenance,sourceTitle}=record
      if(!validFullRouteKey(id)||!id.startsWith(artist+'/')||lookup.has(id)||!statuses.has(provenance)||typeof sourceTitle!=='string'||!sourceTitle.trim()||sourceTitle.length>160||invalidControls.test(sourceTitle)||!Array.isArray(lines)||!lines.length||lines.length>512)return null
      let total=0,nonEmpty=false
      for(const line of lines){
        if(typeof line!=='string'||invalidControls.test(line)||Buffer.byteLength(line,'utf8')>1024)return null
        total+=Buffer.byteLength(line,'utf8')+1;nonEmpty ||=line.trim().length>0
      }
      if(!nonEmpty||total>24000)return null
      lookup.set(id,{sourceTitle,lines,provenance})
    }
    return lookup
  }catch{return null}
}

/**
 * Read exactly one lyric after revalidating the verified owner session, with
 * no catalog enumeration, fallback or data before authorization.
 * @param {{settings:()=>{appOrigin?:string},authorize:(request:Request)=>Promise<{ok:true}|{ok:false,status:number}>,source:(artist:string)=>Promise<{gzipBase64?:string,sha256?:string}>|{gzipBase64?:string,sha256?:string}}} deps
 */
export function makeOwnerLyricsHandler({settings,authorize,source}){
  /** @param {Request} request @param {{artist:string,track:string,locale:string}} params */
  return async (request,{artist,track,locale})=>{
    if(request.method!=='GET')return deny(405)
    const origin=exactHttpsOrigin(settings().appOrigin)
    if(!origin)return deny(503)
    if(!isOwnerLyricsRequest(request,origin))return deny(403)
    let permission
    try{permission=await authorize(request)}catch{return deny(401)}
    if(!permission.ok)return deny([401,403,503].includes(permission.status)?permission.status:403)
    const id=artist+'/'+track+'/'+locale
    if(!validFullRouteKey(id)||new URL(request.url).search)return deny(404)
    let config
    try{config=await source(artist)}catch{return deny(502)}
    const records=parseOwnerLyrics(config?.gzipBase64,config?.sha256,artist)
    if(!records)return deny(503)
    const item=records.get(id)
    if(!item)return deny(404)
    // Explicitly static lyrics: no generated timing or claim of audio alignment.
    // Never forward source metadata IDs or the complete artist catalog.
    return Response.json({track,language:locale,sourceTitle:item.sourceTitle,lines:item.lines,provenance:item.provenance,synchronized:false},{headers})
  }
}

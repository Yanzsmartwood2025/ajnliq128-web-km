import {NAYLA_FULLSCREEN_HEADER,NAYLA_FULLSCREEN_ID,enabledNaylaFullscreen} from './nayla-fullscreen-spec.mjs'
import {ARIA_COMBAT_MEDIA,COMBAT_MEDIA_HEADER} from './combat-media-spec.mjs'
import {ARIA_PROLOGUE,PROLOGUE_HEADER,enabledAriaPrologue} from './prologue-spec.mjs'
import {GAME_SAVE_HEADER,ARIA_MASTER_HEADER,enabledGameSave,enabledAriaV28,enabledAriaV29,enabledAriaV30,enabledAriaV31,enabledNaylaV20,enabledNaylaV21,enabledNaylaV22,enabledNaylaV23,enabledNaylaV24,enabledNaylaV25,enabledNaylaV26,enabledNaylaV27,enabledNaylaV29} from "./game-save-spec.mjs"
// Transport for owner-only prototypes. No prototype bytes are in this public repo.
import { ARIA_CINEMATIC, CINEMATIC_HEADER, enabledCinematic } from './cinematic-spec.mjs'
import { createHash } from 'node:crypto'
import manifest from './manifest.json' with { type: 'json' }
import {SHELL_PARTS,PAJAMA_PARTS,ARIA_SHELL_PARTS,ARIA_V28_SHELL_PARTS,ARIA_V29_SHELL_PARTS,ARIA_V30_SHELL_PARTS,ARIA_V31_SHELL_PARTS,NAYLA_V20_SHELL_PARTS,NAYLA_V21_SHELL_PARTS,NAYLA_V22_SHELL_PARTS,NAYLA_V23_SHELL_PARTS,NAYLA_V24_SHELL_PARTS,NAYLA_V25_SHELL_PARTS,NAYLA_V26_SHELL_PARTS,NAYLA_V27_SHELL_PARTS,NAYLA_V29_SHELL_PARTS} from './part-spec.mjs'
import {readPinnedParts} from './part-reader.mjs'
import { OUTFIT_ID,enabledOutfit,outfitByVersion,getOutfitChunk,outfitEndpoint } from './outfit-spec.mjs'
import { NAYLA_MODEL, MODEL_HEADER, modelRelease, validModelSpec, getModelChunk, modelChunkEndpoint, modelRange, modelContentRange } from './model-spec.mjs'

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

export function makeOwnerDemoHandlers({verifyToken,getUser,readerSecret,fetcher=fetch,entries=manifest,modelSpec=NAYLA_MODEL}) {
  const enabledModel=()=>validModelSpec(modelSpec)&&validEntry(configuration(entries,'nayla'),'nayla')&&entries.nayla.version===modelSpec.shellVersion&&entries.nayla.bytes===modelSpec.shellBytes&&entries.nayla.sha256===modelSpec.shellSha256
  const enabledOutfits=()=>enabledOutfit(configuration(entries,'nayla'))
  const authorize=request=>authorizeOwnerDemo(request,{verifyToken,getUser})
  async function access(request) {
    const status=await authorize(request); if(status!==200)return deny(status)
    if(!readerConfigured(readerSecret()))return deny(503)
    return Response.json({available:true},{headers:noStore})
  }
  async function artifact(request,artist) {
    const status=await authorize(request); if(status!==200)return deny(status)
    const entry=configuration(entries,artist)
    if(!validEntry(entry,artist)||(artist==='aria'&&(entry.version==='V27'||entry.version==='V29'&&!enabledAriaV29(entry)||entry.version==='V30'&&!enabledAriaV30(entry)||entry.version==='V31'&&!enabledAriaV31(entry)))||(artist==='nayla'&&(entry.version==='V19'||entry.version==='V28'||entry.version==='V27'&&!enabledNaylaV27(entry)||entry.version==='V29'&&!enabledNaylaV29(entry))))return deny(404)
    const secret=readerSecret()
    if(!readerConfigured(secret))return deny(503)
    try {
      // Exact modular releases only. Never fall back to unverified whole objects.
      if(artist==='aria'&&enabledCinematic(entry)){
        const data=await readPinnedParts({spec:enabledAriaV31(entry)?ARIA_V31_SHELL_PARTS:enabledAriaV30(entry)?ARIA_V30_SHELL_PARTS:enabledAriaV29(entry)?ARIA_V29_SHELL_PARTS:enabledAriaV28(entry)?ARIA_V28_SHELL_PARTS:ARIA_SHELL_PARTS,offset:0,bytes:entry.bytes,expectedSha:entry.sha256,readerOrigin,readerSecret:secret,fetcher,signal:request.signal})
        return new Response(data,{status:200,headers:{...noStore,'Content-Type':'text/plain; charset=utf-8','Content-Length':String(data.byteLength),[CINEMATIC_HEADER]:ARIA_CINEMATIC.id,...((enabledAriaV30(entry)||enabledAriaV31(entry))?{"X-AJN-Aria-Entry":"v1"}:{}),...(enabledAriaV31(entry)?{[ARIA_MASTER_HEADER]:"original-en"}:{}),...((enabledAriaV29(entry)||enabledAriaV30(entry)||enabledAriaV31(entry))?{[COMBAT_MEDIA_HEADER]:ARIA_COMBAT_MEDIA.id}:{}),...(enabledAriaPrologue(entry)?{[PROLOGUE_HEADER]:ARIA_PROLOGUE.id}:{}),...(enabledGameSave(artist,entry)?{[GAME_SAVE_HEADER]:"v1"}:{})}})
      }
      if(artist==='nayla'&&enabledOutfits()){
        const data=await readPinnedParts({spec:enabledNaylaV29(entry)?NAYLA_V29_SHELL_PARTS:enabledNaylaV27(entry)?NAYLA_V27_SHELL_PARTS:enabledNaylaV26(entry)?NAYLA_V26_SHELL_PARTS:enabledNaylaV25(entry)?NAYLA_V25_SHELL_PARTS:enabledNaylaV24(entry)?NAYLA_V24_SHELL_PARTS:enabledNaylaV23(entry)?NAYLA_V23_SHELL_PARTS:enabledNaylaV22(entry)?NAYLA_V22_SHELL_PARTS:enabledNaylaV21(entry)?NAYLA_V21_SHELL_PARTS:enabledNaylaV20(entry)?NAYLA_V20_SHELL_PARTS:SHELL_PARTS,offset:0,bytes:entry.bytes,expectedSha:entry.sha256,readerOrigin,readerSecret:secret,fetcher,signal:request.signal})
        return new Response(data,{status:200,headers:{...noStore,'Content-Type':'text/plain; charset=utf-8','Content-Length':String(data.byteLength),[MODEL_HEADER]:OUTFIT_ID,...(enabledGameSave(artist,entry)?{[GAME_SAVE_HEADER]:"v1"}:{}),...(enabledGameSave(artist,entry)&&enabledNaylaFullscreen(entry)?{[NAYLA_FULLSCREEN_HEADER]:NAYLA_FULLSCREEN_ID}:{})}})
      }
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
      return new Response(data,{status:200,headers:{...noStore,'Content-Type':'text/plain; charset=utf-8','Content-Length':String(total),...(artist==='nayla'&&enabledOutfits()?{[MODEL_HEADER]:OUTFIT_ID}:artist==='nayla'&&enabledModel()?{[MODEL_HEADER]:modelSpec.id}:{})}})
    }catch{return deny(502)}
  }
  async function modelChunk(request,version,chunkIndex) {
    // Every chunk goes through the same fresh, revocation-checked Firebase owner gate.
    const status=await authorize(request); if(status!==200)return deny(status)
    const outfit=enabledOutfits()?outfitByVersion(version):null
    const legacy=enabledModel()&&version===modelRelease(modelSpec)
    if(!outfit&&!legacy)return deny(404)
    const selected=outfit??modelSpec
    const chunk=outfit?getOutfitChunk(outfit,chunkIndex):getModelChunk(modelSpec,chunkIndex)
    if(!chunk)return deny(404)
    const requestURL=new URL(request.url)
    const endpoint=outfit?outfitEndpoint(outfit,chunkIndex):modelChunkEndpoint(modelSpec,chunkIndex)
    if(request.method!=='GET'||requestURL.search||requestURL.hash||request.headers.has('range')||requestURL.pathname!==endpoint)return deny(404)
    const secret=readerSecret()
    if(!readerConfigured(secret))return deny(503)
    try {
      if(outfit?.asset==='pajama'){
        const bytes=await readPinnedParts({spec:PAJAMA_PARTS,offset:chunk.offset,bytes:chunk.bytes,expectedSha:chunk.sha256,readerOrigin,readerSecret:secret,fetcher,signal:request.signal})
        return new Response(bytes,{status:200,headers:{...noStore,'Cache-Control':noStore['Cache-Control']+', no-transform','Accept-Ranges':'none','Content-Type':'application/octet-stream','Content-Length':String(bytes.byteLength)}})
      }
      const source=new URL(selected.path,readerOrigin)
      const result=await fetcher(source,{
        method:'GET',headers:{Authorization:'Bearer '+secret,Accept:'application/octet-stream',Range:modelRange(chunk)},
        cache:'no-store',redirect:'error',signal:AbortSignal.any([request.signal,AbortSignal.timeout(12_000)]),
      })
      // A range is a fixed 2MB-or-less independently hashed response. Never forward
      // upstream errors, arbitrary range, a full object, cookies, or upstream headers.
      if(result.status!==206||!result.body||(result.headers.has('content-length')&&result.headers.get('content-length')!==String(chunk.bytes))||
        result.headers.get('content-range')!==modelContentRange(selected,chunk)||
        result.headers.get('content-type')!=='application/octet-stream'){
        await result.body?.cancel();return deny(502)
      }
      const bytes=new Uint8Array(chunk.bytes);const reader=result.body.getReader();let total=0
      try {
        while(true){
          const {value,done}=await reader.read();if(done)break
          if(request.signal.aborted||!value||value.byteLength>chunk.bytes-total){await reader.cancel();return deny(502)}
          bytes.set(value,total);total+=value.byteLength
        }
      }finally{reader.releaseLock()}
      if(total!==chunk.bytes||createHash('sha256').update(bytes).digest('hex')!==chunk.sha256)return deny(502)
      return new Response(bytes,{status:200,headers:{...noStore,'Cache-Control':noStore['Cache-Control']+', no-transform','Accept-Ranges':'none','Content-Type':'application/octet-stream','Content-Length':String(total)}})
    }catch{return deny(502)}
  }
  async function optionalPack(request,spec,enabled){
    const status=await authorize(request);if(status!==200)return deny(status)
    const url=new URL(request.url)
    if(!enabled(configuration(entries,'aria'))||request.method!=='GET'||url.pathname!==spec.endpoint||url.search||url.hash||request.headers.has('range'))return deny(404)
    const secret=readerSecret();if(!readerConfigured(secret))return deny(503)
    try{
      const result=await fetcher(new URL(spec.path,readerOrigin),{method:'GET',headers:{Authorization:'Bearer '+secret,Accept:'application/octet-stream'},cache:'no-store',redirect:'error',signal:AbortSignal.any([request.signal,AbortSignal.timeout(9_000)])})
      if(result.status!==200||!result.body||result.headers.get('content-type')!=='application/octet-stream'||(result.headers.has('content-length')&&result.headers.get('content-length')!==String(spec.bytes))||!result.headers.get('cache-control')?.includes('no-store')){await result.body?.cancel();return deny(502)}
      const bytes=new Uint8Array(spec.bytes),reader=result.body.getReader();let total=0
      try{while(true){const {value,done}=await reader.read();if(done)break
        if(request.signal.aborted||!value||value.byteLength>bytes.length-total){await reader.cancel();return deny(502)}
        bytes.set(value,total);total+=value.byteLength
      }}finally{reader.releaseLock()}
      if(request.signal.aborted||total!==bytes.length||createHash('sha256').update(bytes).digest('hex')!==spec.sha256)return deny(502)
      return new Response(bytes,{headers:{...noStore,'Cache-Control':noStore['Cache-Control']+', no-transform','Accept-Ranges':'none','Content-Type':'application/octet-stream','Content-Length':String(total)}})
    }catch{return deny(502)}
  }
  async function prologue(request){
    const status=await authorize(request); if(status!==200)return deny(status)
    const url=new URL(request.url),spec=ARIA_PROLOGUE
    if(!enabledAriaPrologue(configuration(entries,'aria'))||request.method!=='GET'||url.pathname!==spec.endpoint||url.search||url.hash||request.headers.has('range'))return deny(404)
    const secret=readerSecret();if(!readerConfigured(secret))return deny(503)
    try{
      const data=await readPinnedParts({spec,offset:0,bytes:spec.bytes,expectedSha:spec.sha256,readerOrigin,readerSecret:secret,fetcher,signal:request.signal,timeoutMs:12_000})
      return new Response(data,{status:200,headers:{...noStore,'Cache-Control':noStore['Cache-Control']+', no-transform','Accept-Ranges':'none','Content-Type':'application/octet-stream','Content-Length':String(data.byteLength)}})
    }catch{return deny(502)}
  }
  return {access,artifact,modelChunk,cinematic:request=>optionalPack(request,ARIA_CINEMATIC,enabledCinematic),combatMedia:request=>optionalPack(request,ARIA_COMBAT_MEDIA,entry=>enabledAriaV29(entry)||enabledAriaV30(entry)||enabledAriaV31(entry)),prologue}
}

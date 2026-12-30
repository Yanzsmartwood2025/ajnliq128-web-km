import {verifyFullManifest,sha256Hex} from '../lib/music/full-manifest.mjs'
import lyricsReader from './lyrics.mjs'

const secretPattern=/^[a-f0-9]{64}$/u
const manifestDigestPattern=/^[a-f0-9]{64}$/u
const FULL_MANIFEST_KEY='manifests/full-v1.json'
const MAX_MANIFEST_BYTES=64000
const permittedAudioPath=/^\/v1\/(aria|joziel|nayla)\/[a-z0-9]+(?:-[a-z0-9]+)*\.mp3$/u
const baseHeaders={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow, noarchive'}
/** @param {number} status */
const deny=status=>new Response(null,{status,headers:baseHeaders})
/** @param {string} given @param {string} expected */
function equalSecret(given,expected){
  if(!secretPattern.test(given)||!secretPattern.test(expected))return false
  let difference=0
  for(let i=0;i<64;i++)difference|=given.charCodeAt(i)^expected.charCodeAt(i)
  return difference===0
}

/** Read only one fixed private R2 manifest; never take a key from a request. @param {any} env */
async function readPinnedFullManifest(env){
  if(typeof env.EORLIQ_FULL_MANIFEST_SHA256!=='string'||!manifestDigestPattern.test(env.EORLIQ_FULL_MANIFEST_SHA256))return null
  try{
    const object=await env.FULL_MASTERS.get(FULL_MANIFEST_KEY)
    if(!object||!Number.isSafeInteger(object.size)||object.size<2||object.size>MAX_MANIFEST_BYTES)return null
    const bytes=await object.arrayBuffer()
    if(bytes.byteLength!==object.size||bytes.byteLength>MAX_MANIFEST_BYTES)return null
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
    return await verifyFullManifest(raw,env.EORLIQ_FULL_MANIFEST_SHA256)
  }catch{return null}
}

// Deployment intentionally absent. Full bucket only (FULL_MASTERS) with no public
// R2 URLs, sample bucket, write bindings, external redirect, or list API.
export default {
  /** @param {Request} request @param {any} env */
  async fetch(request,env){
    if(new URL(request.url).pathname.startsWith('/lyrics/v1/'))return lyricsReader.fetch(request,env)
    if(typeof env.EORLIQ_FULL_READER_SECRET!=='string'||!secretPattern.test(env.EORLIQ_FULL_READER_SECRET)||!env.FULL_MASTERS)return deny(503)
    const header=request.headers.get('authorization')||''
    if(!header.startsWith('Bearer ')||!equalSecret(header.slice(7),env.EORLIQ_FULL_READER_SECRET))return deny(403)
    if(request.method!=='GET'||request.headers.has('range'))return deny(405)
    const url=new URL(request.url)
    if(url.search||url.pathname.includes('%')||!permittedAudioPath.test(url.pathname))return deny(404)
    const manifest=await readPinnedFullManifest(env)
    if(!manifest)return deny(503)
    const expected=[...manifest.values()].find(entry=>'/'+entry.key===url.pathname)
    if(!expected)return deny(404)
    try{
      const object=await env.FULL_MASTERS.get(expected.key)
      if(!object||object.size!==expected.bytes)return deny(502)
      const bytes=await object.arrayBuffer()
      if(bytes.byteLength!==expected.bytes||await sha256Hex(bytes)!==expected.sha256)return deny(502)
      return new Response(bytes,{status:200,headers:{...baseHeaders,'Content-Type':'audio/mpeg','Content-Length':String(expected.bytes)}})
    }catch{return deny(502)}
  }
}

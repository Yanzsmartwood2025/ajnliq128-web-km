import {sha256Hex} from '../lib/music/full-manifest.mjs'
import {parseLyricsReaderManifest} from '../lib/music/lyrics-private-manifest.mjs'
const secret=/^[a-f0-9]{64}$/u
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow, noarchive'}
/** @param {number} status */
const deny=status=>new Response(null,{status,headers})
/** @param {string} a @param {string} b */
function equalSecret(a,b){if(!secret.test(a)||!secret.test(b))return false;let diff=0;for(let i=0;i<64;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
export default {
  /** @param {Request} request @param {any} env */
  async fetch(request,env){
    if(typeof env.EORLIQ_LYRICS_READER_SECRET!=='string'||!secret.test(env.EORLIQ_LYRICS_READER_SECRET)||!env.FULL_MASTERS)return deny(503)
    const authorization=request.headers.get('authorization')||''
    if(!authorization.startsWith('Bearer ')||!equalSecret(authorization.slice(7),env.EORLIQ_LYRICS_READER_SECRET))return deny(403)
    if(request.method!=='GET'||request.headers.has('range'))return deny(405)
    const url=new URL(request.url)
    if(url.search||url.pathname.includes('%'))return deny(404)
    const manifest=await parseLyricsReaderManifest(env.EORLIQ_LYRICS_MANIFEST_JSON,env.EORLIQ_LYRICS_MANIFEST_SHA256)
    if(!manifest)return deny(503)
    const match=/^\/lyrics\/v1\/(aria|joziel|nayla)$/u.exec(url.pathname)
    const entry=match?manifest.get(match[1]):null
    if(!entry)return deny(404)
    try{
      const object=await env.FULL_MASTERS.get(entry.key)
      if(!object||object.size!==entry.bytes)return deny(502)
      const bytes=await object.arrayBuffer()
      if(bytes.byteLength!==entry.bytes||await sha256Hex(bytes)!==entry.sha256)return deny(502)
      // Return a gzip *file*, never Content-Encoding gzip: the server validates and decompresses it.
      return new Response(bytes,{headers:{...headers,'Content-Type':'application/gzip','Content-Length':String(entry.bytes)}})
    }catch{return deny(502)}
  },
}

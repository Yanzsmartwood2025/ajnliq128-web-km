import {karaokeSha256,parseKaraokeManifest,MAX_KARAOKE_MANIFEST,MAX_CLIP_GZIP} from '../../lib/music/karaoke-private-manifest.mjs'
const secret=/^[a-f0-9]{64}$/u
const PIN_KEY='manifests/lyrics-v2.json'
const headers={'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Cloudflare-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow, noarchive'}
const deny=status=>new Response(null,{status,headers})
function equalSecret(a,b){if(!secret.test(a)||!secret.test(b))return false;let diff=0;for(let i=0;i<64;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
export default {
  async fetch(request,env){
    if(typeof env.EORLIQ_LYRICS_READER_SECRET!=='string'||!secret.test(env.EORLIQ_LYRICS_READER_SECRET)||!env.FULL_MASTERS)return deny(503)
    const authorization=request.headers.get('authorization')||''
    if(!authorization.startsWith('Bearer ')||!equalSecret(authorization.slice(7),env.EORLIQ_LYRICS_READER_SECRET))return deny(403)
    const url=new URL(request.url)
    if(request.method!=='GET'||request.headers.has('range'))return deny(405)
    if(url.search||url.pathname.includes('%')||!url.pathname.startsWith('/lyrics/v2/'))return deny(404)
    try{
      // Existing FULL_MASTERS remains private; only a fixed manifest key and its
      // exact allowlisted lyric gzip, never any request-derived R2 object key.
      if(typeof env.EORLIQ_KARAOKE_MANIFEST_SHA256!=='string'||!secret.test(env.EORLIQ_KARAOKE_MANIFEST_SHA256))return deny(503)
      const pin=await env.FULL_MASTERS.get(PIN_KEY)
      if(!pin||pin.size<2||pin.size>MAX_KARAOKE_MANIFEST)return deny(503)
      const raw=await pin.arrayBuffer()
      if(raw.byteLength!==pin.size)return deny(503)
      const entries=await parseKaraokeManifest(new TextDecoder('utf-8',{fatal:true}).decode(raw),env.EORLIQ_KARAOKE_MANIFEST_SHA256)
      if(!entries)return deny(503)
      const e=entries.get(url.pathname)
      if(!e)return deny(404)
      const object=await env.FULL_MASTERS.get(e.key)
      if(!object||object.size!==e.bytes||e.bytes>MAX_CLIP_GZIP)return deny(502)
      const bytes=await object.arrayBuffer()
      if(bytes.byteLength!==e.bytes||await karaokeSha256(bytes)!==e.sha256)return deny(502)
      return new Response(bytes,{headers:{...headers,'Content-Type':'application/gzip','Content-Length':String(e.bytes)}})
    }catch{return deny(502)}
  }
}

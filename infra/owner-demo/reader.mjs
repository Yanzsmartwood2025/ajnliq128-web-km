// Proposed dedicated Cloudflare Worker; NOT deployed. Bind private DEMO_BUCKET
// and independent DEMO_READER_SECRET. Public R2 access must stay disabled.
const pathPattern=/^\/v1\/(aria|nayla)\/v[1-9][0-9]{0,3}\.html$/
const headers={'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Cloudflare-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; sandbox"}
const reject=status=>new Response(null,{status,headers})
function equal(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
export default {
  async fetch(request,env){
    if(request.method!=='GET')return reject(405)
    const secret=env.DEMO_READER_SECRET
    if(typeof secret!=='string'||! /^[a-f0-9]{64}$/.test(secret)||!env.DEMO_BUCKET)return reject(503)
    if(!equal(request.headers.get('Authorization')||'','Bearer '+secret))return reject(401)
    const url=new URL(request.url)
    if(url.search||!pathPattern.test(url.pathname))return reject(404)
    const value=await env.DEMO_BUCKET.get(url.pathname.slice(1))
    if(!value||!Number.isSafeInteger(value.size)||value.size<=0||value.size>4_000_000)return reject(404)
    return new Response(value.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Length':String(value.size)}})
  },
}

// Proposed dedicated Cloudflare Worker; NOT deployed. Bind private DEMO_BUCKET
// and independent DEMO_READER_SECRET. Public R2 access must stay disabled.
const partSizes=Object.freeze({"/v1/nayla/v29-fullscreen-parts/shell/0.bin":1000000,"/v1/nayla/v29-fullscreen-parts/shell/1.bin":1000000,"/v1/nayla/v29-fullscreen-parts/shell/2.bin":1000000,"/v1/nayla/v29-fullscreen-parts/shell/3.bin":941623,"/v1/aria/v31-cinematic-parts/shell/0.bin":1000000,"/v1/aria/v31-cinematic-parts/shell/1.bin":1000000,"/v1/aria/v31-cinematic-parts/shell/2.bin":1000000,"/v1/aria/v31-cinematic-parts/shell/3.bin":999004,"/v1/aria/v30-entry-parts/shell/0.bin":1000000,"/v1/aria/v30-entry-parts/shell/1.bin":1000000,"/v1/aria/v30-entry-parts/shell/2.bin":1000000,"/v1/aria/v30-entry-parts/shell/3.bin":999954,"/v1/aria/v29-variable-parts/shell/0.bin":1000000,"/v1/aria/v29-variable-parts/shell/1.bin":1000000,"/v1/aria/v29-variable-parts/shell/2.bin":1000000,"/v1/aria/v29-variable-parts/shell/3.bin":999486,"/v1/aria/combat-media-v2.ajnpak":183412,"/v1/aria/prologue-v4/0.bin":1000000,"/v1/aria/prologue-v4/1.bin":1000000,"/v1/aria/prologue-v4/2.bin":798916,"/v1/nayla/v18-parts/shell/0.bin":1000000,"/v1/nayla/v18-parts/shell/1.bin":1000000,"/v1/nayla/v18-parts/shell/2.bin":1000000,"/v1/nayla/v18-parts/shell/3.bin":382242,"/v1/nayla/v18-parts/pajama/0.bin":1000000,"/v1/nayla/v18-parts/pajama/1.bin":1000000,"/v1/nayla/v18-parts/pajama/2.bin":1000000,"/v1/nayla/v18-parts/pajama/3.bin":1000000,"/v1/nayla/v18-parts/pajama/4.bin":471240,"/v1/aria/v25-parts/shell/0.bin":1000000,"/v1/aria/v25-parts/shell/1.bin":1000000,"/v1/aria/v25-parts/shell/2.bin":1000000,"/v1/aria/v25-parts/shell/3.bin":971998,"/v1/aria/first-portal-v25.ajncin":998034,"/v1/aria/v28-parts/shell/0.bin":1000000,"/v1/aria/v28-parts/shell/1.bin":1000000,"/v1/aria/v28-parts/shell/2.bin":1000000,"/v1/aria/v28-parts/shell/3.bin":991631,"/v1/nayla/v20-parts/shell/0.bin":1000000,"/v1/nayla/v20-parts/shell/1.bin":1000000,"/v1/nayla/v20-parts/shell/2.bin":1000000,"/v1/nayla/v20-parts/shell/3.bin":397198,"/v1/nayla/v21-parts/shell/0.bin":1000000,"/v1/nayla/v21-parts/shell/1.bin":1000000,"/v1/nayla/v21-parts/shell/2.bin":1000000,"/v1/nayla/v21-parts/shell/3.bin":399706,"/v1/nayla/v22-parts/shell/0.bin":1000000,"/v1/nayla/v22-parts/shell/1.bin":1000000,"/v1/nayla/v22-parts/shell/2.bin":1000000,"/v1/nayla/v22-parts/shell/3.bin":400444,"/v1/nayla/v23-parts/shell/0.bin":1000000,"/v1/nayla/v23-parts/shell/1.bin":1000000,"/v1/nayla/v23-parts/shell/2.bin":1000000,"/v1/nayla/v23-parts/shell/3.bin":919442,"/v1/nayla/v24-parts/shell/0.bin":1000000,"/v1/nayla/v24-parts/shell/1.bin":1000000,"/v1/nayla/v24-parts/shell/2.bin":1000000,"/v1/nayla/v24-parts/shell/3.bin":922212,"/v1/nayla/v25-parts/shell/0.bin":1000000,"/v1/nayla/v25-parts/shell/1.bin":1000000,"/v1/nayla/v25-parts/shell/2.bin":1000000,"/v1/nayla/v25-parts/shell/3.bin":923747,"/v1/nayla/v26-parts/shell/0.bin":1000000,"/v1/nayla/v26-parts/shell/1.bin":1000000,"/v1/nayla/v26-parts/shell/2.bin":1000000,"/v1/nayla/v26-parts/shell/3.bin":924846,"/v1/nayla/v27-parts/shell/0.bin":1000000,"/v1/nayla/v27-parts/shell/1.bin":1000000,"/v1/nayla/v27-parts/shell/2.bin":1000000,"/v1/nayla/v27-parts/shell/3.bin":940172})
const pathPattern=/^\/v1\/(aria|nayla)\/v[1-9][0-9]{0,3}\.html$/
// Standalone module for existing Worker upload. Test pins these literal values to
// lib/owner-demo/model-spec.mjs. No user-provided object key or arbitrary range.
export const MODEL_PATH='/v1/nayla/v13.glb'
export const MODEL_BYTES=4_025_404
export const MODEL_CHUNK_BYTES=2_000_000
export const OUTFIT_MODEL_PATH='/v1/nayla/v17-pajama.glb'
export const OUTFIT_MODEL_BYTES=4_471_240
const modelSize=path=>path===MODEL_PATH?MODEL_BYTES:path===OUTFIT_MODEL_PATH?OUTFIT_MODEL_BYTES:null
const headers={'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Cloudflare-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; sandbox"}
const reject=status=>new Response(null,{status,headers})
function equal(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
function exactChunk(range,size){
  if(typeof range!=='string')return null
  for(let offset=0;offset<size;offset+=MODEL_CHUNK_BYTES){
    const length=Math.min(MODEL_CHUNK_BYTES,size-offset)
    const end=offset+length-1
    if(range==='bytes='+offset+'-'+end)return {offset,length,end}
  }
  return null
}
export default {
  async fetch(request,env){
    if(request.method!=='GET')return reject(405)
    const secret=env.DEMO_READER_SECRET
    if(typeof secret!=='string'||! /^[a-f0-9]{64}$/.test(secret)||!env.DEMO_BUCKET)return reject(503)
    if(!equal(request.headers.get('Authorization')||'','Bearer '+secret))return reject(401)
    const url=new URL(request.url)
    if(url.search)return reject(404)
    if(Object.hasOwn(partSizes,url.pathname)){
      if(request.headers.has('Range'))return reject(416)
      const expected=partSizes[url.pathname]
      try{const value=await env.DEMO_BUCKET.get(url.pathname.slice(1));if(!value||!value.body||value.size!==expected){await value?.body?.cancel();return reject(404)}
        return new Response(value.body,{status:200,headers:{...headers,'Cache-Control':headers['Cache-Control']+', no-transform','Content-Type':'application/octet-stream','Content-Length':String(expected),'Vary':'Authorization','Accept-Ranges':'none'}})
      }catch{return reject(502)}
    }
    // Modular V18 does not request whole shell/pajama objects. Existing old
    // Aria and Nayla/V13 routes retain their original allowlist and behavior.
    if(url.pathname==='/v1/nayla/v29.html'||url.pathname==='/v1/nayla/v28.html'||url.pathname==='/v1/aria/v31.html'||url.pathname==='/v1/aria/v30.html'||url.pathname==='/v1/aria/v29.html'||url.pathname==='/v1/nayla/v18.html'||url.pathname==='/v1/aria/v25.html'||url.pathname==='/v1/aria/v27.html'||url.pathname==='/v1/aria/v28.html'||url.pathname==='/v1/nayla/v19.html'||url.pathname==='/v1/nayla/v20.html'||url.pathname==='/v1/nayla/v22.html'||url.pathname==='/v1/nayla/v27.html'||url.pathname==='/v1/nayla/v26.html'||url.pathname==='/v1/nayla/v25.html'||url.pathname==='/v1/nayla/v24.html'||url.pathname==='/v1/nayla/v23.html'||url.pathname==='/v1/nayla/v21.html'||url.pathname===OUTFIT_MODEL_PATH)return reject(404)
    const size=modelSize(url.pathname)
    if(size!==null){
      const chunk=exactChunk(request.headers.get('Range'),size)
      if(!chunk)return reject(416)
      try{
        const value=await env.DEMO_BUCKET.get(url.pathname.slice(1),{range:{offset:chunk.offset,length:chunk.length}})
        // R2 size is the entire immutable object size; range describes returned bytes.
        if(!value||!value.body||value.size!==size||value.range?.offset!==chunk.offset||value.range?.length!==chunk.length){
          await value?.body?.cancel();return reject(404)
        }
        return new Response(value.body,{status:206,headers:{...headers,'Cache-Control':headers['Cache-Control']+', no-transform','Content-Type':'application/octet-stream',
          'Vary':'Authorization','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','Content-Length':String(chunk.length),'Content-Range':'bytes '+chunk.offset+'-'+chunk.end+'/'+size}})
      }catch{return reject(502)}
    }
    // The reviewed HTML transport remains unchanged.
    if(!pathPattern.test(url.pathname))return reject(404)
    const value=await env.DEMO_BUCKET.get(url.pathname.slice(1))
    if(!value||!Number.isSafeInteger(value.size)||value.size<=0||value.size>4_000_000)return reject(404)
    return new Response(value.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Length':String(value.size)}})
  },
}

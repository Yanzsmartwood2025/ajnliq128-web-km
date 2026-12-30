import { manifest } from './manifest.mjs';
const base = {'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-site'};
const rejection = (status) => new Response(null,{status,headers:base});
async function auth(request,secret) {
  const h=request.headers.get('authorization')||'';
  if(typeof secret!=='string'||!/^Bearer [a-f0-9]{64}$/.test(h)||!/^[a-f0-9]{64}$/.test(secret))return false;
  const enc=new TextEncoder();
  const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(h.slice(7))),crypto.subtle.digest('SHA-256',enc.encode(secret))]);
  const av=new Uint8Array(a),bv=new Uint8Array(b);let diff=0;
  for(let i=0;i<av.length;i++)diff|=av[i]^bv[i];return diff===0;
}
export default { async fetch(request,env) {
  if(!['GET','HEAD'].includes(request.method))return rejection(405);
  if(!await auth(request,env.SAMPLE_READER_SECRET))return rejection(403);
  const url=new URL(request.url);
  if(url.search||!Object.hasOwn(manifest,url.pathname))return rejection(404);
  const entry=manifest[url.pathname];const key=url.pathname.slice(1);
  try{
    const object=request.method==='HEAD'?await env.SAMPLES.head(key):await env.SAMPLES.get(key);
    if(!object)return rejection(404);
    if(object.size!==entry.bytes||(!object.body&&request.method==='GET'))return rejection(502);
    return new Response(request.method==='HEAD'?null:object.body,{status:200,headers:{...base,'Content-Type':'audio/mpeg','Content-Disposition':'inline','Content-Length':String(entry.bytes)}});
  }catch{return rejection(503)}
}};

import {createHash} from "node:crypto"
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
const origin = "https://bodega.ajnliq128.com"
const sample = "/media/projects/eorliq128-aria-code-of-light/muestras-60s/01-digital-signal-muestra.mp3"
const other = "/media/projects/eorliq128-aria-code-of-light/muestras-60s/02-echoes-in-the-wire-muestra.mp3"
const master = "/media/projects/eorliq128-aria-code-of-light/album-privado/01-digital-signal.mp3"
const expected = "e9b353d0aae024289bf255c7f2dd7c81f1df03b81f61b749f1fa7420b14b1758"
const expectedBytes=956204
const safeHeaders = {"Cache-Control":"private,no-store,max-age=0","X-Content-Type-Options":"nosniff"}
export async function GET() {
  if (process.env.VERCEL_ENV !== "preview" || !process.env.EORLIQ_BODEGA_ACCESS_CLIENT_ID || !process.env.EORLIQ_BODEGA_ACCESS_CLIENT_SECRET) return new Response(null,{status:404,headers:safeHeaders})
  const credentials={"CF-Access-Client-Id":process.env.EORLIQ_BODEGA_ACCESS_CLIENT_ID,"CF-Access-Client-Secret":process.env.EORLIQ_BODEGA_ACCESS_CLIENT_SECRET}
  const request=(path:string,method:"GET"|"HEAD",auth:boolean,range?:string)=>fetch(origin+path,{method,redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(10000),headers:{...(auth?credentials:{}),...(range?{Range:range}:{})}})
  try {
    const [anonymous,panel,album,otherSample,media,seek] = await Promise.all([request(sample,"HEAD",false),request("/","HEAD",true),request(master,"HEAD",true),request(other,"HEAD",true),request(sample,"GET",true),request(sample,"GET",true,"bytes=0-32767")])
    let bytes=0,exact=false
    if(media.ok && /^audio\/(mpeg|mp3)(?:;|$)/i.test(media.headers.get("content-type")||"") && Number(media.headers.get("content-length"))===expectedBytes && media.body) {
      const hash=createHash("sha256"); const reader=media.body.getReader()
      for(;;){const v=await reader.read(); if(v.done)break;bytes+=v.value.length;if(bytes>expectedBytes){await reader.cancel();break} hash.update(v.value)}
      if(bytes===expectedBytes)exact=hash.digest("hex")===expected
    }else await media.body?.cancel()
    if(seek.body)await seek.body.cancel()
    const denied=(status:number)=>[301,302,303,307,308,401,403].includes(status)
    const payload={sampleStatus:media.status,sampleExact:exact,sampleBytes:bytes,sampleRange:seek.status,rangeHeader:seek.headers.get("content-range"),anonymousSample:anonymous.status,panelWithService:panel.status,masterWithService:album.status,otherSampleWithService:otherSample.status,scoped:denied(anonymous.status)&&denied(panel.status)&&denied(album.status)&&denied(otherSample.status)&&exact&&seek.status===206}
    return Response.json(payload,{headers:safeHeaders,status:200})
  } catch {return Response.json({error:"sample_probe_failed"},{headers:safeHeaders,status:502})}
}

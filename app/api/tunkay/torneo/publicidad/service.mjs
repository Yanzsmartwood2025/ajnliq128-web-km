const CONCERT_ADS='https://aria-llm.vercel.app/api/stage/facebook-ads'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const safe=(status,data={ok:false})=>Response.json(data,{status,headers})
async function readJson(body,limit){
 if(!body)return null
 const reader=body.getReader(),decoder=new TextDecoder()
 let size=0,text=''
 try{for(;;){const {done,value}=await reader.read();if(done)break
  size+=value.byteLength;if(size>limit){void reader.cancel().catch(()=>{});return null}
  text+=decoder.decode(value,{stream:true})}
  return JSON.parse(text+decoder.decode())
 }catch{return null}finally{reader.releaseLock()}
}
export function concertAdClip(clip){
 if(!clip||typeof clip.id!=='string'||!/^[0-9]{1,40}$/.test(clip.id)||!['Aria','Joziel'].includes(clip.channel)||typeof clip.url!=='string'||clip.url.length>4096||typeof clip.receipt!=='string'||!uuid.test(clip.receipt))return null
 try{const url=new URL(clip.url);if(url.protocol!=='https:'||!url.hostname.endsWith('.fbcdn.net')||url.username||url.password||url.port)return null
 return {id:clip.id,channel:clip.channel,url:url.href,receipt:clip.receipt}
 }catch{return null}
}
/** @param {{authorizeOperator:(request:Request)=>Promise<{ok:boolean,status?:number}>,fetchConcert?:typeof fetch,now?:()=>number}} options */
export function makeTournamentFacebookHandler({authorizeOperator,fetchConcert=fetch,now=Date.now}){
 let lastReserve=-Infinity
 return async request=>{
  const result=await authorizeOperator(request).catch(()=>({ok:false,status:401}))
  if(!result.ok)return safe('status' in result?(result.status??403):403)
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return safe(415)
  const body=await readJson(request.body,512)
  const reserve=body?.action==='reserve'
  if(!reserve&&(body?.action!=='outcome'||typeof body.receipt!=='string'||!uuid.test(body.receipt)||!['played','failed'].includes(body.outcome)))return safe(400)
  if(reserve&&now()-lastReserve<3500)return safe(429)
  if(reserve)lastReserve=now()
  try{
   const upstream=await fetchConcert(CONCERT_ADS,reserve?{method:'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)}:{method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000),headers:{'Content-Type':'application/json'},body:JSON.stringify({receipt:body.receipt,outcome:body.outcome})})
   if(!upstream.ok)return safe(503)
   if(!reserve)return safe(200,{ok:true})
   const data=await readJson(upstream.body,18000)
   if(!Array.isArray(data?.clips))return safe(503)
   const clips=data.clips.slice(0,2).map(concertAdClip).filter(Boolean)
   return safe(200,{ok:true,clips})
  }catch{return safe(503)}
 }
}

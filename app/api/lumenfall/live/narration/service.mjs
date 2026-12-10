import {requestDirectDeepgram} from '../../../tunkay/torneo/locucion/deepgram-direct.mjs'
import {selectLumenNarrationVariant} from '../../../tunkay/torneo/providers/gemini-narration.mjs'
import {allowedNarrationVoice,allowedRelayVoice,resolveLumenNarration} from './contract.mjs'

const REQUEST_BYTES=384
const AUDIO_BYTES=1_500_000
const MIME=new Set(['audio/mpeg','audio/mp3','audio/x-mp3','audio/x-wav','audio/wav','audio/wave','audio/ogg','audio/aac','audio/webm','audio/flac','audio/x-flac'])
const CONCERT_VOICE='https://aria-llm.vercel.app/api/voice/speak'
export const privateHeaders=Object.freeze({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})
export const privateJson=(status,value)=>Response.json(value,{status,headers:privateHeaders})
async function boundedRead(body,max){
 if(!body)return null
 const reader=body.getReader()
 const chunks=[];let size=0
 try{
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   size+=value.byteLength
   if(size>max){void reader.cancel().catch(()=>{});return null}
   chunks.push(value)
  }
 }finally{reader.releaseLock()}
 const out=new Uint8Array(size)
 let offset=0
 for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength}
 return out
}
const retry=()=>Response.json({error:'Límite temporal de narración.'},{status:429,headers:{...privateHeaders,'Retry-After':'60'}})

/** @param {{settings:()=>{deepgramKey?:string,geminiKey?:string,relay?:boolean},authorize:(request:Request)=>Promise<{ok:boolean,status?:number,bearer?:string}>,fetchAudio?:typeof fetch,fetchGemini?:typeof fetch,now?:()=>number}} opts */
export function makeLumenNarrationHandler({settings,authorize,fetchAudio=fetch,fetchGemini=fetch,now=Date.now}){
 let recent=[],geminiAfter=0,geminiQuotaUntil=0
 const cache=new Map(),pending=new Map()
 const render=record=>new Response(record.bytes.slice(),{headers:{
  ...privateHeaders,'Content-Type':record.mime,'X-Lumenfall-Narration-Source':record.source,
  'X-Lumenfall-Spoken-Text':encodeURIComponent(record.spoken)
 }})
 return async request=>{
  let auth
  try{auth=await authorize(request)}catch{return privateJson(401,{error:'Sesión de operador no válida.'})}
  if(!auth.ok)return privateJson(auth.status??403,{error:'Se requiere una sesión autorizada de operador.'})
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return privateJson(415,{error:'Solo se admite JSON.'})
  if(Number(request.headers.get('content-length')||0)>REQUEST_BYTES)return privateJson(413,{error:'Evento demasiado largo.'})
  let cue
  try{
   const bytes=await boundedRead(request.body,REQUEST_BYTES)
   if(!bytes)return privateJson(413,{error:'Evento demasiado largo.'})
   cue=resolveLumenNarration(JSON.parse(new TextDecoder().decode(bytes)))
  }catch{return privateJson(400,{error:'Evento de narración inválido.'})}
  if(!cue)return privateJson(400,{error:'Evento de narración inválido.'})
  const config=settings(), key=config.deepgramKey?.trim(), relay=!key&&config.relay===true&&auth.bearer
  if(!key&&!relay)return privateJson(503,{error:'La conexión Deepgram del concierto no está habilitada.'})
  if(relay&&!allowedRelayVoice(cue.voice))return privateJson(400,{error:'Esta voz no está habilitada en el enlace del concierto.'})
  const t=now(),id=[cue.locale,cue.voice,cue.speaker,cue.cue,cue.moduleId,key?'direct':'concert'].join('|')
  const existing=cache.get(id)
  if(existing&&existing.until>t)return render(existing)
  cache.delete(id)
  let work=pending.get(id)
  if(!work){
   recent=recent.filter(at=>t-at<60_000)
   if(recent.length>=12||pending.size>=2)return retry()
   recent.push(t)
   work=(async()=>{
    try{
     let index=0,source='script'
     if(config.geminiKey?.trim()&&t>=geminiAfter&&t>=geminiQuotaUntil){
      geminiAfter=t+1300
      const choice=await selectLumenNarrationVariant({key:config.geminiKey.trim(),variants:[...cue.variants],locale:cue.locale,fetchFn:fetchGemini})
      if(choice.http===429||choice.http===402)geminiQuotaUntil=now()+120_000
      if(choice.index!==null){index=choice.index;source='gemini'}
     }
     const spoken=cue.variants[index]
     const upstream=key?await requestDirectDeepgram(key,{voice:cue.voice,text:spoken},fetchAudio,voice=>allowedNarrationVoice(voice,cue.locale)):
      await fetchAudio(CONCERT_VOICE,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(7000),
        headers:{Authorization:'Bearer '+auth.bearer,'Content-Type':'application/json'},
        body:JSON.stringify({provider:'deepgram',language:cue.locale,voice:cue.voice,text:spoken})})
     const mime=upstream.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
     if(!upstream.ok||(!key&&upstream.headers.get('x-aria-voice-provider')?.toLowerCase()!=='deepgram')||!MIME.has(mime)||Number(upstream.headers.get('content-length')||0)>AUDIO_BYTES){
      void upstream.body?.cancel().catch(()=>{})
      return null
     }
     const bytes=await boundedRead(upstream.body,AUDIO_BYTES)
     if(!bytes?.length)return null
     const result={bytes,mime,spoken,source,until:now()+180_000}
     cache.set(id,result)
     if(cache.size>18)cache.delete(cache.keys().next().value)
     return result
    }catch{return null}
   })()
   pending.set(id,work)
   void work.finally(()=>pending.delete(id))
  }
  const result=await work
  return result?render(result):privateJson(503,{error:'No llegó audio de Deepgram.'})
 }
}

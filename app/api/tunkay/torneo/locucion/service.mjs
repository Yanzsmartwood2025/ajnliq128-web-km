import {CONCERT_ORIGIN,resolveSpokenCue} from './contract.mjs'
import {canVaryTournamentLine,generateTournamentLine} from '../providers/gemini-narration.mjs'
import {requestDirectDeepgram} from './deepgram-direct.mjs'

const PRIVATE_HEADERS = Object.freeze({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})
const REQUEST_MAX = 384
const AUDIO_MAX = 1_500_000
const AUDIO_TYPES = new Set(['audio/wav','audio/x-wav','audio/mpeg','audio/ogg','audio/mp3','audio/webm'])
const CACHE_LIMIT = 24
const CACHE_AGE = 10*60_000
const RATE_LIMIT = 12
const RATE_WINDOW = 60_000
const TOKEN = /^Bearer ([A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})$/u
const say = (status,error,extra={}) => Response.json({error},{status,headers:{...PRIVATE_HEADERS,...extra}})
const audio = ({bytes,type,spoken,source}) => new Response(bytes.slice(0),{headers:{
  ...PRIVATE_HEADERS,'Content-Type':type,'X-Tunkay-Narration-Source':source,
  'X-Tunkay-Spoken-Text':encodeURIComponent(spoken),
}})

async function boundedRead(body,max) {
  if(!body)return null
  const reader=body.getReader()
  let size=0
  const chunks=[]
  try{
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      size+=value.byteLength
      if(size>max){void reader.cancel().catch(()=>{});return null}
      chunks.push(value)
    }
  }finally{
    reader.releaseLock()
  }
  const out=new Uint8Array(size)
  let offset=0
  for(const part of chunks){out.set(part,offset);offset+=part.byteLength}
  return out
}

/**
 * @param {{
 *   settings:()=>{enabled:boolean,operatorUid?:string,deepgramKey?:string,geminiKey?:string},
 *   authorizeOperator?:(token:string,request:Request)=>boolean|401|403|Promise<boolean|401|403>,
 *   verifyToken?:(token:string)=>Promise<{uid?:string}>,
 *   fetchAudio?:typeof fetch,
 *   fetchGemini?:typeof fetch,
 *   now?:()=>number
 * }} options
 */
export function makeTournamentVoiceHandler({settings,authorizeOperator=undefined,verifyToken=undefined,fetchAudio=fetch,fetchGemini=fetch,now=Date.now}){
  const clips=new Map()
  const inFlight=new Map()
  let recent=[],geminiAfter=0
  return async function POST(request){
    const config=settings()
    if(!config.enabled||(!config.operatorUid&&!authorizeOperator))return say(503,'La locución del concierto no está habilitada.')
    const header=request.headers.get('authorization')||''
    const bearer=header.length<4200?TOKEN.exec(header)?.[1]:null
    if(!bearer)return say(401,'Inicia sesión para usar la locución del concierto.')
    let authorized
    try{
      authorized=authorizeOperator
        ? await authorizeOperator(bearer,request)
        : (await verifyToken(bearer))?.uid===config.operatorUid
    }catch{return say(401,'La sesión no es válida.')}
    if(authorized===401)return say(401,'La sesión no es válida.')
    if(authorized!==true)return say(403,'La locución del concierto solo está disponible para el operador.')
    const type=request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
    if(type!=='application/json')return say(415,'Solo se acepta JSON.')
    const declaredBytes=Number(request.headers.get('content-length')||0)
    if(declaredBytes>REQUEST_MAX)return say(413,'El evento es demasiado largo.')
    let cue,kind
    try{
      const data=await boundedRead(request.body,REQUEST_MAX)
      if(!data)return say(413,'El evento es demasiado largo.')
      const facts=JSON.parse(new TextDecoder().decode(data))
      cue=resolveSpokenCue(facts)
      kind=facts?.cue
    }catch{return say(400,'Evento de locución inválido.')}
    if(!cue)return say(400,'Evento de locución inválido.')
    const dedicatedKey=config.deepgramKey?.trim()
    const geminiKey=dedicatedKey?config.geminiKey?.trim():''
    const creative=Boolean(geminiKey)&&canVaryTournamentLine(kind)
    const key=(dedicatedKey?'direct':'concert')+'|'+(creative?'gemini':'script')+'|'+cue.voice+'|'+cue.text
    const stamp=now()
    const cached=clips.get(key)
    if(cached&&stamp<cached.expires)return audio(cached)
    clips.delete(key)
    let pending=inFlight.get(key)
    if(!pending){
      recent=recent.filter(t=>t>stamp-RATE_WINDOW)
      if(recent.length>=RATE_LIMIT)return say(429,'La locución alcanzó su límite temporal.',{'Retry-After':'60'})
      recent.push(stamp)
      pending=(async()=>{
        try {
          // Never send the Firebase token to Deepgram, or the key to the arIA relay.
          let generated=null
          if(creative&&now()>=geminiAfter){
            // Space out Gemini calls without ever rotating to a different project on quota failures.
            geminiAfter=now()+4000
            const draft=await generateTournamentLine({key:geminiKey,text:cue.text,kind,fetchFn:fetchGemini})
            generated=draft.line
            if(draft.http===429||draft.http===402)geminiAfter=now()+120_000
          }
          const voiced={...cue,text:generated??cue.text}
          const source=await (dedicatedKey?requestDirectDeepgram(dedicatedKey,voiced,fetchAudio):fetchAudio(CONCERT_ORIGIN+'/api/voice/speak',{
            method:'POST',redirect:'error',cache:'no-store',
            headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},
            body:JSON.stringify(cue),signal:AbortSignal.timeout(7000)
          }))
          const type=source.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
          if(!source.ok||(!dedicatedKey&&source.headers.get('X-arIA-Voice-Provider')?.toLowerCase()!=='deepgram')||!AUDIO_TYPES.has(type)||Number(source.headers.get('Content-Length')||0)>AUDIO_MAX){
            void source.body?.cancel().catch(()=>{})
            return null
          }
          const bytes=await boundedRead(source.body,AUDIO_MAX)
          if(!bytes?.byteLength)return null
          const clip={bytes,type,spoken:voiced.text,source:generated?'gemini':'script',expires:now()+(creative&&!generated?20_000:CACHE_AGE)}
          clips.set(key,clip)
          if(clips.size>CACHE_LIMIT)clips.delete(clips.keys().next().value)
          return clip
        } catch { return null }
      })()
      inFlight.set(key,pending)
      void pending.finally(()=>inFlight.delete(key))
    }
    const clip=await pending
    return clip?audio(clip):say(503,dedicatedKey?'No llegó audio de Deepgram.':'No se pudo recuperar la voz del concierto.')
  }
}

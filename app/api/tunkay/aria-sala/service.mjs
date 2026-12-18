import { roomAction } from '../../../../lib/aria-room-actions.mjs'
const MAX_WAV = 44 + 8 * 16000 * 2
const ACTIONS = new Set(['caminar','saltar','mirar-izquierda','mirar-derecha','asentir','parpadear','quieta'])
const CLEAN = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g,' ').trim().slice(0,max) : ''
const VOICE = 'aura-2-celeste-es'
const GUIDE = 'Eres Aria, personaje ficticio en una sala de prueba. Responde en español, natural y conciso, máximo dos frases. No puedes hacer nada fuera de la sala; no afirmes acciones externas. Devuelve solo un objeto JSON con "reply" (texto sin Markdown) y "action" (null, caminar, saltar, mirar-izquierda, mirar-derecha, asentir, parpadear o quieta). Solo selecciona action si el usuario solicita claramente ese movimiento; no ejecutes condiciones negativas. Si llega un movimiento preseleccionado, respétalo.'
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
const abort = (request, ms) => AbortSignal.any([request.signal, AbortSignal.timeout(ms)])
const err = (stage,status=502) => Object.assign(new Error(stage),{stage,status})

export function validRoomWav(b) {
  if (b.length < 3244 || b.length > MAX_WAV || b.length % 2) return false
  return b.toString('ascii',0,4)==='RIFF' && b.readUInt32LE(4)===b.length-8 &&
    b.toString('ascii',8,16)==='WAVEfmt ' && b.readUInt32LE(16)===16 &&
    b.readUInt16LE(20)===1 && b.readUInt16LE(22)===1 && b.readUInt32LE(24)===16000 &&
    b.readUInt32LE(28)===32000 && b.readUInt16LE(32)===2 && b.readUInt16LE(34)===16 &&
    b.toString('ascii',36,40)==='data' && b.readUInt32LE(40)===b.length-44
}

async function bounded(response, max) {
  const reader=response.body?.getReader()
  if (!reader) throw err('empty')
  const chunks=[]
  let size=0
  try {
    for (;;) {
      const {value,done}=await reader.read()
      if (done) break
      size+=value.length
      if (size>max) throw err('too_large',413)
      chunks.push(value)
    }
  } catch(e) { await reader.cancel().catch(()=>{}); throw e }
  return Buffer.concat(chunks,size)
}

async function transcribe(request, config, fetcher, wav) {
  const r=await fetcher('https://api.deepgram.com/v1/listen?model=nova-3&language=es&smart_format=true',{
    method:'POST',redirect:'error',signal:abort(request,8000),
    headers:{Authorization:'Token '+config.deepgram,'Content-Type':'audio/wav'},body:wav
  })
  if (!r.ok) throw err('stt')
  return CLEAN(JSON.parse(await bounded(r,45000))?.results?.channels?.[0]?.alternatives?.[0]?.transcript,320)
}

async function generate(request,config,fetcher,text,operation) {
  const content=JSON.stringify({solicitud:text,accionPreseleccionada:operation})
  const useGroq=Boolean(config.groq)
  const headers={'Content-Type':'application/json'}
  if(useGroq)headers.Authorization='Bearer '+config.groq
  else headers['x-goog-api-key']=config.gemini
  const r=await fetcher(useGroq?'https://api.groq.com/openai/v1/chat/completions':'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{
    method:'POST',redirect:'error',signal:abort(request,8000),headers,
    body:JSON.stringify(useGroq?{
      model:'llama-3.3-70b-versatile',messages:[{role:'system',content:GUIDE},{role:'user',content}],
      response_format:{type:'json_object'},temperature:0.3,max_completion_tokens:126
    }:{
      systemInstruction:{parts:[{text:GUIDE}]},contents:[{parts:[{text:content}]}],
      generationConfig:{temperature:0.3,maxOutputTokens:180,responseMimeType:'application/json',thinkingConfig:{thinkingLevel:'minimal'}}
    })
  })
  if (!r.ok) throw err('ai')
  const data=JSON.parse(await bounded(r,24_000))
  const raw=useGroq?data.choices?.[0]?.message?.content:data.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join('')
  const result=JSON.parse(raw??'{}')
  const reply=CLEAN(result.reply,240)
  if (!reply) throw err('ai')
  return {
    reply, action:operation || (ACTIONS.has(result.action)?result.action:null),
    provider:useGroq?'Groq':'Gemini'
  }
}

async function speak(request,config,fetcher,reply) {
  const r=await fetcher('https://api.deepgram.com/v1/speak?model='+VOICE+'&encoding=mp3',{
    method:'POST',redirect:'error',signal:abort(request,7000),
    headers:{Authorization:'Token '+config.deepgram,'Content-Type':'application/json'},body:JSON.stringify({text:reply})
  })
  if (!r.ok || !/^audio\/(mpeg|mp3)(;|$)/i.test(r.headers.get('content-type')??'')) throw err('tts')
  const mp3=await bounded(r,450000)
  if (!mp3.length) throw err('tts')
  return mp3.toString('base64')
}

const COMMAND_TEXT={caminar:'Voy a dar unos pasos.',saltar:'Voy a saltar.','mirar-izquierda':'Miro a la izquierda.','mirar-derecha':'Miro a la derecha.',parpadear:'Voy a parpadear.',asentir:'Asiento con la cabeza.',quieta:'Me quedo quieta.'}

export function makeAriaRoom({authorize,settings,fetcher=fetch,now=Date.now}) {
  const limit=new Map()
  async function open(request) {
    const auth=await authorize(request)
    if (!auth.ok) return json({error:auth.status===503?'not_configured':'not_allowed'},auth.status)
    const config=settings()
    if (!config.deepgram||(!config.groq&&!config.gemini)) return json({error:'not_configured'},503)
    return {uid:auth.identity.uid,config}
  }
  return {
    async GET(request) {
      const input=await open(request)
      return input instanceof Response ? input : json({voice:'Deepgram',stt:'Deepgram',provider:input.config.groq?'Groq':'Gemini'})
    },
    async POST(request) {
      const input=await open(request)
      if (input instanceof Response) return input
      const {uid,config}=input
      const type=request.headers.get('content-type')?.split(';')[0]
      if(type!=='application/json'&&type!=='audio/wav')return json({error:'invalid_input'},415)
      const current=now()
      for (const [key,slot] of limit) if (!slot.active&&current-slot.started>=60_000) limit.delete(key)
      const slot=limit.get(uid)??{started:current,count:0,active:false}
      if(slot.active||slot.count>=8)return json({error:'limit'},429)
      slot.active=true
      slot.count++
      limit.set(uid,slot)
      try {
        let transcript
        if(type==='audio/wav'){
          const wav=await bounded(request,MAX_WAV)
          if(!validRoomWav(wav))return json({error:'invalid_audio'},400)
          try {transcript=await transcribe(request,config,fetcher,wav)} catch {return json({error:'stt'},502)}
          if(!transcript)return json({error:'no_speech'},422)
        }else{
          try { transcript=CLEAN(JSON.parse(await bounded(request,2400))?.text,320) } catch(e) {
            return json({error:'invalid_input'},e?.status??400)
          }
          if(!transcript)return json({error:'invalid_input'},400)
        }
        const operation=roomAction(transcript)
        let result
        try {result=await generate(request,config,fetcher,transcript,operation)} catch {
          if(!operation)return json({error:'ai'},502)
          result={reply:COMMAND_TEXT[operation],action:operation,provider:'comando local'}
        }
        let audio=null
        try {audio=await speak(request,config,fetcher,result.reply)} catch {}
        return json({...result,transcript,audio,voice:audio?'Deepgram':null})
      } catch(e) {return json({error:'invalid_input'},e?.status??400)}
      finally {slot.active=false}
    },
  }
}

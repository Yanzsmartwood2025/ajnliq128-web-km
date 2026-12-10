import {DEFAULT_TOURNAMENT_VOICES,tournamentVoice} from '../../../../../public/tunkay/tournament-voices.mjs'

const MAX_SIGNAL_BYTES = 1_500_000
const TYPES = new Set(['audio/mpeg','audio/mp3','audio/x-mp3'])

/**
 * Pinned Deepgram REST TTS: Aura-2 uses Speak v1; Flux uses batch Speak v2.
 * The caller resolves rehearsal/competition cues to fixed Spanish text before this adapter.
 * @param {string} key
 * @param {{voice:string,text:string}} cue
 * @param {typeof fetch} [fetchFn]
 * @param {(voice:string)=>unknown} [allowVoice] 
 */
export function requestDirectDeepgram(key,cue,fetchFn=fetch,allowVoice=tournamentVoice){
  if(!key?.trim()||!allowVoice(cue?.voice)||typeof cue?.text!=='string'||!cue.text.trim()||cue.text.length>500)
    throw new Error('DEEPGRAM_DIRECT_REQUEST_NOT_ALLOWED')
  const flux=cue.voice.startsWith('flux-')
  const params=new URLSearchParams({model:cue.voice,encoding:'mp3'})
  return fetchFn('https://api.deepgram.com/'+(flux?'v2':'v1')+'/speak?'+params,{
    method:'POST',redirect:'error',cache:'no-store',
    headers:{Authorization:'Token '+key.trim(),'Content-Type':'application/json',Accept:'audio/mpeg'},
    body:JSON.stringify({text:cue.text}),
    signal:AbortSignal.timeout(7000),
  })
}

/**
 * One short synthesis against the dedicated key. Reports only sanitized metadata;
 * never returns provider response contents, request credentials or exception text.
 * @param {string|undefined} key
 * @param {typeof fetch} [fetchFn]
 * @param {string} [text]
 * @returns {Promise<{state:'ok'|'missing'|'rejected'|'unavailable',http?:number}>}
 */
export async function checkDeepgramSignal(key,fetchFn=fetch,text='Fuego listo.'){
  if(!key?.trim())return {state:'missing'}
  try {
    const res=await requestDirectDeepgram(key,{voice:DEFAULT_TOURNAMENT_VOICES.maia,text},fetchFn)
    const http=res.status
    if(!res.ok){
      void res.body?.cancel().catch(()=>{})
      return {state:[400,401,402,403,404].includes(http)?'rejected':'unavailable',http}
    }
    const type=res.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
    const bytes=Number(res.headers.get('Content-Length')||0)
    if(!TYPES.has(type)||!res.body||bytes>MAX_SIGNAL_BYTES){
      void res.body?.cancel().catch(()=>{})
      return {state:'unavailable',http}
    }
    const reader=res.body.getReader()
    let size=0
    const prefix=[]
    try{
      while(true){
        const {value,done}=await reader.read()
        if(done)break
        size+=value.byteLength
        if(size>MAX_SIGNAL_BYTES){
          void reader.cancel().catch(()=>{})
          return {state:'unavailable',http}
        }
        for(let i=0;i<value.length&&prefix.length<3;i++)prefix.push(value[i])
      }
    }finally{reader.releaseLock()}
    const mp3=prefix[0]===0x49&&prefix[1]===0x44&&prefix[2]===0x33||prefix[0]===0xff&&(prefix[1]&0xe0)===0xe0
    return {state:size>32&&mp3?'ok':'unavailable',http}
  }catch{return {state:'unavailable'}}
}


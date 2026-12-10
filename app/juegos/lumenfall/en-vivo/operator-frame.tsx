'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/lib/auth-context'

const root = '/api/lumenfall/live'
const privateStudioOrigin = 'https://lumenfall-puerta-uno-revision.pointykangaroo16.chatgpt.site'
const mimeTypes = new Set(['audio/mpeg', 'audio/mp3', 'audio/x-mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/ogg', 'audio/webm', 'audio/aac'])
const maxBytes = 1_500_000
const receiptRE = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const cueRE = /^(?:sample|intro|hello|module|jump|door|hit|defeat|return|outro)$/
const roomCues = new Set(['module', 'jump', 'door', 'hit', 'defeat'])
const moduleRE = /^(?:0[1-9]|1[0-9]|20)$/
const localeRE = /^(?:es|en)$/

type Gate = {
  ok: boolean
  deepgram: boolean
  gemini: boolean
  facebook: boolean
  voiceIds: string[]
}

const closed:Gate = {ok:false, deepgram:false, gemini:false, facebook:false, voiceIds:[]}
const bearer = (token:string) => ({ Authorization:'Bearer '+token, 'Content-Type':'application/json' })

async function boundedAudio(res:Response):Promise<ArrayBuffer|null> {
  const reader=res.body?.getReader()
  if(!reader||Number(res.headers.get('Content-Length')||0)>maxBytes)return null
  let size=0
  const chunks:Uint8Array[]=[]
  try{
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      size+=value.byteLength
      if(size>maxBytes){void reader.cancel().catch(()=>{});return null}
      chunks.push(value)
    }
  }finally{reader.releaseLock()}
  if(!size)return null
  const bytes=new Uint8Array(size)
  let offset=0
  for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength}
  return bytes.buffer
}

export function LumenLiveOperatorFrame({src}:{src?:string}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const {user,loading} = useAuth()
  const [allowed,setAllowed] = useState(false)
  const [checking,setChecking] = useState(true)
  const [voices,setVoices] = useState<string[]>([])
  const [playing,setPlaying] = useState(false)
  const [result,setResult] = useState('')
  const sampleAbort=useRef<AbortController|null>(null)
  const sampleUrl=useRef<string|null>(null)
  const sampleAudio=useRef<HTMLAudioElement>(null)
  useEffect(()=>()=>{
    sampleAbort.current?.abort()
    if(sampleUrl.current)URL.revokeObjectURL(sampleUrl.current)
    sampleUrl.current=null
  },[user])
  async function sample(speaker:'story'|'build', cue:'sample'|'door'='sample'){
    const voice=speaker==='story'?'aura-2-gloria-es':'aura-2-antonia-es'
    if(!user||!allowed||!voices.includes(voice)||sampleAbort.current)return
    const controller=new AbortController()
    sampleAbort.current=controller
    setPlaying(true);setResult('Solicitando audio a Deepgram…')
    const timer=window.setTimeout(()=>controller.abort(),14_000)
    try{
      const token=await user.getIdToken()
      const res=await fetch(root+'/narration',{method:'POST',cache:'no-store',signal:controller.signal,headers:bearer(token),
        body:JSON.stringify({speaker,voice,locale:'es',cue,moduleId:cue==='door'?'02':null})})
      const type=res.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()||''
      if(!res.ok||!mimeTypes.has(type)){
        setResult(res.status===429?'Intenta más tarde: se alcanzó el límite de prueba.':'Deepgram no devolvió audio en este entorno.')
        return
      }
      const bytes=await boundedAudio(res)
      if(!bytes||!sampleAudio.current||controller.signal.aborted)throw new Error('audio')
      if(sampleUrl.current)URL.revokeObjectURL(sampleUrl.current)
      sampleUrl.current=URL.createObjectURL(new Blob([bytes],{type}))
      sampleAudio.current.src=sampleUrl.current
      try{await sampleAudio.current.play();setResult('Audio de Deepgram recibido y reproduciéndose.')}
      catch{setResult('Audio de Deepgram recibido. Pulsa ▶ en el reproductor.')}
    }catch{setResult('No se pudo completar la prueba de audio.')}
    finally{clearTimeout(timer);sampleAbort.current=null;setPlaying(false)}
  }
  useEffect(()=>{
    // Unmount the child whenever the Firebase identity changes; the child
    // never sees, stores or posts an identity token.
    setAllowed(false)
    if(loading||!user){setChecking(loading);return}
    let disposed=false
    let gate=closed
    let verify:AbortController|undefined
    const inFlight=new Set<AbortController>()
    const refresh=async()=>{
      if(disposed||verify)return
      verify=new AbortController()
      const controller=verify
      const timer=window.setTimeout(()=>controller.abort(),5500)
      let next=closed
      try{
        const token=await user.getIdToken()
        if(disposed||controller.signal.aborted)return
        const res=await fetch(root+'/status',{
          method:'POST',cache:'no-store',headers:bearer(token),signal:controller.signal
        })
        if(res.ok){
          const data=await res.json()
          if(data.allowed===true)next={ok:true,deepgram:data.voice===true,gemini:data.gemini===true,
            facebook:data.ads===true,voiceIds:Array.isArray(data.voices)?data.voices.filter((v:unknown)=>typeof v==='string').slice(0,512):[]}
        }
      }catch{}
      finally{
        clearTimeout(timer);verify=undefined
        if(!disposed){
          gate=next
          if(!gate.ok)for(const item of inFlight)item.abort()
          setAllowed(gate.ok);setVoices(gate.ok ? gate.voiceIds : []);setChecking(false)
        }
      }
    }
    const onVisible=()=>{if(!document.hidden)void refresh()}
    async function onMessage(event:MessageEvent){
      const sameOriginFrame=!!frame.current?.contentWindow && event.origin===window.location.origin &&
        event.source===frame.current.contentWindow
      // Only the studio which opened this exact operator tab may request voice.
      // The bearer stays here; the opener receives bounded audio, never a credential.
      const privateVoiceTab=!src && new URLSearchParams(location.search).get('bridge')==='private-studio' &&
        event.origin===privateStudioOrigin && !!window.opener && event.source===window.opener
      if((!sameOriginFrame&&!privateVoiceTab)||event.data?.type!=='LUMENFALL_LIVE_REQUEST'||!event.ports[0])return
      const port=event.ports[0]
      const reply=(value:unknown,transfer:Transferable[]=[])=>{
        try{port.postMessage(value,transfer)}finally{port.close()}
      }
      const {kind,payload}=event.data
      if(kind==='status'){reply(privateVoiceTab?{...gate,facebook:false}:gate);return}
      if(privateVoiceTab&&kind!=='narrate'){reply({ok:false,reason:'voice-only'});return}
      if(!gate.ok||!payload||disposed||inFlight.size>=2){reply({ok:false,reason:'operator-required'});return}
      let url:string,body:Record<string,unknown>
      if(kind==='narrate'){
        const {speaker,voice,locale,cue,moduleId=null}=payload
        if(!gate.deepgram||(speaker!=='story'&&speaker!=='build')||typeof voice!=='string'||
          !gate.voiceIds.includes(voice)||typeof locale!=='string'||!localeRE.test(locale)||!voice.endsWith('-'+locale)||
          typeof cue!=='string'||!cueRE.test(cue)||(roomCues.has(cue)?typeof moduleId!=='string'||!moduleRE.test(moduleId):moduleId!==null)){
          reply({ok:false,reason:'invalid-request'});return
        }
        url=root+'/narration';body={speaker,voice,locale,cue,moduleId}
      }else if(kind==='ad-reserve'&&gate.facebook){
        url='/api/tunkay/torneo/publicidad';body={action:'reserve'}
      }else if(kind==='ad-outcome'&&gate.facebook&&typeof payload.receipt==='string'&&receiptRE.test(payload.receipt)&&
        (payload.outcome==='played'||payload.outcome==='failed')){
        url='/api/tunkay/torneo/publicidad';body={action:'outcome',receipt:payload.receipt,outcome:payload.outcome}
      }else{reply({ok:false,reason:'invalid-request'});return}
      const c=new AbortController()
      inFlight.add(c)
      const timer=window.setTimeout(()=>c.abort(),kind==='ad-reserve'?53_500:kind==='ad-outcome'?4000:12_000)
      try{
        const token=await user!.getIdToken()
        if(!gate.ok||disposed||c.signal.aborted){reply({ok:false,reason:'operator-required'});return}
        const res=await fetch(url,{method:'POST',cache:'no-store',signal:c.signal,headers:bearer(token),body:JSON.stringify(body)})
        if(!res.ok){reply({ok:false,reason:res.status===429?'rate-limit':'unavailable'});return}
        if(kind!=='narrate'){reply(await res.json());return}
        let mime=res.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()||''
        if(!mimeTypes.has(mime)){reply({ok:false,reason:'invalid-audio'});return}
        if(['audio/mp3','audio/x-mp3'].includes(mime))mime='audio/mpeg'
        if(mime==='audio/wave')mime='audio/wav'
        const audio=await boundedAudio(res)
        if(!audio){reply({ok:false,reason:'invalid-audio'});return}
        const source=res.headers.get('X-Lumenfall-Narration-Source')==='gemini'?'gemini':'script'
        let spoken=''
        try{spoken=decodeURIComponent(res.headers.get('X-Lumenfall-Spoken-Text')||'').slice(0,400)}catch{}
        reply({ok:true,audio,mime,source,spoken},[audio])
      }catch{
        reply({ok:false,reason:'unavailable'})
      }finally{
        clearTimeout(timer);inFlight.delete(c)
      }
    }
    window.addEventListener('message',onMessage)
    document.addEventListener('visibilitychange',onVisible)
    const interval=window.setInterval(onVisible,120_000)
    setChecking(true)
    void refresh()
    return ()=>{
      disposed=true;gate=closed
      clearInterval(interval)
      verify?.abort()
      for(const item of inFlight)item.abort()
      window.removeEventListener('message',onMessage)
      document.removeEventListener('visibilitychange',onVisible)
    }
  },[user,loading,src])
  if(loading||checking)return <main className="grid min-h-dvh place-items-center" role="status">Comprobando acceso del operador…</main>
  if(!user||!allowed)return <main className="grid min-h-dvh place-items-center"><div><h1>En vivo de Lumenfall</h1><p>Disponible solo para el operador autorizado.</p><a href="/?login=true">Iniciar sesión</a></div></main>
  if(!src)return <main className="grid min-h-dvh place-items-center px-6"><section className="max-w-lg space-y-4" aria-label="Prueba privada de locutoras"><h1 className="text-2xl font-semibold">Locutoras de Lumenfall</h1><p>Prueba privada de las voces de Deepgram que comparte La Flama Blanca. No inicia una transmisión.</p>
    <div className="flex flex-wrap gap-3">
      <button type="button" className="rounded border px-4 py-2 disabled:opacity-40" disabled={playing||!voices.includes('aura-2-gloria-es')} onClick={()=>void sample('story')}>Escuchar a Luciana</button>
      <button type="button" className="rounded border px-4 py-2 disabled:opacity-40" disabled={playing||!voices.includes('aura-2-antonia-es')} onClick={()=>void sample('build')}>Escuchar a Emilia</button>
      <button type="button" className="rounded border px-4 py-2 disabled:opacity-40" disabled={playing||!voices.includes('aura-2-gloria-es')} onClick={()=>void sample('story','door')}>Probar entrada al Calabozo</button>
    </div>
    <audio ref={sampleAudio} controls preload="none" aria-label="Muestra de Deepgram" />
    <p role="status">{result||(!voices.length?'El proveedor de voz no está configurado en esta vista de prueba.':'Elige una locutora para oír una muestra del juego.')}</p>
    <p className="text-sm opacity-70">Si llegaste desde el ensayo privado, deja esta pestaña abierta y vuelve al juego después de conectar las voces.</p>
  </section></main>
  return <iframe ref={frame} title="Lumenfall: En vivo" src={src} allow="fullscreen; autoplay"
    className="fixed inset-0 h-[100dvh] w-full border-0 bg-black" />
}

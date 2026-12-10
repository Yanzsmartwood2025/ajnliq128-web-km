'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/lib/auth-context'

const root = '/api/lumenfall/live'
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

export function LumenLiveOperatorFrame({src}:{src:string}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const {user,loading} = useAuth()
  const [allowed,setAllowed] = useState(false)
  const [checking,setChecking] = useState(true)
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
          setAllowed(gate.ok);setChecking(false)
        }
      }
    }
    const onVisible=()=>{if(!document.hidden)void refresh()}
    async function onMessage(event:MessageEvent){
      if(!frame.current?.contentWindow||event.origin!==window.location.origin||event.source!==frame.current.contentWindow||
        event.data?.type!=='LUMENFALL_LIVE_REQUEST'||!event.ports[0])return
      const port=event.ports[0]
      const reply=(value:unknown,transfer:Transferable[]=[])=>{
        try{port.postMessage(value,transfer)}finally{port.close()}
      }
      const {kind,payload}=event.data
      if(kind==='status'){reply(gate);return}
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
  },[user,loading])
  if(loading||checking)return <main className="grid min-h-dvh place-items-center" role="status">Comprobando acceso del operador…</main>
  if(!user||!allowed)return <main className="grid min-h-dvh place-items-center"><div><h1>En vivo de Lumenfall</h1><p>Disponible solo para el operador autorizado.</p><a href="/?login=true">Iniciar sesión</a></div></main>
  return <iframe ref={frame} title="Lumenfall: En vivo" src={src} allow="fullscreen; autoplay"
    className="fixed inset-0 h-[100dvh] w-full border-0 bg-black" />
}

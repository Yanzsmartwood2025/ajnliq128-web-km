'use client'

import { useEffect, useRef } from 'react'
import { useAuth } from '@/lib/auth-context'

const cueSet=new Set(['intro','fight','hurt','lead','win','draw','ads','return','next','end'])
const fighterSet=new Set(['aria','joziel','black','nayla','lore'])
const MAX_VOICE_BYTES=1_500_000

export function TunkayTournamentFrame({src}:{src:string}) {
  const frame=useRef<HTMLIFrameElement>(null)
  const {user}=useAuth()
  useEffect(()=>{
    // Firebase credentials stay in the parent. The game iframe receives only
    // one short audio response over a dedicated MessagePort.
    let inFlight=false
    let request:AbortController|undefined
    async function onMessage(event:MessageEvent){
      if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow||
        event.data?.type!=='TUNKAY_TOURNAMENT_VOICE'||!event.ports[0])return
      const port=event.ports[0], input=event.data.facts
      const reply=(message:unknown,transfer:Transferable[]=[])=>{
        port.postMessage(message,transfer)
        port.close()
      }
      if(!user||inFlight||!input||!cueSet.has(input.cue)||
        (input.speaker!=='maia'&&input.speaker!=='noa')){
        reply({ok:false});return
      }
      inFlight=true
      const controller=new AbortController()
      request=controller
      const timer=window.setTimeout(()=>controller.abort(),5200)
      try{
        const idToken=await user.getIdToken()
        const facts:Record<string,string|number>={speaker:input.speaker,cue:input.cue}
        for(const field of ['fighter','opponent'])if(fighterSet.has(input[field]))facts[field]=input[field]
        if(Number.isInteger(input.hp)&&input.hp>=0&&input.hp<=100)facts.hp=input.hp
        const res=await fetch('/api/tunkay/torneo/locucion',{
          method:'POST',signal:controller.signal,cache:'no-store',
          headers:{'Content-Type':'application/json',Authorization:'Bearer '+idToken},
          body:JSON.stringify(facts),
        })
        const mime=res.headers.get('Content-Type')?.split(';')[0]??''
        if(!res.ok||!/^audio\/(mpeg|mp3|wav|ogg|webm|aac|x-wav|wave)$/i.test(mime)||
          Number(res.headers.get('Content-Length')||0)>MAX_VOICE_BYTES){
          reply({ok:false});return
        }
        const audio=await res.arrayBuffer()
        if(!audio.byteLength||audio.byteLength>MAX_VOICE_BYTES){reply({ok:false});return}
        reply({ok:true,mime,audio},[audio])
      }catch{
        reply({ok:false})
      }finally{
        clearTimeout(timer)
        if(request===controller)request=undefined
        inFlight=false
      }
    }
    window.addEventListener('message',onMessage)
    return ()=>{
      window.removeEventListener('message',onMessage)
      request?.abort()
    }
  },[user])
  return <iframe ref={frame} title="Tunkay · La Flama Blanca" src={src}
    className="fixed inset-0 h-[100dvh] w-full border-0 bg-black" allow="fullscreen; autoplay" />
}

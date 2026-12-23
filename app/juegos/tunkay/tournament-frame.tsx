'use client'

import { useEffect, useRef } from 'react'
import { useAuth } from '@/lib/auth-context'
import { tournamentVoice } from '@/public/tunkay/tournament-voices.mjs'

const cueSet=new Set(['intro','fight','hurt','lead','win','draw','ads','return','next','retrato','end','round-win','sample'])
const fighterSet=new Set(['aria','joziel','black','nayla','lore'])
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const MAX_VOICE_BYTES=1_500_000

export function TunkayTournamentFrame({src}:{src:string}) {
  const frame=useRef<HTMLIFrameElement>(null)
  const {user,loading}=useAuth()
  useEffect(()=>{
    // Firebase credentials stay in the parent. The game iframe receives only
    // one short audio response over a dedicated MessagePort.
    let request:AbortController|undefined
    let pendingCue:string|undefined
    let authRequest:AbortController|undefined
    let liveAllowed=false
    let disposed=false
    const element=frame.current
    const notify=(allowed=liveAllowed,signedOut=!loading&&!user)=>{
      element?.contentWindow?.postMessage({type:'TUNKAY_LIVE_ACCESS',allowed,signedOut},window.location.origin)
    }
    const onLoad=()=>notify()
    async function refreshAccess(){
      if(!user||authRequest||disposed)return
      const controller=new AbortController()
      authRequest=controller
      const timer=window.setTimeout(()=>controller.abort(),5200)
      try{
        const token=await user.getIdToken()
        if(disposed||controller.signal.aborted)return
        const response=await fetch('/api/tunkay/torneo/live',{
          method:'POST',cache:'no-store',signal:controller.signal,
          headers:{Authorization:'Bearer '+token},
        })
        liveAllowed=response.ok&&(await response.json()).allowed===true
      }catch{liveAllowed=false}
      finally{
        clearTimeout(timer)
        authRequest=undefined
        if(!disposed){
          if(!liveAllowed)request?.abort()
          notify()
        }
      }
    }
    const onVisible=()=>{if(!document.hidden)void refreshAccess()}
    async function onMessage(event:MessageEvent){
      if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow)return
      if(event.data?.type==='TUNKAY_LIVE_ACCESS_REQUEST'){notify();return}
      if(event.data?.type==='tunkay-tournament-facebook'&&event.ports[0]){
        const port=event.ports[0]
        const reply=(value:unknown)=>{port.postMessage(value);port.close()}
        const {action,receipt,outcome}=event.data
        if(!user||!liveAllowed||!(action==='reserve'||
          (action==='outcome'&&typeof receipt==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(receipt)&&(outcome==='played'||outcome==='failed')))){
          reply({ok:false});return
        }
        try{
          const token=await user.getIdToken()
          if(disposed||!liveAllowed){reply({ok:false});return}
          const res=await fetch('/api/tunkay/torneo/publicidad',{
            method:'POST',cache:'no-store',signal:AbortSignal.timeout(58000),
            headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
            body:JSON.stringify(action==='reserve'?{action}:{action,receipt,outcome}),
          })
          reply(res.ok?await res.json():{ok:false})
        }catch{reply({ok:false})}
        return
      }
      if(event.data?.type!=='TUNKAY_TOURNAMENT_VOICE'||!event.ports[0])return
      const port=event.ports[0], input=event.data.facts
      const reply=(message:unknown,transfer:Transferable[]=[])=>{
        port.postMessage(message,transfer)
        port.close()
      }
      if(!user||!liveAllowed||!input||!cueSet.has(input.cue)||
        (input.speaker!=='maia'&&input.speaker!=='noa')||
        (input.voice!==undefined&&!tournamentVoice(input.voice))){
        reply({ok:false});return
      }
      if(request){
        if(pendingCue!=='sample'||input.cue==='sample'){reply({ok:false});return}
        request.abort()
      }
      const controller=new AbortController()
      request=controller
      pendingCue=input.cue
      const timer=window.setTimeout(()=>controller.abort(),12700)
      try{
        const idToken=await user.getIdToken()
        const facts:Record<string,string|number>={speaker:input.speaker,cue:input.cue}
        if(typeof input.voice==='string')facts.voice=input.voice
        for(const field of ['fighter','opponent'])if(fighterSet.has(input[field]))facts[field]=input[field]
        if(Number.isInteger(input.hp)&&input.hp>=0&&input.hp<=100)facts.hp=input.hp
        if(input.cue!=='sample'&&typeof input.session==='string'&&typeof input.eventId==='string'&&uuid.test(input.session)&&uuid.test(input.eventId)){
          facts.session=input.session;facts.eventId=input.eventId
        }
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
        const source=res.headers.get('X-Tunkay-Narration-Source')==='gemini'?'gemini':'script'
        const reason=res.headers.get('X-Tunkay-Narration-Reason')||''
        const memory=res.headers.get('X-Tunkay-Narration-Memory')||''
        let spoken=''
        try{spoken=decodeURIComponent(res.headers.get('X-Tunkay-Spoken-Text')||'').slice(0,180)}catch{}
        reply({ok:true,mime,audio,source,spoken,reason,memory},[audio])
      }catch{
        reply({ok:false})
      }finally{
        clearTimeout(timer)
        if(request===controller){request=undefined;pendingCue=undefined}
      }
    }
    window.addEventListener('message',onMessage)
    element?.addEventListener('load',onLoad)
    document.addEventListener('visibilitychange',onVisible)
    const timer=window.setInterval(onVisible,120_000)
    notify()
    void refreshAccess()
    return ()=>{
      disposed=true
      window.removeEventListener('message',onMessage)
      element?.removeEventListener('load',onLoad)
      document.removeEventListener('visibilitychange',onVisible)
      window.clearInterval(timer)
      authRequest?.abort()
      request?.abort()
      notify(false,false)
    }
  },[user,loading])
  return <iframe ref={frame} title="Fuego · La Flama Blanca" src={src}
    className="fixed inset-0 h-[100dvh] w-full border-0 bg-black" allow="fullscreen; autoplay" />
}

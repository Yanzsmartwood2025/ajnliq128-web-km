'use client'
import {useEffect,useRef,useState} from 'react'
import {stories} from '@/public/lumenfall-stories.mjs'
import {TOURNAMENT_VOICES,DEFAULT_TOURNAMENT_VOICES} from '@/public/tunkay/tournament-voices.mjs'
import {createConcertAdQueue} from '@/public/tunkay/tournament-facebook.mjs'

type Cue=keyof typeof stories
type Props={frame:React.RefObject<HTMLIFrameElement|null>,origin:string,user:{getIdToken():Promise<string>}}
export function Broadcast({frame,origin,user}:Props){
  const video=useRef<HTMLVideoElement>(null)
  const [minutes,setMinutes]=useState(20)
  const [storyMinutes,setStoryMinutes]=useState(3)
  const [voices,setVoices]=useState<string[]>([DEFAULT_TOURNAMENT_VOICES.maia,DEFAULT_TOURNAMENT_VOICES.noa])
  const config=useRef({minutes,storyMinutes,voices})
  config.current={minutes,storyMinutes,voices}
  const [card,setCard]=useState<string[]>([])
  const [muted,setMuted]=useState(false)
  const [signal,setSignal]=useState('')
  const audition=useRef(()=>{})
  const skip=useRef(()=>{})
  const unmute=useRef(()=>{})
  useEffect(()=>{
    const media=video.current
    if(!media)return
    let elapsed=0,storyElapsed=Infinity,turn=0,busy=false,disposed=false,generation=0
    let timer:ReturnType<typeof setTimeout>,heartbeat:ReturnType<typeof setInterval>
    let audio:HTMLAudioElement|undefined,url=''
    const session=crypto.randomUUID()
    const hold=(value:boolean)=>frame.current?.contentWindow?.postMessage({type:'LUMENFALL_BROADCAST_HOLD',hold:value},origin)
    async function post(path:string,payload:unknown){
      const token=await user.getIdToken()
      return fetch(path,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(58000),
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload)})
    }
    const request=async(payload:unknown)=>(await post('/api/tunkay/torneo/publicidad',payload)).json()
    function finish(){
      generation++;busy=false;clearTimeout(timer);clearInterval(heartbeat);queue.stop()
      audio?.pause();audio=undefined
      if(url)URL.revokeObjectURL(url)
      url='';hold(false)
      if(!disposed)setCard([])
    }
    const queue=createConcertAdQueue({video:media,request,onClip:()=>setCard(['Publicidad de Facebook','']),
      onMuted:(value=false)=>{if(!disposed)setMuted(value)},onComplete:finish,onUnavailable:finish})
    skip.current=finish;unmute.current=()=>queue.unmute()
    audition.current=()=>{if(!busy)void present('puerta',false)}
    async function present(cue:Cue,advert:boolean){
      busy=true;const id=++generation
      hold(true);heartbeat=setInterval(()=>hold(true),5000)
      setCard(advert?['Publicidad de Facebook','Preparando la pausa…']:stories[cue])
      timer=setTimeout(finish,advert?150000:18000)
      try{
        if(advert){
          const result=await request({action:'reserve'})
          if(id!==generation)return
          if(result.ok&&result.clips?.length)queue.start(result.clips)
          else finish()
        }else{
          const index=turn++%2
          const res=await post('/api/lumenfall/locucion',{cue,session,eventId:crypto.randomUUID(),
            speaker:index?'noa':'maia',voice:config.current.voices[index]})
          if(!res.ok){setSignal('Locución sin señal · HTTP '+res.status);throw Error()}
          const blob=await res.blob()
          if(id!==generation)return
          setSignal(res.headers.get('X-Tunkay-Narration-Source')==='gemini'?'Google generó la frase · voz recibida':
            'Voz recibida · guion de respaldo ('+(res.headers.get('X-Tunkay-Narration-Reason')||'sin detalle')+')')
          const spoken=res.headers.get('X-Tunkay-Spoken-Text')
          if(spoken)setCard([stories[cue][0],decodeURIComponent(spoken)])
          url=URL.createObjectURL(blob);audio=new Audio(url);audio.onended=finish
          await audio.play()
        }
      }catch{if(id===generation){clearTimeout(timer);timer=setTimeout(finish,advert?1000:5000)}}
    }
    function tick(event:MessageEvent){
      if(busy||document.hidden||event.source!==frame.current?.contentWindow||event.origin!==origin||
        event.data?.type!=='LUMENFALL_BROADCAST_TICK'||!Object.hasOwn(stories,event.data.cue))return
      elapsed++;storyElapsed++
      if(elapsed>=config.current.minutes*60){elapsed=0;void present(event.data.cue,true)}
      else if(storyElapsed>=config.current.storyMinutes*60){storyElapsed=0;void present(event.data.cue,false)}
    }
    window.addEventListener('message',tick)
    return ()=>{disposed=true;window.removeEventListener('message',tick);finish()}
  },[frame,origin,user])
  return <>
    <details className="absolute right-2 top-2 rounded bg-black/90 p-2"><summary>En vivo</summary>
      <label>Minutos entre anuncios <input className="w-16 bg-zinc-800" type="number" min="1" max="240" value={minutes} onChange={e=>setMinutes(Math.max(1,Math.min(240,Number(e.target.value)||1)))}/></label>
      <label className="block">Minutos entre portadas <input className="w-16 bg-zinc-800" type="number" min="1" max="240" value={storyMinutes} onChange={e=>setStoryMinutes(Math.max(1,Math.min(240,Number(e.target.value)||1)))}/></label>
      {voices.map((voice,i)=><label className="block" key={i}>Locutora {i+1} <select className="bg-zinc-800" value={voice} onChange={e=>setVoices(voices.map((v,j)=>j===i?e.target.value:v))}>{TOURNAMENT_VOICES.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label>)}
      <button className="block" onClick={()=>audition.current()}>Probar locutora y señal de Google</button>
      <output aria-live="polite">{signal}</output>
    </details>
    <section hidden={!card.length} className="absolute inset-0 bg-black text-center">
      <div className="flex h-full flex-col items-center justify-center gap-4 p-5">
        <h2 className="text-3xl">{card[0]}</h2><p>{card[1]}</p>
        <video ref={video} hidden playsInline className="max-h-[70vh] max-w-full"/>
        {muted&&<button onClick={()=>unmute.current()}>Activar sonido</button>}
        <button onClick={()=>skip.current()}>Volver al juego</button>
      </div>
    </section>
  </>
}

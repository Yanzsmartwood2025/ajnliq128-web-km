'use client'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { roomAction } from '@/lib/aria-room-actions.mjs'
import type { Action, SceneController } from './scene'
import s from './sala.module.css'

const API='/api/tunkay/aria-sala'
const labels:Record<Action,string>={caminar:'Caminar',saltar:'Saltar','mirar-izquierda':'Mirar a la izquierda','mirar-derecha':'Mirar a la derecha',asentir:'Asentir',parpadear:'Parpadear',quieta:'Quedarse quieta'}
const errors:Record<string,string>={not_configured:'Los servicios de voz e IA no están configurados en este entorno.',not_allowed:'La IA y el micrófono requieren la cuenta operadora de Fuego.',invalid_audio:'No pude leer ese audio. Intenta grabar otra vez.',no_speech:'No escuché palabras. Acércate al micrófono y vuelve a intentar.',stt:'No se pudo reconocer el audio.',ai:'No respondió el proveedor de IA.',limit:'Espera un momento antes de intentarlo otra vez.'}
type NextTurn={reply:string; transcript:string; action:Action|null;provider:string;voice:string|null;audio:string|null;error?:string}
type Capture={stream:MediaStream; node:AudioWorkletNode; source:MediaStreamAudioSourceNode; gain:GainNode; timer?:number}
type Playback={source:AudioBufferSourceNode; analyser:AnalyserNode; frame:number}

function makeWav(samples:Float32Array,rate:number){
  const frames=Math.min(128000,Math.floor(samples.length*16000/rate))
  const bytes=new ArrayBuffer(44+frames*2)
  const dv=new DataView(bytes)
  for(const [i,label] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']] as const)
    for(let k=0;k<label.length;k++)dv.setUint8(i+k,label.charCodeAt(k))
  dv.setUint32(4,36+frames*2,true);dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true)
  dv.setUint32(24,16000,true);dv.setUint32(28,32000,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true)
  dv.setUint32(40,frames*2,true)
  const ratio=rate/16000
  for(let f=0;f<frames;f++){
    const first=Math.floor(f*ratio),end=Math.min(samples.length,Math.max(first+1,Math.floor((f+1)*ratio)))
    let sum=0;for(let i=first;i<end;i++)sum+=samples[i]
    const v=Math.max(-1,Math.min(1,sum/(end-first)))
    dv.setInt16(44+f*2,Math.round(v*(v<0?32768:32767)),true)
  }
  return bytes
}

export function SalaAria(){
  const {user,loading}=useAuth()
  const [connect,setConnect]=useState<'checking'|'ready'|'denied'|'unavailable'>('checking')
  const [model,setModel]=useState<'loading'|'ready'|'error'>('loading')
  const [provider,setProvider]=useState('')
  const [phase,setPhase]=useState<'idle'|'permission'|'recording'|'sending'|'speaking'>('idle')
  const [text,setText]=useState('')
  const [transcript,setTranscript]=useState('')
  const [reply,setReply]=useState('')
  const [error,setError]=useState('')
  const [motion,setMotion]=useState('')
  const [voice,setVoice]=useState('')
  const [canReplay,setCanReplay]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null)
  const scene=useRef<SceneController|null>(null)
  const context=useRef<AudioContext|null>(null)
  const worklet=useRef(false)
  const capture=useRef<Capture|null>(null)
  const playback=useRef<Playback|null>(null)
  const replay=useRef<string|null>(null)
  const pending=useRef<AbortController|null>(null)
  const alive=useRef(true)
  const warm=()=>{
    if(!context.current||context.current.state==='closed'){context.current=new AudioContext();worklet.current=false}
    void context.current.resume().catch(()=>{})
    return context.current
  }
  function releaseMic(){
    const m=capture.current
    if(!m)return
    capture.current=null
    window.clearTimeout(m.timer)
    m.node.port.onmessage=null
    m.node.disconnect();m.source.disconnect();m.gain.disconnect()
    m.stream.getTracks().forEach(t=>t.stop())
  }
  function stopSound(){
    const media=playback.current
    if(media){playback.current=null;media.source.onended=null;try{media.source.stop()}catch{};media.source.disconnect();media.analyser.disconnect();cancelAnimationFrame(media.frame)}
    scene.current?.face(0,0)
  }
  useEffect(()=>{
    alive.current=true
    let gone=false
    import('./scene').then(({createRoom})=>{
      if(gone||!canvas.current)return
      try{scene.current=createRoom(canvas.current,setModel)}catch{setModel('error')}
    }).catch(()=>{if(!gone)setModel('error')})
    const onHidden=()=>{if(document.hidden&&capture.current){releaseMic();setPhase('idle');setError('Se detuvo el micrófono al salir de la sala.')}}
    document.addEventListener('visibilitychange',onHidden)
    return ()=>{document.removeEventListener('visibilitychange',onHidden);alive.current=false;gone=true;pending.current?.abort();releaseMic();stopSound();void context.current?.close().catch(()=>{});scene.current?.dispose();scene.current=null}
  },[])
  useEffect(()=>{
    if(loading)return
    if(!user){setConnect('denied');return}
    setConnect('checking')
    const controller=new AbortController()
    const timer=window.setTimeout(()=>controller.abort('timeout'),9000)
    async function check(){
      try{
        const token=await user!.getIdToken()
        const r=await fetch(API,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal})
        if(r.ok){setConnect('ready');const data=await r.json();setProvider(data.provider)}
        else setConnect(r.status===401||r.status===403?'denied':'unavailable')
      }catch{if(controller.signal.reason==='timeout'||!controller.signal.aborted)setConnect('unavailable')}
      finally{clearTimeout(timer)}
    }
    void check()
    return ()=>{clearTimeout(timer);controller.abort()}
  },[user,loading])
  function act(action:Action){
    if(scene.current?.act(action)){
      setMotion(labels[action])
      return true
    }
    if(model!=='ready')setError(model==='error'?'No se pudo cargar el modelo 3D.':'Espera a que cargue el modelo 3D.')
    return false
  }
  async function play(base64:string){
    try{
      const ctx=warm()
      const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
      const data=await ctx.decodeAudioData(bytes.buffer)
      if(ctx.state!=='running')throw new Error('audio suspended')
      if(!alive.current)return
      stopSound()
      const source=ctx.createBufferSource(),analyser=ctx.createAnalyser()
      source.buffer=data;analyser.fftSize=512
      source.connect(analyser).connect(ctx.destination)
      const buffer=new Float32Array(analyser.fftSize)
      const frequency=new Uint8Array(analyser.frequencyBinCount)
      const p:Playback={source,analyser,frame:0}
      playback.current=p
      let mouth=0
      const frame=()=>{
        if(playback.current!==p)return
        analyser.getFloatTimeDomainData(buffer)
        analyser.getByteFrequencyData(frequency)
        const rms=Math.sqrt(buffer.reduce((sum,x)=>sum+x*x,0)/buffer.length)
        const target=Math.min(1,Math.max(0,(rms-.014)*9.5))
        mouth+=(target-mouth)*(target>mouth?.38:.2)
        const band=(from:number,to:number)=>{const f=Math.ceil(from*analyser.fftSize/ctx.sampleRate),l=Math.floor(to*analyser.fftSize/ctx.sampleRate);let amp=0;for(let i=f;i<=l;i++)amp+=frequency[i];return amp/Math.max(1,l-f+1)}
        const low=band(230,850),high=band(1200,2700)
        scene.current?.face(mouth,mouth*Math.max(0,Math.min(.45,(low-high*.92)/100)))
        p.frame=requestAnimationFrame(frame)
      }
      source.onended=()=>{if(playback.current===p){stopSound();setPhase('idle')}}
      source.start()
      setPhase('speaking')
      frame()
    }catch{setError('Pulsa «Repetir voz» para habilitar el sonido.');setPhase('idle')}
  }
  async function send(value:string|ArrayBuffer){
    if(!user||connect!=='ready'||pending.current)return
    setError('');setMotion('');setReply('');setVoice('');replay.current=null;setCanReplay(false)
    stopSound();setPhase('sending')
    const controller=new AbortController()
    pending.current=controller
    const timer=window.setTimeout(()=>controller.abort(),27_000)
    try{
      const token=await user.getIdToken()
      const r=await fetch(API,{method:'POST',signal:controller.signal,cache:'no-store',headers:{
        Authorization:'Bearer '+token,'Content-Type':typeof value==='string'?'application/json':'audio/wav',
      },body:typeof value==='string'?JSON.stringify({text:value}):value})
      const out:NextTurn=await r.json()
      if(!alive.current)return
      if(!r.ok){setError(errors[out.error||'']||'No se pudo completar el turno.');return}
      setTranscript(out.transcript)
      setReply(out.reply)
      setVoice(out.voice?out.provider+' · '+out.voice:out.provider)
      if(out.action&&Object.hasOwn(labels,out.action))act(out.action)
      if(out.audio){replay.current=out.audio;setCanReplay(true);await play(out.audio)}
      else setError('La voz no estuvo disponible; la respuesta quedó en texto.')
    }catch{if(alive.current)setError('No se pudo completar el turno. Vuelve a intentar.')}
    finally{
      clearTimeout(timer);if(pending.current===controller)pending.current=null
      if(alive.current)setPhase(prev=>prev==='speaking'?'speaking':'idle')
    }
  }
  async function begin(){
    if(phase!=='idle'||connect!=='ready')return
    setError('')
    if(!navigator.mediaDevices?.getUserMedia){setError('El micrófono no está disponible en este navegador. Puedes escribir.');return}
    setPhase('permission')
    let stream:MediaStream|undefined
    try{
      const ctx=warm()
      stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false})
      if(!alive.current||document.hidden){stream.getTracks().forEach(t=>t.stop());if(alive.current)setPhase('idle');return}
      if(!worklet.current){await ctx.audioWorklet.addModule('/aria-sala/microfono.js');worklet.current=true}
      const hardware=stream
      const node=new AudioWorkletNode(ctx,'aria-mic',{numberOfInputs:1,numberOfOutputs:1})
      const source=ctx.createMediaStreamSource(hardware), gain=ctx.createGain()
      gain.gain.value=0
      await ctx.resume()
      if(!alive.current||document.hidden){stream.getTracks().forEach(t=>t.stop());if(alive.current)setPhase('idle');return}
      const c:Capture={stream:hardware,node,source,gain}
      capture.current=c
      c.timer=window.setTimeout(()=>{if(capture.current===c){releaseMic();setPhase('idle');setError('La grabación no respondió. Intenta otra vez.')}},9200)
      node.port.onmessage=({data}:{data:{data:Float32Array;rate:number}})=>{
        if(capture.current!==c)return
        releaseMic()
        const record=makeWav(data.data,data.rate)
        if(record.byteLength<3244){setError('La grabación quedó muy corta.');setPhase('idle');return}
        void send(record)
      }
      source.connect(node).connect(gain).connect(ctx.destination);setPhase('recording')
    }catch(e){
      releaseMic();stream?.getTracks().forEach(t=>t.stop())
      if(!alive.current)return
      setPhase('idle')
      setError((e as DOMException)?.name==='NotAllowedError'?'No diste permiso al micrófono. Puedes permitirlo en el navegador o escribir.':'No pude abrir el micrófono. Puedes escribir.')
    }
  }
  const busy=phase!=='idle'
  return <main className={s.main}>
    <header className={s.header}>
      <a href="/juegos/tunkay" className={s.back}>← Volver a Fuego</a>
      <span className={s.tag}>AJNLIQ128 · DEMO 3D</span>
      <h1>Sala de Aria</h1>
      <p>Dile en español que camine, salte o mire hacia un lado. También puedes conversar con ella.</p>
    </header>
    <div className={s.layout}>
      <section className={s.visual} aria-label="Habitación de Aria en tres dimensiones">
        <canvas ref={canvas} className={s.canvas} aria-label="Aria Plateada en su habitación 3D" />
        {model!=='ready'&&<p className={s.overlay} role="status">{model==='error'?'No se pudo mostrar a Aria en 3D. Tu navegador necesita WebGL y acceso al modelo.':'Cargando a Aria…'}</p>}
        <span className={s.modelTag}>ARIA PLATEADA</span>
        <span className={s.motion} role="status">{motion}</span>
      </section>
      <section className={s.controls} aria-label="Controles y conversación">
        <h2>Habla con Aria</h2>
        {connect==='ready'?<p className={s.status}>{provider} para la conversación · Deepgram para voz y micrófono.</p>:<p className={s.status}>{connect==='checking'?'Verificando acceso…':connect==='unavailable'?errors.not_configured:errors.not_allowed}{connect==='denied'&&!user&&<> <a href="/?login=true&skipIntro=1&next=%2Fjuegos%2Ftunkay%2Faria-sala">Iniciar sesión</a></>}</p>}
        <button type="button" className={s.mic} disabled={connect!=='ready'||(busy&&phase!=='recording')} onClick={phase==='recording'?()=>capture.current?.node.port.postMessage('stop'):()=>void begin()} aria-pressed={phase==='recording'}>
          {phase==='recording'?'■ Terminar y enviar':phase==='permission'?'Abriendo el micrófono…':phase==='sending'?'Procesando…':'🎙 Grabar en español'}
        </button>
        <p className={s.help}>El micrófono solo graba cuando lo activas, hasta 8 segundos. El audio se envía a Deepgram y el texto al proveedor de IA indicado. La sala no guarda una copia.</p>
        <form onSubmit={e=>{
          e.preventDefault();const value=text.trim();if(!value||busy)return
          setText('');setError('')
          if(connect==='ready'){try{warm()}catch{};void send(value)}else{
            const cmd=roomAction(value) as Action|null
            if(cmd){setTranscript(value);setReply('');act(cmd)}
            else setError('Sin conexión a la IA. Escribe una orden corta, como «camina» o «salta».')
          }
        }} className={s.form}>
          <label htmlFor="aria-command">O escribe una orden</label>
          <div><input id="aria-command" maxLength={320} placeholder="Aria, salta" value={text} onChange={e=>setText(e.target.value)}/><button disabled={busy||!text.trim()} type="submit">Enviar</button></div>
        </form>
        <div className={s.actions} aria-label="Movimientos de Aria">
          {(['caminar','saltar','parpadear','mirar-izquierda','mirar-derecha','quieta'] as const).map(a=><button key={a} type="button" disabled={model!=='ready'} onClick={()=>{setError('');act(a)}}>{labels[a]}</button>)}
        </div>
        {(transcript||reply||error||busy)&&<div className={s.dialog} aria-live="polite" aria-atomic="true">
          {transcript&&<p><strong>Tú:</strong> {transcript}</p>}
          {reply&&<p><strong>Aria:</strong> {reply} {voice&&<small>({voice})</small>}</p>}
          {error&&<p className={s.error}>{error}</p>}
          {phase==='sending'&&<p>Procesando tu mensaje…</p>}
        </div>}
        {canReplay&&<button type="button" className={s.replay} disabled={busy} onClick={()=>{setError('');if(replay.current)void play(replay.current)}}>Repetir voz</button>}
        {phase==='speaking'&&<button type="button" className={s.replay} onClick={()=>{stopSound();setPhase('idle')}}>Silenciar</button>}
      </section>
    </div>
  </main>
}

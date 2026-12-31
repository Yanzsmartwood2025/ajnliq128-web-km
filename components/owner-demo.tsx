'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { auth } from '@/lib/firebase'
import { useI18n } from './i18n-provider'
import { useAmbientNavigation } from './ambient-sound'
import styles from './owner-demo.module.css'
import { isolateDemoDocument } from '@/lib/owner-demo/document.mjs'
import { MODEL_HEADER, NAYLA_MODEL } from '@/lib/owner-demo/model-spec.mjs'
import { createModelChannel, fetchNaylaModel, freshModelNonce } from '@/lib/owner-demo/client-model.mjs'

export type DemoArtist = 'aria' | 'nayla'
const photo: Record<DemoArtist,string> = {
  aria: '/assets/characters/aria/carousel/09-silver-cyber-grid-standing.jpg',
  nayla: '/assets/characters/nayla/gallery/beyond-the-silence/flowers-after-rain.webp',
}
export const demoPhoto = (artist: DemoArtist) => photo[artist]

/** A server-confirmed capability, never a client email-based authorization. */
export function useOwnerDemoAccess(enabled=true) {
  const { user, loading } = useAuth()
  const [granted, setGranted] = useState<{user:typeof user;allowed:boolean}|null>(null)
  useEffect(() => {
    if(!enabled||!user||loading){setGranted(null);return}
    const controller=new AbortController()
    const current=user
    setGranted(null)
    void (async()=>{
      try {
        const token=await current.getIdToken()
        if(controller.signal.aborted)return
        const response=await fetch('/api/owner-demo',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',signal:controller.signal,redirect:'error'})
        if(!controller.signal.aborted)setGranted({user:current,allowed:response.ok&&(await response.json()).available===true})
      }catch{if(!controller.signal.aborted)setGranted(null)}
    })()
    return ()=>controller.abort()
  },[enabled,user,loading])
  return enabled&&!loading&&!!user&&granted?.user===user&&granted.allowed
}

export function AriaDemoCard({index,onActivate}:{index:number;onActivate?:(el:HTMLElement)=>void}) {
  const {t}=useI18n()
  const suspend=useAmbientNavigation()
  return <Link href="/aria/demo" prefetch={false} data-index={index} data-program-slug="owner-demo"
    className="program-card program-card-button" aria-label={t('openProgram',{name:t('demoTitle')})}
    onClick={event=>{suspend();onActivate?.(event.currentTarget)}}>
    <span className="program-card-photo" aria-hidden="true"><img src={demoPhoto('aria')} alt="" loading="lazy" decoding="async" /></span>
    <span className={styles.cardLabel}>{t('demoTitle')}</span>
  </Link>
}

type Result={user:NonNullable<ReturnType<typeof useAuth>['user']>;artist:DemoArtist;html?:string;modelNonce?:string;status:'loading'|'ready'|'denied'|'error'}
function OwnerDemoFrame({result,title,onError}:{result:Result;title:string;onError:()=>void}) {
  const frame=useRef<HTMLIFrameElement>(null)
  const channel=useRef<ReturnType<typeof createModelChannel>|null>(null)
  const once=useRef({requested:false,delivered:false})
  const errorCallback=useRef(onError);errorCallback.current=onError
  useEffect(()=>{
    if(!result.modelNonce)return
    const current=result.user
    const isCurrent=()=>auth?.currentUser===current
    const connection=createModelChannel({nonce:result.modelNonce,getWindow:()=>frame.current?.contentWindow??null,
      isCurrent,state:once.current,onError:()=>errorCallback.current(),
      load:(signal:AbortSignal)=>fetchNaylaModel({getToken:()=>current.getIdToken(),signal,isCurrent})})
    channel.current=connection
    const listener=(event:MessageEvent)=>{void connection.receive(event)}
    window.addEventListener('message',listener)
    return ()=>{window.removeEventListener('message',listener);connection.dispose();channel.current=null}
  },[result.user,result.modelNonce])
  return <iframe ref={frame} title={title} className={styles.frame} srcDoc={result.html}
    onLoad={()=>{if(once.current.requested)channel.current?.dispose()}}
    sandbox="allow-scripts" allow="fullscreen" allowFullScreen referrerPolicy="no-referrer" />
}
export function OwnerDemoPlayer({artist}:{artist:DemoArtist}) {
  const {t}=useI18n()
  const {user,loading}=useAuth()
  const [result,setResult]=useState<Result|null>(null)
  const [retry,setRetry]=useState(0)
  useEffect(()=>{
    setResult(null)
    if(!user||loading)return
    const current=user;const controller=new AbortController()
    setResult({user:current,artist,status:'loading'})
    void(async()=>{
      try{
        const token=await current.getIdToken()
        if(controller.signal.aborted)return
        const response=await fetch('/api/owner-demo/'+artist,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',signal:controller.signal,redirect:'error'})
        if(!response.ok){
          if(!controller.signal.aborted)setResult({user:current,artist,status:[401,403].includes(response.status)?'denied':'error'})
          return
        }
        if(!response.headers.get('content-type')?.startsWith('text/plain'))throw Error('Unexpected response')
        const raw=await response.text()
        const modelHeader=response.headers.get(MODEL_HEADER)
        if(modelHeader!==null&&(artist!=='nayla'||modelHeader!==NAYLA_MODEL.id))throw Error('Unexpected model')
        const modelNonce=modelHeader===NAYLA_MODEL.id?freshModelNonce():undefined
        const html=isolateDemoDocument(raw,modelNonce)
        if(!controller.signal.aborted)setResult({user:current,artist,html,modelNonce,status:'ready'})
      }catch{if(!controller.signal.aborted)setResult({user:current,artist,status:'error'})}
    })()
    return ()=>controller.abort()
  },[user,loading,artist,retry])
  const current=result?.user===user&&result?.artist===artist?result:null
  return <main className={styles.page}>
    <header className={styles.header}>
      <Link href={'/'+artist} prefetch={false} className={styles.action}>{t('back')}</Link>
      <h1>{t('demoTitle')}</h1>
      <span>{t('demoPrivate')}</span>
    </header>
    {loading||!!user&&(!current||current.status==='loading')?<p className={styles.status} role="status">{t('loading')}</p>:
    !user||current?.status==='denied'?<p className={styles.status} role="status">{t('demoSignIn')}</p>:
    current?.status==='ready'&&current.html?
      <OwnerDemoFrame key={current.modelNonce??artist+'-'+retry} result={current} title={t('demoTitle')+' · '+(artist==='aria'?'Aria':'Nayla')}
        onError={()=>setResult({user:current.user,artist,status:'error'})} />:
      <div className={styles.status} role="status"><p>{t('demoUnavailable')}</p><button className={styles.action} type="button" onClick={()=>setRetry(value=>value+1)}>{t('retry')}</button></div>}
  </main>
}

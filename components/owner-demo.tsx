'use client'
import {ARIA_COMBAT_MEDIA,COMBAT_MEDIA_HEADER} from '@/lib/owner-demo/combat-media-spec.mjs'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { auth } from '@/lib/firebase'
import { fetchOwnerDemo } from '@/lib/owner-demo/client-authorized-fetch.mjs'
import { useI18n } from './i18n-provider'
import { useAmbientNavigation } from './ambient-sound'
import styles from './owner-demo.module.css'
import { createGameSaveChannel,freshGameSaveNonce } from '@/lib/owner-demo/client-game-save.mjs'
import { isolateDemoDocument } from '@/lib/owner-demo/document.mjs'
import { AriaPrologue } from './aria-prologue'
import { ARIA_PROLOGUE, PROLOGUE_HEADER } from '@/lib/owner-demo/prologue-spec.mjs'
import { ARIA_CINEMATIC, CINEMATIC_HEADER } from '@/lib/owner-demo/cinematic-spec.mjs'
import { createCinematicChannel, fetchCinematicPack, freshCinematicNonce } from '@/lib/owner-demo/client-cinematic.mjs'
import { MODEL_HEADER, NAYLA_MODEL } from '@/lib/owner-demo/model-spec.mjs'
import { OUTFIT_ID } from '@/lib/owner-demo/outfit-spec.mjs'
import { createOutfitChannel,fetchNaylaOutfit,createModelChannel, createFrameLoadGuard, fetchNaylaModel, freshModelNonce, modelDeadline, abortableModelStep } from '@/lib/owner-demo/client-model.mjs'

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
        const response=await fetchOwnerDemo('/api/owner-demo',{getToken:(force:boolean)=>current.getIdToken(force),isCurrent:()=>auth?.currentUser===current,signal:controller.signal})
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

type Result={user:NonNullable<ReturnType<typeof useAuth>['user']>;artist:DemoArtist;html?:string;modelNonce?:string;cinematicNonce?:string;combatNonce?:string;saveNonce?:string;outfits?:boolean;prologue?:boolean;status:'loading'|'ready'|'denied'|'error'}
function OwnerDemoFrame({result,title,onError,onRetry,retryLabel,loadingLabel,transferLabel,waitingLabel}:{result:Result;title:string;onError:()=>void;onRetry:()=>boolean|void;retryLabel:string;loadingLabel:string;transferLabel:string;waitingLabel:string}) {
  const frame=useRef<HTMLIFrameElement>(null)
  const channel=useRef<ReturnType<typeof createModelChannel>|null>(null)
  const once=useRef({requested:false,delivered:false})
  const outfitOnce=useRef({requested:0,delivered:0})
  const retryCallback=useRef(onRetry);retryCallback.current=onRetry
  const errorCallback=useRef(onError);errorCallback.current=onError
  const [listenerReady,setListenerReady]=useState(!result.modelNonce&&!result.cinematicNonce)
  const [saveReady,setSaveReady]=useState(!result.saveNonce)
  const [progress,setProgress]=useState<{loaded:number;total:number;stage:string}>({loaded:0,total:NAYLA_MODEL.bytes,stage:'waiting'})
  const guard=useRef(createFrameLoadGuard(()=>channel.current?.dispose()))
  useEffect(()=>{
    if(!result.modelNonce)return
    const current=result.user
    const isCurrent=()=>auth?.currentUser===current
    const common={nonce:result.modelNonce,getWindow:()=>frame.current?.contentWindow??null,isCurrent}
    const connection=result.outfits
      ?createOutfitChannel({...common,state:outfitOnce.current,onRetry:()=>retryCallback.current()!==false,
        load:(phase:number,signal:AbortSignal,onProgress:(p:{loaded:number;total:number;stage:string})=>void)=>fetchNaylaOutfit({phase,getToken:()=>current.getIdToken(),signal,isCurrent,onProgress})})
      :createModelChannel({...common,state:once.current,onError:()=>errorCallback.current(),
        onDelivered:()=>setProgress({loaded:NAYLA_MODEL.bytes,total:NAYLA_MODEL.bytes,stage:'delivered'}),
        load:(signal:AbortSignal)=>fetchNaylaModel({getToken:()=>current.getIdToken(),signal,isCurrent,onProgress:setProgress})})
    channel.current=connection
    const listener=(event:MessageEvent)=>{void connection.receive(event)}
    window.addEventListener('message',listener)
    // Mount srcdoc only after listener installed. No lost initial child request.
    setListenerReady(true)
    return ()=>{window.removeEventListener('message',listener);connection.dispose();channel.current=null}
  },[result.user,result.modelNonce,result.outfits])
  useEffect(()=>{
    if(!result.cinematicNonce)return
    const current=result.user,isCurrent=()=>auth?.currentUser===current
    const connection=createCinematicChannel({nonce:result.cinematicNonce,getWindow:()=>frame.current?.contentWindow??null,isCurrent,
      load:(signal:AbortSignal)=>fetchCinematicPack({getToken:()=>current.getIdToken(),signal,isCurrent})})
    const combat=result.combatNonce?createCinematicChannel({nonce:result.combatNonce,getWindow:()=>frame.current?.contentWindow??null,isCurrent,spec:ARIA_COMBAT_MEDIA,requestType:'AJN_ARIA_COMBAT_MEDIA_REQUEST_V1',dataType:'AJN_ARIA_COMBAT_MEDIA_DATA_V1',load:(signal:AbortSignal)=>fetchCinematicPack({getToken:()=>current.getIdToken(),signal,isCurrent,spec:ARIA_COMBAT_MEDIA})}):null
    const listener=(event:MessageEvent)=>{void connection.receive(event);void combat?.receive(event)}
    window.addEventListener('message',listener)
    connection.prefetch();combat?.prefetch()
    setListenerReady(true)
    return ()=>{window.removeEventListener('message',listener);connection.dispose();combat?.dispose()}
  },[result.user,result.cinematicNonce,result.combatNonce])
  useEffect(()=>{
    if(!result.saveNonce)return
    const current=result.user
    const saveChannel=createGameSaveChannel({game:result.artist,nonce:result.saveNonce,
      getWindow:()=>frame.current?.contentWindow??null,isCurrent:()=>auth?.currentUser===current,
      getToken:()=>current.getIdToken()})
    const listener=(event:MessageEvent)=>{void saveChannel.receive(event)}
    window.addEventListener('message',listener)
    setSaveReady(true)
    return ()=>{window.removeEventListener('message',listener);saveChannel.dispose()}
  },[result.user,result.artist,result.saveNonce])
  const percent=Math.min(100,Math.floor(progress.loaded*100/progress.total))
  return <>{result.modelNonce&&!result.outfits&&<div className={styles.header} role="status" aria-live="polite">
    <span>{progress.stage==='waiting'?waitingLabel:progress.stage==='delivered'?transferLabel:loadingLabel+' · '+percent+'%'}</span>
    <button className={styles.action} type="button" onClick={onRetry}>{retryLabel}</button>
  </div>}
  {listenerReady&&saveReady&&<iframe ref={frame} title={title} className={styles.frame} srcDoc={result.html}
    onLoad={()=>{guard.current()}}
    sandbox="allow-scripts" allow="fullscreen" allowFullScreen referrerPolicy="no-referrer" />}</>
}
export function OwnerDemoPlayer({artist}:{artist:DemoArtist}) {
  const {t,locale}=useI18n()
  const {user,loading}=useAuth()
  const [result,setResult]=useState<Result|null>(null)
  const [retry,setRetry]=useState(0)
  const [prologueDone,setPrologueDone]=useState<typeof user|null>(null)
  useEffect(()=>{setPrologueDone(null)},[user,artist])
  const retryLimit=useRef({user,artist,count:0,stamp:0})
  const manualRetry=()=>{const r=retryLimit.current,now=Date.now();if(r.user!==user||r.artist!==artist)retryLimit.current={user,artist,count:0,stamp:0};const v=retryLimit.current;if(v.count>=2||now-v.stamp<3000)return false;v.count++;v.stamp=now;setRetry(value=>value+1);return true}
  useEffect(()=>{
    setResult(null)
    if(!user||loading)return
    const current=user;const controller=new AbortController();const deadline=artist==='nayla'?modelDeadline(controller.signal,60_000):{signal:controller.signal,dispose:()=>{}}
    setResult({user:current,artist,status:'loading'})
    void(async()=>{
      try{
        const response=await fetchOwnerDemo('/api/owner-demo/'+artist,{getToken:(force:boolean)=>abortableModelStep(current.getIdToken(force),deadline.signal),isCurrent:()=>auth?.currentUser===current,signal:deadline.signal})
        if(!response.ok){
          if(!controller.signal.aborted)setResult({user:current,artist,status:[401,403].includes(response.status)?'denied':'error'})
          return
        }
        if(!response.headers.get('content-type')?.startsWith('text/plain'))throw Error('Unexpected response')
        const raw=await abortableModelStep(response.text(),deadline.signal)
        const modelHeader=response.headers.get(MODEL_HEADER)
        if(modelHeader!==null&&(artist!=='nayla'||![NAYLA_MODEL.id,OUTFIT_ID].includes(modelHeader)))throw Error('Unexpected model')
        const outfits=modelHeader===OUTFIT_ID
        const modelNonce=(outfits||modelHeader===NAYLA_MODEL.id)?freshModelNonce():undefined
        const cinematicHeader=response.headers.get(CINEMATIC_HEADER)
        if(cinematicHeader!==null&&(artist!=='aria'||cinematicHeader!==ARIA_CINEMATIC.id))throw Error('Unexpected cinematic')
        const cinematicNonce=cinematicHeader===ARIA_CINEMATIC.id?freshCinematicNonce():undefined
        const combatHeader=response.headers.get(COMBAT_MEDIA_HEADER)
        if(combatHeader!==null&&(!cinematicNonce||combatHeader!==ARIA_COMBAT_MEDIA.id))throw Error('Unexpected combat media')
        const combatNonce=combatHeader===ARIA_COMBAT_MEDIA.id?freshCinematicNonce():undefined
        const prologue=artist==='aria'&&response.headers.get(PROLOGUE_HEADER)===ARIA_PROLOGUE.id
        // This header may be enabled ONLY for a pinned, reviewed shell with the child adapter.
        const saveHeader=response.headers.get('X-AJN-Game-Save')
        if(saveHeader!==null&&saveHeader!=='v1')throw Error('Unexpected save protocol')
        const saveNonce=saveHeader==='v1'?freshGameSaveNonce():undefined
        const html=isolateDemoDocument(raw,modelNonce,outfits?window.location.origin:undefined,cinematicNonce,saveNonce,combatNonce)
        if(!controller.signal.aborted)setResult({user:current,artist,html,modelNonce,cinematicNonce,saveNonce,combatNonce,outfits,prologue,status:'ready'})
      }catch{if(!controller.signal.aborted)setResult({user:current,artist,status:'error'})}finally{deadline.dispose()}
    })()
    return ()=>{controller.abort();deadline.dispose()}
  },[user,loading,artist,retry])
  const current=result?.user===user&&result?.artist===artist?result:null
  return <main className={styles.page}>
    <header className={styles.header}>
      <Link href={'/'+artist} prefetch={false} className={styles.action}>{t('back')}</Link>
      <h1>{t('demoTitle')}</h1>
      <span>{t('demoPrivate')}</span>
    </header>
    {loading||!!user&&(!current||current.status==='loading')?<p className={styles.status} role="status">{t('loading')}</p>:
    !user||current?.status==='denied'?<div className={styles.status} role="status"><p>{t('demoSignIn')}</p>{user?<button className={styles.action} type="button" onClick={()=>setRetry(value=>value+1)}>{t('retry')}</button>:<Link href="/?login=true&amp;skipIntro=1" className={styles.action}>{t('signIn')}</Link>}</div>:
    current?.status==='ready'&&current.html?
      current.artist==='aria'&&current.prologue&&prologueDone!==current.user?
        <AriaPrologue key={current.user.uid} locale={locale} getToken={(force:boolean)=>current.user.getIdToken(force)}
          isCurrent={()=>auth?.currentUser===current.user} onContinue={()=>setPrologueDone(current.user)} />:
      <OwnerDemoFrame key={current.saveNonce??current.cinematicNonce??current.modelNonce??artist+'-'+retry} result={current} title={t('demoTitle')+' · '+(artist==='aria'?'Aria':'Nayla')}
        retryLabel={t('retry')} loadingLabel={t('loading')} waitingLabel={locale==='es'?'3D · esperando inicio':'3D · waiting to start'} transferLabel={locale==='es'?'Modelo enviado · si no aparece, reintenta':'Model sent · retry if it does not appear'} onRetry={current.outfits?manualRetry:()=>setRetry(value=>value+1)}
        onError={()=>setResult({user:current.user,artist,status:'error'})} />:
      <div className={styles.status} role="status"><p>{t('demoUnavailable')}</p><button className={styles.action} type="button" onClick={()=>setRetry(value=>value+1)}>{t('retry')}</button></div>}
  </main>
}

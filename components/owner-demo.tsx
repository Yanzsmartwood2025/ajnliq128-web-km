'use client'
import {ARIA_COMBAT_MEDIA,COMBAT_MEDIA_HEADER} from '@/lib/owner-demo/combat-media-spec.mjs'

import { useEffect, useRef, useState, type MouseEvent } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { auth } from '@/lib/firebase'
import { fetchOwnerDemo } from '@/lib/owner-demo/client-authorized-fetch.mjs'
import { useI18n } from './i18n-provider'
import { useAmbientNavigation } from './ambient-sound'
import { beginDemoFullscreen } from '@/lib/portal-fullscreen'
import { canonicalProtectedDestination } from '@/lib/public-domain'
import styles from './owner-demo.module.css'
import { createGameSaveChannel,freshGameSaveNonce } from '@/lib/owner-demo/client-game-save.mjs'
import { createNaylaFullscreenChannel } from '@/lib/owner-demo/client-nayla-fullscreen.mjs'
import { NAYLA_FULLSCREEN_HEADER,NAYLA_FULLSCREEN_ID } from '@/lib/owner-demo/nayla-fullscreen-spec.mjs'
import { isolateDemoDocument } from '@/lib/owner-demo/document.mjs'
import { AriaPrologue } from './aria-prologue'
import { AriaOpening,requestPageFullscreen } from './aria-entry-opening'
import { fetchAriaPrologue } from '@/lib/owner-demo/client-prologue.mjs'
import { ARIA_PROLOGUE, PROLOGUE_HEADER } from '@/lib/owner-demo/prologue-spec.mjs'
import { ARIA_CINEMATIC, CINEMATIC_HEADER } from '@/lib/owner-demo/cinematic-spec.mjs'
import { createCinematicChannel, fetchCinematicPack, freshCinematicNonce } from '@/lib/owner-demo/client-cinematic.mjs'
import { OwnerFullClient } from '@/lib/music/owner-full-client'
import { createAriaMasterChannel } from '@/lib/owner-demo/aria-master-channel.mjs'
import { ARIA_MASTER_HEADER } from '@/lib/owner-demo/game-save-spec.mjs'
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

/** Only a genuine, unmodified card gesture starts fullscreen. Same-origin
 * Next navigation keeps the document; a canonical alias hop cannot. */
export function ownerDemoCardEntry(event:MouseEvent<HTMLAnchorElement>,artist:DemoArtist){
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
  const destination=canonicalProtectedDestination(new URL('/'+artist+'/demo',window.location.href),window.top===window.self)
  if(destination){event.preventDefault();window.location.assign(destination.href);return}
  void beginDemoFullscreen(document)
}
export function AriaDemoCard({index,onActivate}:{index:number;onActivate?:(el:HTMLElement)=>void}) {
  const {t}=useI18n()
  const suspend=useAmbientNavigation()
  return <Link href="/aria/demo" prefetch={false} data-index={index} data-program-slug="owner-demo"
    className="program-card program-card-button" aria-label={t('openProgram',{name:t('demoTitle')})}
    onClick={event=>{
      suspend();onActivate?.(event.currentTarget)
      ownerDemoCardEntry(event,'aria')
    }}>
    <span className="program-card-photo" aria-hidden="true"><img src={demoPhoto('aria')} alt="" loading="lazy" decoding="async" /></span>
    <span className={styles.cardLabel}>{t('demoTitle')}</span>
  </Link>
}

type Result={user:NonNullable<ReturnType<typeof useAuth>['user']>;artist:DemoArtist;html?:string;modelNonce?:string;cinematicNonce?:string;combatNonce?:string;saveNonce?:string;outfits?:boolean;prologue?:boolean;entryNonce?:string;naylaFullscreenNonce?:string;entrySfx?:string;officialMaster?:boolean;status:'loading'|'ready'|'denied'|'error'}
function OwnerDemoFrame({result,title,onError,onRetry,retryLabel,loadingLabel,transferLabel,waitingLabel,onStory,concealed=false}:{result:Result;title:string;onError:()=>void;onRetry:()=>boolean|void;retryLabel:string;loadingLabel:string;transferLabel:string;waitingLabel:string;onStory?:(locale:string,sound:boolean,resume:()=>void)=>void;concealed?:boolean}) {
  const frame=useRef<HTMLIFrameElement>(null)
  const masterChannel=useRef<ReturnType<typeof createAriaMasterChannel>|null>(null)
  const naylaFullscreenChannel=useRef<ReturnType<typeof createNaylaFullscreenChannel>|null>(null)
  const [masterBlocked,setMasterBlocked]=useState(false)
  const {t}=useI18n()
  const channel=useRef<ReturnType<typeof createModelChannel>|null>(null)
  const once=useRef({requested:false,delivered:false})
  const outfitOnce=useRef({requested:0,delivered:0})
  const retryCallback=useRef(onRetry);retryCallback.current=onRetry
  const errorCallback=useRef(onError);errorCallback.current=onError
  const [listenerReady,setListenerReady]=useState(!result.modelNonce&&!result.cinematicNonce)
  const [saveReady,setSaveReady]=useState(!result.saveNonce)
  const [entryReady,setEntryReady]=useState(!result.entryNonce)
  const [naylaFullscreenReady,setNaylaFullscreenReady]=useState(!result.naylaFullscreenNonce)
  const storyCallback=useRef(onStory);storyCallback.current=onStory
  const [progress,setProgress]=useState<{loaded:number;total:number;stage:string}>({loaded:0,total:NAYLA_MODEL.bytes,stage:'waiting'})
  const guard=useRef(createFrameLoadGuard(()=>{channel.current?.dispose();masterChannel.current?.dispose();masterChannel.current=null;naylaFullscreenChannel.current?.dispose();naylaFullscreenChannel.current=null;setMasterBlocked(false)}))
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
    const masterClient=result.artist==='aria'&&result.officialMaster?new OwnerFullClient(current,()=>auth?.currentUser,()=>window.location.origin):null
    const masterAudio=masterClient?new Audio():null
    if(masterAudio)masterAudio.preload='none'
    const master=masterClient&&masterAudio?createAriaMasterChannel({nonce:result.cinematicNonce,getWindow:()=>frame.current?.contentWindow??null,isCurrent,client:masterClient,audio:masterAudio,visible:()=>!document.hidden,notify:state=>{if(isCurrent())setMasterBlocked(state.state==='blocked')}}):null
    masterChannel.current=master;setMasterBlocked(false)
    const listener=(event:MessageEvent)=>{void connection.receive(event);void combat?.receive(event);void master?.receive(event)}
    const visibility=()=>master?.visibilityChanged(),pagehide=()=>master?.dispose()
    window.addEventListener('message',listener)
    document.addEventListener('visibilitychange',visibility)
    window.addEventListener('pagehide',pagehide)
    connection.prefetch();combat?.prefetch()
    setListenerReady(true)
    return ()=>{window.removeEventListener('message',listener);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pagehide);connection.dispose();combat?.dispose();master?.dispose();masterChannel.current=null}
  },[result.user,result.artist,result.cinematicNonce,result.combatNonce,result.officialMaster])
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
  useEffect(()=>{
    if(result.artist!=='nayla'||!result.naylaFullscreenNonce)return
    const current=result.user,connection=createNaylaFullscreenChannel({
      nonce:result.naylaFullscreenNonce,getWindow:()=>frame.current?.contentWindow??null,
      isCurrent:()=>auth?.currentUser===current,origin:()=>window.location.origin,
      hasActivation:()=>navigator.userActivation?.isActive===true,
      readActive:()=>!!(document.fullscreenElement||(document as Document&{webkitFullscreenElement?:Element}).webkitFullscreenElement),
      toggleRoot:()=>requestPageFullscreen(true),
    })
    naylaFullscreenChannel.current=connection
    const receive=(event:MessageEvent)=>{void connection.receive(event)}
    const sync=()=>connection.sync()
    window.addEventListener('message',receive)
    document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync)
    setNaylaFullscreenReady(true)
    return()=>{connection.dispose();naylaFullscreenChannel.current=null;window.removeEventListener('message',receive);document.removeEventListener('fullscreenchange',sync);document.removeEventListener('webkitfullscreenchange',sync)}
  },[result.user,result.artist,result.naylaFullscreenNonce])
  useEffect(()=>{
    if(!result.entryNonce)return
    const nonce=result.entryNonce,current=result.user
    let pending=false,alive=true,fullBusy=false
    const valid=()=>alive&&auth?.currentUser===current
    const send=(type:string,extra={})=>{if(valid())frame.current?.contentWindow?.postMessage({type,nonce,...extra},'*')}
    const full=()=>!!(document.fullscreenElement||(document as Document&{webkitFullscreenElement?:Element}).webkitFullscreenElement)
    const sync=()=>send('AJN_ENTRY_FULL',{active:full(),ok:true})
    const receive=(event:MessageEvent)=>{
      if(!valid()||event.origin!=='null'||event.source!==frame.current?.contentWindow||event.data?.nonce!==nonce)return
      const data=event.data
      if(data.type==='AJN_ENTRY_STORY'&&!pending&&storyCallback.current){
        pending=true;send('AJN_ENTRY_ACK')
        const locale=typeof data.locale==='string'&&/^(es|en|pt|fr|it|de|ru|ja|ko|zh)$/.test(data.locale)?data.locale:'es'
        storyCallback.current(locale,data.sound!==false,()=>{if(!pending)return;pending=false;send('AJN_ENTRY_OK')})
      }
      else if(data.type==='AJN_ENTRY_EXIT'&&!pending){window.location.assign('/aria')}
      else if((data.type==='AJN_ENTRY_FULLSCREEN'||data.type==='AJN_ENTRY_FULLSCREEN_ENTER')&&!fullBusy){
        fullBusy=true
        void requestPageFullscreen(data.type==='AJN_ENTRY_FULLSCREEN').then(ok=>send('AJN_ENTRY_FULL',{active:full(),ok})).finally(()=>{fullBusy=false})
      }
    }
    window.addEventListener('message',receive)
    document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync)
    setEntryReady(true)
    return()=>{alive=false;window.removeEventListener('message',receive);document.removeEventListener('fullscreenchange',sync);document.removeEventListener('webkitfullscreenchange',sync)}
  },[result.user,result.entryNonce])
  const percent=Math.min(100,Math.floor(progress.loaded*100/progress.total))
  return <>{result.modelNonce&&!result.outfits&&<div className={styles.header} role="status" aria-live="polite">
    <span>{progress.stage==='waiting'?waitingLabel:progress.stage==='delivered'?transferLabel:loadingLabel+' · '+percent+'%'}</span>
    <button className={styles.action} type="button" onClick={onRetry}>{retryLabel}</button>
  </div>}
  {masterBlocked&&!concealed&&result.artist==='aria'&&<button type="button" className={styles.masterGesture} onClick={()=>{void masterChannel.current?.playFromGesture()}}>{t('musicPlay')+' · Digital Signal (EN)'}</button>}
  {listenerReady&&saveReady&&entryReady&&naylaFullscreenReady&&<iframe ref={frame} title={title} aria-hidden={concealed?'true':undefined} tabIndex={concealed?-1:0} className={styles.frame} srcDoc={result.html}
    onLoad={()=>{guard.current();if(result.entryNonce&&auth?.currentUser===result.user)frame.current?.contentWindow?.postMessage({type:'AJN_ENTRY_FULL',nonce:result.entryNonce,active:!!(document.fullscreenElement||(document as Document&{webkitFullscreenElement?:Element}).webkitFullscreenElement),ok:true},'*')}}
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
        const entryNonce=artist==='aria'&&prologue&&response.headers.get('X-AJN-Aria-Entry')==='v1'?freshGameSaveNonce():undefined
        const officialMaster=!!entryNonce&&!!cinematicNonce&&response.headers.get(ARIA_MASTER_HEADER)==='original-en'
        const naylaFullscreenHeader=response.headers.get(NAYLA_FULLSCREEN_HEADER)
        if(naylaFullscreenHeader!==null&&(artist!=='nayla'||!outfits||!saveNonce||naylaFullscreenHeader!==NAYLA_FULLSCREEN_ID))throw Error('Unexpected Nayla fullscreen capability')
        const naylaFullscreenNonce=naylaFullscreenHeader===NAYLA_FULLSCREEN_ID?freshGameSaveNonce():undefined
        const entrySfx=entryNonce?raw.match(/"assets\/sfx\/aria-door-digital\.mp3":"(data:audio\/mpeg;base64,[A-Za-z0-9+/=]{1,100000})"/)?.[1]:undefined
        const html=isolateDemoDocument(raw,modelNonce,outfits?window.location.origin:undefined,cinematicNonce,saveNonce,combatNonce,entryNonce,naylaFullscreenNonce)
        if(!controller.signal.aborted)setResult({user:current,artist,html,modelNonce,cinematicNonce,saveNonce,combatNonce,outfits,prologue,entryNonce,naylaFullscreenNonce,entrySfx,officialMaster,status:'ready'})
      }catch{if(!controller.signal.aborted)setResult({user:current,artist,status:'error'})}finally{deadline.dispose()}
    })()
    return ()=>{controller.abort();deadline.dispose()}
  },[user,loading,artist,retry])
  const current=result?.user===user&&result?.artist===artist?result:null
  if(current?.status==='ready'&&current.html&&current.artist==='aria'&&current.entryNonce&&current.prologue)
     return <AriaJourney key={current.entryNonce} result={current} locale={locale} title={t('demoTitle')+' · Aria'} retryLabel={t('retry')} loadingLabel={t('loading')} onRetry={()=>setRetry(value=>value+1)} onError={()=>setResult({user:current.user,artist,status:'error'})}/>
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

/** One authorized in-memory V4 download, reused for the teaser and full story.
 * The original game iframe mounts only after the opening and remains mounted
 * beneath the story overlay. Only an actual New Game selection requests story;
 * Continue retains the existing private checkpoint. */
function AriaJourney({result,locale,title,retryLabel,loadingLabel,onRetry,onError}:{result:Result;locale:string;title:string;retryLabel:string;loadingLabel:string;onRetry:()=>void;onError:()=>void}){
 const [opening,setOpening]=useState(true),[source,setSource]=useState(''),[loading,setLoading]=useState(true)
 const [story,setStory]=useState<{locale:string;sound:boolean;resume:()=>void}|null>(null)
 const bytes=useRef<Uint8Array<ArrayBuffer>|null>(null),pending=useRef<Promise<Uint8Array<ArrayBuffer>>|null>(null)
 const current=result.user
 const isCurrent=()=>auth?.currentUser===current
 useEffect(()=>{
   const controller=new AbortController();let live=true,url=''
   const timeout=setTimeout(()=>controller.abort(),110_000)
   const promise=fetchAriaPrologue({getToken:(force:boolean)=>current.getIdToken(force),signal:controller.signal,isCurrent});pending.current=promise
   void promise.then(value=>{
      if(!live||controller.signal.aborted||!isCurrent())return
      bytes.current=value;url=URL.createObjectURL(new Blob([value as BlobPart],{type:'video/mp4'}));setSource(url)
   }).catch(()=>{}).finally(()=>{clearTimeout(timeout);if(live)setLoading(false)})
   return()=>{live=false;clearTimeout(timeout);controller.abort();bytes.current=null;pending.current=null;if(url)URL.revokeObjectURL(url)}
 },[current])
 const load:typeof fetchAriaPrologue=async(opts)=>{
    if(!opts.isCurrent()||opts.signal.aborted)throw Error('Session changed')
    if(bytes.current){opts.onProgress?.(bytes.current.length,bytes.current.length);return bytes.current}
    if(pending.current){const value=await pending.current;if(!opts.isCurrent()||opts.signal.aborted)throw Error('Session changed');opts.onProgress?.(value.length,value.length);return value}
    return fetchAriaPrologue(opts)
 }
 return <main className={styles.page+' '+styles.ariaJourney}>
   {opening?<AriaOpening locale={locale} source={source} loading={loading} sfx={result.entrySfx??''} onContinue={()=>setOpening(false)}/>:
     <OwnerDemoFrame result={result} title={title} retryLabel={retryLabel} loadingLabel={loadingLabel} waitingLabel={loadingLabel} transferLabel={loadingLabel} onRetry={onRetry} onError={onError} concealed={!!story}
       onStory={(language,sound,resume)=>setStory({locale:language,sound,resume})}/>}
   {story&&<AriaPrologue locale={story.locale} muted={!story.sound} getToken={(force:boolean)=>current.getIdToken(force)} isCurrent={isCurrent} load={load}
      onContinue={()=>{story.resume();setStory(null)}}/>}
 </main>
}

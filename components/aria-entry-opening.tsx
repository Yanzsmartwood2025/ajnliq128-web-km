'use client'
import {useEffect,useRef,useState} from 'react'
import styles from './owner-demo.module.css'

export function requestPageFullscreen(toggle=false){
  const doc=document as Document&{webkitFullscreenElement?:Element;webkitExitFullscreen?:()=>void}
  const root=doc.documentElement as HTMLElement&{webkitRequestFullscreen?:()=>void}
  if(doc.fullscreenElement||doc.webkitFullscreenElement){
    if(!toggle)return Promise.resolve(true)
    return Promise.resolve().then(()=>doc.exitFullscreen?doc.exitFullscreen():doc.webkitExitFullscreen?.()).then(()=>true,()=>false)
  }
  try{
    const fn=root.requestFullscreen||root.webkitRequestFullscreen
    if(!fn)return Promise.resolve(false)
    return Promise.resolve(fn===root.requestFullscreen?fn.call(root,{navigationUI:'hide'}):fn.call(root)).then(()=>true,()=>false)
  }catch{return Promise.resolve(false)}
}
type Props={locale:string;source:string;loading:boolean;sfx:string;onContinue:()=>void}
const BRAND='AJN Liquid 128' // proper name; never translate
const COPY={es:['Omitir','Pantalla completa','PRODUCCIONES'],en:['Skip','Fullscreen','PRODUCTIONS'],pt:['Pular','Tela cheia','PRODUÇÕES'],fr:['Passer','Plein écran','PRODUCTIONS'],it:['Salta','Schermo intero','PRODUZIONI'],de:['Überspringen','Vollbild','PRODUKTIONEN'],ru:['Пропустить','Полноэкранный режим','ПРОДАКШН'],ja:['スキップ','全画面','プロダクション'],ko:['건너뛰기','전체 화면','프로덕션'],zh:['跳过','全屏','影视制作']} as const
// Trailer shows two exact motion sections of the already authorized V4 video.
// No public media URL, extra storage, generated imagery, or repeated download.
const segments=[[7,10],[17,20]] as const
export function AriaOpening({locale,source,loading,sfx,onContinue}:Props){
 const text=COPY[locale as keyof typeof COPY]??COPY.en
 const [stage,setStage]=useState<'brand'|'wait'|'trailer'>('brand')
 const video=useRef<HTMLVideoElement>(null),index=useRef(0),done=useRef(false),callback=useRef(onContinue)
 callback.current=onContinue
 const finish=()=>{if(done.current)return;done.current=true;video.current?.pause();callback.current()}
 const finishRef=useRef(finish);finishRef.current=finish
 useEffect(()=>{
   const timer=setTimeout(()=>setStage('wait'),3000)
   let sound:HTMLAudioElement|undefined
   if(sfx){sound=new Audio(sfx);sound.volume=.12;void sound.play().catch(()=>{})}
   return()=>{clearTimeout(timer);sound?.pause()}
 },[sfx])
 useEffect(()=>{
   if(stage!=='wait')return
   if(source){setStage('trailer');return}
   if(!loading){finishRef.current();return}
   const timer=setTimeout(()=>finishRef.current(),3500)
   return()=>clearTimeout(timer)
 },[stage,loading,source])
 useEffect(()=>{
   if(stage!=='trailer')return
   // Bounded failure fallback. If browser refuses autoplay the user can still skip.
   const timer=setTimeout(()=>finishRef.current(),9000)
   return()=>clearTimeout(timer)
 },[stage])
 const seek=(n:number)=>{
   const v=video.current
   if(!v||done.current)return
   index.current=n;v.currentTime=segments[n][0]
   void v.play().catch(()=>{})
 }
 return <section className={styles.entryOpening} aria-label={BRAND+' · '+text[2]}>
   {stage==='trailer'?<video ref={video} className={styles.prologueVideo} src={source} muted playsInline preload="auto"
       disablePictureInPicture onLoadedMetadata={()=>seek(0)} onTimeUpdate={()=>{
         const v=video.current;if(!v||v.seeking||v.currentTime<segments[index.current][1])return
         if(index.current===segments.length-1)finish();else seek(index.current+1)
       }} onError={finish} onEnded={finish}/>:
   <div className={styles.entryBrand}>
      <div className={styles.entryBinary} aria-hidden="true">{Array.from({length:24},(_,i)=><span key={i} style={{'--i':i} as React.CSSProperties}>{i%2?'1':'0'}</span>)}</div>
      <img className={styles.entryFlame} src="/assets/home/fuego.png" alt=""/>
      <img className={styles.entryWordmark} src="/assets/home/ajnliq128.png" alt={BRAND}/>
      <p>{text[2]}</p>
   </div>}
   <div className={styles.prologueControls}>
     <button type="button" className={styles.action} onClick={()=>void requestPageFullscreen()}>{text[1]}</button>
     <button type="button" className={styles.action} onClick={finish}>{text[0]}</button>
   </div>
 </section>
}

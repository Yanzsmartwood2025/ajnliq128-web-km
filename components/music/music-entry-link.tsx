'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback,useEffect,useId,useRef,type MouseEvent,type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useI18n } from '@/components/i18n-provider'
import { readAmbientSilence } from '@/lib/ambient-audio'
import { musicBrand,introSource,introMuted } from '@/lib/music/brand'
import { loadMusicPreferences } from '@/lib/music/player-engine'
import styles from './music-entry-link.module.css'

/** Eight-second approved brand transition, only from an explicit outside entry.
 * Ordinary bookmarks/modified clicks and every internal music link stay normal. */
export function MusicEntryLink({href,className,children,onBeforeNavigate,fuegoMusic=false}:{
  href:string;className?:string;children:ReactNode;onBeforeNavigate?:()=>void;fuegoMusic?:boolean
}){
  const {t}=useI18n(),router=useRouter()
  const title=useId()
  const dialog=useRef<HTMLDialogElement>(null),video=useRef<HTMLVideoElement>(null),skip=useRef<HTMLButtonElement>(null)
  const timer=useRef<number|null>(null),running=useRef(false),generation=useRef(0)
  const clear=useCallback(()=>{
    if(timer.current!==null){window.clearTimeout(timer.current);timer.current=null}
    const el=video.current
    if(el){el.pause();if(el.hasAttribute('src')){el.removeAttribute('src');el.load()}}
    if(dialog.current?.open)dialog.current.close()
  },[])
  const finish=useCallback(()=>{
    if(!running.current)return
    running.current=false;++generation.current
    clear()
    onBeforeNavigate?.()
    router.push(href)
  },[clear,href,onBeforeNavigate,router])
  useEffect(()=>()=>{running.current=false;++generation.current;clear()},[clear])
  const start=(event:MouseEvent<HTMLAnchorElement>)=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
    event.preventDefault()
    if(running.current)return
    // An entry point embedded in a music screen must never replay the reel.
    if(/^\/(?:eorliq128|musica)(?:\/|$)/.test(window.location.pathname)){onBeforeNavigate?.();router.push(href);return}
    const el=video.current,modal=dialog.current
    if(!el||!modal){onBeforeNavigate?.();router.push(href);return}
    running.current=true
    const run=++generation.current
    let preferences={muted:false,volume:1},ambientSilent=false
    try{preferences=loadMusicPreferences(window.localStorage);ambientSilent=readAmbientSilence(window.localStorage)}catch{}
    const competing=[...document.querySelectorAll<HTMLMediaElement>('audio, video')].some(media=>
      media!==el&&!media.paused&&!media.ended&&!media.muted&&media.volume>0)
    el.muted=introMuted({muted:preferences.muted,ambientSilent,competing,volume:preferences.volume})
    el.volume=preferences.volume
    try{modal.showModal()}catch{finish();return}
    skip.current?.focus()
    el.src=introSource(window.matchMedia('(orientation: portrait)').matches)
    timer.current=window.setTimeout(()=>{if(run===generation.current)finish()},12500)
    // The first play attempt stays in this native user gesture (iOS/Android).
    try{const attempt=el.play();attempt?.catch(()=>{if(run===generation.current)finish()})}catch{finish()}
  }
  return <>
    <Link href={href} prefetch={false} className={className} data-fuego-music={fuegoMusic?true:undefined} onClick={start}>{children}</Link>
    <dialog ref={dialog} className={styles.entry} aria-labelledby={title} data-music-entry-intro
      onCancel={event=>{event.preventDefault();event.stopPropagation();finish()}}
      onKeyDown={event=>{if(event.key==='Escape')event.stopPropagation()}}
      onClose={()=>finish()}>
      <h2 id={title} className={styles.srOnly}>{musicBrand}</h2>
      <video ref={video} preload="none" playsInline className={styles.video} aria-hidden="true" tabIndex={-1}
        onEnded={finish} onError={()=>{if(running.current&&video.current?.hasAttribute('src'))finish()}}/>
      <button ref={skip} type="button" className={styles.skip} onClick={finish} data-music-entry-skip aria-label={t('musicIntroSkip')}><X size={18} aria-hidden="true"/>{t('musicIntroSkip')}</button>
    </dialog>
  </>
}

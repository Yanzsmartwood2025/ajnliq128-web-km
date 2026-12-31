'use client'

import Link from 'next/link'
import { useEffect, useId, useRef } from 'react'
import { Gamepad2, X } from 'lucide-react'
import { musicBrandMark } from '@/lib/music/brand'
import { MusicEntryLink } from './music/music-entry-link'
import { musicPath } from '@/lib/music/routes'
import { useI18n } from './i18n-provider'
import styles from './fuego-portal-chooser.module.css'

/** The fourth bubble is the FUEGO portal: two destinations, not a fifth bubble. */
export function FuegoPortalChooser({onClose,onGames}:{onClose:()=>void;onGames:()=>void}) {
  const {t}=useI18n()
  const dialog=useRef<HTMLDialogElement>(null)
  const close=useRef<HTMLButtonElement>(null)
  const title=useId()
  useEffect(()=>{
    const element=dialog.current
    if(!element)return
    try{element.showModal()}catch{element.setAttribute('open','')}
    close.current?.focus()
    return ()=>{if(element.open)element.close()}
  },[])
  return <dialog ref={dialog} className={styles.portal} aria-labelledby={title} data-fuego-portal
    onCancel={event=>{event.preventDefault();onClose()}}
    onClick={event=>{if(event.target===event.currentTarget)onClose()}}>
    <div className={styles.content}>
      <header className={styles.header}>
        <img src="/assets/home/fuego.png" alt="" width={42} height={42}/>
        <h2 id={title}>FUEGO</h2>
        <button ref={close} className={styles.close} type="button" aria-label={t('close')} onClick={onClose}><X size={22}/></button>
      </header>
      <nav className={styles.cards} aria-labelledby={title}>
        <MusicEntryLink href={musicPath} className={styles.card} fuegoMusic>
          <img src={musicBrandMark} alt="" width={108} height={118}/>
          <span>{t('musicNavBrand')}</span>
        </MusicEntryLink>
        <Link href="/juegos/fuego" prefetch={false} className={styles.card} data-fuego-games
          onClick={event=>{if(!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&event.button===0)onGames()}}>
          <Gamepad2 size={76} strokeWidth={1.35} aria-hidden="true"/>
          <span>{t('fuegoPortalGames')}</span>
        </Link>
      </nav>
    </div>
  </dialog>
}

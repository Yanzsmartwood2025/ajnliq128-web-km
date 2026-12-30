'use client'
import Link from 'next/link'
import {createContext,useContext,useEffect,useMemo,useRef,useState,useSyncExternalStore,type ReactNode} from 'react'
import {GoogleAuthProvider,reauthenticateWithPopup} from 'firebase/auth'
import {useAuth} from '@/lib/auth-context'
import {useI18n} from '@/components/i18n-provider'
import {OwnerMusicClient,OWNER_CLEAR_EVENT,OWNER_CLEAR_CHANNEL,emptyOwnerSnapshot,type OwnerSnapshot,type OwnerPlaybackAsset} from '@/lib/music/owner-client'
import {LockKeyhole,ShieldCheck} from 'lucide-react'
type Access={snapshot:OwnerSnapshot;asset:(id:string)=>OwnerPlaybackAsset|null;subscribe:(listener:()=>void)=>()=>void;isActive:()=>boolean;expire:()=>void;disable:()=>void;playbackFailed:()=>void;accessDenied:()=>void;enable:(reauth?:boolean)=>void}
const defaultAccess:Access={snapshot:emptyOwnerSnapshot,asset:()=>null,subscribe:()=>()=>{},isActive:()=>false,expire:()=>{},disable:()=>{},playbackFailed:()=>{},accessDenied:()=>{},enable:()=>{}}
const Context=createContext<Access>(defaultAccess)
export const useOwnerMusic=()=>useContext(Context)
export function OwnerMusicProvider({children}:{children:ReactNode}){
  const {user,loading}=useAuth(),[controller]=useState(()=>new OwnerMusicClient())
  const snapshot=useSyncExternalStore(controller.subscribe,controller.getSnapshot,()=>emptyOwnerSnapshot)
  const current=useRef(user);current.current=user
  const checkedUid=useRef<string|null>(null)
  const matches=()=>!!current.current&&checkedUid.current===current.current.uid
  useEffect(()=>{
    if(loading)return
    checkedUid.current=user?.uid??null
    controller.setIdentity(user?{uid:user.uid,getIdToken:force=>user.getIdToken(force),reauthenticate:async()=>{const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await reauthenticateWithPopup(user,provider)}}:null)
  },[controller,user,loading])
  useEffect(()=>{
    const clear=()=>{checkedUid.current=null;void controller.disable(null,true)}
    window.addEventListener(OWNER_CLEAR_EVENT,clear)
    let channel:BroadcastChannel|null=null
    try{channel=new BroadcastChannel(OWNER_CLEAR_CHANNEL);channel.onmessage=event=>{if(event.data==='clear')clear()}}catch{}
    return ()=>{window.removeEventListener(OWNER_CLEAR_EVENT,clear);channel?.close();checkedUid.current=null;controller.setIdentity(null)}
  },[controller])
  useEffect(()=>{if(!snapshot.active)return;const timer=window.setTimeout(()=>controller.expire(),Math.max(0,snapshot.expiresAt-Date.now()));return ()=>window.clearTimeout(timer)},[controller,snapshot.active,snapshot.expiresAt])
  const visible=loading||!user||checkedUid.current!==user.uid?emptyOwnerSnapshot:snapshot
  const value=useMemo<Access>(()=>({snapshot:visible,asset:id=>matches()?controller.ownerAsset(id):null,subscribe:controller.subscribe,isActive:()=>matches()&&controller.isActive(),expire:()=>controller.expire(),disable:()=>{void controller.disable()},playbackFailed:()=>{void controller.disable('playback')},accessDenied:()=>{void controller.disable('expired')},enable:reauth=>{if(matches())void controller.enable(reauth)}}),[controller,visible])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
export function OwnerMusicControls(){
  const {t}=useI18n(),{user,loading,signOut}=useAuth(),owner=useOwnerMusic(),state=owner.snapshot
  return <div className="music-owner-controls">
    {!loading&&!user&&<Link className="music-text-button" href="/?login=true&skipIntro=1&next=%2Fmusica" prefetch={false}>{t('signIn')}</Link>}
    {!loading&&user&&<button className="music-text-button" type="button" onClick={()=>void signOut()}>{t('signOut')}</button>}
    {state.owner&&<div className="music-owner-panel" aria-live="polite">
      <span className="music-owner-badge">{state.active?<ShieldCheck size={17}/>:<LockKeyhole size={17}/>} {t(state.active?'musicOwnerActive':'musicOwnerAccess')}</span>
      {state.active?<button type="button" className="music-text-button" onClick={owner.disable}>{t('musicOwnerDisable')}</button>:<button type="button" className="music-text-button music-owner-enable" disabled={state.busy} onClick={()=>owner.enable(state.problem==='reauth')}>{t(state.busy?'musicOwnerChecking':state.problem==='reauth'?'musicOwnerReauthButton':'musicOwnerEnable')}</button>}
      {state.problem&&<p className="music-owner-message" role="status">{t(state.problem==='reauth'?'musicOwnerReauth':state.problem==='expired'?'musicOwnerExpired':state.problem==='playback'?'musicOwnerPlaybackError':'musicOwnerUnavailable')}</p>}
    </div>}
  </div>
}

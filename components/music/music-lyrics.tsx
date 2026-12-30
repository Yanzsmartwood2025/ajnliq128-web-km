'use client'
import {useEffect,useRef,useState} from 'react'
import {useI18n} from '@/components/i18n-provider'
import {languages,type Locale,type MessageKey} from '@/lib/i18n'
import type {ArtistId,Track} from '@/lib/music/catalog'
import {useOwnerMusic} from './owner-music'
type PrivateRecord={track:string;language:'es'|'en';sourceTitle:string;lines:string[];provenance:string;synchronized:false}
const provenanceLabels:Record<string,MessageKey>={'exact-audio':'musicOwnerLyricsExact','duration-matched':'musicOwnerLyricsDurationMatched','documented-composition-duration':'musicOwnerLyricsDocumented','documented-composition':'musicOwnerLyricsDocumented','documented-combined-source':'musicOwnerLyricsCombined','documented-lyrics-only':'musicOwnerLyricsOnly','probable-composition':'musicOwnerLyricsProbable','documented-title-composition':'musicOwnerLyricsDocumented'}
function exactPrivateRecord(value:unknown,trackId:string,language:'es'|'en'):PrivateRecord|null{
  if(!value||typeof value!=='object')return null
  const v=value as Partial<PrivateRecord>
  if(v.track!==trackId||v.language!==language||v.synchronized!==false||typeof v.sourceTitle!=='string'||typeof v.provenance!=='string'||!Object.hasOwn(provenanceLabels,v.provenance)||!Array.isArray(v.lines)||v.lines.length===0||v.lines.length>512||!v.lines.every(line=>typeof line==='string'&&line.length<=1024))return null
  return v as PrivateRecord
}
export function MusicLyrics({artist,track,preferred}:{artist:ArtistId;track:Track;preferred?:Locale}){
  const {locale,t}=useI18n(),owner=useOwnerMusic(),available=languages.filter(item=>Boolean(track.lyrics?.[item.code]))
  const [choice,setChoice]=useState<Locale|null>(null)
  const language=choice&&available.some(item=>item.code===choice)?choice:available.some(item=>item.code===(preferred??locale))?(preferred??locale):available.some(item=>item.code===locale)?locale:available[0]?.code
  if(!available.length||!language)return owner.snapshot.active?<OwnerLyrics key={artist+'/'+track.id} artist={artist} track={track} preferred={preferred??locale}/>:<p className="music-lyrics-unavailable">{t('musicLyricsUnavailable')}</p>
  return <div className="music-lyrics-content"><div className="music-versions music-lyrics-versions"><span>{t('musicLyrics')} · {t('language')}</span>{available.map(v=><button key={v.code} type="button" aria-label={v.name} aria-pressed={language===v.code} onClick={()=>setChoice(v.code)}>{v.code.toUpperCase()}</button>)}</div><div className="music-lyrics" lang={language}>{track.lyrics?.[language]}</div></div>
}
function OwnerLyrics({artist,track,preferred}:{artist:ArtistId;track:Track;preferred:Locale}){
  const {t,locale}=useI18n(),owner=useOwnerMusic(),ownerRef=useRef(owner);ownerRef.current=owner
  const [choice,setChoice]=useState<{preferred:Locale;locale:'es'|'en'}|null>(null)
  const language=choice?.preferred===preferred?choice.locale:preferred==='es'||preferred==='en'?preferred:locale==='es'?'es':'en'
  const [result,setResult]=useState<{key:string;state:'loading'|'unavailable'|'error';entry?:undefined}|{key:string;state:'ready';entry:PrivateRecord}>({key:'',state:'loading'})
  const key=artist+'/'+track.id+'/'+language
  useEffect(()=>{
    if(!ownerRef.current.isActive())return
    const abort=new AbortController();const timeout=window.setTimeout(()=>abort.abort(),10000);let live=true
    setResult({key,state:'loading'})
    void (async()=>{
      try{
        const response=await fetch('/api/music/owner/lyrics/'+key,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal:abort.signal})
        if(!live||!ownerRef.current.isActive())return
        if(response.status===401||response.status===403){ownerRef.current.accessDenied();return}
        if(response.status===404){setResult({key,state:'unavailable'});return}
        if(!response.ok){setResult({key,state:'error'});return}
        const entry=exactPrivateRecord(await response.json(),track.id,language)
        if(live&&ownerRef.current.isActive())setResult(entry?{key,state:'ready',entry}:{key,state:'error'})
      }catch{if(live&&ownerRef.current.isActive())setResult({key,state:'error'})}finally{window.clearTimeout(timeout)}
    })()
    return ()=>{live=false;window.clearTimeout(timeout);abort.abort()}
  },[key,track.id,language])
  const shown=result.key===key?result:{key,state:'loading' as const}
  return <div className="music-lyrics-content"><div className="music-versions music-lyrics-versions"><span>{t('musicLyrics')} · {t('language')}</span>{(['es','en'] as const).map(v=><button key={v} type="button" aria-label={languages.find(l=>l.code===v)?.name} aria-pressed={language===v} onClick={()=>setChoice({preferred,locale:v})}>{v.toUpperCase()}</button>)}</div>{shown.state==='ready'?<><p className="music-lyrics-unavailable">{t(provenanceLabels[shown.entry.provenance])} · {t('musicOwnerLyricsNotSynced')}</p><div className="music-lyrics" lang={language}>{shown.entry.lines.join('\n')}</div></>:<p className="music-lyrics-unavailable" role="status">{t(shown.state==='loading'?'musicOwnerLyricsLoading':shown.state==='unavailable'?'musicOwnerLyricsUnavailable':'musicOwnerLyricsError')}</p>}</div>
}

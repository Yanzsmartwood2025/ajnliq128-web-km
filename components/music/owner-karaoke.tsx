'use client'
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {useI18n} from '@/components/i18n-provider'
import {auth} from '@/lib/firebase'
import {isOwnerEmail,OWNER_APP_ORIGIN} from '@/lib/music/owner-full-client'
import {languages,type Locale} from '@/lib/i18n'
import type {ArtistId} from '@/lib/music/catalog'
import {OwnerKaraokeClient,activeKaraokeWord,canSyncKaraoke,type LyricChoice,type LyricRecord} from '@/lib/music/owner-karaoke-client'
type User={uid:string;email:string|null;emailVerified:boolean;getIdToken:(forceRefresh?:boolean)=>Promise<string>}
export type KaraokePlayback={loaded:boolean;position:number;masterSha256:string|null;locale:Locale}
const labels={
 es:{title:'Lírica privada · fuente Suno',language:'Idioma de la letra',select:'Selecciona la toma de este idioma',missing:'No hay una fuente verificada en este idioma.',source:'Texto de la fuente; no necesariamente la grabación publicada.',pending:'Sin vincular a la pista publicada. Karaoke pendiente de verificación.',synced:'Karaoke sincronizado con la pista verificada',linked:'Toma vinculada. Prepara y reproduce esa pista completa para sincronizar.',loading:'Comprobando letras privadas…',unavailable:'Lírica privada aún no disponible.',back:'Cambiar toma',partial:'Fuente parcial o editada: no completar con texto inventado.',review:'Candidata; revisar toma exacta.',approved:'Toma seleccionada o fuente documentada.'},
 en:{title:'Private lyrics · Suno source',language:'Lyric language',select:'Choose a take in this language',missing:'No verified source in this language.',source:'Source text; not necessarily the published recording.',pending:'Not linked to the published track. Karaoke awaits verification.',synced:'Karaoke synchronized to the verified track',linked:'Linked take. Prepare and play that exact full track to synchronize.',loading:'Checking private lyrics…',unavailable:'Private lyrics not available yet.',back:'Change take',partial:'Partial or edited source: no invented completion.',review:'Candidate; exact take requires review.',approved:'Selected take or documented source.'},
}
function provenance(match:string,l:typeof labels.es){
  if(match==='B'||match==='E')return l.partial
  return ['A','D','O','U','C'].includes(match)?l.approved:l.review
}
export function OwnerKaraoke({user,artist,track,preferred,playback,fallback}:{user:User;artist:ArtistId;track:string;preferred?:Locale;playback?:KaraokePlayback;fallback:ReactNode}){
  const {locale,t}=useI18n(),l=locale==='es'?labels.es:labels.en
  const clientRef=useRef<OwnerKaraokeClient|null>(null)
  const identityCurrent=()=>isOwnerEmail(user)&&isOwnerEmail(auth?.currentUser)&&auth?.currentUser?.uid===user.uid&&typeof window!=='undefined'&&window.location.origin===OWNER_APP_ORIGIN
  const [failure,setFailure]=useState<'auth'|'unavailable'|null>(null)
  const [retry,setRetry]=useState(0)
  const [lyricLanguage,setLyricLanguage]=useState<Locale>(preferred??playback?.locale??locale)
  const [choices,setChoices]=useState<LyricChoice[]|null>(null)
  const [listFinished,setListFinished]=useState(false)
  const [selected,setSelected]=useState<LyricChoice|null>(null)
  const [record,setRecord]=useState<LyricRecord|null>(null)
  const [fetching,setFetching]=useState(false)
  const generation=useRef(0)
  useEffect(()=>{
    let active=true
    const client=new OwnerKaraokeClient(user,()=>auth?.currentUser,()=>window.location.origin)
    clientRef.current=client
    setFailure(null);setChoices(null);setListFinished(false);setSelected(null);setRecord(null);setFetching(false)
    void client.list(artist,track).then(value=>{if(active&&client.allowed()){setChoices(value);setFailure(value?null:client.failure??'unavailable');setListFinished(true)}})
    return ()=>{active=false;++generation.current;client.destroy();if(clientRef.current===client)clientRef.current=null}
  },[user,artist,track,retry])
  const select=(next:LyricChoice)=>{
    const client=clientRef.current
    if(!client?.allowed())return
    const stamp=++generation.current
    setFailure(null);setSelected(next);setRecord(null);setFetching(true)
    void client.record(artist,track,next).then(value=>{
      if(stamp!==generation.current||!client.allowed())return
      setRecord(value);setFailure(value?null:client.failure??'unavailable');setFetching(false)
      if(client.failure==='auth'){setChoices(null);setSelected(null)}
    })
  }
  const reset=()=>{++generation.current;clientRef.current?.cancel();setSelected(null);setRecord(null);setFetching(false)}
  const sourceLanguages=useMemo(()=>languages.filter(l=>(artist==='aria'&&track==='digital-signal'||l.code==='es'||l.code==='en')&&(choices??[]).some(item=>item.language===l.code)),[choices,artist,track])
  const ordered=useMemo(()=>(choices??[]).filter(item=>item.language===lyricLanguage&&(artist==='aria'&&track==='digital-signal'||item.language==='es'||item.language==='en')),[choices,lyricLanguage,artist,track])
  const unique=ordered.length===1&&['A','D','O','U','C'].includes(ordered[0].match)?ordered[0]:null
  // The server-pinned archive proves the source text, not necessarily that it
  // belongs to the playing master. Keep the existing source-only warning.
  useEffect(()=>{
    if(unique&&!selected&&!fetching&&!failure&&listFinished)select(unique)
  },[unique,selected,fetching,failure,listFinished])
  const changeLanguage=(next:Locale)=>{if(next===lyricLanguage)return;reset();setFailure(null);setLyricLanguage(next)}
  if(!identityCurrent())return <>{fallback}</>
  if(!listFinished)return <p role="status" className="music-lyrics-unavailable">{l.loading}</p>
  if(failure==='auth')return <p role="alert" className="music-lyrics-unavailable">{t(user.emailVerified?'musicOwnerAuthDenied':'musicOwnerEmailUnconfirmed')} <button type="button" className="music-text-button" onClick={()=>setRetry(v=>v+1)}>{t('retry')}</button></p>
  if(failure==='unavailable')return <p role="alert" className="music-lyrics-unavailable">{t('temporarilyUnavailable')} <button type="button" className="music-text-button" onClick={()=>setRetry(v=>v+1)}>{t('retry')}</button></p>
  if(!choices?.length)return <p className="music-lyrics-unavailable">{l.unavailable}</p>
  const sync=record?.language===lyricLanguage&&canSyncKaraoke(record,playback?.loaded===true,playback?.masterSha256,playback?.locale)
  return <div className="music-lyrics-content" data-private-karaoke>
    <p className="music-lyrics-unavailable">{l.title}</p>
    <div className="music-versions music-lyrics-versions" aria-label={l.language}><span>{l.language}</span>{sourceLanguages.map(item=><button key={item.code} type="button" aria-pressed={item.code===lyricLanguage} onClick={()=>changeLanguage(item.code)}>{item.code.toUpperCase()}</button>)}</div>
    {!ordered.length?<p className="music-lyrics-unavailable">{l.missing}</p>:!selected?(unique?<p role="status" className="music-lyrics-unavailable">{l.loading}</p>:<div className="music-versions music-lyrics-versions" aria-label={l.select}>
      <span>{l.select}</span>
      {ordered.map(item=><button key={item.clipId} type="button" onClick={()=>select(item)} aria-label={item.sourceTitle+' · '+item.language.toUpperCase()}>{item.language.toUpperCase()} · {item.sourceTitle} · {new Intl.NumberFormat(locale,{style:'unit',unit:'second',unitDisplay:'short',maximumFractionDigits:0}).format(item.sourceDuration)}</button>)}
    </div>):<>
      <div className="music-versions music-lyrics-versions"><span>{selected.language.toUpperCase()} · {selected.sourceTitle}</span>{ordered.length>1&&<button type="button" onClick={reset}>{l.back}</button>}</div>
      {fetching?<p role="status" className="music-lyrics-unavailable">{l.loading}</p>:!record?<p role="status" className="music-lyrics-unavailable">{l.unavailable}</p>:<>
        <p className="music-lyrics-unavailable">{l.source} {provenance(record.match,l)}</p>
        <p className="music-lyrics-unavailable" data-karaoke-mode={sync?'verified':'source-only'}>{sync?l.synced:record.masterSha256?l.linked:l.pending}</p>
        {sync&&playback?<KaraokeWords words={record.words} position={playback.position} language={record.language}/>:<div className="music-lyrics" lang={record.language}>{record.sourceText}</div>}
      </>}
    </>}
  </div>
}
function KaraokeWords({words,position,language}:{words:LyricRecord['words'];position:number;language:Locale}){
  const active=activeKaraokeWord(words,position),highlight=useRef<HTMLSpanElement|null>(null)
  useEffect(()=>{if(active>=0)highlight.current?.scrollIntoView({block:'nearest',behavior:'smooth'})},[active])
  return <div className="music-lyrics" lang={language} aria-label={languages.find(x=>x.code===language)?.name} style={{maxHeight:'38vh',overflowY:'auto',whiteSpace:'pre-wrap'}}>{words.map((w,i)=><span key={i} ref={i===active?highlight:null} aria-current={i===active?'true':undefined} style={i===active?{color:'#fff',background:'#7b4ce2',borderRadius:4,paddingInline:2}:undefined}>{w.word}</span>)}</div>
}

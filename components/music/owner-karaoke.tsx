'use client'
import {useEffect,useMemo,useRef,useState,type ReactNode,type CSSProperties} from 'react'
import {useI18n} from '@/components/i18n-provider'
import {auth} from '@/lib/firebase'
import {isOwnerEmail,OWNER_APP_ORIGIN} from '@/lib/music/owner-full-client'
import {languages,type Locale} from '@/lib/i18n'
import type {ArtistId} from '@/lib/music/catalog'
import {OwnerKaraokeClient,activeKaraokeWord,canSyncKaraoke,type LyricChoice,type LyricRecord} from '@/lib/music/owner-karaoke-client'
type User={uid:string;email:string|null;emailVerified:boolean;getIdToken:(forceRefresh?:boolean)=>Promise<string>}
export type KaraokePlayback={loaded:boolean;position:number;masterSha256:string|null;locale:Locale}
const labels={
 es:{language:'Idioma',select:'Elige la versión',view:'Ver letra',version:'Versión',missing:'Letra no disponible en este idioma.',pending:'Sincronización pendiente',synced:'Karaoke sincronizado',linked:'Reproduce esta versión para sincronizar.',loading:'Cargando letra…',unavailable:'Letra no disponible.',back:'Cambiar versión',partial:'Letra parcial',audioMissing:'Audio no disponible en este idioma'},
 en:{language:'Language',select:'Choose a version',view:'View lyrics',version:'Version',missing:'Lyrics unavailable in this language.',pending:'Synchronization pending',synced:'Synchronized karaoke',linked:'Play this version to synchronize.',loading:'Loading lyrics…',unavailable:'Lyrics unavailable.',back:'Change version',partial:'Partial lyrics',audioMissing:'Audio unavailable in this language'},
}
// Presentation only: Suno section/arrangement annotations are not sung lines.
export function cleanLyricPresentation(text:string){
  const marker=/^(?:(?:pre|post)[ -]?(?:chorus|coro)|(?:final|last|extended|último|ultimo|doble)[ -]?(?:chorus|coro|verse|verso|outro|intro|bridge|puente|solo)|intro|entrada|inicio|outro|salida|end|verse|verso|chorus|coro|bridge|puente|interlude|interludio|breakdown|instrumental|solo|guitar solo|drum solo|drum fill|spoken|backing vocals?|synth|keyboard|percussion|vocal|nayla|reflejo|reflection|final|risa suave|grito gutural|single, powerful female scream|massive, slow, heavy nu metal riff|guttural nu metal scream|a final echo of|a long, raw, painful female scream|female scream, long and wrenching|separate outro|exposed emotional live drum solo|one final deep drum hit|\d+(?:[–-]\d+)?(?:-bar| second)|keep the original drum solo|four measured calls|hold (?:the )?last (?:sung )?note|full band stays|original household-object percussion solo|real (?:acoustic )?drum kit enters)(?:$|[\s:;,.–—-]|\d)/iu
  return text.split(/\r?\n/).filter(line=>{
    const tag=line.trim().match(/^\[([^\[\]]+)\]$/u)
    return !tag||!marker.test(tag[1].trim())
  }).join('\n').replace(/\n{3,}/g,'\n\n').trim()
}
const durationLabel=(value:number)=>{const seconds=Math.round(value);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
export function OwnerKaraoke({user,artist,track,preferred,playback,fallback,onLanguageChange,hasAudio,art}:{user:User;artist:ArtistId;track:string;preferred?:Locale;playback?:KaraokePlayback;fallback:ReactNode;onLanguageChange?:(language:Locale)=>void;hasAudio?:(language:Locale)=>boolean;art?:string}){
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
  const unique=ordered.length===1&&['A','D','O','U','C','S'].includes(ordered[0].match)?ordered[0]:null
  // A sole documented recording for this exact track/language can open text.
  // Its master identity is still unverified, so never infer timestamps.
  useEffect(()=>{
    if(unique&&!selected&&!fetching&&!failure&&listFinished)select(unique)
  },[unique,selected,fetching,failure,listFinished])
  const changeLanguage=(next:Locale)=>{if(next===lyricLanguage)return;reset();setFailure(null);setLyricLanguage(next);onLanguageChange?.(next)}
  if(!identityCurrent())return <>{fallback}</>
  if(!listFinished)return <p role="status" className="music-lyrics-unavailable">{l.loading}</p>
  if(failure==='auth')return <p role="alert" className="music-lyrics-unavailable">{t(user.emailVerified?'musicOwnerAuthDenied':'musicOwnerEmailUnconfirmed')} <button type="button" className="music-text-button" onClick={()=>setRetry(v=>v+1)}>{t('retry')}</button></p>
  if(failure==='unavailable')return <p role="alert" className="music-lyrics-unavailable">{t('temporarilyUnavailable')} <button type="button" className="music-text-button" onClick={()=>setRetry(v=>v+1)}>{t('retry')}</button></p>
  if(!choices?.length)return <p className="music-lyrics-unavailable">{l.unavailable}</p>
  const sync=record?.language===lyricLanguage&&canSyncKaraoke(record,playback?.loaded===true,playback?.masterSha256,playback?.locale)
  return <div className="music-lyrics-content" data-private-karaoke style={art?{'--lyric-art':'url("'+art+'")'} as CSSProperties:undefined}>
    <div className="music-versions music-lyrics-versions" aria-label={l.language}><span>{l.language}</span>{sourceLanguages.map(item=><button key={item.code} type="button" aria-pressed={item.code===lyricLanguage} onClick={()=>changeLanguage(item.code)}>{item.code.toUpperCase()}</button>)}</div>
    {hasAudio&&!hasAudio(lyricLanguage)&&<small className="music-lyrics-status">{l.audioMissing}</small>}
    {!ordered.length?<p className="music-lyrics-unavailable">{l.missing}</p>:!selected?(unique?<p role="status" className="music-lyrics-unavailable">{l.loading}</p>:<div className="music-versions music-lyrics-versions" aria-label={l.select}>
      {ordered.length>1&&<span>{l.select}</span>}
      {ordered.map((item,index)=><button key={item.clipId} type="button" onClick={()=>select(item)}>{ordered.length===1?l.view:l.version+' '+(index+1)+' · '+durationLabel(item.sourceDuration)}</button>)}
    </div>):<>
      {ordered.length>1&&<div className="music-versions music-lyrics-versions"><button type="button" onClick={reset}>{l.back}</button></div>}
      {fetching?<p role="status" className="music-lyrics-unavailable">{l.loading}</p>:!record?<p role="status" className="music-lyrics-unavailable">{l.unavailable}</p>:<>
        {'BE'.includes(record.match)&&<small className="music-lyrics-status">{l.partial}</small>}
        <small className="music-lyrics-status" data-karaoke-mode={sync?'verified':'source-only'}>{sync?l.synced:record.masterSha256?l.linked:l.pending}</small>
        {sync&&playback?<KaraokeWords words={record.words} position={playback.position} language={record.language}/>:<div className="music-lyrics" lang={record.language}>{cleanLyricPresentation(record.sourceText)}</div>}
      </>}
    </>}
  </div>
}
function KaraokeWords({words,position,language}:{words:LyricRecord['words'];position:number;language:Locale}){
  const active=activeKaraokeWord(words,position),highlight=useRef<HTMLSpanElement|null>(null)
  useEffect(()=>{if(active>=0)highlight.current?.scrollIntoView({block:'nearest',behavior:'smooth'})},[active])
  return <div className="music-lyrics" lang={language} aria-label={languages.find(x=>x.code===language)?.name} >{words.map((w,i)=><span key={i} ref={i===active?highlight:null} aria-current={i===active?'true':undefined} style={i===active?{color:'#fff',background:'#7b4ce2',borderRadius:4,paddingInline:2}:undefined}>{w.word}</span>)}</div>
}

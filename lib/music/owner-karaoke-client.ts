import {isOwnerEmail,OWNER_APP_ORIGIN} from './owner-full-client'
import type {ArtistId} from './catalog'
import type {Locale} from '@/lib/i18n'
const clip=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/u
const sha=/^[a-f0-9]{64}$/u
const trackPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/u
const localeSet=new Set(['es','en','pt','de','fr','it','ja','ru','zh','ko'])
const matches=new Set(['S','C','D','B','L','P','T','O','A','U','E','R','H'])
type User={uid:string;email:string|null;emailVerified:boolean;getIdToken:(forceRefresh?:boolean)=>Promise<string>}
export type LyricChoice={clipId:string;language:Locale;sourceTitle:string;sourceDuration:number;match:string}
export type TimedWord={word:string;start:number;end:number}
export type LyricRecord=LyricChoice&{artist:ArtistId;track:string;sourceText:string;masterSha256:string|null;words:TimedWord[]}
const choice=(v:any):v is LyricChoice=>v&&typeof v==='object'&&typeof v.clipId==='string'&&clip.test(v.clipId)&&localeSet.has(v.language)&&typeof v.sourceTitle==='string'&&v.sourceTitle.length<=300&&
  typeof v.sourceDuration==='number'&&Number.isFinite(v.sourceDuration)&&v.sourceDuration>0&&v.sourceDuration<=1800&&matches.has(v.match)
export const activeKaraokeWord=(words:readonly TimedWord[],position:number)=>{
  if(!Number.isFinite(position)||position<0)return -1
  // Exact interval only: no invented lead-in, backfill in silence, or interpolation.
  for(let i=words.length-1;i>=0;i--)if(words[i].start<=position&&position<words[i].end)return i
  return -1
}
export const canSyncKaraoke=(record:LyricRecord|null,loaded:boolean,playingMasterSha:string|null|undefined,playingLocale:Locale|undefined)=>
  !!record&&loaded&&record.language===playingLocale&&typeof playingMasterSha==='string'&&record.masterSha256===playingMasterSha&&record.words.length>0
function parseChoices(v:any):LyricChoice[]|null{
  if(!v||!Array.isArray(v.choices)||v.choices.length>32)return null
  const ids=new Set<string>()
  for(const e of v.choices){if(!choice(e)||ids.has(e.clipId))return null;ids.add(e.clipId)}
  return v.choices
}
function parseRecord(v:any,selected:LyricChoice,artist:ArtistId,track:string):LyricRecord|null{
  if(!choice(v)||v.clipId!==selected.clipId||v.language!==selected.language||v.sourceTitle!==selected.sourceTitle||v.sourceDuration!==selected.sourceDuration||v.match!==selected.match)return null
  const r=v as LyricRecord
  if(r.artist!==artist||r.track!==track||typeof r.sourceText!=='string'||!r.sourceText.trim()||r.sourceText.length>40_000||!Array.isArray(r.words)||r.words.length>4000||
      (r.masterSha256!==null&&(typeof r.masterSha256!=='string'||!sha.test(r.masterSha256)))||(!r.masterSha256&&r.words.length))return null
  let prev=-1
  for(const w of r.words){
    if(!w||typeof w.word!=='string'||!w.word.length||w.word.length>1000||typeof w.start!=='number'||!Number.isFinite(w.start)||typeof w.end!=='number'||!Number.isFinite(w.end)||w.start<prev||w.start<0||w.end<w.start||w.end>1801)return null
    prev=w.start
  }
  return r
}
/** No local/session storage, cache, URL tokens, or request for non-owner accounts. */
export class OwnerKaraokeClient{
  private disposed=false
  private run:AbortController|null=null
  failure:'auth'|'unavailable'|null=null
  constructor(private user:User,private currentUser:()=>User|null|undefined,private origin:()=>string,private fetcher:typeof fetch=(input,init)=>fetch(input,init)){}
  allowed(){const current=this.currentUser();return !this.disposed&&this.origin()===OWNER_APP_ORIGIN&&isOwnerEmail(this.user)&&isOwnerEmail(current)&&current?.uid===this.user.uid}
  cancel(){this.run?.abort();this.run=null}
  destroy(){this.disposed=true;this.cancel()}
  private async request(path:string,maxBytes:number){
    this.failure=null
    if(!this.allowed()){this.failure='auth';return null}
    this.cancel();const ctrl=new AbortController();this.run=ctrl
    const timer=setTimeout(()=>ctrl.abort(),15_000)
    try{
      const requestFetch=this.fetcher
      let response:Response|null=null
      for(let attempt=0;attempt<2;attempt++){
        if(!this.allowed()||ctrl.signal.aborted)return null
        const token=await this.user.getIdToken(attempt===1)
        if(!this.allowed()||ctrl.signal.aborted)return null
        response=await requestFetch(path,{method:'GET',credentials:'same-origin',redirect:'error',cache:'no-store',signal:ctrl.signal,headers:{Authorization:'Bearer '+token}})
        if(!this.allowed()||ctrl.signal.aborted){await response.body?.cancel();return null}
        if(attempt===0&&(response.status===401||response.status===403)){await response.body?.cancel();continue}
        break
      }
      if(!response)return null
      if(response.status!==200)this.failure=response.status===401||response.status===403?'auth':'unavailable'
      if(response.status!==200||!response.body||!this.allowed()||ctrl.signal.aborted||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||'')||!/\bno-store\b/i.test(response.headers.get('cache-control')||'')){await response.body?.cancel();return null}
      const reader=response.body.getReader(),buf=new Uint8Array(maxBytes)
      let used=0
      try{
        while(true){const {done,value}=await reader.read();if(done)break;if(!this.allowed()||ctrl.signal.aborted||used+value.byteLength>maxBytes){await reader.cancel();return null};buf.set(value,used);used+=value.byteLength}
      }finally{reader.releaseLock()}
      if(!this.allowed()||ctrl.signal.aborted)return null
      return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,used)))
    }catch{this.failure??='unavailable';return null}finally{clearTimeout(timer);if(this.run===ctrl)this.run=null}
  }
  async list(artist:ArtistId,track:string){
    if(!['aria','joziel','nayla'].includes(artist)||track.length>80||!trackPattern.test(track))return null
    const v=await this.request('/api/music/owner/lyrics/'+artist+'/'+track,32_000)
    return this.allowed()?parseChoices(v):null
  }
  async record(artist:ArtistId,track:string,selected:LyricChoice){
    if(!choice(selected)||!['aria','joziel','nayla'].includes(artist)||track.length>80||!trackPattern.test(track))return null
    const v=await this.request('/api/music/owner/lyrics/'+artist+'/'+track+'/'+selected.language+'/'+selected.clipId,180_000)
    return this.allowed()?parseRecord(v,selected,artist,track):null
  }
}

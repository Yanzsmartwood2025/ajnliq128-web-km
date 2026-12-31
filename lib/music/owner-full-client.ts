import type {TrackRef} from './player-engine'
import {trackKey} from './player-engine'
export const OWNER_APP_ORIGIN='https://ajnliq128.com'
const OWNER_EMAIL='yanzsmartwood@gmail.com'
const PART=2_000_000,MAX_BYTES=16_000_000
const idPattern=/^(?:aria|joziel|nayla)\/[a-z0-9]+(?:-[a-z0-9]+)*\/(?:en|es)$/
const shaPattern=/^[a-f0-9]{64}$/
type OwnerUser={uid:string;email:string|null;emailVerified:boolean;getIdToken:(forceRefresh?:boolean)=>Promise<string>}
export type OwnerFullEntry={id:string;bytes:number;durationSeconds:number;sha256:string}
export type OwnerTransferFailure='M-AUTH'|'M-SERVER'|'M-HEADERS'|'M-LENGTH'|'M-INTEGRITY'|'M-NETWORK'|'M-TIMEOUT'|'M-DEVICE'
class OwnerTransferError extends Error {constructor(readonly code:OwnerTransferFailure){super(code)}}
export type OwnerAudioAsset={kind:'owner';url:string;durationSeconds:number;verified:true}
export const isOwnerEmail=(user:OwnerUser|null|undefined)=>!!user?.uid&&user.email?.trim().toLowerCase()===OWNER_EMAIL
export const isOwnerCandidate=(user:OwnerUser|null|undefined)=>!!user?.uid&&user.emailVerified===true&&user.email?.trim().toLowerCase()===OWNER_EMAIL
export function parseOwnerCatalog(value:unknown):Map<string,OwnerFullEntry>|null{
  if(!value||typeof value!=='object')return null
  const doc=value as {entries?:unknown;partBytes?:unknown}
  if(doc.partBytes!==PART||!Array.isArray(doc.entries)||doc.entries.length>256)return null
  const map=new Map<string,OwnerFullEntry>()
  for(const entry of doc.entries){
    if(!entry||typeof entry!=='object'||Object.keys(entry).sort().join(',')!=='bytes,durationSeconds,id,sha256'||typeof entry.id!=='string'||!idPattern.test(entry.id)||map.has(entry.id)||
      !Number.isSafeInteger(entry.bytes)||entry.bytes<1||entry.bytes>MAX_BYTES||typeof entry.durationSeconds!=='number'||!Number.isFinite(entry.durationSeconds)||entry.durationSeconds<=60||entry.durationSeconds>1800||typeof entry.sha256!=='string'||!shaPattern.test(entry.sha256))return null
    map.set(entry.id,{id:entry.id,bytes:entry.bytes,durationSeconds:entry.durationSeconds,sha256:entry.sha256})
  }
  return map
}
async function digest(bytes:ArrayBuffer){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}
/** Memory-only owner playback. Pure transport; auth and URL injection support synthetic QA. */
export class OwnerFullClient {
  private catalog=new Map<string,OwnerFullEntry>()
  private media:{id:string;asset:OwnerAudioAsset}|null=null
  private attempt:AbortController|null=null
  private disposed=false
  catalogFailure:'auth'|'unavailable'|null=null
  prepareFailure:OwnerTransferFailure|null=null
  constructor(private user:OwnerUser,private currentUser:()=>OwnerUser|null|undefined,private origin:()=>string,
    private fetcher:typeof fetch=(input,init)=>fetch(input,init),private makeUrl:(blob:Blob)=>string=blob=>URL.createObjectURL(blob),private revoke:(url:string)=>void=url=>URL.revokeObjectURL(url)){}
  // Request eligibility only. The fresh server token and owner record decide access.
  allowed(){const current=this.currentUser();return !this.disposed&&this.origin()===OWNER_APP_ORIGIN&&isOwnerEmail(this.user)&&isOwnerEmail(current)&&current?.uid===this.user.uid}
  entry(ref:TrackRef){return this.allowed()?this.catalog.get(trackKey(ref))??null:null}
  has(ref:TrackRef){return !!this.entry(ref)}
  resolve(ref:TrackRef){return this.allowed()&&this.media?.id===trackKey(ref)?this.media.asset:null}
  get activeId(){return this.media?.id??null}
  // Provenance only: never expose the reader URL/secret or return a hash for a stale owner session.
  get activeMasterSha256(){return this.allowed()&&this.media?this.catalog.get(this.media.id)?.sha256??null:null}
  async loadCatalog(){
    this.catalogFailure=null
    if(!this.allowed()){this.catalogFailure='auth';return false}
    this.cancel();const run=new AbortController();this.attempt=run
    try{
      const map=await this.request('/api/music/owner/catalog',run.signal,async r=>{
        if(r.status!==200||!r.body){this.catalogFailure=r.status===401||r.status===403?'auth':'unavailable';await r.body?.cancel();return null}
        const reader=r.body.getReader();const buf=new Uint8Array(64_000);let used=0
        try{while(true){const {done,value}=await reader.read();if(done)break;if(!this.allowed()||run.signal.aborted||used+value.byteLength>buf.length){await reader.cancel();return null};buf.set(value,used);used+=value.byteLength}}
        finally{reader.releaseLock()}
        return parseOwnerCatalog(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,used))))
      })
      if(!map||!map.size||!this.allowed()||run.signal.aborted){this.catalogFailure??='unavailable';return false}
      this.catalog=map;return true
    }catch{this.catalogFailure??='unavailable';return false}finally{if(this.attempt===run)this.attempt=null}
  }
  async prepare(ref:TrackRef){
    this.prepareFailure=null
    const id=trackKey(ref),entry=this.catalog.get(id)
    if(!this.allowed()||!entry){this.prepareFailure='M-AUTH';return false}
    if(this.media?.id===id)return true
    this.cancel();this.release();const run=new AbortController();this.attempt=run
    try{
      const bytes=new Uint8Array(entry.bytes)
      for(let i=0;i<Math.ceil(entry.bytes/PART);i++){
        if(!this.allowed()||run.signal.aborted)throw Error('account changed')
        const expected=Math.min(PART,entry.bytes-i*PART)
        await this.request('/api/music/owner/full/'+id+'/'+i,run.signal,async res=>{
        if(res.status!==200){await res.body?.cancel();throw new OwnerTransferError(res.status===401||res.status===403?'M-AUTH':'M-SERVER')}
        const declared=res.headers.get('content-length')
        // HTTP/2/CDN may omit Content-Length. A present value must match
        // exactly, and the stream's bounded length and final SHA are mandatory.
        if((declared!==null&&declared!==String(expected))||res.headers.get('x-ajn-music-part')!==String(i)||!/^application\/octet-stream(?:;|$)/i.test(res.headers.get('content-type')||'')||!res.body){await res.body?.cancel();throw new OwnerTransferError('M-HEADERS')}
        // Bound even malformed/chunked bodies; never allocate beyond pinned length.
        const reader=res.body.getReader();let loaded=0
        try{while(true){const {done,value}=await reader.read();if(done)break;if(!this.allowed()||run.signal.aborted||loaded+value.byteLength>expected){await reader.cancel();throw new OwnerTransferError('M-LENGTH')};bytes.set(value,i*PART+loaded);loaded+=value.byteLength}}
        finally{reader.releaseLock()}
        if(loaded!==expected)throw new OwnerTransferError('M-LENGTH')
        })
      }
      if(await digest(bytes.buffer)!==entry.sha256||!this.allowed()||run.signal.aborted)throw new OwnerTransferError('M-INTEGRITY')
      const url=this.makeUrl(new Blob([bytes.buffer],{type:'audio/mpeg'}))
      if(!url.startsWith('blob:')){this.revoke(url);throw new OwnerTransferError('M-DEVICE')}
      if(this.disposed||run.signal.aborted){this.revoke(url);return false}
      this.media={id,asset:{kind:'owner',url,durationSeconds:entry.durationSeconds,verified:true}}
      return true
    }catch(error){this.prepareFailure=error instanceof OwnerTransferError?error.code:'M-NETWORK';return false}finally{if(this.attempt===run)this.attempt=null}
  }
  private async request<T>(path:string,signal:AbortSignal,consume:(response:Response)=>Promise<T>){
    if(!this.allowed()||signal.aborted)throw Error('account changed')
    const ctrl=new AbortController(),abort=()=>ctrl.abort()
    signal.addEventListener('abort',abort,{once:true})
    const timer=setTimeout(abort,25_000)
    try{
      // Native Window.fetch throws Illegal invocation if used as an object method.
      const requestFetch=this.fetcher
      for(let attempt=0;attempt<2;attempt++){
        if(!this.allowed()||signal.aborted||ctrl.signal.aborted)throw Error('account changed')
        const token=await this.user.getIdToken(attempt===1)
        if(!this.allowed()||signal.aborted||ctrl.signal.aborted)throw Error('account changed')
        const response=await requestFetch(path,{method:'GET',credentials:'same-origin',redirect:'error',cache:'no-store',signal:ctrl.signal,headers:{Authorization:'Bearer '+token}})
        if(!this.allowed()||signal.aborted||ctrl.signal.aborted){await response.body?.cancel();throw Error('account changed')}
        // Retry only an explicit auth denial, once, with a fresh SDK token.
        if(attempt===0&&(response.status===401||response.status===403)){await response.body?.cancel();continue}
        return await consume(response)
      }
      throw new OwnerTransferError('M-SERVER')
    }catch(error){if(ctrl.signal.aborted&&!signal.aborted)throw new OwnerTransferError('M-TIMEOUT');throw error}finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
  }
  cancel(){this.attempt?.abort();this.attempt=null}
  release(){if(this.media){this.revoke(this.media.asset.url);this.media=null}}
  destroy(){this.disposed=true;this.cancel();this.release();this.catalog.clear()}
}

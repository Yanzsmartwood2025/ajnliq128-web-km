export const OWNER_SESSION_PATH='/api/music/owner/session'
export const OWNER_AVAILABILITY_PATH='/api/music/owner/availability'
export const OWNER_STATUS_PATH='/api/owner/status'
export const OWNER_CLIENT_LIFETIME_MS=19*60*1000+50_000
export const OWNER_CLEAR_EVENT='ajn:owner-music-clear'
export const OWNER_CLEAR_CHANNEL='ajn-owner-music-session'
export type OwnerProblem='reauth'|'expired'|'unavailable'|'playback'|null
export type OwnerIdentity={uid:string;getIdToken:(force?:boolean)=>Promise<string>;reauthenticate:()=>Promise<void>}
export type OwnerSnapshot={owner:boolean;checking:boolean;busy:boolean;active:boolean;expiresAt:number;availability:ReadonlyMap<string,number>;problem:OwnerProblem}
export const emptyOwnerSnapshot:OwnerSnapshot={owner:false,checking:false,busy:false,active:false,expiresAt:0,availability:new Map(),problem:null}
const routeId=/^(aria|joziel|nayla)\/[a-z0-9]+(?:-[a-z0-9]+)*\/(es|en)$/u
export function parseAvailability(value:unknown):ReadonlyMap<string,number>|null{
  if(!value||typeof value!=='object'||!('full' in value)||!Array.isArray(value.full)||value.full.length<1||value.full.length>256)return null
  const result=new Map<string,number>()
  for(const entry of value.full){
    if(!entry||Object.getPrototypeOf(entry)!==Object.prototype||Object.keys(entry).sort().join(',')!=='durationSeconds,id')return null
    if(typeof entry.id!=='string'||entry.id.length>128||!routeId.test(entry.id)||result.has(entry.id)||typeof entry.durationSeconds!=='number'||!Number.isFinite(entry.durationSeconds)||entry.durationSeconds<=60||entry.durationSeconds>1800)return null
    result.set(entry.id,entry.durationSeconds)
  }
  return result
}
const secureFetch=(method:string,headers?:Record<string,string>):RequestInit=>({method,credentials:'same-origin',cache:'no-store',redirect:'error',headers,signal:AbortSignal.timeout(10_000)})
export async function clearOwnerCookie(fetcher:typeof fetch=fetch):Promise<boolean>{
  try{return (await fetcher(OWNER_SESSION_PATH,{...secureFetch('DELETE'),signal:AbortSignal.timeout(3000)})).ok}catch{return false}
}
export type OwnerPlaybackAsset={kind:'owner';url:string;durationSeconds:number;verified:true}
/** In-memory UI session only. Server-side Firebase policy grants every protected request. */
export class OwnerMusicClient {
  private state:OwnerSnapshot=emptyOwnerSnapshot
  private identity:OwnerIdentity|null|undefined=undefined
  private generation=0
  private tail:Promise<unknown>=Promise.resolve()
  private listeners=new Set<()=>void>()
  constructor(private fetcher:typeof fetch=fetch,private now=()=>Date.now()){}
  getSnapshot=()=>this.state
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return ()=>{this.listeners.delete(listener)}}
  private publish(next:Partial<OwnerSnapshot>){this.state={...this.state,...next};for(const listen of this.listeners)listen()}
  private current(generation:number,uid:string){return generation===this.generation&&this.identity?.uid===uid}
  private mutate<T>(action:()=>Promise<T>):Promise<T>{const operation=this.tail.then(action,action);this.tail=operation.catch(()=>{});return operation}
  private clearLocal(problem:OwnerProblem=null){this.publish({active:false,expiresAt:0,availability:new Map(),busy:false,problem})}
  setIdentity(identity:OwnerIdentity|null){
    const previous=this.identity
    if(previous!==undefined&&previous?.uid===identity?.uid){this.identity=identity;return}
    this.identity=identity
    const generation=++this.generation
    this.publish({...emptyOwnerSnapshot,availability:new Map(),checking:!!identity})
    if(!identity||previous!==undefined)void this.mutate(()=>clearOwnerCookie(this.fetcher))
    if(!identity)return
    const uid=identity.uid
    void (async()=>{
      try{
        const token=await identity.getIdToken()
        if(!this.current(generation,uid))return
        const response=await this.fetcher(OWNER_STATUS_PATH,secureFetch('GET',{Authorization:'Bearer '+token}))
        const result=response.ok?await response.json():null
        if(!this.current(generation,uid))return
        const owner=result?.owner===true
        this.publish({checking:false,owner})
        if(!owner)void this.mutate(()=>clearOwnerCookie(this.fetcher))
      }catch{if(this.current(generation,uid)){this.publish({checking:false,owner:false});void this.mutate(()=>clearOwnerCookie(this.fetcher))}}
    })()
  }
  isActive(){return !!this.identity&&this.state.owner&&this.state.active&&this.now()<this.state.expiresAt}
  ownerAsset(id:string):OwnerPlaybackAsset|null{
    if(!this.isActive()||!routeId.test(id))return null
    const durationSeconds=this.state.availability.get(id)
    return durationSeconds?{kind:'owner',verified:true,durationSeconds,url:'/api/music/owner/play/'+id}:null
  }
  async enable(reauthenticate=false):Promise<boolean>{
    const identity=this.identity
    if(!identity||!this.state.owner||this.state.busy)return false
    if(this.isActive())return true
    const generation=++this.generation,uid=identity.uid
    this.clearLocal();this.publish({busy:true})
    // Pop-up, if needed, opened through explicit click before asynchronous fetch.
    try{if(reauthenticate)await identity.reauthenticate()}
    catch{if(this.current(generation,uid))this.publish({busy:false,problem:'reauth'});return false}
    return this.mutate(async()=>{
      if(!this.current(generation,uid))return false
      try{
        const token=await identity.getIdToken(reauthenticate)
        if(!this.current(generation,uid))return false
        const response=await this.fetcher(OWNER_SESSION_PATH,secureFetch('POST',{Authorization:'Bearer '+token}))
        if(!this.current(generation,uid)){await clearOwnerCookie(this.fetcher);return false}
        const reply=await response.json().catch(()=>null)
        if(!this.current(generation,uid)){await clearOwnerCookie(this.fetcher);return false}
        if(!response.ok||reply?.session!==true){
          await clearOwnerCookie(this.fetcher)
          if(this.current(generation,uid))this.publish({busy:false,owner:response.status===403?false:this.state.owner,problem:reply?.recentSignInRequired===true&&response.status===401?'reauth':'unavailable'})
          return false
        }
        const expiresAt=this.now()+OWNER_CLIENT_LIFETIME_MS
        const catalogResponse=await this.fetcher(OWNER_AVAILABILITY_PATH,secureFetch('GET'))
        const availability=catalogResponse.ok?parseAvailability(await catalogResponse.json()):null
        if(!this.current(generation,uid)||!availability){await clearOwnerCookie(this.fetcher);if(this.current(generation,uid))this.publish({busy:false,problem:'unavailable'});return false}
        this.publish({busy:false,active:true,availability,expiresAt,problem:null});return true
      }catch{await clearOwnerCookie(this.fetcher);if(this.current(generation,uid))this.publish({busy:false,problem:'unavailable'});return false}
    })
  }
  disable(problem:OwnerProblem=null,clearOwner=false):Promise<boolean>{
    ++this.generation;this.clearLocal(problem)
    if(clearOwner)this.publish({owner:false,checking:false})
    return this.mutate(()=>clearOwnerCookie(this.fetcher))
  }
  expire(){if(this.state.active&&!this.isActive())void this.disable('expired')}
}
export async function clearOwnerMusicBeforeSignOut(){
  if(typeof window!=='undefined'){
    window.dispatchEvent(new Event(OWNER_CLEAR_EVENT))
    try{const channel=new BroadcastChannel(OWNER_CLEAR_CHANNEL);channel.postMessage('clear');channel.close()}catch{}
  }
  await clearOwnerCookie()
}

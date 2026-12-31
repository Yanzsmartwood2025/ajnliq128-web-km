import type { Locale } from '@/lib/i18n'
import type { ArtistId, AudioAsset } from './catalog'
import type { OwnerAudioAsset } from './owner-full-client'

export type TrackRef = { artist: ArtistId; trackId: string; locale: Locale }
export type QueueItem = { id: number; ref: TrackRef }
export type RepeatMode = 'off'|'all'|'one'
export type PlaybackError = 'unavailable'|'failed'|'invalid-media'
export type PlayerSnapshot = {
  current: QueueItem|null; queue: QueueItem[]; history: QueueItem[]
  playing: boolean; pending: boolean; loaded: boolean; position: number; duration: number
  volume: number; muted: boolean; repeat: RepeatMode; shuffle: boolean; error: PlaybackError|null
}
export function initialPlayerSnapshot(): PlayerSnapshot {
  return {current:null,queue:[],history:[],playing:false,pending:false,loaded:false,position:0,duration:0,volume:1,muted:false,repeat:'off',shuffle:false,error:null}
}
export const trackKey = (ref: TrackRef) => ref.artist+'/'+ref.trackId+'/'+ref.locale
export const favoriteKey = (ref: TrackRef) => ref.artist+'/'+ref.trackId
const same = (a:TrackRef,b:TrackRef)=>trackKey(a)===trackKey(b)
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,Number.isFinite(n)?n:min))
const MAX_QUEUE=200

export type AudioPort = Pick<HTMLAudioElement,'src'|'currentSrc'|'currentTime'|'duration'|'paused'|'ended'|'volume'|'muted'|'playbackRate'|'getAttribute'|'removeAttribute'|'load'|'pause'|'play'>
type Resolver=(ref:TrackRef)=>AudioAsset|OwnerAudioAsset|null

/** Owns transport/queue state, not a second audio element. All source assignments pass through the injected canonical publicPlayback resolver. */
export class MusicTransport {
  private state:PlayerSnapshot=initialPlayerSnapshot()
  private seq=0
  private nextId=0
  private source=''
  private destroyed=false
  private finishing=false
  private preShuffleOrder:number[]=[]
  constructor(private audio: AudioPort, private resolve:Resolver, private onChange:(state:PlayerSnapshot)=>void, private random=()=>Math.random(),private deferResume?:(ref:TrackRef)=>boolean,private canPrepare?:(ref:TrackRef)=>boolean){}
  getSnapshot=()=>this.state
  private change(patch:Partial<PlayerSnapshot>){if(this.destroyed)return; this.state={...this.state,...patch};this.onChange(this.state)}
  private entry(ref:TrackRef):QueueItem{return {id:++this.nextId,ref:{...ref}}}
  private asset(ref:TrackRef|null){
    if(!ref)return null
    try{const asset=this.resolve(ref)
      if(!asset?.verified||!Number.isFinite(asset.durationSeconds)||asset.durationSeconds<=0||
        !['free','preview','owner'].includes(asset.kind)|| (asset.kind==='owner'&&(!asset.url.startsWith('blob:')||asset.durationSeconds<=60||asset.durationSeconds>1800))|| (asset.kind==='preview'&&asset.durationSeconds>60))return null
      return asset
    }catch{return null}
  }
  private available(ref:TrackRef){return !!this.asset(ref)||!!this.canPrepare?.(ref)}
  private currentAsset(){return this.asset(this.state.current?.ref??null)}
  private unload(){
    this.seq++
    const hadSource=!!this.source||!!this.audio.getAttribute('src')
    this.source=''
    if(hadSource)try{this.audio.pause();this.audio.removeAttribute('src');this.audio.load()}catch{}
  }
  private shuffled(items:QueueItem[]){
    const out=[...items]
    for(let i=out.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(this.random()*(i+1))));[out[i],out[j]]=[out[j],out[i]]}
    return out
  }
  private matchingSource(){
    if(!this.source||this.audio.getAttribute('src')!==this.source)return false
    if(!this.audio.currentSrc)return true
    try{return new URL(this.audio.currentSrc,'https://local.invalid').href===new URL(this.source,typeof location!=='undefined'?location.href:'https://local.invalid').href}catch{return this.audio.currentSrc===this.source}
  }
  private limit(asset=this.currentAsset()){
    if(!asset)return 0
    const actual=this.audio.duration
    return Math.max(0,Math.min(asset.durationSeconds,asset.kind==='preview'?60:Infinity,this.matchingSource()&&Number.isFinite(actual)&&actual>0?actual:Infinity))
  }
  private rejectMedia(){this.unload();this.change({loaded:false,playing:false,pending:false,position:0,duration:0,error:'invalid-media'})}
  private validRuntimeMedia(){
    const asset=this.currentAsset()
    if(!asset||!this.matchingSource())return false
    const d=this.audio.duration
    // The release gate measures the real file separately. Reject an unexpected longer response too.
    if(asset.kind==='preview'&&Number.isFinite(d)&&(d>60.05||d>asset.durationSeconds+.1)){this.rejectMedia();return false}
    return true
  }
  select(ref:TrackRef){
    if(this.state.current&&same(this.state.current.ref,ref))return
    if(this.state.playing||this.state.pending)return
    this.unload();const asset=this.asset(ref)
    this.change({current:this.entry(ref),position:0,duration:asset?.durationSeconds??0,loaded:false,playing:false,pending:false,error:asset||this.canPrepare?.(ref)?null:'unavailable'})
  }
  prepareOwner(ref:TrackRef,context:TrackRef[]=[]){
    const asset=this.asset(ref)
    if(!asset||asset.kind!=='owner')return false
    this.unload();this.buildContext(ref,context)
    return true
  }
  play(ref:TrackRef, context:TrackRef[]=[]){
    if(!this.available(ref)){if(!this.state.playing&&!this.state.pending)this.select(ref);return false}
    if(this.state.current&&same(this.state.current.ref,ref)){
      if(!this.state.queue.length&&context.length>1&&this.state.history.length===0){
        this.buildContext(ref,context)
      }
      return this.resume()
    }
    this.unload()
    this.buildContext(ref,context)
    return this.resume()
  }
  private buildContext(ref:TrackRef,context:TrackRef[]){
    const unique=context.filter((r,i,all)=>i<MAX_QUEUE&&this.available(r)&&all.findIndex(x=>same(x,r))===i)
    if(!unique.some(r=>same(r,ref)))unique.unshift(ref)
    const rows=unique.map(r=>this.entry(r)),index=rows.findIndex(r=>same(r.ref,ref))
    const future=rows.slice(index+1)
    this.preShuffleOrder=future.map(x=>x.id)
    this.change({current:rows[index],history:rows.slice(0,index),queue:this.state.shuffle?this.shuffled(future):future,playing:false,pending:false,loaded:false,position:0,duration:this.asset(ref)?.durationSeconds??0,error:null})
  }
  setOwnerExpectedDuration(ref:TrackRef,duration:number){
    if(!this.state.current||!same(this.state.current.ref,ref)||this.state.loaded||!this.canPrepare?.(ref)||!Number.isFinite(duration)||duration<=60||duration>1800)return false
    this.change({duration,position:0,error:null});return true
  }
  refreshOwnerCurrent(){
    const asset=this.currentAsset()
    if(asset?.kind!=='owner')return false
    this.unload();this.change({loaded:false,playing:false,pending:false,position:0,duration:asset.durationSeconds,error:null});return true
  }
  resume(){
    if(this.destroyed)return false
    if(this.state.current&&this.deferResume?.(this.state.current.ref))return true
    const asset=this.currentAsset()
    if(!asset){this.change({error:'unavailable'});return false}
    if((this.state.pending||this.state.playing&&!this.audio.paused)&&this.source===asset.url)return true
    if(this.source!==asset.url||this.audio.getAttribute('src')!==asset.url){
      this.unload()
      try{this.audio.src=asset.url;this.source=asset.url}catch{this.change({error:'failed'});return false}
      this.change({position:0,duration:asset.durationSeconds,loaded:true})
    }else if(this.state.position>=this.limit(asset)&&this.limit(asset)>0){try{this.audio.currentTime=0}catch{}this.change({position:0})}
    if(this.source!==asset.url)return false
    const ticket=++this.seq
    this.change({pending:true,error:null})
    // Do not await before calling play; initial requests stay inside the user's gesture.
    try {
      const started=this.audio.play()
      void Promise.resolve(started).then(()=>{
        if(ticket!==this.seq||this.destroyed)return
        this.change({pending:false,playing:!this.audio.paused})
      }).catch(()=>{if(ticket===this.seq&&!this.destroyed)this.change({pending:false,playing:false,error:'failed'})})
      return true
    }catch{if(ticket===this.seq)this.change({pending:false,playing:false,error:'failed'});return false}
  }
  pause(){this.seq++;try{this.audio.pause()}catch{}this.change({pending:false,playing:false})}
  toggle(){return this.state.playing||this.state.pending?(this.pause(),true):this.resume()}
  stop(){this.unload();this.change({loaded:false,playing:false,pending:false,position:0,duration:this.currentAsset()?.durationSeconds??0,error:null})}
  enqueue(ref:TrackRef){
    if(!this.available(ref)||this.state.queue.length>=MAX_QUEUE)return false
    const item=this.entry(ref);this.preShuffleOrder.push(item.id)
    this.change({queue:[...this.state.queue,item]})
    return true
  }
  remove(id:number){this.preShuffleOrder=this.preShuffleOrder.filter(x=>x!==id);this.change({queue:this.state.queue.filter(row=>row.id!==id)})}
  reorder(id:number,direction:-1|1){
    const list=[...this.state.queue],i=list.findIndex(row=>row.id===id),j=i+direction
    if(i<0||j<0||j>=list.length)return
    ;[list[i],list[j]]=[list[j],list[i]];this.preShuffleOrder=list.map(x=>x.id);this.change({queue:list})
  }
  clearQueue(){this.preShuffleOrder=[];this.change({queue:[]})}
  playQueued(id:number){
    const i=this.state.queue.findIndex(item=>item.id===id&&this.available(item.ref));if(i<0)return false
    const current=this.state.current, chosen=this.state.queue[i]
    this.unload()
    // Keep other explicitly queued entries; choosing one does not silently delete the rest.
    this.change({current:chosen,queue:this.state.queue.filter(x=>x.id!==id),history:current?[...this.state.history,current].slice(-MAX_QUEUE):this.state.history,position:0,duration:this.asset(chosen.ref)?.durationSeconds??0,loaded:false,playing:false,pending:false,error:null})
    return this.resume()
  }
  setRepeat(mode:RepeatMode){if(['off','all','one'].includes(mode))this.change({repeat:mode})}
  cycleRepeat(){this.setRepeat(this.state.repeat==='off'?'all':this.state.repeat==='all'?'one':'off')}
  setShuffle(enabled:boolean){
    if(enabled===this.state.shuffle)return
    if(enabled)this.preShuffleOrder=this.state.queue.map(x=>x.id)
    const rank=(id:number)=>{const i=this.preShuffleOrder.indexOf(id);return i<0?Number.MAX_SAFE_INTEGER:i}
    this.change({shuffle:enabled,queue:enabled?this.shuffled(this.state.queue):[...this.state.queue].sort((a,b)=>rank(a.id)-rank(b.id))})
  }
  private nextEntry(manual:boolean){
    const q=this.state.queue.filter(item=>this.available(item.ref))
    let next=q[0],future=q.slice(1),history=this.state.history
    const current=this.state.current
    if(next&&current)history=[...history,current].slice(-MAX_QUEUE)
    else if(!next&&this.state.repeat==='all'){
      let cycle=[...history,...(current?[current]:[])].filter(item=>this.available(item.ref))
      if(this.state.shuffle&&cycle.length>1){cycle=this.shuffled(cycle);if(current&&cycle[0]?.id===current.id){cycle.push(cycle.shift()!)}}
      next=cycle[0];future=cycle.slice(1);history=[]
    }
    if(!next){if(!manual){this.pause();this.change({position:this.limit(),queue:[]})}return false}
    this.unload()
    this.change({current:next,queue:future,history,position:0,duration:this.asset(next.ref)?.durationSeconds??0,playing:false,pending:false,loaded:false,error:null})
    return this.resume()
  }
  next(){return this.nextEntry(true)}
  previous(){
    if(!this.state.current)return false
    if(this.state.position>3){this.seek(0);return true}
    const history=this.state.history.filter(item=>this.available(item.ref))
    const previous=history[history.length-1]
    if(!previous){this.seek(0);return !!this.currentAsset()}
    const future=[this.state.current,...this.state.queue]
    this.unload()
    this.change({current:previous,queue:future.slice(0,MAX_QUEUE),history:history.slice(0,-1),position:0,duration:this.asset(previous.ref)?.durationSeconds??0,playing:false,pending:false,loaded:false,error:null})
    return this.resume()
  }
  seek(value:number){
    if(!this.state.loaded||!this.currentAsset()||!this.matchingSource()||!Number.isFinite(value))return false
    const duration=this.limit(),target=clamp(value,0,duration)
    try{this.audio.currentTime=target;this.change({position:target,duration});return true}catch{return false}
  }
  seekBy(offset:number){return this.seek(this.state.position+offset)}
  setVolume(value:number){
    const volume=clamp(value,0,1);try{this.audio.volume=volume}catch{}
    this.change({volume:Number.isFinite(this.audio.volume)?this.audio.volume:volume})
  }
  setMuted(muted:boolean){try{this.audio.muted=muted}catch{}this.change({muted:!!this.audio.muted})}
  toggleMuted(){this.setMuted(!this.state.muted)}
  hydratePreferences(volume:number,muted:boolean){this.setVolume(volume);this.setMuted(muted)}
  private ended(){
    if(this.finishing||!this.state.loaded||!this.currentAsset())return
    this.finishing=true
    try{
      if(this.state.repeat==='one'){this.seek(0);this.change({playing:false,pending:false});this.resume()}
      else this.nextEntry(false)
    }finally{this.finishing=false}
  }
  event(type:'play'|'playing'|'pause'|'ended'|'error'|'timeupdate'|'loadedmetadata'|'durationchange'|'volumechange'|'waiting'|'seeking'|'seeked'){
    if(this.destroyed)return
    if(type==='volumechange'){this.change({volume:this.audio.volume,muted:this.audio.muted});return}
    if(type==='error'){
      if(this.matchingSource()){this.seq++;this.change({error:'failed',playing:false,pending:false})}
      return
    }
    if(!this.source||!this.validRuntimeMedia())return
    if(type==='play'||type==='playing'){this.change({playing:!this.audio.paused,pending:false,error:null});return}
    if(type==='pause'){if(this.audio.paused)this.change({playing:false,pending:false});return}
    if(type==='waiting'){if(!this.audio.paused)this.change({pending:true});return}
    if(type==='ended'){this.ended();return}
    const duration=this.limit(),position=clamp(this.audio.currentTime,0,duration)
    this.change({duration,position})
    // Fail-safe preview boundary even if a native ended event arrives late.
    if(this.currentAsset()?.kind==='preview'&&duration>0&&this.audio.currentTime>=duration&&!this.audio.ended&&!this.audio.paused){this.ended()}
  }
  destroy(){if(this.destroyed)return;this.unload();this.destroyed=true}
}

export const MUSIC_PREF_KEY='ajnliq128_music_preferences_v1'
export type MusicPreferences={volume:number;muted:boolean;favorites:string[]}
export function loadMusicPreferences(storage:Pick<Storage,'getItem'>):MusicPreferences{
  try{
    const raw=JSON.parse(storage.getItem(MUSIC_PREF_KEY)||'{}')
    return {volume:typeof raw.volume==='number'?clamp(raw.volume,0,1):1,muted:raw.muted===true,
      favorites:Array.isArray(raw.favorites)?[...new Set<string>(raw.favorites.filter((x:unknown):x is string=>typeof x==='string'&&/^(aria|joziel|nayla)\/[a-z0-9-]+$/.test(x)))].slice(0,MAX_QUEUE):[]}
  }catch{return {volume:1,muted:false,favorites:[]}}
}
export function saveMusicPreferences(storage:Pick<Storage,'setItem'>, prefs:MusicPreferences){
  try{storage.setItem(MUSIC_PREF_KEY,JSON.stringify(prefs))}catch{}
}

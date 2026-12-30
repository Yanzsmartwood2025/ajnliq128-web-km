export type SessionTrack = { key:string; title:string; artist:string; album:string; artwork?:string }
export type SessionSnapshot = { track:SessionTrack|null; playing:boolean; duration:number;position:number; playbackRate?:number }
type SessionPort = Pick<MediaSession,'setActionHandler'|'metadata'|'playbackState'> & Partial<Pick<MediaSession,'setPositionState'>>
export type SessionControls = {
  play:()=>void;pause:()=>void;stop:()=>void;previous:()=>void;next:()=>void;seek:(value:number)=>void;seekBy:(value:number)=>void
}
const actions:MediaSessionAction[]=['play','pause','previoustrack','nexttrack','seekbackward','seekforward','seekto','stop']
/** Optional OS media controls. Each browser capability is probed independently and exceptions do not break transport. */
export function createMediaSessionBridge(session:SessionPort|null, controls:SessionControls, metadata:(value:MediaMetadataInit)=>MediaMetadata|null){
  let active=false,lastKey='',lastState:'none'|'paused'|'playing'='none',lastPosition=''
  const safe=(fn:()=>void)=>{try{fn()}catch{/* unsupported in this browser */}}
  const handlers:Record<string,MediaSessionActionHandler>={
    play:()=>controls.play(), pause:()=>controls.pause(),stop:()=>controls.stop(),
    previoustrack:()=>controls.previous(),nexttrack:()=>controls.next(),
    seekbackward:details=>controls.seekBy(-(Number.isFinite(details.seekOffset)?details.seekOffset!:10)),
    seekforward:details=>controls.seekBy(Number.isFinite(details.seekOffset)?details.seekOffset!:10),
    seekto:details=>{if(typeof details.seekTime==='number'&&Number.isFinite(details.seekTime))controls.seek(details.seekTime)}
  }
  const clear=()=>{
    if(!session||!active)return
    for(const action of actions)safe(()=>session.setActionHandler(action,null))
    safe(()=>{session.metadata=null});safe(()=>{session.playbackState='none'});safe(()=>session.setPositionState?.())
    active=false;lastKey='';lastState='none';lastPosition=''
  }
  return {
    update(snapshot:SessionSnapshot){
      if(!session)return
      if(!snapshot.track){clear();return}
      if(!active){active=true;for(const action of actions)safe(()=>session.setActionHandler(action,handlers[action]))}
      const track=snapshot.track
      const key=JSON.stringify([track.key,track.title,track.artist,track.album,track.artwork])
      if(key!==lastKey){lastKey=key;safe(()=>{session.metadata=metadata({title:track.title,artist:track.artist,album:track.album,artwork:track.artwork?[{src:track.artwork}]:[]})})}
      const state=snapshot.playing?'playing':'paused'
      if(state!==lastState){lastState=state;safe(()=>{session.playbackState=state})}
      if(Number.isFinite(snapshot.duration)&&snapshot.duration>0&&Number.isFinite(snapshot.position)){
        const position=Math.min(snapshot.duration,Math.max(0,snapshot.position)),rate=Number.isFinite(snapshot.playbackRate)&&snapshot.playbackRate!>0?snapshot.playbackRate!:1
        // Native progression runs itself; only publish coarse updates, seek and state changes.
        const stamp=[snapshot.duration,Math.floor(position),state,rate].join('/')
        if(stamp!==lastPosition){lastPosition=stamp;safe(()=>session.setPositionState?.({duration:snapshot.duration,position,playbackRate:rate}))}
      }else if(lastPosition){lastPosition='';safe(()=>session.setPositionState?.())}
    },
    destroy:clear
  }
}

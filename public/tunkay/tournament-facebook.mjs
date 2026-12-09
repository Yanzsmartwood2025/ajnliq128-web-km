export function concertAdRequest(payload,wait=60000){
 if(window.parent===window)return Promise.resolve({ok:false})
 return new Promise(resolve=>{
  const bus=new MessageChannel()
  let done=false
  let timer=setTimeout(()=>finish({ok:false}),wait)
  function finish(value){if(done)return;done=true;clearTimeout(timer);bus.port1.close();resolve(value??{ok:false})}
  bus.port1.onmessage=e=>finish(e.data)
  try{window.parent.postMessage({type:'tunkay-tournament-facebook',...payload},location.origin,[bus.port2])}
  catch{finish({ok:false})}
 })
}
export function createConcertAdQueue({video,request=concertAdRequest,onClip=()=>{},onMuted=()=>{},onComplete=()=>{},onUnavailable=()=>{},setTimer=setTimeout,clearTimer=clearTimeout}){
 let generation=0,attempt=0,active=false,paused=false,queue=[],cursor=0,played=false,loadTimer
 const clear=()=>{
  clearTimer(loadTimer)
  video.onended=video.onerror=video.onplaying=video.ontimeupdate=null
  video.pause();video.hidden=true;onMuted(false)
  if(video.hasAttribute('src')){video.removeAttribute('src');video.load()}
 }
 const stop=()=>{generation++;attempt++;active=false;queue=[];clear()}
 async function play(id,pass){
  if(!active||id!==generation||pass!==attempt||paused)return
  try{await video.play()}catch{
   if(id!==generation||pass!==attempt||!active||paused)return
   video.muted=true
   onMuted(true)
   try{await video.play()}catch{}
  }
 }
 function show(id){
  if(id!==generation||!active)return
  const pass=++attempt
  clear()
  const clip=queue[cursor]
  if(!clip){active=false;played?onComplete():onUnavailable();return}
  let playbackStarted=false,lastPosition=0
  const settle=(outcome)=>{
   if(id!==generation||pass!==attempt||!active)return
   if(outcome==='played')played=true
   if(clip.receipt)void request({action:'outcome',receipt:clip.receipt,outcome},4500).catch(()=>{})
   cursor++;show(id)
  }
  onClip(clip)
  video.muted=false;video.hidden=false
  const watchdog=(ms)=>{clearTimer(loadTimer);loadTimer=setTimer(()=>{if(!active||id!==generation||pass!==attempt)return;if(paused){watchdog(ms);return}settle('failed')},ms)}
  video.onplaying=()=>{playbackStarted=true;watchdog(20000)}
  video.ontimeupdate=()=>{if(Number.isFinite(video.currentTime)&&video.currentTime>lastPosition+.1){lastPosition=video.currentTime;watchdog(20000)}}
  video.onended=()=>{if(playbackStarted)settle('played')}
  video.onerror=()=>settle('failed')
  video.src=clip.url
  watchdog(12000)
  void play(id,pass)
 }
 return {
  stop,
  pause(value){paused=Boolean(value);if(!active)return;if(paused)video.pause();else if(!video.hidden)void play(generation,attempt)},
  unmute(){if(!active||video.hidden)return;video.muted=false;onMuted(false);void play(generation,attempt)},
  start(clips){stop();active=true;queue=clips;cursor=0;played=false;show(generation)},
 }
}

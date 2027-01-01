// Private candidate: parent-only, no media bytes, URL or token ever returned to iframe.
// The injected client MUST be OwnerFullClient (same-origin owner-authenticated transport).
export const ARIA_MASTER_PIN=Object.freeze({id:'aria/digital-signal/en',bytes:5791148,durationSeconds:241.272,sha256:'51bf606207b4519eafc79df2fd9953ef698ec2d964c3ad3fda5ae402500f835f'})
export const ARIA_MASTER_REF=Object.freeze({artist:'aria',trackId:'digital-signal',locale:'en'})
export const REQUEST='AJN_ARIA_MASTER_V1',STATE='AJN_ARIA_MASTER_STATE_V1';
const actions=new Set(['prepare','play','pause','resume','stop','mix']);
const mixKeys=['masterVolume','musicVolume','muted','ducked'];
const okNum=x=>Number.isFinite(x)&&x>=0&&x<=100;
const validMix=m=>mixKeys.every(k=>m[k]===undefined||(k.endsWith('Volume')?okNum(m[k]):typeof m[k]==='boolean'));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo));
const validNonce=n=>typeof n==='string'&&/^[A-Za-z0-9_-]{22,86}$/.test(n);
export function createAriaMasterChannel({nonce,getWindow,isCurrent,client,audio,visible=()=>!document.hidden,notify=()=>{}}={}){
 if(!validNonce(nonce)||typeof getWindow!=='function'||typeof isCurrent!=='function'||!client||!audio)throw Error('missing owner master scope')
 let disposed=false,phase='idle',attempt=null,epoch=0,listeners=false,pendingPlay=false,playBusy=false,playEpoch=0,started=false,total=ARIA_MASTER_PIN.durationSeconds,master=100,music=80,muted=false,ducked=false;
 const allowed=()=>!disposed&&isCurrent()&&client.allowed();
 const applyMix=()=>{audio.volume=master/100*music/100*(ducked?.5:1);audio.muted=muted||master===0||music===0};
 const position=()=>phase==='ended'?total:started?clamp(audio.currentTime,0,total):0;
 function send(){if(!allowed())return;const p={type:STATE,nonce,state:phase,position:position(),duration:total};try{getWindow()?.postMessage(p,'*')}catch{};try{notify(p)}catch{}}
 function clearMedia(){
  try{audio.pause()}catch{};
  try{audio.removeAttribute('src');audio.load()}catch{}
  try{client.cancel();client.release()}catch{}
 }
 function stop(s='idle'){epoch++;playEpoch++;playBusy=false;attempt=null;pendingPlay=false;started=false;phase=s;clearMedia();send()}
 function fail(){stop('unavailable')}
 function check(){if(allowed())return true;stop();return false}
 function exactEntry(e){return !!e&&e.id===ARIA_MASTER_PIN.id&&e.bytes===ARIA_MASTER_PIN.bytes&&e.sha256===ARIA_MASTER_PIN.sha256&&Math.abs(e.durationSeconds-total)<.001}
 function metadata(){
  if(!check()||phase!=='loading'||attempt!==null)return;
  // Exact authorized MP3 may contain one encoder delay frame; reject material duration mismatch.
  if(!Number.isFinite(audio.duration)||Math.abs(audio.duration-total)>.35){fail();return}
  phase='ready';send();
  // Do not start late from a prepare completion; child sends explicit play once ready.
 }
 function prepare(){
  if(!check()||!visible()||muted||master===0||music===0)return false;
  if(phase==='ready'||phase==='playing'||phase==='paused'||phase==='blocked'||phase==='ended'){send();return true}
  if(phase!=='idle')return false; // no automatic retry after any failure
  const run=++epoch;phase='loading';send();
  attempt=(async()=>{
   try{
    if(!await client.loadCatalog()||!check()||run!==epoch)throw Error('catalog')
    if(!exactEntry(client.entry(ARIA_MASTER_REF)))throw Error('pin')
    if(!await client.prepare(ARIA_MASTER_REF)||!check()||run!==epoch)throw Error('prepare')
    const a=client.resolve(ARIA_MASTER_REF);
    if(!a?.verified||a.kind!=='owner'||!a.url.startsWith('blob:')||Math.abs(a.durationSeconds-total)>.001||client.activeMasterSha256!==ARIA_MASTER_PIN.sha256)throw Error('asset')
    // The blob URL is retained ONLY in this parent audio object.
    attempt=null;audio.src=a.url;audio.loop=false;audio.preload='auto';audio.playbackRate=1;applyMix();audio.load();
    // A cached metadata event can happen immediately after load in some engines.
    if(audio.readyState>=1)metadata()
   }catch{if(run===epoch)fail()}
  })();
  return true
 }
 async function play(){
  if(!check()||!visible()||master===0||music===0)return false;
  if(phase==='idle'||phase==='loading'){send();return false}
  if(phase==='playing')return true;
  if(playBusy||!['ready','paused','blocked'].includes(phase))return false;
  const run=epoch,ticket=++playEpoch;pendingPlay=false;playBusy=true; const previous=phase;
  if(!started){try{audio.currentTime=0}catch{playBusy=false;fail();return false}}
  applyMix();
  try{await audio.play();if(!check()||run!==epoch||ticket!==playEpoch||!visible()||phase!==previous){try{audio.pause()}catch{};return false}started=true;phase='playing';send();return true}
  catch{if(run===epoch&&ticket===playEpoch&&allowed()){phase='blocked';send()}return false}
  finally{if(run===epoch)playBusy=false}
 }
 function pause(){
  pendingPlay=false;playEpoch++;if(playBusy)try{audio.pause()}catch{};
  if(phase==='playing'||phase==='buffering'){phase='paused';audio.pause();send()}
  else if(phase==='blocked'){send()}
 }
 function mix(m){if(!validMix(m))return false;for(const k of mixKeys)if(m[k]!==undefined){if(k==='masterVolume')master=m[k];else if(k==='musicVolume')music=m[k];else if(k==='muted')muted=m[k];else ducked=m[k]}applyMix();return true}
 function receive(e){
  if(!check()||e.source!==getWindow()||e.origin!=='null')return false;
  const d=e.data;
  if(!d||typeof d!=='object'||d.type!==REQUEST||d.nonce!==nonce||d.recording!=='original-en'||!actions.has(d.action)||!validMix(d))return false;
  const permitted=new Set(['type','nonce','recording','action',...mixKeys]);if(Object.keys(d).some(k=>!permitted.has(k)))return false;
  if(!mix(d))return false;
  switch(d.action){
   case 'prepare':return prepare();case 'play':case 'resume':void play();return true;
   case 'pause':pause();return true;case 'stop':stop();return true;case 'mix':return true;
  }
  return false
 }
 function eventTime(){if(!check())return;if(phase==='playing'||phase==='buffering')send()}
 function eventWait(){if(check()&&phase==='playing'){phase='buffering';send()}}
 function eventPlaying(){if(check()&&started&&phase==='buffering'&&visible()){phase='playing';send()}}
 function eventEnd(){if(!check()||!started||!(['playing','buffering'].includes(phase)||phase==='paused'&&audio.ended))return;if(audio.currentTime<total-.35){fail();return}phase='ended';send();clearMedia()}
 function eventError(){if(['loading','playing','buffering','ready','paused','blocked'].includes(phase))fail()}
 function eventPause(){if(phase==='playing'||phase==='buffering'){if(audio.ended&&started){eventEnd();return}phase='paused';send()}}
 const map={loadedmetadata:metadata,timeupdate:eventTime,ended:eventEnd,error:eventError,pause:eventPause,waiting:eventWait,stalled:eventWait,playing:eventPlaying};
 for(const [type,fn] of Object.entries(map))audio.addEventListener(type,fn);listeners=true;applyMix();
 return {
  receive,
  // parent button retry invokes this from a real gesture; no extra fetch.
  playFromGesture:play,
  visibilityChanged(){if(!allowed()){stop();return}if(!visible())pause()},
  dispose(){if(disposed)return;disposed=true;epoch++;playEpoch++;playBusy=false;pendingPlay=false;attempt=null;if(listeners)for(const [t,fn]of Object.entries(map))audio.removeEventListener(t,fn);listeners=false;clearMedia();client.destroy()},
  // test-only diagnostics: intentionally no URL, bytes, token or object.
  state:()=>({phase,position:position(),duration:total})
 }
}

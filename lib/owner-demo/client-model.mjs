import { OUTFIT_REQUEST,OUTFIT_RESPONSE,OUTFIT_PROGRESS,OUTFIT_RETRY,outfitByPhase,OUTFIT_ASSETS,outfitEndpoint } from './outfit-spec.mjs'
import { NAYLA_MODEL, MODEL_REQUEST, MODEL_RESPONSE, validModelSpec, validModelNonce, modelChunkEndpoint } from './model-spec.mjs'
const aborted=()=>new DOMException('Aborted','AbortError')
const check=(signal,isCurrent)=>{if(signal.aborted||!isCurrent())throw aborted()}
const hex=buffer=>Array.from(new Uint8Array(buffer),x=>x.toString(16).padStart(2,'0')).join('')
// Works on older Android Chrome/WebView without AbortSignal.any/timeout.
export function modelDeadline(parent,ms=80_000){
 const ctrl=new AbortController()
 const abort=()=>ctrl.abort()
 if(parent.aborted)abort();else parent.addEventListener('abort',abort,{once:true})
 const timer=setTimeout(abort,ms)
 return {signal:ctrl.signal,dispose(){clearTimeout(timer);parent.removeEventListener('abort',abort)}}
}
export function abortableModelStep(promise,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(aborted());return}
  const stop=()=>{cleanup();reject(aborted())};const cleanup=()=>signal.removeEventListener('abort',stop)
  signal.addEventListener('abort',stop,{once:true})
  Promise.resolve(promise).then(value=>{cleanup();if(signal.aborted)reject(aborted());else resolve(value)},error=>{cleanup();reject(error)})
 })
}
// First iframe load may arrive after the child's initial message. Only later
// navigations are stale and must abort transfer (do not weaken navigation guard).
export function createFrameLoadGuard(onNavigate){
 let loaded=false
 return ()=>{if(loaded){onNavigate();return false}loaded=true;return true}
}
export function freshModelNonce(cryptoImpl=globalThis.crypto){
  if(!cryptoImpl?.getRandomValues)throw Error('Secure browser required')
  return hex(cryptoImpl.getRandomValues(new Uint8Array(24)))
}
// Allocate one bounded final buffer, stream chunks sequentially into it, and
// verify each pinned hash plus the full GLB SHA-256. No URLs from the child.
/** @param {{spec?:typeof NAYLA_MODEL,getToken:()=>Promise<string>,signal:AbortSignal,isCurrent?:()=>boolean,fetcher?:typeof fetch,cryptoImpl?:Crypto,onProgress?:(p:{loaded:number,total:number,stage:string})=>void}} options */
export function fetchNaylaModel({spec=NAYLA_MODEL,...options}){
 if(!validModelSpec(spec))throw Error('Invalid model configuration')
 return fetchPinned({...options,spec,endpoint:modelChunkEndpoint})
}
/** @param {{phase:number,getToken:()=>Promise<string>,signal:AbortSignal,isCurrent?:()=>boolean,fetcher?:typeof fetch,cryptoImpl?:Crypto,onProgress?:(p:{loaded:number,total:number,stage:string})=>void}} options */
export function fetchNaylaOutfit({phase,...options}){
 const spec=outfitByPhase(phase);if(!spec)throw Error('Invalid outfit phase')
 return fetchPinned({...options,spec,endpoint:outfitEndpoint,phaseBudgetMs:190000})
}
// Reset only when real response bytes arrive. Bound network reads even on
// Android WebViews which don't settle fetch/reader promises after abort.
export function modelStallDeadline(parent,ms=20000){
 const ctrl=new AbortController();let timer;
 const abort=()=>ctrl.abort(),touch=()=>{clearTimeout(timer);if(!ctrl.signal.aborted)timer=setTimeout(abort,ms)};
 if(parent.aborted)abort();else {parent.addEventListener('abort',abort,{once:true});touch()}
 return {signal:ctrl.signal,touch,dispose(){clearTimeout(timer);parent.removeEventListener('abort',abort)}};
}
const dropBody=body=>{try{void Promise.resolve(body?.cancel()).catch(()=>{})}catch{}};
async function fetchPinned({getToken,signal,isCurrent=()=>true,fetcher=fetch,cryptoImpl=globalThis.crypto,spec,endpoint,onProgress=(_progress)=>{},stallMs=20000,phaseBudgetMs=80000}){
 if(!cryptoImpl?.subtle)throw Error('Invalid model configuration');
 check(signal,isCurrent);const timeout=modelDeadline(signal,phaseBudgetMs),deadline=timeout.signal;
 try{
 const buffer=new Uint8Array(spec.bytes);let highWater=0;
 const report=(n,stage)=>{highWater=Math.max(highWater,n);onProgress({loaded:highWater,total:spec.bytes,stage})};
 const authHeaders=async(active)=>{check(active,isCurrent);const token=await abortableModelStep(getToken(),active);check(active,isCurrent);if(typeof token!=='string'||!token||token.length>=4200)throw Error('Auth required');return {Authorization:'Bearer '+token}};
 for(let index=0;index<spec.chunks.length;index++){
  const chunk=spec.chunks[index];let attempt=0;
  for(;;){
   const stall=modelStallDeadline(deadline,stallMs),active=stall.signal;
   let reader,response;let completed=false,count=0;
   try{
    report(chunk.offset,'chunk');
    response=await abortableModelStep(fetcher(endpoint(spec,String(index)),{method:'GET',headers:await authHeaders(active),cache:'no-store',credentials:'omit',redirect:'error',signal:active}),active);
    check(active,isCurrent);
    if([401,403].includes(response.status))throw Error('Auth required');
    if([502,503,504].includes(response.status))throw Error('Temporary model transfer failure');
    if(response.status!==200||!response.body||(response.headers.has('content-length')&&response.headers.get('content-length')!==String(chunk.bytes))||response.headers.get('content-type')!=='application/octet-stream'||!response.headers.get('cache-control')?.includes('no-store'))throw Error('Invalid model chunk');
    stall.touch();reader=response.body.getReader();
    for(;;){check(active,isCurrent);const {value,done}=await abortableModelStep(reader.read(),active);check(active,isCurrent);if(done)break;
     if(!value||value.byteLength>chunk.bytes-count)throw Error('Invalid model size');
     if(value.byteLength){buffer.set(value,chunk.offset+count);count+=value.byteLength;stall.touch();report(chunk.offset+count,'chunk')}
    }
    if(count!==chunk.bytes||hex(await abortableModelStep(cryptoImpl.subtle.digest('SHA-256',buffer.subarray(chunk.offset,chunk.offset+chunk.bytes)),active))!==chunk.sha256)throw Error('Invalid model hash');
    check(active,isCurrent);completed=true;break;
   }catch(error){
    check(deadline,isCurrent);
    if(attempt++===0&&(active.aborted||error instanceof TypeError||error?.message==='Temporary model transfer failure'))continue;
    throw error;
   }finally{
    stall.dispose();
    if(reader){if(!completed)dropBody(reader);try{reader.releaseLock()}catch{}}
    else if(response&&!completed)dropBody(response.body);
   }
  }
 }
 report(spec.bytes,'verifying');
 if(hex(await abortableModelStep(cryptoImpl.subtle.digest('SHA-256',buffer),deadline))!==spec.sha256)throw Error('Invalid model hash');
 check(deadline,isCurrent);
 const gate=await abortableModelStep(fetcher('/api/owner-demo',{method:'GET',headers:await authHeaders(deadline),cache:'no-store',credentials:'omit',redirect:'error',signal:deadline}),deadline);
 check(deadline,isCurrent);
 if(!gate.ok||(await abortableModelStep(gate.json(),deadline)).available!==true)throw Error('Auth required');
 check(deadline,isCurrent);report(spec.bytes,'authorized');return buffer.buffer;
 }finally{timeout.dispose()}
}
// Valid only for exactly this opaque srcdoc WindowProxy, this fresh nonce and
// one request. Pausing/reloading the iframe cannot consume another download.
export function createModelChannel({nonce,getWindow,load,isCurrent=()=>true,onError=()=>{},onDelivered=()=>{},state={requested:false,delivered:false}}){
  if(!validModelNonce(nonce))throw Error('Invalid nonce')
  const controller=new AbortController();let active=true
  async function receive(event){
    const child=getWindow()
    if(!active||state.requested||!isCurrent()||!child||event.source!==child||event.origin!=='null'||
      event.data?.type!==MODEL_REQUEST||event.data?.nonce!==nonce)return false
    state.requested=true
    try{
      const buffer=await load(controller.signal)
      if(!active||controller.signal.aborted||!isCurrent()||getWindow()!==child)return false
      if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==NAYLA_MODEL.bytes)throw Error('Invalid model size')
      // Opaque srcdoc origin requires '*'; target is the captured exact child only.
      // Transfer (detach) rather than copy the assembled ArrayBuffer; no token.
      state.delivered=true
      child.postMessage({type:MODEL_RESPONSE,nonce,buffer},'*',[buffer])
      onDelivered()
      return true
    }catch{
      if(active&&!controller.signal.aborted&&isCurrent())onError()
      return false
    }
  }
  function dispose(){active=false;controller.abort()}
  return {receive,dispose}
}


function transferFailureCode(error){const m=error?.message;return error?.name==='AbortError'?'timeout':error instanceof TypeError?'network':m==='Auth required'?'authorization':m==='Temporary model transfer failure'?'upstream':m==='Invalid model chunk'?'metadata':m==='Invalid model hash'?'integrity':m==='Invalid model size'||m==='Invalid outfit size'?'size':'transfer'}
// Strict sequential phase channel. State survives React effect cleanup; no repeat,
// no concurrent fetch, no arbitrary model selection, and no data in parent storage.
/** @param {{nonce:string,getWindow:()=>Window|null,load:(phase:number,signal:AbortSignal,onProgress:(p:{loaded:number,total:number,stage:string})=>void)=>Promise<ArrayBuffer>,isCurrent?:()=>boolean,onError?:()=>void,onRetry?:()=>boolean,state?:{requested:number,delivered:number}}} options */
export function createOutfitChannel({nonce,getWindow,load,isCurrent=()=>true,onError=()=>{},onRetry=()=>true,state={requested:0,delivered:0}}){
 if(!validModelNonce(nonce))throw Error('Invalid nonce')
 const controller=new AbortController();let active=true,retryAccepted=false
 async function receive(event){
  const child=getWindow(),data=event.data
  if(!active||!isCurrent()||!child||event.source!==child||event.origin!=='null'||data?.nonce!==nonce)return false
  if(data.type===OUTFIT_RETRY){
   // Child has actually requested a phase; it may report its last verified phase,
   // which can be behind the host by one in case of decode/hash/mount failure.
   if(retryAccepted||!Number.isInteger(data.phase)||data.phase<0||data.phase>state.delivered||data.phase<Math.max(0,state.delivered-1))return false
   if(onRetry()===false)return false
   retryAccepted=true;dispose();return true
  }
  const next=state.delivered+1,spec=outfitByPhase(next)
  if(!spec||state.requested!==state.delivered||data.type!==OUTFIT_REQUEST||data.phase!==next||data.asset!==spec.asset)return false
  state.requested=next;let lastLoaded=0
  const stillCurrent=()=>active&&!controller.signal.aborted&&isCurrent()&&getWindow()===child
  const report=({loaded,total,stage,code})=>{
   if(!stillCurrent()||!Number.isInteger(loaded)||loaded<lastLoaded||loaded>spec.bytes||total!==spec.bytes||!['chunk','verifying','authorized','error'].includes(stage))return
   lastLoaded=loaded
   child.postMessage({type:OUTFIT_PROGRESS,nonce,asset:spec.asset,phase:next,loaded,total,stage,...(stage==='error'?{code:['timeout','network','authorization','upstream','metadata','integrity','size','transfer'].includes(code)?code:'transfer'}: {})},'*')
  }
  try{
   const buffer=await load(next,controller.signal,report)
   if(!stillCurrent())return false
   if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==spec.bytes)throw Error('Invalid outfit size')
   child.postMessage({type:OUTFIT_RESPONSE,nonce,asset:spec.asset,phase:next,buffer},'*',[buffer])
   state.delivered=next
   return true
  }catch(error){if(stillCurrent()){const code=transferFailureCode(error);report({loaded:lastLoaded,total:spec.bytes,stage:'error',code});onError(code)}return false}
 }
 function dispose(){active=false;controller.abort()}
 return {receive,dispose}
}

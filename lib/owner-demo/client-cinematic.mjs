import {ARIA_CINEMATIC,validCinematicNonce} from './cinematic-spec.mjs'
export function freshCinematicNonce(){
  const bytes=crypto.getRandomValues(new Uint8Array(24))
  return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
}
/** @param {{getToken:()=>Promise<string>,signal:AbortSignal,isCurrent:()=>boolean,fetcher?:typeof fetch,spec?:{endpoint:string,bytes:number,sha256:string}}} opts */
export async function fetchCinematicPack({getToken,signal,isCurrent,fetcher=fetch,spec=ARIA_CINEMATIC}){
  const token=await getToken()
  if(signal.aborted||!isCurrent())throw Error('Cancelled')
  const result=await fetcher(spec.endpoint,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal})
  if(result.status!==200||!result.body||result.headers.get('content-type')!=='application/octet-stream'||(result.headers.has('content-length')&&result.headers.get('content-length')!==String(spec.bytes))||!result.headers.get('cache-control')?.includes('no-store')){await result.body?.cancel();throw Error('Unavailable')}
  const bytes=new Uint8Array(spec.bytes),reader=result.body.getReader();let total=0
  try{while(true){const {value,done}=await reader.read();if(done)break
    if(signal.aborted||!isCurrent()||value.byteLength>bytes.length-total){await reader.cancel();throw Error('Cancelled')}
    bytes.set(value,total);total+=value.byteLength
  }}finally{reader.releaseLock()}
  if(total!==bytes.length||signal.aborted||!isCurrent())throw Error('Incomplete')
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')
  if(hash!==spec.sha256||signal.aborted||!isCurrent())throw Error('Invalid')
  return bytes.buffer
}
/** Optional media. Failure never changes game state; child owns its 2.5s fallback. */
/** @param {{nonce:string,getWindow:()=>Window|null,isCurrent:()=>boolean,load:(signal:AbortSignal)=>Promise<ArrayBuffer>,spec?:{endpoint:string,bytes:number,sha256:string},requestType?:string,dataType?:string}} opts */
export function createCinematicChannel({nonce,getWindow,isCurrent,load,spec=ARIA_CINEMATIC,requestType="AJN_ARIA_CINEMATIC_REQUEST_V25",dataType="AJN_ARIA_CINEMATIC_DATA_V25"}){
  if(!validCinematicNonce(nonce))throw Error('Invalid nonce')
  const controller=new AbortController()
  let phase='idle',pending=null,timer=null,disposed=false
  function start(){
    if(pending)return pending
    timer=setTimeout(()=>controller.abort(),10_000)
    pending=Promise.resolve().then(()=>load(controller.signal)).catch(()=>null).finally(()=>clearTimeout(timer))
    return pending
  }
  function prefetch(){if(!disposed&&isCurrent()&&phase==='idle')void start()}
  async function receive(event){
    const target=getWindow(),data=event.data
    if(disposed||controller.signal.aborted||phase!=='idle'||!isCurrent()||!target||event.source!==target||event.origin!=='null'||data?.type!==requestType||data.nonce!==nonce)return false
    phase='requested'
    const pack=await start()
    if(disposed||controller.signal.aborted||!isCurrent()||getWindow()!==target||!(pack instanceof ArrayBuffer)||pack.byteLength!==spec.bytes){phase='unavailable';return false}
    // Opaque srcDoc: target is the already-validated exact WindowProxy.
    try{target.postMessage({type:dataType,nonce,pack},'*',[pack]);phase='delivered';return true}
    catch{phase='unavailable';return false}
  }
  function dispose(){disposed=true;phase='disposed';controller.abort();clearTimeout(timer);pending=null}
  return {prefetch,receive,dispose}
}

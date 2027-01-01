import {ARIA_PROLOGUE} from './prologue-spec.mjs'
import {fetchOwnerDemo} from './client-authorized-fetch.mjs'
export const PROLOGUE_IDLE_MS=18_000
export const PROLOGUE_TIMEOUT_MS=110_000
/** No public fallback, in-memory verified binary only. One request with at most
 * the pre-existing Firebase forced-refresh on auth failure. */
export async function fetchAriaPrologue({getToken,signal,isCurrent,fetcher=fetch,onProgress=(loaded,total)=>{}}){
  const r=await fetchOwnerDemo(ARIA_PROLOGUE.endpoint,{getToken,signal,isCurrent,fetcher})
  const length=r.headers.get('content-length')
  if(r.status!==200||!r.body||r.headers.get('content-type')!=='application/octet-stream'||(length!==null&&length!==String(ARIA_PROLOGUE.bytes))||!r.headers.get('cache-control')?.includes('no-store')){
    await r.body?.cancel();throw Error('Unverified prologue')
  }
  const bytes=new Uint8Array(ARIA_PROLOGUE.bytes),reader=r.body.getReader();let total=0
  try{
    while(true){
      const {value,done}=await reader.read();if(done)break
      if(signal.aborted||!isCurrent()||!value||value.byteLength>bytes.length-total){await reader.cancel();throw Error('Cancelled')}
      bytes.set(value,total);total+=value.byteLength
      if(value.byteLength>0)onProgress(total,bytes.length)
    }
  }finally{reader.releaseLock()}
  if(signal.aborted||!isCurrent()||total!==bytes.length)throw Error('Incomplete')
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
  if(signal.aborted||!isCurrent()||digest!==ARIA_PROLOGUE.sha256)throw Error('Integrity')
  return bytes
}

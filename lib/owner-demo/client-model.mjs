import { NAYLA_MODEL, MODEL_REQUEST, MODEL_RESPONSE, validModelSpec, validModelNonce, modelChunkEndpoint } from './model-spec.mjs'
const aborted=()=>new DOMException('Aborted','AbortError')
const check=(signal,isCurrent)=>{if(signal.aborted||!isCurrent())throw aborted()}
const hex=buffer=>Array.from(new Uint8Array(buffer),x=>x.toString(16).padStart(2,'0')).join('')
export function freshModelNonce(cryptoImpl=globalThis.crypto){
  if(!cryptoImpl?.getRandomValues)throw Error('Secure browser required')
  return hex(cryptoImpl.getRandomValues(new Uint8Array(24)))
}
// Allocate one bounded final buffer, stream chunks sequentially into it, and
// verify each pinned hash plus the full GLB SHA-256. No URLs from the child.
export async function fetchNaylaModel({getToken,signal,isCurrent=()=>true,fetcher=fetch,cryptoImpl=globalThis.crypto,spec=NAYLA_MODEL}){
  if(!validModelSpec(spec)||!cryptoImpl?.subtle)throw Error('Invalid model configuration')
  check(signal,isCurrent)
  const deadline=AbortSignal.any([signal,AbortSignal.timeout(80_000)])
  const buffer=new Uint8Array(spec.bytes)
  const authHeaders=async()=>{
    check(deadline,isCurrent)
    const token=await getToken()
    check(deadline,isCurrent)
    if(typeof token!=='string'||!token||token.length>=4200)throw Error('Auth required')
    return {Authorization:'Bearer '+token}
  }
  for(let index=0;index<spec.chunks.length;index++){
    const chunk=spec.chunks[index]
    const response=await fetcher(modelChunkEndpoint(spec,String(index)),{
      method:'GET',headers:await authHeaders(),cache:'no-store',credentials:'omit',redirect:'error',signal:deadline,
    })
    check(deadline,isCurrent)
    if(response.status!==200||!response.body||response.headers.get('content-length')!==String(chunk.bytes)||
      response.headers.get('content-type')!=='application/octet-stream'||!response.headers.get('cache-control')?.includes('no-store')){
      await response.body?.cancel();throw Error('Invalid model chunk')
    }
    const reader=response.body.getReader();let count=0
    try{
      while(true){
        check(deadline,isCurrent)
        const {value,done}=await reader.read()
        check(deadline,isCurrent)
        if(done)break
        if(!value||value.byteLength>chunk.bytes-count){await reader.cancel();throw Error('Invalid model size')}
        buffer.set(value,chunk.offset+count);count+=value.byteLength
      }
    }catch(error){await reader.cancel().catch(()=>{});throw error}finally{reader.releaseLock()}
    if(count!==chunk.bytes||hex(await cryptoImpl.subtle.digest('SHA-256',buffer.subarray(chunk.offset,chunk.offset+chunk.bytes)))!==chunk.sha256)throw Error('Invalid model hash')
  }
  if(hex(await cryptoImpl.subtle.digest('SHA-256',buffer))!==spec.sha256)throw Error('Invalid model hash')
  check(deadline,isCurrent)
  // The owner may have signed out/revoked while hashing: recheck before transfer.
  const gate=await fetcher('/api/owner-demo',{method:'GET',headers:await authHeaders(),cache:'no-store',credentials:'omit',redirect:'error',signal:deadline})
  check(deadline,isCurrent)
  if(!gate.ok||(await gate.json()).available!==true)throw Error('Auth required')
  check(deadline,isCurrent)
  return buffer.buffer
}
// Valid only for exactly this opaque srcdoc WindowProxy, this fresh nonce and
// one request. Pausing/reloading the iframe cannot consume another download.
export function createModelChannel({nonce,getWindow,load,isCurrent=()=>true,onError=()=>{},state={requested:false,delivered:false}}){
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
      return true
    }catch{
      if(active&&!controller.signal.aborted&&isCurrent())onError()
      return false
    }
  }
  function dispose(){active=false;controller.abort()}
  return {receive,dispose}
}

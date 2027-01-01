import {ARIA_PROLOGUE} from './prologue-spec.mjs'
import {createHash} from 'node:crypto'
import {PART_BYTES,PART_SPECS,SHELL_PARTS,PAJAMA_PARTS,ARIA_SHELL_PARTS,ARIA_V28_SHELL_PARTS,NAYLA_V20_SHELL_PARTS,NAYLA_V21_SHELL_PARTS,NAYLA_V22_SHELL_PARTS,NAYLA_V23_SHELL_PARTS,NAYLA_V24_SHELL_PARTS,NAYLA_V25_SHELL_PARTS,NAYLA_V26_SHELL_PARTS,NAYLA_V27_SHELL_PARTS,ARIA_V29_SHELL_PARTS,ARIA_V30_SHELL_PARTS,ARIA_V31_SHELL_PARTS,NAYLA_V29_SHELL_PARTS} from './part-spec.mjs'
const sha=b=>createHash('sha256').update(b).digest('hex')
export const PART_CONCURRENCY=2
export const PART_TIMEOUT_MS=12_000
const MAX_RESPONSE=4_000_000
// Only fixed shells and exactly the existing three model chunk slices.
export function selectPinnedParts(spec,offset,bytes){
 if(!PART_SPECS.includes(spec)||!Number.isSafeInteger(offset)||!Number.isSafeInteger(bytes)||offset<0||bytes<=0||bytes>MAX_RESPONSE||offset+bytes>spec.bytes)return null
 if(([SHELL_PARTS,ARIA_SHELL_PARTS,ARIA_V28_SHELL_PARTS,NAYLA_V20_SHELL_PARTS,NAYLA_V21_SHELL_PARTS,NAYLA_V22_SHELL_PARTS,NAYLA_V23_SHELL_PARTS,NAYLA_V24_SHELL_PARTS,NAYLA_V25_SHELL_PARTS,NAYLA_V26_SHELL_PARTS,NAYLA_V27_SHELL_PARTS,ARIA_PROLOGUE,ARIA_V29_SHELL_PARTS,ARIA_V30_SHELL_PARTS,ARIA_V31_SHELL_PARTS,NAYLA_V29_SHELL_PARTS].includes(spec))&&(offset!==0||bytes!==spec.bytes))return null
 if(spec===PAJAMA_PARTS&&(!(offset===0||offset===2_000_000||offset===4_000_000)||bytes!==Math.min(2_000_000,spec.bytes-offset)))return null
 const selected=spec.parts.filter(p=>p.offset>=offset&&p.offset+p.bytes<=offset+bytes)
 if(!selected.length||selected[0].offset!==offset||selected.at(-1).offset+selected.at(-1).bytes!==offset+bytes||selected.reduce((n,p)=>n+p.bytes,0)!==bytes)return null
 return selected
}
export async function readPinnedParts({spec,offset,bytes,readerOrigin,readerSecret,fetcher,signal,expectedSha,timeoutMs=PART_TIMEOUT_MS}){
 const parts=selectPinnedParts(spec,offset,bytes);if(!parts||! /^[a-f0-9]{64}$/.test(expectedSha)||signal.aborted)throw Error('Invalid pinned parts')
 const abort=new AbortController(),deadline=AbortSignal.any([signal,abort.signal,AbortSignal.timeout(timeoutMs)])
 const assembled=new Uint8Array(bytes)
 async function readOne(p){
  if(p.bytes>PART_BYTES||deadline.aborted)throw Error('Part deadline')
  const r=await fetcher(new URL(p.path,readerOrigin),{method:'GET',headers:{Authorization:'Bearer '+readerSecret,Accept:'application/octet-stream'},cache:'no-store',redirect:'error',signal:deadline})
  if(r.status!==200||!r.body||(r.headers.has('content-length')&&r.headers.get('content-length')!==String(p.bytes))||r.headers.get('content-type')!=='application/octet-stream'||!r.headers.get('cache-control')?.includes('no-store')){await r.body?.cancel();throw Error('Invalid part metadata')}
  const target=assembled.subarray(p.offset-offset,p.offset-offset+p.bytes),reader=r.body.getReader();let n=0
  try{while(true){const {value,done}=await reader.read();if(deadline.aborted)throw Error('Part deadline');if(done)break;if(!value||value.byteLength>p.bytes-n)throw Error('Part overflow');target.set(value,n);n+=value.byteLength}
   if(n!==p.bytes||sha(target)!==p.sha256)throw Error('Part integrity')
  }catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
 }
 try{for(let i=0;i<parts.length;i+=PART_CONCURRENCY)await Promise.all(parts.slice(i,i+PART_CONCURRENCY).map(readOne));if(deadline.aborted||sha(assembled)!==expectedSha)throw Error('Assembly integrity');return assembled}catch(e){abort.abort();throw e}
}

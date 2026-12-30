const ARTISTS='(?:aria|joziel|nayla)'
const TRACK='[a-z0-9]+(?:-[a-z0-9]+)*'
const routeKey=new RegExp(`^${ARTISTS}/${TRACK}/(?:en|es)$`,'u')
const r2KeyPattern=new RegExp(`^v1/${ARTISTS}/${TRACK}\\.mp3$`,'u')
export const MAX_FULL_BYTES=16_000_000
export const MAX_FULL_SECONDS=1800
const shaPattern=/^[a-f0-9]{64}$/u

/** @param {Uint8Array<ArrayBuffer>|ArrayBuffer} input */
export async function sha256Hex(input){
  const digest=await crypto.subtle.digest('SHA-256',input)
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
}

/**
 * Private allowlist parsed only at request time. A separate approved digest pins the
 * entire manifest and prevents accidental substitution with the samples manifest.
 * @typedef {{key:string,bytes:number,sha256:string,durationSeconds:number}} FullEntry
 * @param {unknown} raw
 * @param {unknown} expectedDigest
 * @returns {Promise<Map<string,FullEntry>|null>}
 */
export async function verifyFullManifest(raw,expectedDigest){
  if(typeof raw!=='string'||raw.length<2||raw.length>64000||typeof expectedDigest!=='string'||!shaPattern.test(expectedDigest))return null
  try{
    if(await sha256Hex(new TextEncoder().encode(raw))!==expectedDigest)return null
    const doc=JSON.parse(raw)
    if(!Array.isArray(doc)||doc.length<1||doc.length>256)return null
    const byRoute=new Map(),keys=new Set()
    for(const entry of doc){
      if(!entry||Object.getPrototypeOf(entry)!==Object.prototype||Object.keys(entry).sort().join(',')!=='bytes,durationSeconds,id,key,sha256')return null
      const {id,key,bytes,sha256,durationSeconds}=entry
      if(typeof id!=='string'||id.length>128||!routeKey.test(id)||byRoute.has(id)||typeof key!=='string'||key.length>180||!r2KeyPattern.test(key)||keys.has(key)||key.includes('muestra')||key.includes('preview')||key.split('/')[1]!==id.split('/')[0]||
        !Number.isSafeInteger(bytes)||bytes<1||bytes>MAX_FULL_BYTES||typeof sha256!=='string'||!shaPattern.test(sha256)||!Number.isFinite(durationSeconds)||durationSeconds<=60||durationSeconds>MAX_FULL_SECONDS)return null
      byRoute.set(id,{key,bytes,sha256,durationSeconds})
      keys.add(key)
    }
    return byRoute
  }catch{return null}
}

/** @param {unknown} id */
export const validFullRouteKey=id=>typeof id==='string'&&id.length<=128&&routeKey.test(id)

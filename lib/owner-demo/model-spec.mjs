// Public metadata only. No GLB bytes, credentials, signed URLs or owner data.
// The shell and model are immutable releases. Updating the model requires an
// explicitly reviewed new shell/manifest, not a user-selected path or URL.
export const MODEL_REQUEST='AJN_NAYLA_GLB_REQUEST_V13'
export const MODEL_RESPONSE='AJN_NAYLA_GLB_V13'
export const MODEL_HEADER='X-AJN-Owner-Demo-Model'
export const MAX_MODEL_BYTES=12_000_000
export const MAX_CHUNK_BYTES=2_000_000
export const MAX_MODEL_CHUNKS=6
// Explicit reviewed shell-to-model releases. The same immutable V13 GLB
// accompanies V15 apartment and city; no caller-selected path or version.
const MODEL_RELEASE_BY_SHELL=Object.freeze({V13:'v13',V15:'v13'})
export const modelRelease=spec=>Object.hasOwn(MODEL_RELEASE_BY_SHELL,spec?.shellVersion)?MODEL_RELEASE_BY_SHELL[spec.shellVersion]:null
export const NAYLA_MODEL=Object.freeze({
  id:'nayla-v13',artist:'nayla',shellVersion:'V15',path:'/v1/nayla/v13.glb',
  shellBytes:2_447_558,shellSha256:'8ae63f4a744717f3f1698e900f6a8d7918e1f4d24198dc78cbc4358e720ba0b9',
  bytes:4_025_404,sha256:'410449b5979fe744a81bdc5c505b498328505907b27b37e3a0afb7b6e2264fc4',
  chunks:Object.freeze([
    {offset:0,bytes:2_000_000,sha256:'cca2844c0a3c162bbe9b1beb84250230be5b54a9e9b0e7fa7e908ce4b9ec217a'},
    {offset:2_000_000,bytes:2_000_000,sha256:'21820fa9eade7b40fb188b4201d78224885b0f0c31cfb79d41c44ea3c2939aa4'},
    {offset:4_000_000,bytes:25_404,sha256:'e823a8f23828d87c9e2a5c835507ab1a6df688a657783a07e67b7502afd77878'},
  ].map(Object.freeze)),
})
export const validModelNonce=nonce=>typeof nonce==='string'&&/^[A-Za-z0-9_-]{22,128}$/.test(nonce)
const hashOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
export function validModelSpec(spec){
  if(!spec||spec.artist!=='nayla'||!/^V[1-9][0-9]{0,3}$/.test(spec.shellVersion)||
    !modelRelease(spec)||spec.id!=='nayla-'+modelRelease(spec)||spec.path!=='/v1/nayla/'+modelRelease(spec)+'.glb'||
    !Number.isSafeInteger(spec.shellBytes)||spec.shellBytes<=0||spec.shellBytes>4_000_000||!hashOk(spec.shellSha256)||
    !Number.isSafeInteger(spec.bytes)||spec.bytes<=0||spec.bytes>MAX_MODEL_BYTES||!hashOk(spec.sha256)||
    !Array.isArray(spec.chunks)||!spec.chunks.length||spec.chunks.length>MAX_MODEL_CHUNKS)return false
  let next=0
  for(const c of spec.chunks){
    if(!c||c.offset!==next||!Number.isSafeInteger(c.bytes)||c.bytes<=0||c.bytes>MAX_CHUNK_BYTES||!hashOk(c.sha256))return false
    next+=c.bytes
  }
  return next===spec.bytes
}
export function getModelChunk(spec,chunk){
  if(!validModelSpec(spec)||typeof chunk!=='string'||! /^[0-5]$/.test(chunk))return null
  return spec.chunks[Number(chunk)]??null
}
export function modelChunkEndpoint(spec,chunk){
  if(!getModelChunk(spec,chunk))throw Error('Invalid chunk')
  return '/api/owner-demo/nayla/model/'+modelRelease(spec)+'/'+chunk
}
export const modelRange=c=>'bytes='+c.offset+'-'+(c.offset+c.bytes-1)
export const modelContentRange=(spec,c)=>modelRange(c).replace('=',' ')+'/'+spec.bytes

const artists=['aria','joziel','nayla']
const locales=['es','en','pt','de','fr','it','ja','ru','zh','ko']
const sha=/^[a-f0-9]{64}$/u
const clip=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/u
const track=/^[a-z0-9]+(?:-[a-z0-9]+)*$/u
const matchTypes=new Set(['S','C','D','B','L','P','T','O','A','U','E','R','H'])
export const MAX_KARAOKE_MANIFEST=64_000
export const MAX_CLIP_GZIP=72_000
export const MAX_CLIP_RAW=180_000
export const validKaraokeTrack=(artist,id)=>artists.includes(artist)&&typeof id==='string'&&id.length<=80&&track.test(id)
export const validKaraokeClip=(artist,id,language,clipId)=>validKaraokeTrack(artist,id)&&locales.includes(language)&&typeof clipId==='string'&&clip.test(clipId)
export const karaokeClipKey=(artist,id,language,clipId)=>'lyrics/v2/'+artist+'/'+id+'/'+language+'/'+clipId+'.json.gz'
export const karaokeRoute=(artist,id,language,clipId)=>'/lyrics/v2/'+artist+'/'+id+'/'+language+'/'+clipId
const range=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype
const exact=(x,keys)=>plain(x)&&Object.keys(x).sort().join(',')===keys
/** @param {Uint8Array|ArrayBuffer} bytes */
export async function karaokeSha256(bytes){
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
}
function validMasterLink(link,clipId){
  if(link===null)return true
  return exact(link,'masterSha256,proof,sourceClipId,timebase,verifiedAt')&&link.timebase==='exact-source-timeline'&&link.sourceClipId===clipId&&sha.test(link.masterSha256)&&
    ['verified-suno-source-export','verified-audio-lineage'].includes(link.proof)&&typeof link.verifiedAt==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(link.verifiedAt)
}
/** Private manifest contains metadata only. Master links are established by independently
 * verified provenance, never duration/title/locale alone.
 * @param {unknown} raw @param {unknown} expectedSha
 */
export async function parseKaraokeManifest(raw,expectedSha){
  if(typeof raw!=='string'||raw.length<2||new TextEncoder().encode(raw).byteLength>MAX_KARAOKE_MANIFEST||typeof expectedSha!=='string'||!sha.test(expectedSha))return null
  try{
    if(await karaokeSha256(new TextEncoder().encode(raw))!==expectedSha)return null
    const data=JSON.parse(raw)
    if(!exact(data,'entries,schema')||data.schema!==2||!Array.isArray(data.entries)||data.entries.length<1||data.entries.length>256)return null
    const entries=new Map(),clips=new Set()
    for(const e of data.entries){
      if(!exact(e,'actualDuration,alignmentStatus,artist,bytes,clipId,key,language,masterLink,match,rawBytes,rawSha256,sha256,sourceDuration,sourceTitle,track')||
         !validKaraokeClip(e.artist,e.track,e.language,e.clipId)||clips.has(e.clipId)||e.key!==karaokeClipKey(e.artist,e.track,e.language,e.clipId)||
         !Number.isSafeInteger(e.bytes)||e.bytes<1||e.bytes>MAX_CLIP_GZIP||!Number.isSafeInteger(e.rawBytes)||e.rawBytes<1||e.rawBytes>MAX_CLIP_RAW||
         typeof e.sha256!=='string'||!sha.test(e.sha256)||typeof e.rawSha256!=='string'||!sha.test(e.rawSha256)||
         !range(e.sourceDuration,1,1800)||!range(e.actualDuration,1,1800)||!matchTypes.has(e.match)||typeof e.sourceTitle!=='string'||!e.sourceTitle.trim()||e.sourceTitle.length>300||
         e.alignmentStatus!=='complete'||!validMasterLink(e.masterLink,e.clipId))return null
      const route=karaokeRoute(e.artist,e.track,e.language,e.clipId)
      if(entries.has(route))return null
      entries.set(route,e);clips.add(e.clipId)
    }
    return entries
  }catch{return null}
}
/** @param {any} r @param {any} e */
export function validateKaraokeRecord(r,e){
  if(!exact(r,'actualDuration,alignmentStatus,clipId,initialAlignment,key,language,lyrics,masterLinked,match,sourceDuration,sourceTitle,words')||
     r.key!==e.artist+'/'+e.track||r.language!==e.language||r.clipId!==e.clipId||r.sourceTitle!==e.sourceTitle||r.match!==e.match||
     r.sourceDuration!==e.sourceDuration||r.actualDuration!==e.actualDuration||r.alignmentStatus!==e.alignmentStatus||typeof r.masterLinked!=='boolean'||
     typeof r.lyrics!=='string'||!r.lyrics.trim()||r.lyrics.length>40_000||!Array.isArray(r.words)||r.words.length<1||r.words.length>4000)return null
  // Keep provider's original tokens exactly. No normalization, guessed
  // interpolation, approximate reconstruction, or timestamps for failed words.
  let previous=-1
  for(const w of r.words){
    if(!exact(w,'end_s,p_align,start_s,success,word')||typeof w.word!=='string'||!w.word.length||w.word.length>1000||
       typeof w.success!=='boolean'||!range(w.start_s,0,r.actualDuration+1)||!range(w.end_s,w.start_s,r.actualDuration+1)||!range(w.p_align,0,1))return null
    if(w.success){if(w.start_s<previous)return null;previous=w.start_s}
  }
  return r
}

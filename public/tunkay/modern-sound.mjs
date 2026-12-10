import {CATALOG_VOICE_IDS} from './fighter-voice-bank.mjs?v=voice-catalog-12'
// Local transient foley & per-recipient vocal samples. No voices are synthesized.
export const MODERN_SOUND_IDS=Object.freeze([
  'hit-light','hit-heavy','fall','landing','stick-hit','stick-floor',
  'hurt-lore','hurt-nayla','hurt-aria','hurt-joziel','hurt-black','hurt-beat',
  'hurt-aria-strong','hurt-nayla-strong','hurt-lore-strong','lore-fire',
])
const catalogIds=new Set(CATALOG_VOICE_IDS)
const known=new Set([...MODERN_SOUND_IDS,...catalogIds])
const contexts=new WeakMap()
const root=new URL('./audio/signature-modern/',import.meta.url)
const gains=Object.freeze({'hit-light':.86,'hit-heavy':.94,fall:.76,landing:.54,'stick-hit':.70,'stick-floor':.59,'lore-fire':.48,'hurt-lore':.78,'hurt-aria-strong':.80,'hurt-nayla-strong':.80,'hurt-lore-strong':.80})
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
const sampleUri=(name,ext,base)=>{
  const u=new URL(name+'.'+ext,base)
  if(u.origin===root.origin&&u.pathname.startsWith(root.pathname)&&/^(hurt-|voice-)/.test(name))
    u.searchParams.set('v','voice-catalog-12')
  return u.href
}
const extensionOrder=['mp3','wav']

function bank(ctx){
  let b=contexts.get(ctx)
  if(!b){b={buffers:new Map(),counter:new Map(),pending:null,expected:null};contexts.set(ctx,b)}
  return b
}
async function loadFile(ctx,fetcher,base,name){
  for(const ext of extensionOrder){
    try{
      const response=await fetcher(sampleUri(name,ext,base))
      if(!response?.ok)continue
      const decoded=await ctx.decodeAudioData(await response.arrayBuffer())
      if(Number.isFinite(decoded?.duration)&&decoded.duration>0)return decoded
    }catch{/* Missing/unreadable file: check other supported format, never synthesize. */}
  }
  return null
}
// The primary filename always loads first. Optional alternates declared by an
// optional local manifest {"hurt-aria":2,...} are tried; a missing manifest does
// not issue more requests. 1 = base file only, 2..4 add -2, ... suffixes.
export function primeModernSounds(ctx,{fetcher=globalThis.fetch,base=root,retry=false}={}){
  if(!ctx||typeof fetcher!=='function'||typeof ctx.decodeAudioData!=='function')return Promise.resolve([])
  const state=bank(ctx)
  if(state.pending&&!retry)return state.pending
  if(retry&&state.expected&&state.expected.every(id=>state.buffers.has(id)))return state.pending
  const manifest=(async()=>{
    try{
      const r=await fetcher(new URL('samples.json',base).href)
      return r?.ok&&typeof r.json==='function'?await r.json():null
    }catch{return null}
  })()
  const load=async(id,catalogPromise)=>{
    if(state.buffers.has(id))return
    const primary=await loadFile(ctx,fetcher,base,id)
    if(primary)state.buffers.set(id,[primary])
    const catalog=await catalogPromise
    const extra=Number.isInteger(catalog?.[id])?clamp(catalog[id]-1,0,3):0
    if(extra){
      const alternates=await Promise.all(Array.from({length:extra},(_,i)=>loadFile(ctx,fetcher,base,id+'-'+(i+2))))
      const vals=[primary,...alternates].filter(Boolean)
      if(vals.length)state.buffers.set(id,vals)
    }
  }
  const baseLoads=Promise.all(MODERN_SOUND_IDS.map(id=>load(id,manifest)))
  const catalogLoads=manifest.then(cat=>{
    const listed=Array.isArray(cat?.voices)?Array.from(new Set(cat.voices.filter(id=>catalogIds.has(id)&&!MODERN_SOUND_IDS.includes(id)))):[]
    state.expected=[...MODERN_SOUND_IDS,...listed]
    return Promise.all(listed.map(id=>load(id,cat)))
  })
  state.pending=Promise.all([baseLoads,catalogLoads]).then(()=>[...state.buffers.keys()])
  return state.pending
}
export function modernSoundReady(ctx,id){
  return Boolean(ctx&&known.has(id)&&contexts.get(ctx)?.buffers.get(id)?.length)
}
export function playModernSound(ctx,bus,id,{strength=.5,pan=0,volume=1,delay=0,onStart=null}={}){
  if(!ctx||ctx.state!=='running'||!bus||!modernSoundReady(ctx,id))return false
  const state=contexts.get(ctx), pool=state.buffers.get(id)
  const step=state.counter.get(id)??0
  state.counter.set(id,step+1)
  try {
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    const panner=typeof ctx.createStereoPanner==='function'?ctx.createStereoPanner():null
    source.buffer=pool[step%pool.length]
    const vocal=id.startsWith('hurt-')||id.startsWith('voice-')
    const amt=Number.isFinite(strength)?clamp(strength,0,1):.5
    const center=Number.isFinite(pan)?clamp(pan,-.8,.8):0
    source.playbackRate.value=vocal?1:.99+(((step%3)-1)*.025)
    gain.gain.value=(gains[id]??.59)*(.78+.23*amt)*clamp(Number.isFinite(volume)?volume:1,0,1)
    source.connect(gain)
    if(panner){panner.pan.value=vocal?center*.32:center;gain.connect(panner).connect(bus)}
    else gain.connect(bus)
    source.onended=()=>{source.disconnect();gain.disconnect();panner?.disconnect()}
    source.start(ctx.currentTime+clamp(Number.isFinite(delay)?delay:0,0,3))
    onStart?.(()=>{
      const now=ctx.currentTime
      if(typeof gain.gain.setTargetAtTime==='function')gain.gain.setTargetAtTime(0,now,.007)
      try{source.stop?.(now+.024)}catch{}
    },source.buffer.duration/source.playbackRate.value+clamp(Number.isFinite(delay)?delay:0,0,3))
    return true
  }catch{return false}
}

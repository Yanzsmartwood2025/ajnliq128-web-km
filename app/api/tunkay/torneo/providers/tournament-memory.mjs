import {createHash} from 'node:crypto'

const LIMIT=12, SCOPES=64, TTL=24*60*60*1000
const fighters=new Set(['aria','joziel','black','nayla','lore'])
const speakers=new Set(['maia','noa'])
const validId=/^[A-Za-z0-9:_-]{1,96}$/u
const forbiddenText=/(?:https?:|www\.|[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,})/iu
function noteOf(input) {
  if(!input||!speakers.has(input.speaker)||typeof input.eventId!=='string'||!validId.test(input.eventId)||typeof input.text!=='string')return null
  const text=input.text.replace(/[\p{C}\s]+/gu,' ').trim()
  if(!text||forbiddenText.test(text))return null
  const note={eventId:input.eventId,speaker:input.speaker,text:[...text].slice(0,240).join('')}
  if(typeof input.cue==='string'&&/^[a-z][a-z-]{0,30}$/u.test(input.cue))note.cue=input.cue
  for(const field of ['fighter','opponent'])if(fighters.has(input[field]))note[field]=input[field]
  if(Number.isInteger(input.hp)&&input.hp>=0&&input.hp<=100)note.hp=input.hp
  return note
}
function scopeId(scope) {
  if(typeof scope!=='string'||scope.length<32||scope.length>300)return null
  return createHash('sha256').update('tunkay-fuego-memory\0').update(scope).digest('hex')
}
function configured(env){
  // Reuse the verified AJN central project only. Explicit memory credentials may
  // opt in to an isolated database without inheriting a partial configuration.
  const central=(env.SUPABASE_URL||env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/$/,'')
  const useDedicated=Boolean(env.TUNKAY_MEMORY_SUPABASE_URL||env.TUNKAY_MEMORY_SUPABASE_SERVICE_ROLE_KEY)
  const url=useDedicated?env.TUNKAY_MEMORY_SUPABASE_URL:
    central==='https://ipkmpavequzzcgbcrscb.supabase.co'?central:undefined
  const key=(useDedicated?env.TUNKAY_MEMORY_SUPABASE_SERVICE_ROLE_KEY:
    env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY)?.trim()
  try{
    const u=new URL(url||'')
    if(u.protocol!=='https:'||!/[.]supabase[.]co$/u.test(u.hostname)||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash||!key)return null
    const headers={apikey:key,'content-type':'application/json'}
    if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key
    return {base:u.origin+'/rest/v1/rpc/',headers}
  }catch{return null}
}
/** @param {{env?:Record<string,string|undefined>,fetchImpl?:typeof fetch,now?:()=>number}} [options] */
export function createTournamentMemory({env=process.env,fetchImpl=fetch,now=Date.now}={}){
  const local=new Map(), db=configured(env)
  function list(k){
    const time=now()
    for(const [key,slot] of local)if(slot.expires<=time)local.delete(key)
    return local.get(k)?.notes??[]
  }
  function put(k, notes){
    if(!notes.length)return
    local.delete(k)
    local.set(k,{notes:notes.slice(-LIMIT),expires:now()+TTL})
    while(local.size>SCOPES)local.delete(local.keys().next().value)
  }
  async function rpc(name,payload){
    const res=await fetchImpl(db.base+name,{method:'POST',headers:db.headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(650),redirect:'error',cache:'no-store'})
    if(!res.ok)throw new Error('Memory unavailable')
    return res.json()
  }
  const merge=(...groups)=>{
    const unique=new Map()
    for(const n of groups.flat()){
      const key=n.eventId+':'+n.speaker
      if(!unique.has(key))unique.set(key,n)
    }
    return [...unique.values()].slice(-LIMIT)
  }
  return {
    async load(scope){
      const k=scopeId(scope);if(!k)return []
      let notes=list(k)
      if(db)try{
        const persisted=await rpc('fuego_narration_memory_load',{p_scope:k})
        if(Array.isArray(persisted))notes=persisted.slice(-LIMIT).map(noteOf).filter(Boolean)
      }catch{/* A narration can proceed without previous notes. */}
      return notes.map(n=>({...n}))
    },
    async remember(scope,input){
      const k=scopeId(scope),note=noteOf(input);if(!k||!note)return ''
      put(k,merge(list(k),[note]))
      if(db)try{if(await rpc('fuego_narration_memory_remember',{p_scope:k,p_note:note})===true)return 'supabase'}catch{/* bounded local fallback */}
      return 'local'
    },
  }
}

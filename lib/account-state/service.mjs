// Account state is private; the only identity is a verified Firebase UID.
const KEY = new Set(['game/aria','game/nayla'])
const MAX_BYTES = 32768
const HEADERS = {'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Cloudflare-CDN-Cache-Control':'no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff'}
const reply = (body,status=200) => Response.json(body,{status,headers:HEADERS})
const fail = (error,status) => reply({error},status)
const envelope = row => ({schema:1,revision:row?.revision??0,progress:row?.progress??null})
function validRow(row) {
  return row == null || (Number.isSafeInteger(row.revision)&&row.revision>0&&row.progress!==null&&typeof row.progress==='object'&&!Array.isArray(row.progress))
}
function jsonObject(value) { return value!==null && typeof value==='object' && !Array.isArray(value) && Object.getPrototypeOf(value)===Object.prototype }
function validSettings(value) {
  if(!jsonObject(value)||Object.keys(value).some(key=>!['language','reducedMotion','quality'].includes(key)))return false;
  return (!('language'in value)||['es','en','pt','fr','de','it','ja','ru','zh','ko'].includes(value.language)) &&
    (!('reducedMotion'in value)||typeof value.reducedMotion==='boolean') &&
    (!('quality'in value)||['auto','eco','high'].includes(value.quality))
}
async function parseBounded(request){
  const len=request.headers.get('content-length')
  if(len!==null&&(!/^\d+$/.test(len)||Number(len)>MAX_BYTES+128))throw new Error('TOO_LARGE')
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))throw new Error('BAD_JSON')
  const reader=request.body?.getReader()
  if(!reader)throw new Error('BAD_JSON')
  let size=0, chunks=[]
  try {
    for(;;){ const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
      if(size>MAX_BYTES+128){await reader.cancel();throw new Error('TOO_LARGE')}chunks.push(value)}
  }finally{reader.releaseLock()}
  const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.byteLength}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all))
}
// Store contract: read(uid,module,slot)->row|null, cas(uid,module,slot,expected,progress)->row|null.
// CAS returns null for stale state, not for a service failure. The DB comparison is atomic.
export function makeAccountStateHandlers({verifyToken,store,validators={}}){
  const handlers={...validators,'settings/profile':validSettings}
  return async (request,module,slot)=>{
    const key=module+'/'+slot
    if(!KEY.has(key))return fail('NOT_FOUND',404)
    if(!['GET','PUT'].includes(request.method))return fail('METHOD_NOT_ALLOWED',405)
    // No cross-origin sharing or query identity. Browser Authorization is never sent to an iframe.
    if(new URL(request.url).search)return fail('INVALID_QUERY',400)
    const bearer=request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/)
    if(!bearer||bearer[1].length>8192)return fail('UNAUTHORIZED',401)
    let uid
    try { const decoded=await verifyToken(bearer[1]);uid=decoded?.uid;
      if(typeof uid!=='string'||uid.length<1||uid.length>128||/[\u0000-\u001f\u007f]/.test(uid))return fail('UNAUTHORIZED',401)
    } catch {return fail('UNAUTHORIZED',401)}
    const validate=handlers[key]
    // Fail closed until a module's exact schema is integrated.
    if(typeof validate!=='function')return fail('MODULE_UNAVAILABLE',503)
    try {
      if(request.method==='GET'){
        const row=await store.read(uid,module,slot)
        if(!validRow(row)||row&&!validate(row.progress))return fail('STATE_VERSION_UNSUPPORTED',409)
        return reply(envelope(row))
      }
      let input
      try{input=await parseBounded(request)}catch(e){return fail(e?.message==='TOO_LARGE'?'BODY_TOO_LARGE':'INVALID_JSON',e?.message==='TOO_LARGE'?413:400)}
      if(!jsonObject(input)||Object.keys(input).sort().join(',')!=='expectedRevision,progress'||
        !Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||input.expectedRevision>=2147483647||
        !jsonObject(input.progress)||new TextEncoder().encode(JSON.stringify(input.progress)).length>MAX_BYTES||!validate(input.progress))
        return fail('INVALID_PROGRESS',400)
      const row=await store.cas(uid,module,slot,input.expectedRevision,input.progress)
      if(row){if(!validRow(row)||!validate(row.progress))return fail('STATE_UNAVAILABLE',503);return reply(envelope(row))}
      const current=await store.read(uid,module,slot)
      if(!validRow(current)||current&&!validate(current.progress))return fail('STATE_VERSION_UNSUPPORTED',409)
      return reply(envelope(current),409)
    }catch{return fail('STATE_UNAVAILABLE',503)}
  }
}

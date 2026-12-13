const team='juan-s-projects-001ec0d9'
const ownerId='team_PS4pTA3XpqLS6fxNT9hoyktN'
const project='ajnliq128'
const projectId='prj_QWo756quPj9W1xluEwawmlgycMau'
const issuerBase='https://oidc.vercel.com'
const prefix='fuego/audio-juego/v1/'
const allow=new Set([
  "cielo/ambiente/digital.mp3",
  "cielo/aterrizaje.mp3",
  "cielo/encendido.mp3",
  "cielo/pisadas/plataforma-01.mp3",
  "cielo/pisadas/plataforma-02.mp3",
  "cielo/pisadas/plataforma-03.mp3",
  "estudio/ambiente/amplificador.mp3",
  "estudio/aterrizaje.mp3",
  "estudio/entrada/acople-de-guitarra.mp3",
  "estudio/pisadas/suelo-01.mp3",
  "estudio/pisadas/suelo-02.mp3",
  "estudio/pisadas/suelo-03.mp3",
  "impactos/aria/digital.mp3",
  "impactos/joziel/flama-azul.mp3",
  "impactos/lore/brasas.mp3",
  "impactos/nayla/baqueta.mp3",
  "menu/confirmar.mp3",
  "menu/entrada-versus.mp3",
  "menu/mover.mp3",
  "menu/volver.mp3",
  "musica/cielo.mp3",
  "musica/estudio.mp3",
  "musica/menu.mp3",
  "musica/puente.mp3",
  "puente/ambiente/lluvia-y-cascada.mp3",
  "puente/aterrizaje.mp3",
  "puente/pesadilla/lamento-lejano.mp3",
  "puente/pesadilla/murcielagos-02.mp3",
  "puente/pesadilla/murcielagos.mp3",
  "puente/pesadilla/pasos-detras.mp3",
  "puente/pesadilla/presencia-nocturna.mp3",
  "puente/pisadas/madera-01.mp3",
  "puente/pisadas/madera-02.mp3",
  "puente/pisadas/madera-03.mp3",
  "puente/pisadas/madera-04.mp3",
  "puente/tormenta/trueno-01.mp3",
  "puente/tormenta/trueno-02.mp3"
])
const keyCache=new Map(), inFlight=new Map()
const textEncoder=new TextEncoder(),textDecoder=new TextDecoder()
function raw(v){
  if(!/^[A-Za-z0-9_-]+$/.test(v))throw new Error('encoding')
  return Uint8Array.from(atob(v.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
}
function decode(v){return JSON.parse(textDecoder.decode(raw(v)))}
async function loadKeys(iss){
  // Vercel publishes a team-specific JWKS and a global fallback. Trust only this host.
  const candidates = [iss+'/.well-known/jwks']
  try{
    const discovery=await fetch(iss+'/.well-known/openid-configuration',{redirect:'follow'})
    if(discovery.ok&&new URL(discovery.url).origin===issuerBase){
      const cfg=await discovery.json()
      const u=new URL(cfg.jwks_uri)
      if(u.origin===issuerBase&&!candidates.includes(u.href))candidates.unshift(u.href)
    }
  }catch{}
  if(iss!==issuerBase)candidates.push(issuerBase+'/.well-known/jwks')
  const keys=new Map()
  for(const uri of candidates){
    try{
      const rsp=await fetch(uri,{redirect:'follow'})
      if(!rsp.ok||new URL(rsp.url).origin!==issuerBase)continue
      const json=await rsp.json()
      for(const k of json.keys??[])
        if(k.kty==='RSA'&&typeof k.kid==='string'&&typeof k.n==='string'&&typeof k.e==='string')keys.set(k.kid,{kty:'RSA',n:k.n,e:k.e})
    }catch{}
  }
  keyCache.set(iss,{until:Date.now()+(keys.size?120000:8000),keys})
  return keys
}
async function signingKey(iss,kid){
  const snapshot=keyCache.get(iss)
  if(snapshot&&snapshot.until>Date.now())return snapshot.keys.get(kid)
  let waiting=inFlight.get(iss)
  if(!waiting){waiting=loadKeys(iss).finally(()=>inFlight.delete(iss));inFlight.set(iss,waiting)}
  return (await waiting).get(kid)
}
export async function trusted(authorization, now=Math.floor(Date.now()/1000), getKey=signingKey,diagnose=()=>{}){
  let failed='bearer-format'
  try {
    const word=/^Bearer ([A-Za-z0-9_.-]{40,7000})$/.exec(authorization??'')?.[1]
    const parts=word?.split('.')
    if(!parts||parts.length!==3){diagnose(failed);return false}
    const [h,p,s]=parts
    failed='decode';const head=decode(h),j=decode(p)
    failed='claims'
    if(head.alg!=='RS256'||!head.kid||head.typ!=='JWT'){diagnose(failed);return false}
    if(j.iss!==issuerBase&&j.iss!==issuerBase+'/'+team){diagnose(failed);return false}
    if(j.aud!=='https://vercel.com/'+team||j.owner_id!==ownerId||j.project_id!==projectId){diagnose(failed);return false}
    if(!['production','preview'].includes(j.environment)||j.sub!=='owner:'+team+':project:'+project+':environment:'+j.environment){diagnose(failed);return false}
    if(!Number.isInteger(j.exp)||!Number.isInteger(j.nbf)||!Number.isInteger(j.iat)||j.exp<=now||j.nbf>now+30||j.iat>now+30){diagnose('clock');return false}
    failed='keys';const jwk=await getKey(j.iss,head.kid)
    if(!jwk){diagnose(failed);return false}
    failed='import-key'
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
    failed='signature';const matches=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,raw(s),textEncoder.encode(h+'.'+p));if(!matches)diagnose(failed);return matches
  } catch{diagnose(failed);return false}
}
const denied=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
export function parseRange(spec,size){
  if(!spec)return null
  const m=/^bytes=(\d{0,12})-(\d{0,12})$/.exec(spec)
  if(!m||(!m[1]&&!m[2])||!size)return false
  if(!m[1]){
    const suffix=Number(m[2])
    if(!suffix)return false
    return {offset:Math.max(size-suffix,0),length:Math.min(suffix,size)}
  }
  const offset=Number(m[1]),end=m[2]?Math.min(Number(m[2]),size-1):size-1
  if(offset>=size||end<offset)return false
  return {offset,length:end-offset+1}
}
export async function serve(req,env,verify=trusted){
  if(!['GET','HEAD'].includes(req.method))return denied(405)
  const key=new URL(req.url).pathname.slice(1)
  if(!allow.has(key))return denied(404)
  let why='denied';const auth=req.headers.get('authorization');const valid=verify===trusted?await verify(auth,undefined,undefined,x=>{why=x}):await verify(auth);
  if(!valid)return new Response(null,{status:401,headers:{'Cache-Control':'no-store','X-Fuego-Auth-Check':why}})
  const rangeHeader=req.headers.get('range')
  const r2key=prefix+key
  const meta=(rangeHeader||req.method==='HEAD')?await env.AUDIO.head(r2key):null
  if((rangeHeader||req.method==='HEAD')&&!meta)return denied(404)
  const range=rangeHeader?parseRange(rangeHeader,meta.size):null
  if(range===false)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+meta.size,'Cache-Control':'no-store'}})
  const obj=req.method==='HEAD'?meta:await env.AUDIO.get(r2key,range?{range}:undefined)
  if(!obj)return denied(404)
  const headers=new Headers({'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Cache-Control':'private, max-age=1800','X-Content-Type-Options':'nosniff','Content-Length':String(range?range.length:obj.size),'ETag':obj.httpEtag})
  if(range)headers.set('Content-Range','bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+obj.size)
  return new Response(req.method==='HEAD'?null:obj.body,{status:range?206:200,headers})
}
export default { async fetch(req,env){try{return await serve(req,env)}catch{return denied(502)}} }

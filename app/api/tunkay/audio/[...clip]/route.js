export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const worker = 'https://fuego-game-audio.jusntrader38.workers.dev'
const routes = new Set([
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
function empty(status, extra={}) { return new Response(null,{status,headers:{'Cache-Control':'no-store',...extra}}) }
function isGameplayRequest(req){
  const site=req.headers.get('sec-fetch-site')
  const dest=req.headers.get('sec-fetch-dest')
  if(site&&site!=='same-origin')return false
  if(dest&&dest!=='audio'&&dest!=='empty')return false
  if(req.headers.get('sec-fetch-mode')==='navigate')return false
  try {
    const origin=new URL(req.url).origin
    const ref=new URL(req.headers.get('referer')??'')
    return ref.origin===origin && ['/tunkay','/juegos/tunkay'].some(p=>ref.pathname===p||ref.pathname.startsWith(p+'/'))
  }catch { return false }
}
function relaySignal(token,code){
  let match={}
  try{
    const [h,p] = token.split('.')
    const header=JSON.parse(Buffer.from(h,'base64url').toString('utf8'))
    const c=JSON.parse(Buffer.from(p,'base64url').toString('utf8'))
    const team='juan-s-projects-001ec0d9'
    match={alg:header.alg==='RS256',typ:header.typ==='JWT',issuer:c.iss==='https://oidc.vercel.com/'+team?'team':c.iss==='https://oidc.vercel.com'?'global':'unexpected',aud:c.aud==='https://vercel.com/'+team,owner:c.owner_id==='team_PS4pTA3XpqLS6fxNT9hoyktN',project:c.project_id==='prj_QWo756quPj9W1xluEwawmlgycMau',subject:typeof c.sub==='string'&&c.sub.startsWith('owner:'+team+':project:ajnliq128:environment:'),stage:c.environment==='preview'||c.environment==='production',time:[c.exp,c.nbf,c.iat].every(Number.isInteger)}
  }catch{}
  console.warn('fuego-audio-upstream',code,JSON.stringify(match))
}
async function stream(req,context){
  const {clip}=await context.params
  const key=Array.isArray(clip)?clip.join('/'):''
  if(!routes.has(key)) return empty(404)
  if(!isGameplayRequest(req)) return empty(403)
  const token=req.headers.get('x-vercel-oidc-token')
  if(!token)return empty(503)
  const range=req.headers.get('range')
  const headers={Authorization:'Bearer '+token}
  if(range)headers.Range=range
  let reply
  try{
    reply=await fetch(worker+'/'+key,{method:req.method,headers,redirect:'error',cache:'no-store',signal:req.signal})
  }catch {relaySignal(token,'fetch');return empty(502)}
  if(reply.status===416){
    const header=reply.headers.get('content-range')
    return empty(416,header?{'Content-Range':header}:{})
  }
  if(reply.status!==200&&reply.status!==206){relaySignal(token,String(reply.status)+':'+(reply.headers.get('x-fuego-auth-check')??'-'));await reply.body?.cancel();return empty(reply.status===404?404:502)}
  if(reply.headers.get('content-type')!=='audio/mpeg'){relaySignal(token,'content-type');await reply.body?.cancel();return empty(502)}
  const outgoing=new Headers({'Cache-Control':'private, max-age=1800','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff','Vary':'Referer, Sec-Fetch-Site, Sec-Fetch-Dest, Sec-Fetch-Mode'})
  for(const h of ['content-type','content-range','accept-ranges','content-length','etag']){
    const val=reply.headers.get(h)
    if(val!==null)outgoing.set(h,val)
  }
  return new Response(req.method==='HEAD'?null:reply.body,{status:reply.status,headers:outgoing})
}
export async function GET(req,context){return stream(req,context)}
export async function HEAD(req,context){return stream(req,context)}

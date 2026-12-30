import { Buffer } from 'node:buffer'

const TOKEN = /^Bearer ([A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})$/u
const normalizedEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : ''
/** @param {401|403|503} status @returns {{ok:false,status:401|403|503}} */
const deny = status => ({ok:false,status})

/** @typedef {{settings:()=>{ownerEmail?:string,ownerUid?:string},verifyToken:(token:string,checkRevoked:true)=>Promise<{uid?:string,email?:string,email_verified?:boolean,auth_time?:number,firebase?:{sign_in_provider?:string}}>,getUser:(uid:string)=>Promise<{uid:string,email?:string,emailVerified:boolean,disabled:boolean,tokensValidAfterTime?:string,providerData:ReadonlyArray<{providerId:string}>}>}} OwnerOptions */

/** @param {Request} request */
export function readBearerToken(request){
  const header=request.headers.get('authorization')||''
  return Buffer.byteLength(header,'utf8')<4200?TOKEN.exec(header)?.[1]??null:null
}

/**
 * Never trust email, UID or custom role claims coming from client input. Both
 * identifiers must be configured privately by the server, with no fallback.
 * @param {Request} request
 * @param {OwnerOptions} options
 */
export async function resolveOwner(request,options) {
  return resolveOwnerCredential(readBearerToken(request),options)
}

/**
 * Shared internal policy for Firebase ID tokens and Firebase session cookies.
 * The adapter chooses the corresponding Firebase Admin verifier, revocation mandatory.
 * @param {string|null} credential
 * @param {OwnerOptions} options
 * @returns {Promise<{ok:true,uid:string,authTime:number}|{ok:false,status:401|403|503}>}
 */
export async function resolveOwnerCredential(credential,{settings,verifyToken,getUser}){
  const config=settings()
  const email=normalizedEmail(config.ownerEmail)
  const uid=typeof config.ownerUid==='string'?config.ownerUid.trim():''
  if(!email||!uid||uid.length>128)return deny(503)
  if(!credential||Buffer.byteLength(credential,'utf8')>=4200||!TOKEN.test('Bearer '+credential))return deny(401)

  let identity
  try { identity=await verifyToken(credential,true) } catch { return deny(401) }
  if(identity?.uid!==uid||normalizedEmail(identity?.email)!==email||identity?.email_verified!==true||identity?.firebase?.sign_in_provider!=='google.com')return deny(403)
  if(!Number.isSafeInteger(identity.auth_time)||identity.auth_time<=0)return deny(403)

  // Reconfirm current account, so an earlier token cannot survive a change to
  // the account's email/provider/verified state, even before its normal expiry.
  let account
  try { account=await getUser(uid) } catch { return deny(503) }
  if(account?.uid!==uid||normalizedEmail(account.email)!==email||account.emailVerified!==true||account.disabled!==false||!Array.isArray(account.providerData)||!account.providerData.some(p=>p.providerId==='google.com'))return deny(403)
  if(account.tokensValidAfterTime!==undefined){
    const validAfter=Date.parse(account.tokensValidAfterTime)/1000
    if(!Number.isFinite(validAfter)||identity.auth_time<validAfter)return deny(401)
  }
  return {ok:true,uid,authTime:identity.auth_time}
}

/**
 * A status response is not a grant. Every protected API must call the same
 * guard independently before opening or streaming an owner-only resource.
 * @param {{ok:true,uid?:string}|{ok:false,status:401|403|503}} result
 */
export function ownerStatusResponse(result){
  return Response.json({owner:result.ok},{
    status:result.ok?200:result.status,
    headers:{'Cache-Control':'private, no-store, max-age=0','Vary':'Authorization','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'},
  })
}

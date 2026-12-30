import { readBearerToken, resolveOwner, resolveOwnerCredential } from './owner-policy.mjs'

export const COOKIE_NAME='__Secure-ajn_owner_music'
export const COOKIE_PATH='/api/music/owner/'
export const SESSION_AGE_MS=20*60*1000
const AUTH_FRESHNESS_SECONDS=5*60
const cookieToken=/^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/u

const secureHeaders={
  'Cache-Control':'private, no-store, max-age=0',
  'Vary':'Authorization, Cookie, Origin, Sec-Fetch-Site, Sec-Fetch-Dest',
  'X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin',
}
/** @param {unknown} raw */
export function exactHttpsOrigin(raw){
  if(typeof raw!=='string'||!raw.trim())return null
  try{
    const url=new URL(raw)
    if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||url.origin==='null')return null
    return url.origin
  }catch{return null}
}

/** @param {Request} request @param {string|null} origin */
export function isSessionMutationRequest(request,origin){
  const site=request.headers.get('sec-fetch-site')
  return Boolean(origin&&request.headers.get('origin')===origin&&(!site||site==='same-origin'))
}
/** @param {Request} request @param {string|null} origin */
export function isPrivateListeningRequest(request,origin){
  const requestedOrigin=request.headers.get('origin')
  const site=request.headers.get('sec-fetch-site')
  const dest=request.headers.get('sec-fetch-dest')
  return Boolean(origin&&(!requestedOrigin||requestedOrigin===origin)&&(!site||site==='same-origin')&&(!dest||dest==='audio'||dest==='empty'))
}

/** @param {string} value @param {number} maxAge */
export function sessionCookie(value,maxAge){
  // No Domain attribute: host-only. Limit sending this credential to owner music.
  return `${COOKIE_NAME}=${value}; Path=${COOKIE_PATH}; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`
}
/** @param {Request} request */
export function readSessionCookie(request){
  const header=request.headers.get('cookie')||''
  if(header.length>16384)return null
  const matches=header.split(';').map(value=>value.trim()).filter(value=>value.startsWith(COOKIE_NAME+'='))
  // Reject cookie tossing/duplicate names, never choose the first or last.
  if(matches.length!==1)return null
  const token=matches[0].slice(COOKIE_NAME.length+1)
  return token.length<=3800&&cookieToken.test(token)?token:null
}
/** @param {number} status @param {{session:boolean,recentSignInRequired?:true}} body @param {string|null} [cookie] */
function sessionJson(status,body,cookie=null){
  return Response.json(body,{status,headers:{...secureHeaders,...(cookie?{'Set-Cookie':cookie}:{})}})
}
const clearCookie=()=>sessionCookie('',0)

/**
 * Create a Firebase Admin session cookie only after live owner validation.
 * The ID token never enters a URL or the response. Fresh auth limits stolen-ID-token exchange.
 * @param {{settings:()=>{ownerEmail?:string,ownerUid?:string,appOrigin?:string},verifyToken:import('./owner-policy.mjs').OwnerOptions['verifyToken'],getUser:import('./owner-policy.mjs').OwnerOptions['getUser'],createSessionCookie:(token:string,options:{expiresIn:number})=>Promise<string>,now?:()=>number}} options
 */
export function makeOwnerMusicSessionHandlers({settings,verifyToken,getUser,createSessionCookie,now=Date.now}){
  return {
    /** @param {Request} request */
    async POST(request){
      const origin=exactHttpsOrigin(settings().appOrigin)
      if(!origin)return sessionJson(503,{session:false})
      if(!isSessionMutationRequest(request,origin))return sessionJson(403,{session:false})
      const identity=await resolveOwner(request,{settings,verifyToken,getUser})
      if(!identity.ok)return sessionJson(identity.status,{session:false},clearCookie())
      const age=Math.floor(now()/1000)-identity.authTime
      if(age< -60||age>AUTH_FRESHNESS_SECONDS)return sessionJson(401,{session:false,recentSignInRequired:true},clearCookie())
      const token=readBearerToken(request)
      if(!token)return sessionJson(401,{session:false},clearCookie())
      try{
        const cookie=await createSessionCookie(token,{expiresIn:SESSION_AGE_MS})
        if(typeof cookie!=='string'||cookie.length>3800||!cookieToken.test(cookie))return sessionJson(503,{session:false},clearCookie())
        return sessionJson(200,{session:true},sessionCookie(cookie,Math.floor(SESSION_AGE_MS/1000)))
      }catch{return sessionJson(503,{session:false},clearCookie())}
    },
    /** @param {Request} request */
    async DELETE(request){
      const origin=exactHttpsOrigin(settings().appOrigin)
      if(!origin)return sessionJson(503,{session:false})
      if(!isSessionMutationRequest(request,origin))return sessionJson(403,{session:false})
      return sessionJson(200,{session:false},clearCookie())
    },
  }
}

/** @param {Request} request @param {{settings:()=>{ownerEmail?:string,ownerUid?:string},verifySessionCookie:import('./owner-policy.mjs').OwnerOptions['verifyToken'],getUser:import('./owner-policy.mjs').OwnerOptions['getUser']}} options */
export async function authorizeOwnerMusicPlayback(request,{settings,verifySessionCookie,getUser}){
  return resolveOwnerCredential(readSessionCookie(request),{settings,verifyToken:verifySessionCookie,getUser})
}

import { exactHttpsOrigin } from '../security/owner-music-session.mjs'
import { verifyFullManifest } from './full-manifest.mjs'
import {FULL_READER_ORIGIN,FULL_READER_PREVIEW_ORIGIN} from './full-stream-policy.mjs'
const headers={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie, Origin, Sec-Fetch-Site, Sec-Fetch-Dest','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow, noarchive'}
/** @param {number} status */
const deny=status=>new Response(null,{status,headers})
/** @param {{settings:()=>{appOrigin?:string,readerEnvironment?:string,readerOrigin?:string,readerSecret?:string,manifest?:string,manifestSha256?:string},authorize:(request:Request)=>Promise<{ok:true}|{ok:false,status:number}>}} deps */
export function makeOwnerAvailabilityHandler({settings,authorize}){
  /** @param {Request} request */
  return async request=>{
    if(request.method!=='GET')return deny(405)
    const config=settings(),origin=exactHttpsOrigin(config.appOrigin)
    if(!origin)return deny(503)
    const site=request.headers.get('sec-fetch-site'),dest=request.headers.get('sec-fetch-dest'),actual=request.headers.get('origin')
    if((site&&site!=='same-origin')||(dest&&dest!=='empty')||(actual&&actual!==origin))return deny(403)
    let gate;try{gate=await authorize(request)}catch{return deny(401)}
    if(!gate.ok)return deny([401,403,503].includes(gate.status)?gate.status:403)
    if(new URL(request.url).search)return deny(404)
    const target=config.readerEnvironment==='production'?FULL_READER_ORIGIN:config.readerEnvironment==='preview'?FULL_READER_PREVIEW_ORIGIN:null
    if(!target||exactHttpsOrigin(config.readerOrigin)!==target||typeof config.readerSecret!=='string'||! /^[a-f0-9]{64}$/u.test(config.readerSecret))return deny(503)
    const manifest=await verifyFullManifest(config.manifest,config.manifestSha256)
    if(!manifest)return deny(503)
    return Response.json({full:[...manifest].map(([id,item])=>({id,durationSeconds:item.durationSeconds}))},{headers})
  }
}

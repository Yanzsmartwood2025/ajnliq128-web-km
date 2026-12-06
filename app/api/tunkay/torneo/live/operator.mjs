const TOKEN = /^Bearer ([A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})$/u
const normalizeEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : ''
/** @param {401|403|503} status @returns {{ok:false,status:401|403|503}} */
const deny = status => ({ok:false,status})

/**
 * @returns {Promise<{ok:true,identity:{uid:string,email:string},bearer:string}|{ok:false,status:401|403|503}>}
 * @param {Request} request
 * @param {{settings:()=>{operatorEmail?:string,operatorUid?:string},verifyToken:(token:string)=>Promise<{uid?:string,email?:string,email_verified?:boolean}>}} options
 */
export async function resolveTournamentOperator(request,{settings,verifyToken}){
  const config=settings()
  const operatorEmail=normalizeEmail(config.operatorEmail)
  const operatorUid=typeof config.operatorUid==='string'?config.operatorUid.trim():''
  if(!operatorEmail)return deny(503)
  const header=request.headers.get('authorization')||''
  const bearer=header.length<4200?TOKEN.exec(header)?.[1]:null
  if(!bearer)return deny(401)
  let identity
  try{identity=await verifyToken(bearer)}catch{return deny(401)}
  const email=normalizeEmail(identity?.email)
  if(!identity?.uid||identity.email_verified!==true||email!==operatorEmail||(operatorUid&&identity.uid!==operatorUid))return deny(403)
  return {ok:true,identity:{uid:identity.uid,email},bearer}
}

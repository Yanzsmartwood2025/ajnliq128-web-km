// A revoked or stale Firebase credential may need one forced refresh.
// This does not relax the server's verified owner email/UID check.
const paths=new Set(['/api/owner-demo','/api/owner-demo/aria','/api/owner-demo/nayla','/api/owner-demo/aria/prologue/v4'])
export async function fetchOwnerDemo(path,{getToken,isCurrent,signal,fetcher=fetch}){
 if(!paths.has(path))throw Error('invalid owner demo path')
 const attempt=async(force)=>{
   if(signal?.aborted||!isCurrent())throw Error('session changed')
   const token=await getToken(force)
   if(signal?.aborted||!isCurrent())throw Error('session changed')
   const response=await fetcher(path,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',signal,redirect:'error'})
   if(signal?.aborted||!isCurrent()){await response.body?.cancel();throw Error('session changed')}
   return response
 }
 const response=await attempt(false)
 if(response.status!==401&&response.status!==403)return response
 await response.body?.cancel()
 return attempt(true)
}

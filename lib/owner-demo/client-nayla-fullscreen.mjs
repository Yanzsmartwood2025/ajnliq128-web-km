import {NAYLA_FULLSCREEN_READY,NAYLA_FULLSCREEN_TOGGLE,NAYLA_FULLSCREEN_STATE,NAYLA_FULLSCREEN_ORIGIN,validNaylaFullscreenNonce} from './nayla-fullscreen-spec.mjs'
const hasKeys=(item,keys)=>item&&typeof item==='object'&&Object.keys(item).length===keys.length&&keys.every(key=>Object.hasOwn(item,key))
/** Only the exact current sandboxed child may toggle the host root. Never
 * transport identity, data, audio or credentials. Native activation still
 * applies; this bridge does not retry or reenter after a native exit. */
export function createNaylaFullscreenChannel({nonce,getWindow,isCurrent,origin,hasActivation,readActive,toggleRoot}){
 if(!validNaylaFullscreenNonce(nonce))throw Error('Invalid Nayla fullscreen nonce')
 let disposed=false,busy=false,lastSeq=0
 const allowed=()=>!disposed&&isCurrent()&&origin()===NAYLA_FULLSCREEN_ORIGIN
 function send(target,seq,ok){
   if(allowed()&&target&&target===getWindow())target.postMessage({type:NAYLA_FULLSCREEN_STATE,nonce,seq,active:Boolean(readActive()),ok:Boolean(ok)},'*')
 }
 function sync(){if(allowed())send(getWindow(),0,true)}
 async function receive(event){
   const target=getWindow(),m=event.data
   if(!allowed()||!target||event.source!==target||event.origin!=='null'||!m||m.nonce!==nonce)return false
   if(m.type===NAYLA_FULLSCREEN_READY&&hasKeys(m,['type','nonce'])){send(target,0,true);return true}
   if(m.type!==NAYLA_FULLSCREEN_TOGGLE||!hasKeys(m,['type','nonce','seq'])||!Number.isSafeInteger(m.seq)||m.seq<=lastSeq||m.seq>2_147_483_647)return false
   lastSeq=m.seq
   if(busy||!hasActivation()){send(target,m.seq,false);return false}
   busy=true
   try{
     // Enter/exit synchronously on this message's live browser activation.
     const ok=await toggleRoot()
     if(allowed()&&target===getWindow())send(target,m.seq,ok)
     return Boolean(ok)&&allowed()&&target===getWindow()
   }catch{send(target,m.seq,false);return false}
   finally{busy=false}
 }
 return {receive,sync,dispose(){disposed=true}}
}

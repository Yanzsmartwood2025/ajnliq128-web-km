// Host-only. Token stays in host. Opaque child gets only its current checkpoint.
import {validGameProgress,validEnvelope} from './game-progress-schema.mjs';
const nonceOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{32,64}$/.test(v);
const requestKeys=(m,keys)=>m&&typeof m==='object'&&Object.keys(m).length===keys.length&&keys.every(k=>Object.hasOwn(m,k));
export function freshGameSaveNonce(){const b=crypto.getRandomValues(new Uint8Array(24));return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')}
export function createGameSaveChannel({game,nonce,getWindow,isCurrent,getToken,fetcher=fetch,timeout=12_000}){
 if(!['aria','nayla'].includes(game)||!nonceOk(nonce))throw Error('Invalid save channel');
 let disposed=false,busy=false,loaded=false,lastSeq=0,rev=0,controller=null;
 const allowed=()=>!disposed&&isCurrent();
 function send(target,body){if(allowed()&&target===getWindow())target.postMessage({type:'AJN_GAME_SAVE_RESULT_V1',nonce,game,...body},'*')}
 async function receive(event){const target=getWindow(),m=event.data;if(!allowed()||!target||event.source!==target||event.origin!=='null'||!m||m.nonce!==nonce||m.game!==game||!Number.isSafeInteger(m.seq)||m.seq<=lastSeq)return;
 const get=m.type==='AJN_GAME_SAVE_LOAD_V1'&&requestKeys(m,['type','nonce','game','seq']);
 const put=m.type==='AJN_GAME_SAVE_WRITE_V1'&&requestKeys(m,['type','nonce','game','seq','expectedRevision','progress']);
 if(!get&&!put)return;lastSeq=m.seq;
 if(busy){send(target,{seq:m.seq,status:'busy'});return}
 if(put&&(!loaded||m.expectedRevision!==rev||!validGameProgress(game,m.progress))){send(target,{seq:m.seq,status:'invalid'});return}
 busy=true;controller=new AbortController();let timer=setTimeout(()=>controller?.abort(),timeout);
 try{const token=await getToken();if(!allowed()||target!==getWindow()||controller.signal.aborted)return;
 const response=await fetcher('/api/account-state/game/'+game,{method:get?'GET':'PUT',headers:{Authorization:'Bearer '+token,...(get?{}:{'Content-Type':'application/json'})},cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal,...(put?{body:JSON.stringify({expectedRevision:m.expectedRevision,progress:m.progress})}:{})});
 if(!allowed()||target!==getWindow())return;
 if(response.status===401||response.status===403){loaded=false;send(target,{seq:m.seq,status:'denied'});return}
 if(!response.ok&&response.status!==409){send(target,{seq:m.seq,status:'error'});return}
 const e=await response.json();if(!allowed()||target!==getWindow())return;if(!validEnvelope(game,e))throw Error('Invalid envelope');
 if(response.status===409){loaded=false;send(target,{seq:m.seq,status:'conflict',envelope:e});return}
 if(get){rev=e.revision;loaded=true}else{if(e.revision!==rev+1)throw Error('Unexpected revision');rev=e.revision}
 send(target,{seq:m.seq,status:'ok',envelope:e});
 }catch{send(target,{seq:m.seq,status:'error'})}finally{clearTimeout(timer);controller=null;busy=false}
 }
 return {receive,dispose(){disposed=true;controller?.abort();controller=null;loaded=false}};
}

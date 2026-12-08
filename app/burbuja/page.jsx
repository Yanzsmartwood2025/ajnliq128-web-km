'use client';

import {useEffect,useRef,useState} from 'react';
import {getApp,initializeApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,onAuthStateChanged,signInWithPopup,signOut} from 'firebase/auth';
import {getClientAuth} from '@/lib/firebase';

const initial='Todavía no se ha captado voz.';
const isLang=x=>typeof x==='string'&&/^[a-z]{2,3}(?:-[a-z]{2,8})?$/i.test(x);
async function call(user,body,signal){
 const token=await user.getIdToken();
 const r=await fetch('/api/burbuja-google',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(body),cache:'no-store',signal});
 if(!r.ok)throw Object.assign(new Error('request'),{status:r.status});
 return r.json();
}
function wavBase64(pieces,count,rate){
 const source=new Float32Array(count);
 let at=0;for(const part of pieces){source.set(part,at);at+=part.length;}
 const outRate=16000,samples=Math.floor(count*outRate/rate),bytes=new Uint8Array(44+2*samples);
 const d=new DataView(bytes.buffer);
 for(const [i,s] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])for(let j=0;j<s.length;j++)bytes[i+j]=s.charCodeAt(j);
 for(const [i,u] of [[4,bytes.length-8],[16,16],[24,outRate],[28,outRate*2],[40,samples*2]])d.setUint32(i,u,true);
 for(const [i,u] of [[20,1],[22,1],[32,2],[34,16]])d.setUint16(i,u,true);
 for(let j=0;j<samples;j++){
  const a=j*rate/outRate,b=Math.min(count-1,Math.floor(a));
  const q=source[b]+(source[Math.min(count-1,b+1)]-source[b])*(a-b);
  d.setInt16(44+j*2,Math.max(-1,Math.min(1,q))*32767,true);
 }
 let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(raw);
}
function release(m){
 if(!m)return;
 m.job?.abort();m.stream?.getTracks().forEach(t=>t.stop());m.node?.port.close();clearTimeout(m.limit);
 void m.context?.close().catch(()=>{});
}
function firebaseError(e){
 switch(e?.code){
 case 'auth/unauthorized-domain':return 'Firebase aún no autoriza este dominio.';
 case 'auth/operation-not-allowed':return 'Google no está habilitado en este Firebase.';
 case 'auth/popup-blocked':return 'Chrome bloqueó la ventana. Permite ventanas emergentes y toca Entrar con Google otra vez.';
 case 'auth/popup-closed-by-user':return 'Se cerró la ventana de Google. Puedes volver a intentarlo.';
 default:return 'No se pudo abrir el acceso con Google.';
 }
}
export default function Burbuja(){
 const auth=useRef(null),current=useRef(null),mic=useRef(null),generation=useRef(0),replyJob=useRef(null);
 const [user,setUser]=useState(null),[boot,setBoot]=useState(true),[signing,setSigning]=useState(false);
 const [listening,setListening]=useState(false),[compact,setCompact]=useState(false),[working,setWorking]=useState(false),[mini,setMini]=useState(false);
 const [language,setLanguage]=useState('ru'),[heard,setHeard]=useState(''),[trans,setTrans]=useState(''),[detected,setDetected]=useState('');
 const [draft,setDraft]=useState(''),[reply,setReply]=useState(''),[status,setStatus]=useState('');
 const activeLang=detected||language;
 const [pair,setPair]=useState(''),[ticket,setTicket]=useState('');
 useEffect(()=>{const h=new URLSearchParams(window.location.hash.slice(1)).get('pair');if(h&&/^[A-Za-z0-9_-]{43}$/.test(h))setPair(h);},[]);
 async function authorizePhone(){try{setWorking(true);const r=await call(current.current,{action:'pair',hash:pair});if(typeof r.ticket==='string')setTicket(r.ticket);else setStatus('No se pudo vincular.');}catch{setStatus('No se pudo vincular con esta cuenta.');}finally{setWorking(false);}}
 useEffect(()=>{
  let dead=false,unsub;
  const clean=()=>{generation.current++;release(mic.current);mic.current=null;replyJob.current?.abort();replyJob.current=null;};
  const onHide=()=>{if(document.hidden&&(mic.current||current.current)){generation.current++;release(mic.current);mic.current=null;setListening(false);setWorking(false);}};
  try{
   const options=getClientAuth().app.options;
   let instance;try{instance=getApp('burbuja-voz');}catch{instance=initializeApp(options,'burbuja-voz');}
   auth.current=getAuth(instance);
   unsub=onAuthStateChanged(auth.current,async u=>{
    clean();current.current=null;setUser(null);setCompact(false);setListening(false);setWorking(false);setReply('');
    if(!u){setBoot(false);return;}
    setBoot(true);
    try{
     const r=await call(u,{action:'verify'});
     if(dead||auth.current?.currentUser!==u)return;
     if(r.authorized!==true)throw new Error('invalid');
     current.current=u;setUser(u);setStatus('');
    }catch(e){if(!dead)setStatus([401,403].includes(e.status)?'Esa cuenta no tiene acceso a Burbuja Voz. Usa la misma cuenta autorizada del juego.':'No pude comprobar el acceso. Vuelve a intentarlo.');}
    finally{if(!dead)setBoot(false);}
   });
  }catch{setBoot(false);setStatus('No se pudo inicializar el Firebase de AJNLIQ128.');}
  document.addEventListener('visibilitychange',onHide);
  if('serviceWorker' in navigator)void navigator.serviceWorker.register('/burbuja-sw.js',{scope:'/burbuja'}).catch(()=>{});
  return ()=>{dead=true;unsub?.();document.removeEventListener('visibilitychange',onHide);clean();};
 },[]);
 async function enter(){
  if(!auth.current||signing)return;
  setSigning(true);setStatus('');
  try{const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await signInWithPopup(auth.current,p);}
  catch(e){setStatus(firebaseError(e));}finally{setSigning(false);}
 }
 function stop(note=''){
  generation.current++;const m=mic.current;mic.current=null;release(m);setListening(false);setWorking(false);if(note)setStatus(note);
 }
 async function start(){
  if(!current.current||working)return;
  if(mic.current){stop();return;}
  const selected=language,who=current.current,g=++generation.current;
  const m={context:null,stream:null,node:null,job:null,limit:null,parts:[],n:0,voiced:0};
  setWorking(true);setStatus('Permite que Burbuja Voz use el micrófono.');
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio||!navigator.mediaDevices?.getUserMedia)throw new Error('unsupported');
   m.context=new Audio();
   await m.context.resume();
   m.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
   await m.context.audioWorklet.addModule('/burbuja-mic.js');
   if(g!==generation.current||document.hidden||who!==current.current){release(m);return;}
   const source=m.context.createMediaStreamSource(m.stream);
   m.node=new AudioWorkletNode(m.context,'ajn-burbuja-mic');
   const inaudible=m.context.createGain();inaudible.gain.value=0;source.connect(m.node);m.node.connect(inaudible);inaudible.connect(m.context.destination);
   const rate=m.context.sampleRate,total=Math.floor(rate*4);
   m.node.port.onmessage=e=>{
    if(mic.current!==m||document.hidden)return;
    const data=e.data;if(!(data instanceof Float32Array))return;
    const part=data.subarray(0,Math.min(total-m.n,data.length));
    let sum=0;for(const x of part)sum+=x*x;
    if(part.length&&Math.sqrt(sum/part.length)>.004)m.voiced+=part.length;
    m.parts.push(part);m.n+=part.length;
    if(m.n<total)return;
    const prev=m.parts,size=m.n,voice=m.voiced;
    m.parts=[];m.n=0;m.voiced=0;
    if(voice<rate*.23||m.job)return;
    const job=new AbortController();m.job=job;
    void call(who,{action:'listen',wav:wavBase64(prev,size,rate),language:selected},job.signal).then(j=>{
     if(mic.current!==m)return;
     if(!j.transcript){setStatus('No se detectó voz clara.');return;}
     setHeard(j.transcript);setTrans(j.translation||'');if(isLang(j.language))setDetected(j.language);setStatus('');
    }).catch(e=>{if(mic.current===m)setStatus([401,403].includes(e.status)?'La sesión ya no está autorizada.':'No logré traducir ese tramo.');}).finally(()=>{if(m.job===job)m.job=null;});
   };
   for(const t of m.stream.getAudioTracks())t.addEventListener('ended',()=>{if(mic.current===m)stop('El micrófono se cerró.');},{once:true});
   m.limit=setTimeout(()=>{if(mic.current===m)stop('Pausa de la prueba. Toca Reanudar para seguir.');},360_000);
   mic.current=m;setCompact(true);setMini(false);setListening(true);setStatus('');
  }catch(e){release(m);if(g===generation.current)setStatus(e.name==='NotAllowedError'?'No se concedió el permiso del micrófono.':'No pude iniciar el micrófono. Usa Chrome por HTTPS.');}
  finally{if(g===generation.current)setWorking(false);}
 }
 async function translate(e){
  e.preventDefault();if(!current.current||replyJob.current)return;
  if(!draft.trim()){setStatus('Escribe tu mensaje primero.');return;}
  if(!activeLang){setStatus('Selecciona un idioma o espera a que se detecte uno.');return;}
  const job=new AbortController();replyJob.current=job;setReply('');setStatus('Traduciendo…');
  try{const j=await call(current.current,{action:'reply',text:draft.trim(),target:activeLang},job.signal);if(replyJob.current===job){setReply(j.translation||'');setStatus(j.translation?'Listo para copiar.':'No se obtuvo traducción.');}}
  catch(e){if(!job.signal.aborted)setStatus([401,403].includes(e.status)?'Vuelve a entrar con Google.':'No se pudo traducir.');}
  finally{if(replyJob.current===job)replyJob.current=null;}
 }
 async function copy(){if(reply)try{await navigator.clipboard.writeText(reply);setStatus('Copiado. Pégalo donde quieras.');}catch{setStatus('Mantén presionado el texto para copiarlo.');}}
 return <main className="bb" data-cristal="v1">
  <section className="bbmenu" hidden={compact}><h1>Burbuja Voz</h1><p>Acceso de Google con el Firebase de AJNLIQ128.</p>
  {!user?<button onClick={enter} disabled={boot||signing}>{boot?'Comprobando acceso…':signing?'Abriendo Google…':'Entrar con Google'}</button>:<>
   <label>Idioma que escuchas <select value={language} onChange={e=>{setLanguage(e.target.value);setDetected('');}}><option value="ru">Ruso</option><option value="">Automático</option></select></label>
   <p>El micrófono funciona mientras esta página está abierta. No capta el audio interno de TikTok.</p>
   <button className="bbsecondary" onClick={()=>{stop();void signOut(auth.current);}}>Salir de Burbuja Voz</button>
  </>}</section>
  {pair&&<section className="bbmenu"><strong>Vincular Burbuja Voz en Android</strong><p>Comprueba que el código {pair.slice(0,6)} coincide con el que aparece en tu app. Solo autoriza si tú empezaste la conexión.</p>{user&&(!ticket?<button onClick={authorizePhone} disabled={working}>Autorizar este teléfono</button>:<a href={"ajn-burbuja://pair?ticket="+encodeURIComponent(ticket)}><strong>Volver a Burbuja Voz</strong></a>)}</section>}
  {!pair&&user&&mini&&<button className="bbfloat" type="button" aria-label="Abrir bandeja" onClick={()=>setMini(false)}>{listening?"◉":"⌃"}</button>}
  {!pair&&user&&<section className="bbtray" hidden={mini} aria-label="Bandeja de traducción"><div className="bbcontrols"><button type="button" onClick={start} disabled={working} aria-pressed={listening}>{working?'Preparando…':listening?'Detener':compact?'Reanudar':'Comenzar'}</button>{compact&&<button className="bbsecondary" type="button" onClick={()=>{stop();setCompact(false);}}>Menú</button>}{compact&&<button className="bbsecondary" type="button" onClick={()=>setMini(true)}>Minimizar</button>}</div>
   <div className="bbbubble"><strong>Original</strong><p dir="auto">{heard||initial}</p></div>
   <div className="bbbubble bbaccent"><strong>Español</strong><p>{trans||'La traducción aparecerá aquí.'}</p></div>
   <form className="bbbubble" onSubmit={translate}><label htmlFor="bb-reply">Tu respuesta en español</label><textarea id="bb-reply" maxLength={1200} value={draft} onChange={e=>{setDraft(e.target.value);setReply('');}} placeholder="Escribe aquí…" rows="2"/>
   <div className="bbcontrols"><button type="submit">Traducir</button><button type="button" className="bbsecondary" disabled={!reply} onClick={copy}>Copiar</button></div>{reply&&<p dir="auto">{reply}</p>}</form>
  </section>}
  <p className="bbstatus" role="status" hidden={mini}>{status}</p>
  <style jsx global>{`
  .bb{color:#262838;background:radial-gradient(ellipse at 6% 5%,#e1e9fc,transparent 55%),radial-gradient(ellipse at 100% 88%,#eadff7,transparent 62%),#f4f6fd;min-height:100dvh;max-width:600px;margin:0 auto;padding:14px;font:1rem/1.42 system-ui,sans-serif;box-sizing:border-box}.bb h1{margin:0;font-size:1.7rem}.bb p{margin:.3rem 0;white-space:pre-wrap;overflow-wrap:anywhere}.bb [hidden]{display:none!important}.bbmenu,.bbbubble{padding:10px 12px;background:#ffffffc7;border:1px solid #fff;border-radius:17px;margin-bottom:8px;box-shadow:0 4px 15px #38446712;backdrop-filter:blur(10px)}.bbaccent{background:#fff9}.bb strong,.bb label{font-weight:650}.bbcontrols{display:flex;flex-wrap:wrap;gap:7px;margin:7px 0}.bb button{font:inherit;font-weight:650;min-height:44px;border:1px solid #fff;border-radius:999px;padding:.42rem .8rem;background:linear-gradient(140deg,#fff,#e6ebfb);color:#262838;box-shadow:0 3px 10px #4c597b22;cursor:pointer}.bb .bbsecondary{background:#ffffffa8}.bb button[aria-pressed=true]{color:#62284d;background:#f6e5ef}.bb button:disabled{opacity:.55;cursor:not-allowed}.bb textarea,.bb select{font:inherit;color:#262838;background:#fff9;border:1px solid #ced5e5;border-radius:10px;padding:.42rem}.bb textarea{box-sizing:border-box;width:100%;display:block;margin:.4rem 0}.bbstatus{min-height:1.1rem;color:#57365e}.bbfloat{position:fixed;right:16px;bottom:max(20px,env(safe-area-inset-bottom));width:54px;height:54px;z-index:3}.bb button:focus-visible{outline:2px solid #59629d;outline-offset:2px}
  `}</style>
 </main>;
}

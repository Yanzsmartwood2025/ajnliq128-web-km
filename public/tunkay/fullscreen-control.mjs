// Fuego uses the persistent top-level document when embedded by its own portal.
// The fullscreen permission does not justify crossing an origin boundary.
export function fullscreenDocument(win){
  const own=win.document
  try{
    if(win.parent!==win&&win.parent===win.top&&win.parent.location.origin===win.location.origin){
      const parent=win.parent.document
      if(parent.documentElement)return parent
    }
  }catch{/* Sandboxed or cross-origin parent: use this document only. */}
  return own
}
export const fullElement=doc=>doc.fullscreenElement||doc.webkitFullscreenElement||null

export function bindGameFullscreen(win,button){
  const doc=win.document,target=fullscreenDocument(win)
  let busy=false,disposed=false
  const frame=target===doc?null:win.frameElement
  const status=doc.createElement('span')
  status.hidden=true
  status.setAttribute('role','status')
  status.textContent='Pantalla completa no disponible en este navegador.'
  button.after(status)
  const active=()=>Boolean(fullElement(target)||fullElement(doc))
  const sync=()=>{
    if(disposed)return
    if(frame&&!frame.isConnected){dispose();return}
    const label=active()?'Salir de pantalla completa':'Pantalla completa'
    button.textContent=label;button.setAttribute('aria-label',label)
    button.setAttribute('aria-pressed',String(active()));button.title=label
    status.hidden=true
  }
  const toggle=async()=>{
    if(busy||disposed)return
    busy=true;button.disabled=true;status.hidden=true
    try{
      // Keep the request synchronous in the explicit #full click, not game
      // controls, new rounds, tournaments, animated transitions or timers.
      const current=fullElement(target)?target:fullElement(doc)?doc:null
      if(current){
        const exit=current.exitFullscreen||current.webkitExitFullscreen
        if(typeof exit!=='function')throw Error('Fullscreen exit unavailable')
        await exit.call(current)
      }else{
        const root=target.documentElement
        if(target.fullscreenEnabled!==false&&typeof root.requestFullscreen==='function')
          await root.requestFullscreen({navigationUI:'hide'})
        else if(typeof root.webkitRequestFullscreen==='function')
          await root.webkitRequestFullscreen()
        else throw Error('Fullscreen unavailable')
      }
      sync()
    }catch{sync();if(!disposed)status.hidden=false}
    finally{busy=false;if(!disposed)button.disabled=false}
  }
  const docs=new Set([doc,target])
  for(const item of docs)for(const event of ['fullscreenchange','webkitfullscreenchange'])item.addEventListener(event,sync)
  function onPageHide(event){if(!event.persisted)dispose()}
  function dispose(){
    if(disposed)return;disposed=true
    button.removeEventListener('click',toggle)
    win.removeEventListener('pagehide',onPageHide)
    for(const item of docs)for(const event of ['fullscreenchange','webkitfullscreenchange'])item.removeEventListener(event,sync)
    status.remove()
  }
  button.addEventListener('click',toggle)
  win.addEventListener('pagehide',onPageHide)
  sync()
  return {toggle,dispose}
}

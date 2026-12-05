// Same-origin renderer for the stage only. The combat, sprites and inputs stay in Canvas 2D.
const arenas = new Set(['bridge','cloud','studio'])
export function stageFrame(width,height,scale,center,floor,time,reducedMotion=false){
  const factor=Math.min(1, 1050/Math.max(width,height), Math.sqrt(560_000/(width*height)))
  return {
    width:Math.max(1,Math.round(width*factor)),
    height:Math.max(1,Math.round(height*factor)),
    scale:scale*factor,
    center,
    floor:floor*factor,
    time,
    reducedMotion,
  }
}

export function createStageDepth(doc, {onChange, bridgeMotion, onBridgeLightning}={}) {
  let enabled=true, current=null, requested=null, destroyed=false, retryAfter=0, promotionClosed=false
  const metrics=doc.documentElement.dataset
  function clear() {
    current?.remove()
    current=null
    requested=null
    metrics.stageRenderer='classic'
    metrics.stageArena=''
  }
  function select(arena) {
    if(!enabled || destroyed || !arenas.has(arena))return
    if(requested===arena)return
    clear()
    retryAfter=Date.now()+7000
    requested=arena
    metrics.stageArena=arena
    const frame=doc.createElement('iframe')
    frame.title='Render de escenario 3D'
    frame.setAttribute('aria-hidden','true')
    frame.tabIndex=-1
    frame.style.cssText='position:fixed;bottom:0;left:-100vw;width:100vw;height:100dvh;border:0;pointer-events:none;opacity:0'
    frame.addEventListener('load',()=>{
      if(frame!==current)return
      if(arena==='bridge')frame.contentDocument?.addEventListener('tunkay-bridge-weather',event=>{
        if(frame===current && event.detail?.kind==='lightning')onBridgeLightning?.()
      })
      onChange?.()
    },{passive:true})
    current=frame
    frame.src='/juegos/tunkay/escena-3d?arena='+arena+'&v=sky-start-1'
    doc.body.appendChild(frame)
  }
  return {
    select,
    retry(arena){clear();select(arena)},
    // Stage selection prewarms the iframe. Only the pre-Fight window may
    // promote a late result from classic to depth without an explicit toggle.
    beginRound(){promotionClosed=false},
    sealRound(){promotionClosed=true},
    setEnabled(value) {
      const next=Boolean(value)
      if(next===enabled)return
      enabled=next
      promotionClosed=false // A user deliberately changed stage mode.
      if(!enabled)clear()
      onChange?.()
    },
    draw(ctx,arena,frame,pass='back') {
      if(!enabled||destroyed||!arenas.has(arena))return false
      if(pass==='back')select(arena)
      if(arena!==requested||!current||promotionClosed&&metrics.stageRenderer!=='3d')return false
      try {
        const stage=current.contentWindow?.__tunkayStageHost
        if(!stage || stage.arena!==arena){
          if(pass==='back' && Date.now()>retryAfter)metrics.stageRenderer='classic'
          return false
        }
        const motion=arena==='bridge'&&!frame.reducedMotion?bridgeMotion?.():null
        const canvas=stage.draw(motion?{...frame,bridgeMotion:motion}:frame,pass)
        if(!canvas || !canvas.width || !canvas.height){
          if(pass==='back')metrics.stageRenderer='classic'
          return false
        }
        ctx.drawImage(canvas,0,0,ctx.canvas.width,ctx.canvas.height)
        if(pass==='back'&&metrics.stageRenderer!=='3d')metrics.stageRenderer='3d'
        return true
      } catch {
        if(pass==='back')metrics.stageRenderer='classic'
        return false
      }
    },
    active(){return enabled && metrics.stageRenderer==='3d'},
    dispose(){destroyed=true;clear()},
  }
}

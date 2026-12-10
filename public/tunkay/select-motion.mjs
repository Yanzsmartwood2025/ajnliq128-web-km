// Menu-only art; never use these images as combat frames or mirror the
// authored directions of Aria or Joziel.
export const FACE_OFF_MS=1620
export const FACE_OFF_REDUCED_MS=580

const menuFighters=new Set(['aria','joziel','lore','nayla'])
function artKey(fighter, side){
  const id=fighter==='black'?'joziel':fighter
  if(!menuFighters.has(id))return null
  return id==='lore'?id:id+'-j'+(side==='right'?2:1)
}
export function preparationArt(fighter,side,reduced=false){
  const key=artKey(fighter,side)
  return !key||reduced?null:'./select-motion/'+key+'.webp'
}
export function confrontationArt(fighter,side){
  const key=artKey(fighter,side)
  return key?'./select-motion/'+key+'-face.webp':null
}

// A fast pointer/keyboard double activation cannot start two fights. The
// original click primes audio before the transition introduces any delay.
export function createFaceOff({show,hide,schedule,forget}){
  let timer=null,finish=null
  const stop=()=>{
    if(!finish)return false
    const start=finish
    finish=null
    forget(timer)
    timer=null
    hide()
    start()
    return true
  }
  return {
    active:()=>Boolean(finish),
    begin(pair,reduced,onStart){
      if(finish)return false
      finish=onStart
      show(pair)
      timer=schedule(stop,reduced?FACE_OFF_REDUCED_MS:FACE_OFF_MS)
      return true
    },
    skip:stop
  }
}

// Menu-only art; never use these images as combat frames or mirror the
// authored directions of Aria or Joziel.
export const FACE_OFF_MS=2550
export const FACE_OFF_REDUCED_MS=680

export const FACE_OFF_CLOSE_MS=940
export const KNUCKLE_BEAT_MS=120

const menuFighters=new Set(['aria','joziel','lore','nayla'])
function artKey(fighter, side){
  const id=fighter==='black'?'joziel':fighter
  if(!menuFighters.has(id))return null
  return id==='lore'?id:id+'-j'+(side==='right'?2:1)
}
export function preparationArt(fighter,side,reduced=false){
  const key=artKey(fighter,side)
  if(!key||reduced)return null
  const direction=side==='right'?2:1
  const file=key==='lore'?key+'-j'+direction:key
  return './select-motion/'+file+'-sprites.webp?v=fuego-gestos-fluidos-1'
}
export function confrontationArt(fighter,side){
  const key=artKey(fighter,side)
  const file=key==='lore'?key+'-j'+(side==='right'?2:1):key
  return file?'./select-motion/'+file+'-close.webp?v=fuego-cara-1':null
}

const WALK_MS=735
const assets=new Map()
function sequence(fighter,side){
  const toward=side==='right'?'left':'right'
  if(fighter==='nayla')return {
    walk:['sprites/nayla-preview/walk.webp',192,toward==='left'?1:0,178],
    guard:['sprites/nayla-preview/combat-ready.webp',192,toward==='left'?1:0,178]
  }
  if(fighter==='lore')return {
    walk:['sprites/lore-movimientos-01-07.webp',192,toward==='left'?7:6,178],
    guard:['gesture-art/lore-'+toward+'.webp',280,0,254]
  }
  const id=fighter==='black'?'joziel':fighter
  if(!menuFighters.has(id))return null
  return {
    walk:['sprites/'+id+'-walk-'+toward+'.webp',192,0,178],
    guard:['sprites/'+id+'-ready-'+toward+'.webp',192,0,178],
    finish:id==='aria'?['sprites/aria-guard-'+toward+'.webp',192,0,178]:null
  }
}
function source(path){
  if(!assets.has(path)){
    const image=new Image()
    image.src=new URL(path,import.meta.url).href
    assets.set(path,image)
  }
  return assets.get(path)
}
export function warmApproach(fighter,side){
  const art=sequence(fighter,side)
  if(art)for(const path of Object.values(art))if(path)source(path[0])
}
export function approachPose(fighter,side,elapsed,reduced=false){
  const art=sequence(fighter,side)
  if(!art)return null
  const phase=!reduced&&elapsed<WALK_MS?'walk':'guard'
  const final=phase==='guard'&&(reduced||elapsed>=WALK_MS+210)&&art.finish
  const [path,cell,row,sole]=final||art[phase]
  const frame=phase==='walk'?[0,1,2,3,0,1][Math.min(5,Math.max(0,Math.floor(elapsed/120)))]
    :final?2:reduced?3:Math.min(3,1+Math.max(0,Math.floor((elapsed-WALK_MS)/95)))
  return {path,cell,row,sole,frame,phase}
}
// Renders the original directional walk/guard cells. The menu builds its
// own camera and timeline; no pose or input is injected into the fight.
export function paintApproach(canvas,fighter,side,elapsed,reduced){
  const pose=approachPose(fighter,side,elapsed,reduced)
  if(!pose)return false
  const image=source(pose.path)
  if(!image.complete||!image.naturalWidth)return false
  const key=[pose.path,pose.row,pose.frame].join(':')
  if(canvas.dataset.pose===key)return true
  const c=canvas.getContext('2d')
  const w=canvas.width
  const body=canvas.height*(fighter==='joziel'?.885:.99)
  const d=Math.min(w,body)
  const ground=canvas.height*.89
  c.clearRect(0,0,w,canvas.height)
  c.imageSmoothingEnabled=true
  c.imageSmoothingQuality='high'
  c.drawImage(image,pose.frame*pose.cell,pose.row*pose.cell,pose.cell,pose.cell,(w-d)*.5,ground-pose.sole*d/pose.cell,d,d)
  canvas.dataset.pose=key
  canvas.dataset.phase=pose.phase
  return true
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

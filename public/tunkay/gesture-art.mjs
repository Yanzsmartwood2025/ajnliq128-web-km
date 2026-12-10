const CELL=280, SOLE=254, AXIS=140, STANDING=218
const authored=new Set(['aria','joziel','lore','nayla'])
const files=new Map()
const boundaries={
  aria:[[0,.30,.63,1.02],[0,.18,.50,1.02]],
  joziel:[[0,.24,.84,1.35],[0,.29,.62,.96]],
  lore:[[0,.23,.55,1.10],[0,.24,.52,1.14]],
  nayla:[[0,.20,.48,1.00],[0,.18,.49,1.50]]
}
const loreDance=[[0,0],[.15,1],[.34,2],[.55,1],[.72,0],[.91,1],[1.12,2],[1.32,1],[1.51,3]]
const clamp=(t,a=0,b=1)=>Math.min(b,Math.max(a,t))

export function openingPresentation(elapsed,duration,variant){
  if(!Number.isFinite(elapsed)||!Number.isFinite(duration)||duration<=0||elapsed<0||elapsed>=duration*.92)return null
  const progress=clamp(elapsed/(duration*.80))
  return {progress, variant:variant===1?1:0}
}

export function gestureFrame(fighter,player){
  if(!authored.has(fighter)||!player)return null
  const facing=player.facing<0?'left':'right'
  const start=player.presentationEntry
  if(start&&['intro','ready','idle-stick'].includes(player.state)){
    const v=start.variant===1?1:0
    const t=clamp(start.progress)
    const col=t<.16?0:t<.39?1:t<.70?2:3
    return {side:facing,row:v,col,kind:'entrada',variant:v}
  }
  if(player.state!=='victory')return null
  // Aria's victories were drawn square-on for camera. The same actual
  // drawing is safe on either side: it is never reflected.
  if(facing==='left'&&fighter!=='aria')return null
  const variant=player.victoryVariant===1?1:0
  const time=Number.isFinite(player.frame)?Math.max(0,player.frame):0
  if(fighter==='lore'&&variant===1){
    let move=loreDance[0]
    for(const beat of loreDance)if(time>=beat[0])move=beat
    return {side:'right',row:3,col:move[1],kind:'victoria',variant}
  }
  const marks=boundaries[fighter][variant]
  let col=0
  while(col<3&&time>=marks[col+1])col++
  return {side:'right',row:2+variant,col,kind:'victoria',variant}
}

function asset(fighter,side){
  const key=fighter+'-'+side
  if(!files.has(key)){
    const image=new Image()
    image.src=new URL('./gesture-art/'+key+'.webp?v=1',import.meta.url).href
    files.set(key,image)
  }
  return files.get(key)
}

export function warmGestureArt(fighters){
  for(const fighter of new Set(fighters))if(authored.has(fighter)){
    asset(fighter,'right');if(fighter!=='nayla')asset(fighter,'left')
  }
}

export function gestureArt(fighter,player,height){
  const sample=gestureFrame(fighter,player)
  if(!sample||fighter==='nayla'&&sample.kind==='entrada')return null
  const image=asset(fighter,sample.side)
  if(!image.complete||!image.naturalWidth)return null
  const fit=height/STANDING
  return {...sample,image,sourceCell:CELL,
    sx:sample.col*CELL,sy:sample.row*CELL,
    left:player.x-AXIS*fit,sole:SOLE*fit,size:CELL*fit}
}

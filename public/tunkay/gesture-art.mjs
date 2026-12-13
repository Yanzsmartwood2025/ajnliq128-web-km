import {victoryGesture} from './victory-motion.mjs?v=flama-20261212-r2'
const CELL=280, SOLE=254, AXIS=140, STANDING=218
const authored=new Set(['aria','joziel','lore','nayla'])
const conceptOnlyNayla='nayla'
const files=new Map()
const boundaries={
  aria:[[0,.30,.63,1.02],[0,.18,.50,1.02]],
  joziel:[[0,.24,.84,1.35],[0,.29,.62,.96]],
  lore:[[0,.23,.55,1.10],[0,.24,.52,1.14]],
  nayla:[[0,.20,.48,1.00],[0,.18,.49,1.50]]
}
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
  const variant=player.victoryVariant===1?1:0
  const time=Number.isFinite(player.frame)?Math.max(0,player.frame):0
  const gesture=victoryGesture(fighter,time,variant,player.facing)
  if(gesture)return {...gesture,kind:'victoria',variant}
  if(facing==='left')return null
  const marks=boundaries[fighter][variant]
  let col=0
  while(col<3&&time>=marks[col+1])col++
  return {side:'right',row:2+variant,col,kind:'victoria',variant}
}

function ariaSereneAsset(){
  if(!files.has('aria-serena')){
    const img=new Image()
    img.src=new URL('./gesture-art/aria-serena.webp?v=1',import.meta.url).href
    files.set('aria-serena',img)
  }
  return files.get('aria-serena')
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
  for(const fighter of new Set(fighters))if(authored.has(fighter)&&fighter!==conceptOnlyNayla){
    asset(fighter,'right');asset(fighter,'left')
    if(fighter==='aria')ariaSereneAsset()
  }
}

export function gestureArt(fighter,player,height){
  // Nayla uses her approved directional 192px atlas for the entire match.
  // Her longer-haired concept sheets may define timing, but never replace
  // a combat drawing (entry OR victory).
  if(fighter===conceptOnlyNayla)return null
  const sample=gestureFrame(fighter,player)
  if(!sample)return null
  if(fighter==='aria'&&sample.kind==='victoria'&&sample.variant===0){
    const original=ariaSereneAsset()
    if(original.complete&&original.naturalWidth===4*CELL){
      const row=player.facing<0?1:0, col=Math.min(3,sample.index??0),fit=height/STANDING
      return {...sample, row,col,image:original, sourceCell:CELL,
        sx:col*CELL, sy:row*CELL,left:player.x-AXIS*fit,sole:SOLE*fit,size:CELL*fit}
    }
  }
  const image=asset(fighter,sample.side)
  if(!image.complete||!image.naturalWidth)return null
  const fit=height/STANDING
  // This source row naturally stands 20 pixels farther right. Keep the
  // phone's two boots registered without resizing her body or moving the floor.
  const axis=fighter==='aria'&&sample.kind==='victoria'&&sample.row===3?160:AXIS
  return {...sample,image,sourceCell:CELL,
    sx:sample.col*CELL,sy:sample.row*CELL,
    left:player.x-axis*fit,sole:SOLE*fit,size:CELL*fit}
}

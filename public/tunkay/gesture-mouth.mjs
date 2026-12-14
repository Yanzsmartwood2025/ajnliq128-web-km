const patches=new Map()
const width=22,height=17,pixels=3
const anchors={
  'aria-right': [[[150,63],[138,64],[138,65],[145,64]],[[152,62],[158,63],[145,63],[150,67]]],
  'aria-left': [[[133,65],[127,62],[129,64],[128,65]],[[129,64],[124,63],[124,65],[124,66]]],
  'joziel-right': [[[156,91],[164,97],[164,103],[160,99]],[[160,103],[153,103],[161,83],[164,109]]],
  'joziel-left': [[[121,98],[117,100],[119,102],[119,102]],[[124,105],[128,105],[120,86],[113,114]]],
}
function asset(key){
  if(!patches.has(key)){
    const img=new Image()
    img.src=new URL('./gesture-mouth/'+key+'.webp'+(key.startsWith('aria-')?'?v=labios-exactos-2':''),import.meta.url).href
    patches.set(key,img)
  }
  return patches.get(key)
}
export function warmGestureMouth(fighters){
  for(const id of fighters)if(anchors[id+'-right']){
    asset(id+'-right');asset(id+'-left')
  }
}
export function gestureMouthPlacement(id,presentation,pose,left,top){
  if(presentation?.kind!=='entrada'||(pose!==1&&pose!==2))return null
  const {side,row,col,size,sourceCell}=presentation, key=id+'-'+side
  const center=anchors[key]?.[row]?.[col]
  if(!center||!(size>0&&sourceCell>0))return null
  const fit=size/sourceCell
  return {key,sx:col*width*pixels,sy:(row*2+pose-1)*height*pixels,w:width*pixels,h:height*pixels,
    x:left+(center[0]-11)*fit,y:top+(center[1]-7)*fit,width:width*fit,height:height*fit}
}
export function drawGestureMouth(ctx,id,presentation,pose,left,top){
  const patch=gestureMouthPlacement(id,presentation,pose,left,top)
  if(!patch)return false
  const image=asset(patch.key)
  if(!image.complete||image.naturalWidth!==4*width*pixels||image.naturalHeight!==4*height*pixels)return false
  ctx.drawImage(image,patch.sx,patch.sy,patch.w,patch.h,patch.x,patch.y,patch.width,patch.height)
  if(ctx.canvas?.dataset)ctx.canvas.dataset.spriteSpeaking=[id,presentation.side,presentation.row,presentation.col,pose].join(':')
  return true
}

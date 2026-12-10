// The background photograph stays intact on disk. This one-time render pass
// replaces only the narrow painted-glyph tracks, preserving the rest of the art.
const sourceTracks=[
 [384,197,209,7],[526,0,192,5],[767,31,59,4],[784,0,411,6],
 [890,0,198,6],[918,47,66,4],[1009,0,37,5],[1023,228,272,4],[1036,249,273,3],[1073,204,244,4],
 [1087,88,402,5],[1118,195,335,5],[1145,201,274,4],[1163,211,279,4],[1210,199,327,4],[1208,237,248,7],
 [618,675,810,5],
]
const cleanCache=new WeakMap()
/** @param {HTMLImageElement} image @returns {HTMLCanvasElement|null} */
export function skyCleanBackdrop(image){
  if(!image?.naturalWidth||!image.naturalHeight)return null
  if(cleanCache.has(image))return cleanCache.get(image)
  const canvas=document.createElement('canvas')
  canvas.width=image.naturalWidth;canvas.height=image.naturalHeight
  const g=canvas.getContext('2d',{willReadFrequently:true})
  if(!g)return null
  try{
    g.drawImage(image,0,0)
    const pixels=g.getImageData(0,0,canvas.width,canvas.height)
    cleanSkyGlyphs(pixels.data,pixels.width,pixels.height)
    g.putImageData(pixels,0,0)
    cleanCache.set(image,canvas)
    return canvas
  }catch{return null}
}

// Only the narrow tracks in this originally 1440 × 810 image are
// interpolated across clean neighbors. Feather the track edges and tips.
export function cleanSkyGlyphs(data,w,h){
  const scaleX=w/1440,scaleY=h/810
  for(const [ox,y0,y1,r0] of sourceTracks){
    const x=Math.round(ox*scaleX),a=Math.round(y0*scaleY),z=Math.min(h,Math.round(y1*scaleY))
    const r=Math.max(1,Math.ceil((r0+2)*scaleX)),f=Math.max(1,Math.round(2*scaleX))
    if(x-r-1<0||x+r+1>=w)continue
    for(let y=a;y<z;y++){
      const row=y*w*4
      const tail=Math.min(1,a===0?1:(y-a+1)/3,y1===810?1:(z-y)/3)
      for(let dx=-r;dx<=r;dx++){
        const mix=(dx+r+1)/(2*r+2)
        const weight=Math.min(1,(r-Math.abs(dx)+1)/f)*tail
        const i=row+(x+dx)*4,left=row+(x-r-1)*4,right=row+(x+r+1)*4
        for(let k=0;k<3;k++){
          const value=data[left+k]+(data[right+k]-data[left+k])*mix
          data[i+k]+=weight*(value-data[i+k])
        }
      }
    }
  }
  return data
}
const clamp=v=>Math.max(0,Math.min(1,v))
const ease=v=>{const x=clamp(v);return x*x*(3-2*x)}
const fract=v=>v-Math.floor(v)
export const SKY_CODE_FRAMES=8
export function skyBit(stream,row,frame){
  let n=Math.imul(stream+5,1597334677)^Math.imul(row+17,3812015801)^Math.imul(frame+79,1013904223)
  n=Math.imul(n^(n>>>16),2246822519)
  return String((n^(n>>>13))&1)
}
export const skyCodeFrame=(seconds,lane=0)=>Math.floor(Math.max(0,seconds)*7.2+lane*.81)%SKY_CODE_FRAMES
// Staggered formation: materialize from the rack face upward in the first beat;
// later packets feed a narrow window back into the already assembled scenery.
export function skyBuild(time,index=0){
  return ease((time-.21-(index%5)*.12)/1.45)
}
const laneTargets=[.19,.31,.43,.57,.69,.81]
export function drawDigitalSky(ctx,{width,height,anchorY,elapsed,reducedMotion,compact,cameraPan}){
  const lanes=compact?8:14
  const time=reducedMotion?2.4:elapsed
  const px=Math.max(8,Math.min(15,Math.ceil(width/66)))
  const focus=anchorY-height*.17
  ctx.save()
  ctx.font='600 '+px+'px ui-monospace,monospace'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for(let lane=0;lane<lanes;lane++){
    const target=laneTargets[lane%laneTargets.length]
    const packet=fract(time*(.21+(lane%3)*.025)+lane*.381)
    const converge=ease((packet-.31)/.58)
    const source=((lane+.5)/lanes)*width
    const x=source+(target*width-source)*converge-cameraPan*(.10+(lane%3)*.022)
    const pct=.06+packet*.83
    const y=height*.06+(focus-height*.06)*pct
    const frame=skyCodeFrame(time,lane)
    const alpha=(.23+.21*Math.sin(packet*Math.PI))*(.36+skyBuild(time,lane)*.64)*(reducedMotion?.53:1)
    for(let row=0;row<(compact?4:6);row++){
      const fade=(1-row/7)*alpha
      ctx.fillStyle='rgba(10,44,72,'+(fade*.72)+')'
      ctx.fillText(skyBit(lane,row,frame),x+1,y-row*(px+4)+1)
      ctx.fillStyle='rgba(219,255,255,'+fade+')'
      ctx.fillText(skyBit(lane,row,frame),x,y-row*(px+4))
    }
    // At the receiving end, small address blocks mark where the architecture locks in.
    if(!reducedMotion&&packet>.70){
      const strength=Math.sin(clamp((packet-.70)/.30)*Math.PI)
      for(let j=0;j<3;j++){
        const span=Math.max(3,width*.007)*(j+1)
        ctx.fillStyle='rgba(114,235,255,'+(strength*.31*(1-j*.21))+')'
        ctx.fillRect(x-span*.5,focus+(j-1)*px*.70,span,1.2)
      }
    }
  }
  ctx.restore()
}

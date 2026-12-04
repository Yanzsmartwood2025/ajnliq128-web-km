// Eye positions in the packed 192px charge tiles, in playback order.
const eyePositions=[
  [[105,31],[106,31],[105,32],[106,33]],
  [[82,31],[83,31],[82,33],[82,31]]
]

export const flashMoment=820

export function drawNaylaEyes(ctx,frame,left,elapsed,flash=false){
  const [x,y]=eyePositions[Number(left)][frame]
  const charge=Math.min(1,elapsed/660)
  const burst=flash?flashEnvelope(elapsed):0
  const radius=4+charge*3+burst*12
  const glow=ctx.createRadialGradient(x,y,0,x,y,radius)
  glow.addColorStop(0,'rgba(255,255,255,'+(.3+charge*.55+burst*.15)+')')
  glow.addColorStop(.28,'rgba(235,246,255,'+(.06+charge*.27+burst*.25)+')')
  glow.addColorStop(1,'rgba(235,246,255,0)')
  ctx.save()
  ctx.globalCompositeOperation='screen'
  ctx.fillStyle=glow
  ctx.fillRect(x-radius,y-radius,2*radius,2*radius)
  ctx.fillStyle='#fff'
  ctx.globalAlpha=.4+charge*.55
  ctx.beginPath()
  ctx.ellipse(x,y,1.8,.8,0,0,2*Math.PI)
  ctx.fill()
  ctx.restore()
}

export function flashEnvelope(elapsed){
  const age=elapsed-flashMoment
  return age<0?0:Math.max(0,1-age/205)
}

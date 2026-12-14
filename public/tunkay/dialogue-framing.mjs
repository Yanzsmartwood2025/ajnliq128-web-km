const blend=(a,b,t)=>a+(b-a)*t
export function frameOpeningDialogue(camera,normal,actor,width,height,dt,reducedMotion){
  const {x,scale,anchorY}=normal
  const active=actor&&Number.isFinite(actor.x)&&Number.isFinite(actor.headToFloor)&&actor.headToFloor>0
  if(reducedMotion){camera.talkAmount=0;return normal}
  const rate=1-Math.exp(-(active?8:14)*Math.max(0,Math.min(.06,dt||0)))
  camera.talkAmount=blend(camera.talkAmount??0,active?1:0,rate)
  if(camera.talkAmount<.008&&!active){camera.talkAmount=0;return normal}
  if(active){
    const targetX=actor.x+actor.facing*8
    const targetScale=Math.max(scale,Math.min(height/134,width/108))
    camera.talkX=blend(camera.talkX??targetX,targetX,1-Math.exp(-11*dt))
    camera.talkScale=targetScale
    camera.talkHead=actor.headToFloor
  }
  const s=blend(scale,camera.talkScale??scale,camera.talkAmount)
  const targetY=height*.305+(camera.talkHead??0)*s
  return {x:blend(x,camera.talkX??x,camera.talkAmount),scale:s,anchorY:blend(anchorY,targetY,camera.talkAmount)}
}

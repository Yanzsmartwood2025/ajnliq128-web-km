import { FLOOR, WORLD_WIDTH } from './combat.mjs'

const tracks = {
  idle: { stem:'idle', cols:8, rows:1, frames:[0] },
  run: { stem:'run', cols:8, rows:2, frames:[5,6,7,8,9,10] },
  melee: { stem:'melee', cols:8, rows:1, frames:[0,1,2,3,4,5,6,7] },
  charge: { stem:'charge', cols:8, rows:1, frames:[5,6] },
  hurt: { stem:'hurt-front', cols:9, rows:1, frames:[1,2,3] },
  jump: { stem:'jump', cols:8, rows:1, frames:[2] }
}
function picture(url) {
  const img = new Image()
  img.src = url
  return img
}
const backdrop = picture('./arena.webp')
const sprites = Object.fromEntries(Object.values(tracks).flatMap(({stem}) => ['left','right'].map(side => [
  stem+'-'+side, picture('./sprites/joziel-'+stem+'-'+side+'.webp')
])))

export function makeCamera() {
  return { x: WORLD_WIDTH/2, zoom: 1 }
}

export function renderFrame(ctx, width, height, camera, match, elapsed, dt, effects) {
  const [a,b] = match.players
  const ratio = Math.min(width/960,height/540)
  const viewWidth = width/ratio
  const targetZoom = Math.min(1.15, viewWidth/(Math.abs(a.x-b.x)+330))
  const follow = 1 - Math.exp(-6*dt)
  camera.zoom += (targetZoom-camera.zoom)*follow
  camera.x += ((a.x+b.x)/2-camera.x)*follow
  ctx.fillStyle='#050b16'
  ctx.fillRect(0,0,width,height)
  if (backdrop.complete && backdrop.naturalWidth) {
    const scale = Math.max(width/backdrop.width,height/backdrop.height)*1.03
    const w=backdrop.width*scale, h=backdrop.height*scale
    ctx.drawImage(backdrop,(width-w)/2 + (600-camera.x)*.015,(height-h)/2,w,h)
  }
  if (effects) {
    const flash=elapsed%12
    if (flash>10.6 && flash<10.73) {
      ctx.fillStyle='rgba(150,188,255,.22)'
      ctx.fillRect(0,0,width,height)
    }
    ctx.fillStyle='#04070d'
    for(let i=0;i<4;i++){
      const x=(elapsed*(31+i*5)+i*117)%(width+80)-40
      const y=height*(.25+i*.055)+Math.sin(elapsed*2+i)*10
      const flap=Math.sin(elapsed*13+i)*7
      ctx.beginPath()
      ctx.moveTo(x-14,y+flap)
      ctx.quadraticCurveTo(x-7,y-8,x,y)
      ctx.quadraticCurveTo(x+7,y-8,x+14,y+flap)
      ctx.lineTo(x,y+5)
      ctx.fill()
    }
  }
  ctx.save()
  ctx.translate(width/2,height*.72)
  ctx.scale(ratio*camera.zoom,ratio*camera.zoom)
  ctx.translate(-camera.x,-FLOOR)
  drawBridge(ctx)
  for(const [i,p] of match.players.entries()) drawFighter(ctx,p,i)
  ctx.restore()
}

function drawBridge(ctx) {
  const wood=['#544135','#644b36','#493831','#765841']
  ctx.fillStyle='#16161a'
  ctx.fillRect(65,FLOOR+4,1070,15)
  for(let x=69,i=0;x<1133;x+=24,i++){
    ctx.fillStyle=wood[i%4]
    ctx.fillRect(x,FLOOR-5,21,11)
    ctx.fillStyle='#9b8066'
    ctx.fillRect(x+1,FLOOR-5,20,1)
  }
  for(const x of [102,320,580,840,1098]){
    ctx.fillStyle='#312821'
    ctx.fillRect(x-6,FLOOR-64,12,73)
    ctx.fillStyle='#76604a'
    ctx.fillRect(x-5,FLOOR-62,3,65)
    ctx.fillStyle='#a49170'
    ctx.fillRect(x-7,FLOOR-53,14,7)
  }
  ctx.strokeStyle='#9a8060'
  ctx.lineWidth=3
  for(let x=102;x<1098;){
    const next= [320,580,840,1098].find(point=>point>x)
    ctx.beginPath()
    ctx.moveTo(x,FLOOR-50)
    ctx.quadraticCurveTo((x+next)/2,FLOOR-29,next,FLOOR-50)
    ctx.stroke()
    x=next
  }
}

function drawFighter(ctx,p,index) {
  const track=tracks[p.state]
  const side=p.facing<0?'left':'right'
  const img=sprites[track.stem+'-'+side]
  const frame=track.frames[Math.floor(p.frame*13)%track.frames.length]
  ctx.fillStyle='rgba(0,0,0,.35)'
  ctx.beginPath()
  ctx.ellipse(p.x,FLOOR,26,5,0,0,Math.PI*2)
  ctx.fill()
  if (p.state==='charge') {
    const glow=ctx.createRadialGradient(p.x,p.y-28,1,p.x,p.y-28,64)
    glow.addColorStop(0,'#6fb5ff99')
    glow.addColorStop(1,'#406eff00')
    ctx.fillStyle=glow
    ctx.fillRect(p.x-64,p.y-92,128,128)
  }
  if (!img.complete || !img.naturalWidth) return
  const w=192,h=192, cols=img.width/w
  ctx.save()
  if(index===1) ctx.filter='brightness(.76) sepia(.45) hue-rotate(240deg)'
  ctx.drawImage(img,frame%cols*w,Math.floor(frame/cols)*h,w,h,p.x-68,p.y-132,136,132)
  ctx.restore()
}

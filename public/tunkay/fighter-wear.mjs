// Cosmetic overlays use each original sprite's own silhouette; never replace a fighter's artwork.
const TILE=64
const LIMIT=88
const tiles=new Map()
const geometry=new WeakMap()

export function wearLevel(value) {
  return Number.isFinite(value) ? Math.max(0,Math.min(4,Math.ceil(value*4-.06))) : 0
}

const solid=(a)=>a>76
function rowCenter(pixels,y,min,max) {
  const points=[]
  for(let x=min;x<=max;x++) if(solid(pixels[(y*TILE+x)*4+3]))points.push(x)
  return points.length?points[Math.floor(points.length/2)]:null
}

export function wearPoseGeometry(pixels,stylized=false) {
  let left=TILE, right=-1, top=TILE, bottom=-1
  for(let y=0;y<TILE;y++)for(let x=0;x<TILE;x++)if(solid(pixels[(y*TILE+x)*4+3])){
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
  if(right<left||bottom<top)return null
  const h=bottom-top+1,w=right-left+1,mid=(left+right)/2
  const yAt=(t)=>Math.max(top,Math.min(bottom,Math.round(top+h*t)))
  const xAt=(t)=>rowCenter(pixels,yAt(t),left,right)??mid
  const laid=w>h*1.27
  const bodyY=yAt(laid?.60:stylized?.62:.43)
  const bodyX=xAt(laid?.60:stylized?.62:.43)
  const dustY=yAt(.83)
  const dustX=xAt(.83)
  let skinX=0,skinY=0,skinCount=0
  // Search for the face only in the upper silhouette of a standing/air pose.
  if(!laid){
    const maxY=yAt(stylized?.45:.29)
    const center=xAt(stylized?.31:.22)
    const span=Math.max(4,Math.min(w*.28,h*.22))
    for(let y=yAt(.09);y<=maxY;y++)for(let x=left;x<=right;x++){
      if(Math.abs(x-center)>span)continue
      const i=(y*TILE+x)*4, r=pixels[i], g=pixels[i+1], b=pixels[i+2], a=pixels[i+3]
      const pale=stylized && Math.min(r,g,b)>80 &&
        Math.max(r,g,b)-Math.min(r,g,b)<28 && b-r<12
      const warm=r>=77 && r-g>=5 && r-b>=9 && r-g<=64 && g-b>=-5
      if(!solid(a)||!(pale||warm))continue
      skinX+=x;skinY+=y;skinCount++
    }
  }
  const face=skinCount>=5?{x:skinX/skinCount,y:skinY/skinCount}:null
  return {bodyX,bodyY,dustX,dustY,face,h,w}
}

function canvas(size=TILE) {
  const c=document.createElement('canvas')
  c.width=c.height=size
  return c
}
function remember(key,overlay) {
  tiles.set(key,overlay)
  if(tiles.size>LIMIT)tiles.delete(tiles.keys().next().value)
  return overlay
}
let nextId=1
function poseMask(image,sx,sy,cell,stylized) {
  let book=geometry.get(image)
  if(!book){book={id:nextId++,poses:new Map()};geometry.set(image,book)}
  const key=sx+':'+sy+':'+cell+':'+Number(stylized)
  let cached=book.poses.get(key)
  if(cached)return cached
  const mask=canvas()
  const brush=mask.getContext('2d',{willReadFrequently:true})
  brush.drawImage(image,sx,sy,cell,cell,0,0,TILE,TILE)
  cached={key:book.id+':'+key,mask,coords:wearPoseGeometry(brush.getImageData(0,0,TILE,TILE).data,stylized)}
  book.poses.set(key,cached)
  if(book.poses.size>28)book.poses.delete(book.poses.keys().next().value)
  return cached
}

function spot(c,x,y,rx,ry,angle,col,opacity) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(rx,ry)
  const glow=c.createRadialGradient(0,0,.11,0,0,1)
  glow.addColorStop(0,col);glow.addColorStop(.58,col);glow.addColorStop(1,col.replace(/,[^,]+\)$/,' ,0)'))
  c.globalAlpha=opacity;c.fillStyle=glow;c.fillRect(-1,-1,2,2);c.restore()
}
function drag(c,x,y,angle,opacity) {
  c.save();c.translate(x,y);c.rotate(angle)
  c.globalAlpha=opacity;c.fillStyle='#682a32'
  c.beginPath();c.moveTo(-1.8,-.2);c.lineTo(-.3,-.68);c.lineTo(2.45,-.25)
  c.lineTo(1.7,.44);c.lineTo(.15,.56);c.closePath();c.fill();c.restore()
}

export function clothingLiquidTrails(level) {
  if (!(level>0)) return []
  const gain=Math.min(4,level)
  const trails=[{x:-1.45,y:-1.5,dx:1.35,length:2.1+gain*.55,width:.67+gain*.14}]
  if(gain>=2)trails.push({x:2.45,y:1,dx:.65,length:1.35+gain*.27,width:.48+gain*.09})
  if(gain>=4)trails.push({x:-3.12,y:2.6,dx:.47,length:1.55,width:.61})
  return trails
}

function wetTrail(c,x,y,dir,t,level) {
  const px=x+dir*t.x, py=y+t.y, dx=dir*t.dx, len=t.length
  const trace=(offset=0,depth=1)=>{
    c.beginPath();c.moveTo(px+offset,py)
    c.quadraticCurveTo(px+offset+dx*.22*depth,py+len*.51*depth,px+offset+dx*depth,py+len*depth)
    c.stroke()
  }
  c.save();c.lineCap='round';c.lineJoin='round'
  c.globalAlpha=.30+level*.07;c.strokeStyle='#45151c';c.lineWidth=t.width+.33;trace()
  c.globalAlpha=.44+level*.07;c.strokeStyle='#a22e3f';c.lineWidth=t.width*.71;trace()
  c.globalAlpha=.48+level*.055;c.fillStyle='#ab3547';c.beginPath()
  c.ellipse(px+dx,py+len,t.width*.46,t.width*.66,0,0,Math.PI*2);c.fill()
  c.globalAlpha=.79;c.strokeStyle='#ffb9ae';c.lineWidth=.48;trace(dir*-.13,.31)
  c.restore()
}

export function fighterWearOverlay(image,sx,sy,cell,wear,fighter,facing,showFace=true) {
  if(!wear)return null
  const face=showFace?wearLevel(wear.face):0, body=wearLevel(wear.body), dust=wearLevel(wear.dust)
  if(!face&&!body&&!dust)return null
  const stylized=fighter==='joziel'||fighter==='black'
  // Sprites are served from the game. If an asset cannot be sampled, its original still draws.
  let pose
  try {pose=poseMask(image,sx,sy,cell,stylized)} catch {return null}
  const a=pose.coords
  if(!a)return null
  const effectKey=pose.key+':'+face+':'+body+':'+dust+':'+facing
  if(tiles.has(effectKey)){
    const existing=tiles.get(effectKey);tiles.delete(effectKey);tiles.set(effectKey,existing)
    return existing
  }
  const density=body?2:1
  const overlay=canvas(TILE*density), c=overlay.getContext('2d'), dir=facing<0?-1:1
  if(density>1)c.scale(density,density)
  for(const trail of clothingLiquidTrails(body))wetTrail(c,a.bodyX,a.bodyY,dir,trail,body)
  if(dust){
    const opacity=.18+dust*.13
    spot(c,a.dustX,a.dustY,6.8+dust,2.8,.16*dir,'rgba(113,94,75,0.77)',opacity)
    spot(c,a.bodyX-dir*3,a.bodyY+4,4.1,2.9,-.46*dir,'rgba(139,119,99,0.76)',opacity*.72)
    c.globalAlpha=opacity*.6;c.fillStyle='#b49c7c'
    for(let i=0;i<5;i++)c.fillRect(a.dustX+(i-2)*1.7,a.dustY+(i*7)%4,.55,.45)
  }
  if(face&&a.face){
    const x=a.face.x+dir*(stylized?.75:.82), y=a.face.y+1.15
    spot(c,x,y,stylized?2.2:1.42,stylized?1.24:.95,.41*dir,'rgba(116,42,45,0.89)',.4+face*.115)
    if(face>=2)drag(c,x-dir*.8,y+1.05,-.45*dir,.42)
    if(face>=3)spot(c,x-dir*1.25,y+1.65,stylized?1.6:1.1,.51,-.15*dir,'rgba(61,25,33,0.8)',.53)
  }
  c.globalAlpha=1
  c.globalCompositeOperation='destination-in'
  c.drawImage(pose.mask,0,0)
  return remember(effectKey,overlay)
}

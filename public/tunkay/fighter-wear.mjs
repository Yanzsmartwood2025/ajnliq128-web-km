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

// A decal stays on the pose; the droplets launched into world space are rendered separately.
export function clothingLiquidTrails(level) {
  if(!(level>0))return []
  const gain=Math.min(4,level)
  const trails=[{x:-1.52,y:-1.35,dx:.74,length:2.28+gain*.63,width:.56+gain*.072,curve:.31}]
  if(gain>=2)trails.push({x:2.05,y:.5,dx:.42,length:1.66+gain*.36,width:.42+gain*.056,curve:-.22})
  if(gain>=4)trails.push({x:-3.08,y:1.35,dx:.30,length:2.42,width:.44,curve:.23})
  return trails
}

export function liquidAdvance(freshness) {
  // Four short cached steps, then a stable, dry surface stain. Missing data is dry.
  return Number.isFinite(freshness)?Math.max(0,Math.min(4,Math.floor(freshness*5))):4
}

export function clothingRibbon(trail,phase=4) {
  const t=Math.max(0,Math.min(4,phase))/4
  const length=trail.length*(.60+.40*t)
  return [[0,.23],[.15,.94],[.34,.73],[.58,.49],[.83,.25],[1,0]].map(([p,w])=>({
    x:trail.x+trail.dx*p+Math.sin(Math.PI*p)*trail.curve,
    y:trail.y+length*p,halfWidth:trail.width*w/2,
  }))
}

function wetTrail(c,x,y,dir,trail,level,phase,index) {
  const nodes=clothingRibbon(trail,phase)
  const first=nodes[0], tip=nodes[nodes.length-1]
  const material=c.createLinearGradient(x,y+first.y,x,y+tip.y)
  // Transparent pigment lets fabric folds and skin show through. No opaque bulb at the tip.
  const pigment=.25+level*.046
  material.addColorStop(0,'rgba(139,29,48,'+(pigment*.88)+')')
  material.addColorStop(.27,'rgba(163,38,55,'+pigment+')')
  material.addColorStop(.72,'rgba(113,23,45,'+(pigment*.68)+')')
  material.addColorStop(1,'rgba(101,19,39,0.08)')
  c.save();c.fillStyle=material
  c.beginPath()
  c.moveTo(x+dir*(first.x-first.halfWidth),y+first.y)
  for(const n of nodes.slice(1))c.lineTo(x+dir*(n.x-n.halfWidth),y+n.y)
  for(let i=nodes.length-2;i>=0;i--){const n=nodes[i];c.lineTo(x+dir*(n.x+n.halfWidth),y+n.y)}
  c.closePath();c.fill()

  // A few subpixel flecks at the impact end, never a pendant contour.
  c.globalAlpha=.30+level*.042;c.fillStyle='#9f2e44'
  c.beginPath()
  for(const [offset,rise,rx,ry] of [[-.71,-.48,.22,.14],[.58,-.81,.15,.13],[.86,-.17,.12,.09]]){
    const px=x+dir*(first.x+offset),py=y+first.y+rise-index*.07
    c.moveTo(px+rx,py);c.ellipse(px,py,rx,ry,0,0,Math.PI*2)
  }
  c.fill()

  // Wetness gets a restrained reflection along the upper surface and dries out.
  if(phase<4){
    c.globalAlpha=.28*(1-phase/4);c.strokeStyle='#ec8b8c';c.lineWidth=.23;c.lineCap='round'
    c.beginPath()
    const a=nodes[1],b=nodes[2]
    c.moveTo(x+dir*(a.x-.10),y+a.y);c.lineTo(x+dir*(b.x-.11),y+b.y);c.stroke()
  }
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
  const phase=body?liquidAdvance(wear.surfaceFlow):4
  const effectKey=pose.key+':'+face+':'+body+':'+dust+':'+facing+':'+phase
  if(tiles.has(effectKey)){
    const existing=tiles.get(effectKey);tiles.delete(effectKey);tiles.set(effectKey,existing)
    return existing
  }
  const density=body?2:1
  const overlay=canvas(TILE*density), c=overlay.getContext('2d'), dir=facing<0?-1:1
  if(density>1)c.scale(density,density)
  for(const [index,trail] of clothingLiquidTrails(body).entries())wetTrail(c,a.bodyX,a.bodyY,dir,trail,body,phase,index)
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

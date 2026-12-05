import * as T from "three"

type Ridge = {
  side: -1 | 1
  center: number
  width: number
  front: number
  depth: number
  base: number
  peaks: ReadonlyArray<readonly [number,number]>
  palette: readonly [string,string,string]
  opacity: number
  seed: number
}

const clamp = (v: number) => Math.max(0,Math.min(1,v))
const soft = (a:number,b:number,n:number) => (n = clamp((n-a)/(b-a)), n*n*(3-2*n))
const mix = (a:number,b:number,t:number) => a+(b-a)*t
function hash(x:number,y:number,seed:number) {
  const n = Math.sin(x*127.1+y*311.7+seed*71.6)*43758.5453
  return n-Math.floor(n)
}
function noise(x:number,y:number,seed:number) {
  const ix=Math.floor(x),iy=Math.floor(y),fx=soft(0,1,x-ix),fy=soft(0,1,y-iy)
  return mix(mix(hash(ix,iy,seed),hash(ix+1,iy,seed),fx),mix(hash(ix,iy+1,seed),hash(ix+1,iy+1,seed),fx),fy)
}

function shape(r:Ridge,u:number,v:number) {
  let skyline = 0
  for(let i=1;i<r.peaks.length;i++){
    const [lo,a]=r.peaks[i-1], [hi,b]=r.peaks[i]
    if(u>=lo&&u<=hi){skyline=mix(a,b,(u-lo)/(hi-lo));break}
  }
  const crest = .60 + .08*Math.sin(u*9+r.seed)
  const frontFace = soft(.01,crest,v)
  const backFace = 1-.65*soft(crest,1,v)
  const sheet = frontFace*backFace
  const flow = u*14 + (noise(u*5,v*3,r.seed)-.5)*1.9 + Math.sin(v*8+r.seed)*.52
  const gullies = Math.pow(1-Math.abs(Math.sin(flow*Math.PI)),2.9)
  const eroded = .82*(noise(u*21,v*7,r.seed)-.46) - gullies*.77
  const layers = .32*(noise(u*43,v*9,r.seed+1)-.5)
  return r.base + skyline*.86*sheet +(eroded+layers)*soft(0,.2,v)*soft(0,.12,u)*(1-soft(.91,1,u))
}

function ridgeMesh(r:Ridge) {
  const nx = 104, nz = 38
  const pos = [], rgb = [], uv = [], ids = []
  const color = new T.Color()
  const [shadow,slope,lit] = r.palette.map(c=>new T.Color(c))
  for(let row=0;row<=nz;row++) for(let col=0;col<=nx;col++){
    const u=col/nx,v=row/nz
    const xx = r.center + r.side*(u-.5)*r.width
    const yy = shape(r,u,v)
    const zz = r.front-v*r.depth + 2.9*Math.sin(u*6.3+r.seed)*Math.sin(v*Math.PI)
    pos.push(xx,yy,zz)
    uv.push(.06+u*.88, .05+v*.90)
    const level=soft(r.base+2,r.base+13,yy)
    const folds=noise(u*13,v*21,r.seed)
    color.copy(shadow).lerp(slope,soft(0,.95,folds*.65+level*.55)).lerp(lit,level*soft(.41,.94,folds)*.69)
    const fogEdges = soft(0,.12,u)*(1-soft(.83,1,u))*soft(0,.33,v)*(1-soft(.81,1,v))*(1-.19*level)
    rgb.push(color.r,color.g,color.b, fogEdges*r.opacity)
  }
  for(let row=0;row<nz;row++) for(let col=0;col<nx;col++){
    const a=row*(nx+1)+col,b=a+nx+1
    if (r.side===1) ids.push(a,a+1,b,b,a+1,b+1)
    else ids.push(a,b,a+1,b,b+1,a+1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3))
  geo.setAttribute("color",new T.Float32BufferAttribute(rgb,4))
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2))
  geo.setIndex(ids)
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({vertexColors:true,roughness:1,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false})
  const mesh = new T.Mesh(geo,mat)
  // Draw over the original distant album, but behind the wet canyon lip and real bridge.
  mesh.renderOrder = -2
  return mesh
}

export function createBridgeMountains(scene:T.Scene) {
  const presets:Ridge[] = [
    {side:-1,center:-21.0,width:36,front:-22,depth:16,base:-10.5,seed:6,opacity:.55,
      peaks:[[0,3],[.09,8],[.20,10.4],[.29,14],[.33,11.8],[.40,14.7],[.48,18.1],[.52,15],[.62,17.0],[.70,13.2],[.79,15.5],[.86,11],[1,10]],
      palette:["#1d2a36","#43586b","#809ab1"]},
    {side:1,center:23.2,width:37.5,front:-19.8,depth:18.4,base:-11.3,seed:11,opacity:.56,
      peaks:[[0,4],[.10,6],[.18,10.4],[.26,12.7],[.34,10.2],[.43,14.2],[.51,17.1],[.56,14],[.63,18.6],[.72,15.6],[.82,17.2],[.91,13.0],[1,11]],
      palette:["#17242e","#485d6e","#7c9bb6"]},
    {side:-1,center:-14,width:24,front:-15.1,depth:12,base:-13.3,seed:19,opacity:.37,
      peaks:[[0,3],[.11,5.6],[.23,7.3],[.34,8.2],[.46,10.4],[.57,12.1],[.66,9.6],[.73,11.0],[.84,8.6],[1,6]],
      palette:["#1c2a32","#3c5360","#607a86"]},
  ]
  const layers=presets.map(ridgeMesh)
  layers.forEach(r=>scene.add(r))
  let map:T.CanvasTexture|null=null
  return {
    useOriginal(source:HTMLImageElement, mountainPhoto?:HTMLImageElement|null) {
      const c=document.createElement("canvas")
      c.width=256;c.height=128
      const g=c.getContext("2d")
      if(!g)return
      g.imageSmoothingQuality="high"
      // Original mountain face, below the skyline and above the waterfall/bridge.
      if (mountainPhoto) {
        const w = mountainPhoto.naturalWidth, h = mountainPhoto.naturalHeight
        // Actual photographed rock and snow, not the city lights or sky.
        g.filter = "saturate(0.43) brightness(0.92)"
        g.drawImage(mountainPhoto,w*.21,h*.603,w*.60,h*.294,0,0,256,128)
        g.filter = "none"
      } else {
        g.drawImage(source,615,102,205,92,0,0,256,128)
      }
      // Blend the photo's detail into the 3D shading instead of stamping a black silhouette.
      g.fillStyle="rgba(184,203,221,.27)"
      g.fillRect(0,0,256,128)
      map?.dispose()
      map=new T.CanvasTexture(c)
      map.colorSpace=T.SRGBColorSpace
      map.anisotropy=4
      layers.forEach(layer=>{layer.material.map=map;layer.material.needsUpdate=true})
    },
    releaseTexture(){map?.dispose()},
  }
}

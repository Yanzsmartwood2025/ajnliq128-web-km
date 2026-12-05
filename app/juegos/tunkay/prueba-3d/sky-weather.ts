import * as T from "three"

function texture(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void) {
  const canvas=document.createElement("canvas")
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext("2d")
  if(!ctx)return null
  ctx.imageSmoothingQuality="high";paint(ctx)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function skyFloorPhoto(image:CanvasImageSource, rim=false) {
  return texture(512,256,g=>{
    if(rim) g.drawImage(image,657,621,595,183,0,0,512,256)
    else g.drawImage(image,943,666,337,140,0,0,512,256)
  })
}

function mistTexture(image?:CanvasImageSource, variant=0) {
  return texture(256,128,g=>{
    if(image) {
      const patches=[[538,587,408,174],[725,646,300,158],[1031,652,317,154]]
      const [x,y,w,h]=patches[variant%patches.length]
      g.drawImage(image,x,y,w,h,0,0,256,128)
    }
    else {
      const gradient=g.createRadialGradient(123,65,5,128,65,115)
      gradient.addColorStop(0,"#d7eefb");gradient.addColorStop(.55,"#a0c9e8");gradient.addColorStop(1,"#6f9fca")
      g.fillStyle=gradient;g.fillRect(0,0,256,128)
    }
    g.globalCompositeOperation="destination-in"
    g.translate(0,10);g.scale(1,.82)
    const silhouette=g.createRadialGradient(121,61,11,128,66,123)
    silhouette.addColorStop(0,"white");silhouette.addColorStop(.36,"#fff");silhouette.addColorStop(.65,"#ffffff87");silhouette.addColorStop(1,"transparent")
    g.fillStyle=silhouette;g.fillRect(0,-20,256,178)
  })
}

function digitsTexture(offset:number) {
  return texture(64,512,g=>{
    g.font="600 34px monospace";g.textAlign="center";g.textBaseline="middle"
    for(let i=0;i<10;i++){
      const a=Math.pow(Math.sin(((i+1)/11)*Math.PI),.58)*(.70+((i*7+offset*3)%5)*.065)
      g.fillStyle=`rgba(255,255,255,${a})`
      g.shadowColor="#8ebad473";g.shadowBlur=1.2
      g.fillText((i*13+Math.floor(i*.71)+offset)%2?"1":"0",32,26+i*49.5)
    }
  })
}

export function createSkyWeather(scene:T.Scene) {
  let mist=[0,1,2].map(i=>mistTexture(undefined,i))
  const clouds:{sprite:T.Sprite,x:number,y:number,z:number,rate:number,phase:number,plume:number}[]=[]
  const positions=[
    [-8.4,1.35,-12.8,9.4,4.6,0.09], [7.1,2.9,-17.2,11,4.5,0.075],
    [-3.2,5.2,-18.0,6.5,3.1,0.10],[9.1,-.52,-8.4,8.2,4.2,.062],
    [2.65,.95,-12.4,7.5,3.59,.083],[-5.4,-.43,-7.3,7.7,3.8,.083],
    [3.1,-.78,-5.8,6.5,3.1,.038],[-4.6,-1.53,2.65,6.9,2.6,.158],
    [5.25,-1.76,1.9,6.5,2.7,.147],[2.0,-2.39,-2.7,8.8,3.7,.126],
    [-2.1,-3.2,-4.7,11.2,4.7,.115],
    [-2.6,-1.14,3.2,4.9,1.95,.20],[2.3,-1.12,3.18,4.95,1.8,.195],
  ]
  // Irregular volumes hug the true shell, rather than placing opaque boulders below it.
  for(let i=0;i<24;i++){
    const a=i*2.399963, r=.78+.23*((i*7)%11)/10
    positions.push([Math.cos(a)*4.58*r,-.26-.37*((i*13)%9)/8,Math.sin(a)*2.71*r,
      1.93+.81*((i*17)%7)/6,.88+.48*((i*11)%9)/8,.225+.057*Math.cos(i)])
  }
  // Small overlapping rolls at the front lip make the source cloud forms visible near foot level.
  for(let i=0;i<9;i++){
    const x=-3.76+i*.94, z=2.07-.55*Math.pow(Math.abs(x)/4,2)
    positions.push([x,-.118-.075*Math.sin(i*4),z,1.52+.35*(i%3),.43+.15*(i%4),.24+.032*Math.cos(i*3)])
  }
  // A low sunlit layer across the rear lip and the walk surface hides the mathematical outline.
  for(let i=0;i<9;i++){
    const x=-3.56+i*.89
    positions.push([x,.035+.035*Math.sin(i*3),-1.53+.38*Math.cos(i*2),1.67+.31*(i%4),.44+.15*(i%3),.25+.042*Math.sin(i*3)])
  }
  for(let i=0;i<6;i++){
    const x=-3.28+i*1.28
    positions.push([x,-.008,.06+.70*Math.sin(i*3.5),2.22+.28*(i%3),.43+.12*(i%3),.145+.039*Math.cos(i)])
  }
  for(const [i,p] of positions.entries()){
    const [x,y,z,w,h,a]=p
    const plume=i<7 ? 0 : (i*7)%3
    const material=new T.SpriteMaterial({map:mist[plume],color:i%3===1?"#e8f7ff":"#cfe8fb",transparent:true,
      opacity:a*(z>0?2.42:2.1),depthWrite:false,toneMapped:false})
    const sprite=new T.Sprite(material)
    sprite.scale.set(w,h,1);sprite.position.set(x,y,z)
    if(i>=13)sprite.renderOrder=2
    scene.add(sprite)
    clouds.push({sprite,x,y,z,rate:.071+(i%4)*.073, phase:i*1.77,plume})
  }

  const rack = new T.Group()
  scene.add(rack)
  const rackFront = new T.MeshStandardMaterial({color:"#466782",roughness:.80,metalness:.17,transparent:true,opacity:.60,depthWrite:false})
  const rackSide = new T.MeshStandardMaterial({color:"#597d9a",roughness:.86,metalness:.14,transparent:true,opacity:.59,depthWrite:false})
  const rackGeo=new T.BoxGeometry(1,1,1)
  const invisibleCap=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false})
  const buildings: {x:number,width:number,body:T.Mesh,front:T.MeshStandardMaterial,side:T.MeshStandardMaterial}[]=[]
  const bases=[
    [-6.9,-44.2,1.21,.43,.52],[-5.83,-40.8,1.52,.48,.45],[-4.6,-42.5,1.62,.53,.48],
    [-3.58,-47.3,1.20,.44,.45],[-2.61,-44.7,.98,.36,.39],[-2.06,-46.9,.71,.29,.33],
    [1.89,-49.6,.72,.32,.38],[2.5,-46.8,1.13,.41,.42],[3.51,-43.3,1.48,.50,.50],
    [4.48,-47.2,1.31,.54,.42],[5.72,-41.6,1.52,.52,.49],[6.83,-45.9,1.25,.45,.45],
  ]
  for(const [i,[x,z,h,w,d]] of bases.entries()){
    const front=rackFront.clone(), side=rackSide.clone()
    const body=new T.Mesh(rackGeo,[side,side,side,invisibleCap,front,side])
    const base=.19+z*.160, height=h*.77+.25, width=w*.82
    body.position.set(x*.77,base+height*.48,z);body.scale.set(width,height,d*.85);body.rotation.y=i%2?.20:-.24
    body.renderOrder=-5
    rack.add(body)
    buildings.push({x:body.position.x,width,body,front,side})
  }
  const codeTextures=Array.from({length:3},(_,i)=>digitsTexture(i))
  const code={
    sprites: [] as {sprite:T.Sprite,x:number,y:number,z:number,period:number,phase:number,opacity:number}[]
  }
  // A chorus of distant data columns. Model-space depths lift them above the server horizon,
  // but the whole layer is painted before the cloud banks, geometric racks and combat sprites.
  const codePositions=[[-12.7,-4.3,-53],[-10.9,-2.6,-56],[-8.3,-4.1,-48],[-6.5,-3.9,-51],[-4.73,-4.2,-56],
    [-3.21,-3.4,-52],[-1.75,-5.15,-57],[-.42,-3.51,-54],[1.12,-4.62,-53],[2.03,-3.70,-48],
    [3.43,-4.27,-55],[4.91,-3.53,-49],[6.14,-3.91,-51],[7.91,-3.26,-55],[10.8,-3.75,-49]]
  for(const [i,[x,y,z]] of codePositions.entries()){
    const opacity=.51+(i%4)*.054
    const sprite=new T.Sprite(new T.SpriteMaterial({map:codeTextures[i%3],color:"#ffffff",depthWrite:false,
      transparent:true,opacity,toneMapped:false}))
    sprite.scale.set(.36+(i%3)*.045,2.67+(i%4)*.31,1)
    sprite.position.set(x,y-.38,z)
    sprite.renderOrder=-8
    scene.add(sprite)
    code.sprites.push({sprite,x,y:y-.38,z,period:13.5+(i%4)*2.8,phase:i*.17,opacity})
  }
  let rackMaps:(T.CanvasTexture|null)[]=[]
  return {
    useOriginal(image:CanvasImageSource){
      const next=[0,1,2].map(i=>mistTexture(image,i))
      if(next.some(Boolean)){
        for(const {sprite,plume} of clouds){sprite.material.map=next[plume];sprite.material.needsUpdate=true}
        mist.forEach(t=>t?.dispose());mist=next
      }
      function baseFog(g:CanvasRenderingContext2D,w:number,h:number){
        g.globalCompositeOperation="destination-in"
        const fade=g.createLinearGradient(0,0,0,h)
        fade.addColorStop(0,"white");fade.addColorStop(.40,"white");fade.addColorStop(.72,"#ffffff68");fade.addColorStop(1,"transparent")
        g.fillStyle=fade;g.fillRect(0,0,w,h)
      }
      rackMaps=[
        texture(128,256,g=>{g.drawImage(image,29,17,112,224,0,0,128,256);g.fillStyle="#b1c4d21a";g.fillRect(0,0,128,256);baseFog(g,128,256)}),
        texture(64,256,g=>{g.drawImage(image,154,15,45,210,0,0,64,256);baseFog(g,64,256)}),
      ]
      for(const b of buildings){
        b.front.map=rackMaps[0];b.front.color.set("#bbcddd");b.front.needsUpdate=true
        b.side.map=rackMaps[1];b.side.color.set("#a0bbd1");b.side.needsUpdate=true
      }
    },
    update(time:number,staticFrame:boolean,view?:{center:number,halfWidth:number}){
      const t=staticFrame?0:time
      for(const b of buildings){
        const edge=view?(Math.abs(b.x-view.center)+b.width*.64)/Math.max(.01,view.halfWidth):0
        const fade=1-T.MathUtils.smoothstep(edge,.75,.995)
        b.body.visible=fade>.005
        b.front.opacity=.58*fade
        b.side.opacity=.54*fade
      }
      for(const c of clouds) {
        c.sprite.position.set(c.x+Math.sin(c.phase+t*c.rate)*(.48+(c.z>0?.62:.36)),
          c.y+Math.sin(c.phase*.9+t*c.rate*.53)*.21,c.z)
      }
      for(const [i,c] of code.sprites.entries()){
        const cycle=(t/c.period+c.phase)%1
        c.sprite.position.set(c.x+Math.sin(i+t*.12)*.08,c.y+(staticFrame?0:(.50-cycle)*2.15),c.z)
        c.sprite.material.opacity=staticFrame?c.opacity:c.opacity*Math.min(1,.24+cycle*5,.24+(1-cycle)*5)
      }
    },
    releaseTextures(){mist.forEach(t=>t?.dispose());rackMaps.forEach(t=>t?.dispose());codeTextures.forEach(t=>t?.dispose())},
  }
}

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

export function skyFloorPhoto(image:CanvasImageSource) {
  return texture(384,192,g=>{
    g.drawImage(image,490,521,494,105,0,0,384,192)
  })
}

function mistTexture(image?:CanvasImageSource) {
  return texture(256,128,g=>{
    if(image)g.drawImage(image,538,587,408,174,0,0,256,128)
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
    g.font="600 30px monospace";g.textAlign="center";g.textBaseline="middle"
    for(let i=0;i<10;i++){
      const a=Math.sin(((i+1)/11)*Math.PI)*(.50+((i*7+offset*3)%5)*.09)
      g.fillStyle=`rgba(250,254,255,${a})`
      g.shadowColor="#c2e7ff";g.shadowBlur=5
      g.fillText((i*13+Math.floor(i*.71)+offset)%2?"1":"0",32,26+i*49.5)
    }
  })
}

export function createSkyWeather(scene:T.Scene) {
  let mist=mistTexture()
  const clouds:{sprite:T.Sprite,x:number,y:number,z:number,rate:number,phase:number}[]=[]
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
  for(let i=0;i<22;i++){
    const a=i*2.399963, r=.77+.21*((i*7)%11)/10
    positions.push([Math.cos(a)*4.58*r,-.37-.28*((i*13)%9)/8,Math.sin(a)*2.64*r,
      1.75+.72*((i*17)%7)/6,.86+.38*((i*11)%9)/8,.19+.055*Math.cos(i)])
  }
  for(const [i,p] of positions.entries()){
    const [x,y,z,w,h,a]=p
    const material=new T.SpriteMaterial({map:mist,color:i%3===1?"#e8f7ff":"#cfe8fb",transparent:true,
      opacity:a*(z>0?2.42:2.1),depthWrite:false,toneMapped:false})
    const sprite=new T.Sprite(material)
    sprite.scale.set(w,h,1);sprite.position.set(x,y,z)
    if(i>=13)sprite.renderOrder=2
    scene.add(sprite)
    clouds.push({sprite,x,y,z,rate:.071+(i%4)*.073, phase:i*1.77})
  }

  const rack = new T.Group()
  scene.add(rack)
  const rackFront = new T.MeshStandardMaterial({color:"#466782",roughness:.80,metalness:.17,transparent:true,opacity:.8,depthWrite:false})
  const rackSide = new T.MeshStandardMaterial({color:"#597d9a",roughness:.86,metalness:.14,transparent:true,opacity:.84,depthWrite:false})
  const rackGeo=new T.BoxGeometry(1,1,1)
  const invisibleCap=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false})
  const conduits=new T.MeshStandardMaterial({color:"#617687",roughness:.91,metalness:.14})
  const bases=[
    [-7.4,-11.6,6.95,1.44,1.15],[-5.88,-14.6,5.7,1.18,.84],[-3.37,-18.5,4.25,.91,.76],
    [-2.17,-21.2,3.6,.86,.70],[2.0,-23.7,3.25,.84,.85],[3.53,-19.3,4.42,.89,.82],
    [6.2,-13.5,5.31,1.22,.93],[8.3,-13.2,7.68,1.55,1.13],
  ]
  for(const [i,[x,z,h,w,d]] of bases.entries()){
    const t=new T.Mesh(rackGeo,[rackSide,rackSide,rackSide,invisibleCap,rackFront,rackSide])
    t.position.set(x,h*.5-2.16,z);t.scale.set(w,h+2.5,d);t.rotation.y=i%2?.20:-.24
    rack.add(t)
    if(i%3!==1)continue
    for(let j=0;j<2;j++){
      const pipe=new T.Mesh(rackGeo,conduits)
      pipe.position.set(x+(j?.31:-.38)*w,h-.83,z);pipe.scale.set(.043,.54,.055)
      rack.add(pipe)
    }
  }
  const codeTextures=Array.from({length:3},(_,i)=>digitsTexture(i))
  const code={
    sprites: [] as {sprite:T.Sprite,x:number,y:number,z:number,period:number,phase:number,opacity:number}[]
  }
  const codePositions=[[-7.6,2.1,-10],[-5.0,3.6,-13],[-3.5,6.0,-17],[-2.0,4.7,-9],[-.7,5.0,-17],
    [.79,6.5,-15],[2.2,5.1,-11],[3.3,2.0,-8],[4.7,5.1,-16],[6.7,1.8,-13],[9.05,4.3,-12]]
  for(const [i,[x,y,z]] of codePositions.entries()){
    const opacity=.30+(i%3)*.085
    const sprite=new T.Sprite(new T.SpriteMaterial({map:codeTextures[i%3],color:"#ffffff",depthWrite:false,
      transparent:true,opacity,toneMapped:false}))
    sprite.scale.set(.31+(i%3)*.055,3.05+(i%4)*.37,1)
    sprite.position.set(x,y,z)
    scene.add(sprite)
    code.sprites.push({sprite,x,y,z,period:9.5+(i%4)*2.15,phase:i*.17,opacity})
  }
  let rackMaps:(T.CanvasTexture|null)[]=[]
  return {
    useOriginal(image:CanvasImageSource){
      const next=mistTexture(image)
      if(next){
        for(const {sprite} of clouds){sprite.material.map=next;sprite.material.needsUpdate=true}
        mist?.dispose();mist=next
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
      rackFront.map=rackMaps[0];rackFront.color.set("#bbcddd");rackFront.needsUpdate=true
      rackSide.map=rackMaps[1];rackSide.color.set("#a0bbd1");rackSide.needsUpdate=true
    },
    update(time:number,staticFrame:boolean){
      const t=staticFrame?0:time
      for(const c of clouds) {
        c.sprite.position.set(c.x+Math.sin(c.phase+t*c.rate)*(.48+(c.z>0?.62:.36)),
          c.y+Math.sin(c.phase*.9+t*c.rate*.53)*.21,c.z)
      }
      for(const [i,c] of code.sprites.entries()){
        const cycle=(t/c.period+c.phase)%1
        c.sprite.position.set(c.x+Math.sin(i+t*.12)*.08,c.y+(staticFrame?0:(.50-cycle)*3.25),c.z)
        c.sprite.material.opacity=staticFrame?c.opacity:c.opacity*Math.min(1,cycle*6,(1-cycle)*6)
      }
    },
    releaseTextures(){mist?.dispose();rackMaps.forEach(t=>t?.dispose());codeTextures.forEach(t=>t?.dispose())},
  }
}

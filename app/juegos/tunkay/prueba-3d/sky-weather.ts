import * as T from "three"

export const SKY_BATTLE_PITCH=.16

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

// Reuse bright and shadowed cloud detail from the original art, then feather
// overlapping scallops. This mask leaves neither image edges nor a flat band.
function skylinePuffTexture(image?:CanvasImageSource,variant=0){
  return texture(256,128,g=>{
    const shade=g.createLinearGradient(0,10,0,122)
    shade.addColorStop(0,"#f9fdff");shade.addColorStop(.55,"#e2f2ff");shade.addColorStop(1,"#81a9ca")
    g.fillStyle=shade;g.fillRect(0,0,256,128)
    if(image){
      const patches=[[277,350,325,155],[620,346,310,148],[1028,390,305,132]]
      const [x,y,w,h]=patches[variant%patches.length]
      g.globalAlpha=.47
      g.drawImage(image,x,y,w,h,0,0,256,128)
      g.globalAlpha=1
    }
    const mask=document.createElement("canvas")
    mask.width=256;mask.height=128
    const m=mask.getContext("2d")
    if(!m)return
    const lobes=[
      [52,79,49,25],[76,64,45,32],[114,55,47,40],[152,66,47,31],
      [185,59,49,29],[216,78,37,24],[124,83,94,26],
    ]
    for(const [i,[x,y,rx,ry]] of lobes.entries()){
      m.save()
      m.translate(x,y+Math.sin(i*2.5+variant)*9);m.scale(rx,ry)
      const a=m.createRadialGradient(0,0,.12,0,0,1)
      a.addColorStop(0,"#fff");a.addColorStop(.47,"#ffffffef")
      a.addColorStop(.77,"#ffffff67");a.addColorStop(1,"#ffffff00")
      m.fillStyle=a;m.fillRect(-1,-1,2,2);m.restore()
    }
    g.globalCompositeOperation="destination-in"
    g.drawImage(mask,0,0)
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

  // Orthographic combat has no automatic distance scaling. Give the skyline
  // physically separate rows plus progressively smaller, cooler silhouettes and
  // less lateral travel towards the horizon. The combat deck stays independent.
  const rackGeo=new T.BoxGeometry(1,1,1)
  const rack=new T.Group()
  scene.add(rack)
  const hiddenFace=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false})
  const cityTiers=[
    { z:-49,base:-.78,width:.54,height:2.06,depth:.38,pan:.19,order:-7,alpha:.54,tint:"#b0c9de",
      towers:[[-6.9,.84],[-5.7,1.22],[-4.75,.91],[-3.50,1.07],[-2.08,.87],[-.91,1.02],[.48,.84],[1.14,.98],[2.04,1.06],[3.38,.84],[4.42,1.15],[5.61,.91],[6.48,1.27]] },
    { z:-36,base:-1.29,width:.88,height:3.21,depth:.60,pan:.40,order:-6,alpha:.63,tint:"#a8c1d8",
      towers:[[-5.9,.98],[-3.69,1.04],[-1.67,.93],[1.56,.96],[3.72,1.03],[5.57,.96]] },
    { z:-24,base:-1.67,width:1.28,height:3.71,depth:.85, pan:.68,order:-5,alpha:.72,tint:"#abc8e0",
      towers:[[-3.06,1.05],[3.64,.95]] },
  ] as const
  const buildings:Array<{x:number,pan:number,body:T.Group}>=[]
  type Building=(typeof buildings)[number]
  const crossingBanks:Array<{
    building:Building,sprite:T.Sprite,dx:number,dy:number,dz:number,
    w:number,h:number,variant:number,phase:number,drift:number,
  }>=[]
  let cityPuffs=[0,1,2].map(i=>skylinePuffTexture(undefined,i))
  const cityMaterials=cityTiers.map((tier)=>({
    front:new T.MeshBasicMaterial({color:tier.tint,opacity:tier.alpha,transparent:true,depthWrite:false,toneMapped:false}),
    flank:new T.MeshBasicMaterial({color:tier.tint,opacity:tier.alpha*.92,transparent:true,depthWrite:false,toneMapped:false}),
    cap:new T.MeshBasicMaterial({color:"#a9c9df",opacity:tier.alpha*.92,transparent:true,depthWrite:false,toneMapped:false}),
  }))
  for(const [tierIndex,tier] of cityTiers.entries()){
    const {front,flank,cap}=cityMaterials[tierIndex]
    for(const [index,[x,profile]] of tier.towers.entries()){
      const z=tier.z+(index%4-1.5)*1.25
      const height=tier.height*profile
      const width=tier.width*(.87+(index%3)*.13)
      const body=new T.Group()
      body.position.set(x,Math.tan(SKY_BATTLE_PITCH)*z+tier.base,z)
      body.rotation.y=x<0?.24:-.24
      const tower=new T.Mesh(rackGeo,[flank,flank,cap,hiddenFace,front,flank])
      tower.position.y=height*.5
      tower.scale.set(width,height,tier.depth)
      tower.renderOrder=tier.order
      body.add(tower)
      // Stepped roofs break up the rack silhouettes in the near and middle rows.
      if(tierIndex>0 && (index+tierIndex)%3!==0){
        const top=new T.Mesh(rackGeo,cap)
        top.position.set(-width*.11,height+.052,-tier.depth*.16)
        top.scale.set(width*.56,.105,tier.depth*.59)
        top.renderOrder=tier.order
        body.add(top)
      }
      rack.add(body)
      const building={x,pan:tier.pan,body}
      buildings.push(building)
      // Pairs wrap a single bank around selected buildings in every depth tier.
      // The rear lobe disappears into the silhouette; the drifting front lobes
      // cross the windows at the same altitude and spill over the building edge.
      const carriesCloud=tierIndex===2||tierIndex===1&&[1,2,3,4].includes(index)
        ||tierIndex===0&&[3,5,7,9].includes(index)
      if(carriesCloud){
        const phase=index*1.37+tierIndex*2.1
        const direction=x<=0?1:-1
        const altitude=height*(.51+.09*(index%3)+(tierIndex===2?.16:0))
        const widthCloud=tierIndex===2?2.48:tierIndex===1?1.76:1.28
        const heightCloud=tierIndex===2?1.18:tierIndex===1?.89:.58
        const puffs=[
          {x:direction*width*.58,y:altitude+.08,z:-tier.depth*.9,w:widthCloud*1.10,h:heightCloud*.98,alpha:.62,order:tier.order-.31},
          {x:-direction*width*.20,y:altitude-.04,z:tier.depth*.82,w:widthCloud,h:heightCloud,alpha:.97,order:tier.order+.30},
          {x:direction*width*.46,y:altitude+.075,z:tier.depth*1.15,w:widthCloud*.65,h:heightCloud*.72,alpha:.91,order:tier.order+.35},
        ]
        for(const [j,p] of puffs.entries()){
          const variant=(index+j+tierIndex)%3
          const material=new T.SpriteMaterial({map:cityPuffs[variant],color:"#e8f4ff",
            transparent:true,opacity:p.alpha,depthWrite:false,toneMapped:false})
          const sprite=new T.Sprite(material)
          sprite.renderOrder=p.order
          scene.add(sprite)
          crossingBanks.push({building,sprite,dx:p.x,dy:p.y,dz:p.z,w:p.w,h:p.h,variant,phase,drift:.13+tierIndex*.055})
        }
      }
    }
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
      const nextCityPuffs=[0,1,2].map(i=>skylinePuffTexture(image,i))
      if(nextCityPuffs.every(Boolean)){
        for(const {sprite,variant} of crossingBanks){sprite.material.map=nextCityPuffs[variant];sprite.material.needsUpdate=true}
        cityPuffs.forEach(t=>t?.dispose());cityPuffs=nextCityPuffs
      }else nextCityPuffs.forEach(t=>t?.dispose())
      function baseFog(g:CanvasRenderingContext2D,w:number,h:number){
        g.globalCompositeOperation="destination-in"
        const fade=g.createLinearGradient(0,0,0,h)
        fade.addColorStop(0,"white");fade.addColorStop(.40,"white");fade.addColorStop(.72,"#ffffff68");fade.addColorStop(1,"transparent")
        g.fillStyle=fade;g.fillRect(0,0,w,h)
      }
      rackMaps=[
        texture(128,256,g=>{g.drawImage(image,25,8,122,295,0,0,128,256);g.fillStyle="#a8c6de0f";g.fillRect(0,0,128,256);baseFog(g,128,256)}),
        texture(64,256,g=>{g.drawImage(image,153,11,40,293,0,0,64,256);baseFog(g,64,256)}),
      ]
      for(const {front,flank} of cityMaterials){
        front.map=rackMaps[0];front.needsUpdate=true
        flank.map=rackMaps[1];flank.needsUpdate=true
      }
    },
    update(time:number,staticFrame:boolean,view?:{center:number,halfWidth:number,aspect:number}){
      const t=staticFrame?0:time
      const center=view?.center??0
      // Narrow screens can otherwise lose both larger stacks offscreen. The
      // horizon moves the least, including when the fighters close distance.
      const compact=view?1-T.MathUtils.smoothstep(view.halfWidth,1.35,2.72):0
      const skylineHeight=view?1+.58*(1-T.MathUtils.smoothstep(view.aspect,.48,1.16)):1
      for(const b of buildings){
        b.body.scale.y=skylineHeight
        b.body.position.x=b.x*(1-compact*(.09+b.pan*.36))+center*(1-b.pan)
        b.body.scale.x=1-compact*.11
      }
      for(const c of crossingBanks){
        const body=c.building.body
        const wind=Math.sin(t*c.drift+c.phase)
        const lift=Math.sin(t*c.drift*.67+c.phase*.73)*.065
        c.sprite.position.set(body.position.x+c.dx*body.scale.x+wind*.27,
          body.position.y+(c.dy+lift)*skylineHeight+Math.tan(SKY_BATTLE_PITCH)*c.dz,body.position.z+c.dz)
        c.sprite.scale.set(c.w*body.scale.x,c.h*skylineHeight,1)
      }
      for(const c of clouds) {
        c.sprite.position.set(c.x+Math.sin(c.phase+t*c.rate)*(.48+(c.z>0?.62:.36)),
          c.y+Math.sin(c.phase*.9+t*c.rate*.53)*.21,c.z)
      }
      for(const [i,c] of code.sprites.entries()){
        const cycle=(t/c.period+c.phase)%1
        c.sprite.position.set(c.x+center*.88+Math.sin(i+t*.12)*.08,c.y+(staticFrame?0:(.50-cycle)*2.15),c.z)
        c.sprite.material.opacity=staticFrame?c.opacity:c.opacity*Math.min(1,.24+cycle*5,.24+(1-cycle)*5)
      }
    },
    releaseTextures(){mist.forEach(t=>t?.dispose());cityPuffs.forEach(t=>t?.dispose());rackMaps.forEach(t=>t?.dispose());codeTextures.forEach(t=>t?.dispose())},
  }
}

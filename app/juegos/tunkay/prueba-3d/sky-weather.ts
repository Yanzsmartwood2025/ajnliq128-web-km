import * as T from "three"
import { SKY_CODE_FRAMES, skyBit, skyBuild, skyCodeFrame } from "../../../../public/tunkay/sky-digital.mjs"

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

// A small cached, procedural volume: billowing density and diffuse lighting
// are generated here, not sampled from the sky photograph.
function serverSmokeTexture(variant:number){
  return texture(224,112,g=>{
    const pixels=g.createImageData(224,112)
    const smooth=T.MathUtils.smoothstep
    const hash=(x:number,y:number)=>{
      let h=Math.imul(x+73,1597334677)^Math.imul(y+37,3812015801)^Math.imul(variant+7,1013904223)
      h=Math.imul(h^(h>>>16),2246822519)
      return ((h^(h>>>13))>>>0)/4294967296
    }
    const noise=(x:number,y:number)=>{
      const ix=Math.floor(x),iy=Math.floor(y)
      const sx=smooth(x-ix,0,1),sy=smooth(y-iy,0,1)
      return T.MathUtils.lerp(T.MathUtils.lerp(hash(ix,iy),hash(ix+1,iy),sx),
        T.MathUtils.lerp(hash(ix,iy+1),hash(ix+1,iy+1),sx),sy)
    }
    for(let j=0;j<112;j++)for(let i=0;i<224;i++){
      const x=(i+.5)/224,y=(j+.5)/112
      const curls=.54*noise(x*6,y*4)+.30*noise(x*13-1,y*10+2)+.16*noise(x*27+7,y*21)
      const drift=.07*Math.sin(x*11+variant*.8)
      const ellipse=Math.hypot((x-.50)/.51,(y-.56+drift)/.47)
      const outline=1-smooth(ellipse,.55,1.04)
      const body=smooth(outline*(.53+curls*.84),.11,.83)
      const feather=(1-smooth(Math.abs(x-.5),.40,.50))*(1-smooth(Math.abs(y-.5),.39,.50))
      const light=smooth(curls*.75+(1-y)*.57,.22,.81)
      const k=(j*224+i)*4
      pixels.data[k]=195+60*light;pixels.data[k+1]=217+38*light;pixels.data[k+2]=235+20*light
      pixels.data[k+3]=255*body*feather
    }
    g.putImageData(pixels,0,0)
  })
}

const SERVER_TRAYS=18

function serverMetalTexture(front:boolean){
  return texture(128,512,g=>{
    const metal=g.createLinearGradient(0,0,128,0)
    for(const [position,color] of [[0,"#344656"],[.06,"#7b91a2"],[.12,"#344956"],[.50,"#263745"],[.89,"#304554"],[.96,"#667c8d"],[1,"#293a4a"]] as const){
      metal.addColorStop(position,color)
    }
    g.fillStyle=metal;g.fillRect(0,0,128,512)
    if(!front){
      g.fillStyle="#2d4050";g.fillRect(16,0,96,512)
      for(let i=0;i<16;i++){
        const y=18+i*31
        g.fillStyle="#465d70";g.fillRect(26,y,76,1)
        g.fillStyle="#263746";g.fillRect(26,y+2,76,3)
      }
      return
    }
    g.fillStyle="#192634";g.fillRect(14,1,101,510)
    for(let row=0;row<SERVER_TRAYS;row++){
      const y=row*512/SERVER_TRAYS
      const tray=g.createLinearGradient(0,y+2,0,y+26)
      tray.addColorStop(0,"#4e687c");tray.addColorStop(.22,"#3b5366");tray.addColorStop(1,"#233543")
      g.fillStyle=tray;g.fillRect(19,y+3,91,21)
      g.fillStyle="#172735";g.fillRect(27,y+9,61,8)
      g.fillStyle="#668093"
      for(let vent=0;vent<12;vent++)g.fillRect(29+vent*4.8,y+10,1,5)
      g.fillStyle="#151e28";g.fillRect(94,y+9,12,8)
      g.fillStyle="#5a707d";g.fillRect(19,y+5,4,15);g.fillRect(107,y+5,3,15)
      g.fillStyle="#273e4c";g.fillRect(96,y+12,2,2);g.fillRect(101,y+12,2,2)
    }
  })
}

function serverMaterial(map:T.Texture|null,flow:{value:number},tier:number,flank=false){
  const material=new T.MeshBasicMaterial({map,color:"#ffffff",toneMapped:false})
  // Both faces write depth. The apparent haze changes their color, not their
  // opacity, so a rear cabinet or digit never bleeds through the metal.
  material.customProgramCacheKey=()=>flank?"server-solid-side":"server-solid-front"
  material.onBeforeCompile=shader=>{
    shader.uniforms.rackFlow=flow
    shader.uniforms.rackHaze={value:[.64,.49,.36][tier]}
    shader.uniforms.rackAir={value:new T.Color("#80a9c7")}
    shader.uniforms.rackLed={value:flank?0:[.50,.64,.77][tier]}
    shader.uniforms.rackTier={value:tier}
    shader.vertexShader=shader.vertexShader.replace("#include <common>","#include <common>\n varying float rackPhase;")
      .replace("#include <begin_vertex>","#include <begin_vertex>\n rackPhase=modelMatrix[3].z*.67;")
    shader.fragmentShader=shader.fragmentShader.replace("#include <common>",`#include <common>
      varying float rackPhase;
      uniform float rackFlow;
      uniform float rackHaze;
      uniform vec3 rackAir;
      uniform float rackLed;
      uniform float rackTier;
    `).replace("#include <map_fragment>",`#include <map_fragment>
      #ifdef USE_MAP
        vec2 frontUv=vec2(vMapUv.x, 1.0-vMapUv.y);
        float bay=frontUv.y*${SERVER_TRAYS.toFixed(1)};
        float row=floor(bay);
        float localY=abs(fract(bay)-.46);
        float dotShape=(1.0-smoothstep(.006,.013,min(abs(frontUv.x-.758),abs(frontUv.x-.798))))
          *(1.0-smoothstep(.048,.12,localY));
        float tick=.86+.14*sin(rackFlow*(.62+fract(row*.327)*.36)+row*2.31+rackPhase);
        float baseMist=(1.0-vMapUv.y)*(1.0-vMapUv.y)*.16;
        float bootTime=rackFlow-rackTier*.24-fract(abs(rackPhase)*.39)*.20;
        float assembly=smoothstep(-.14,1.85,bootTime);
        float edge=1.0-smoothstep(.018,.075,abs(assembly-frontUv.y));
        float block=step(.36,fract(row*.431+floor(rackFlow*7.3)*.183+rackPhase));
        float unsettled=step(assembly,frontUv.y)*(1.0-smoothstep(1.55,1.90,bootTime));
        vec3 settled=mix(diffuseColor.rgb,rackAir,min(.86,rackHaze+baseMist));
        settled=mix(settled,rackAir,unsettled*(.68+.17*block));
        float refill=fract((rackFlow+abs(rackPhase)*.38)/7.3);
        float feeding=step(.05,refill)*(1.0-step(.24,refill))*smoothstep(3.4,4.2,rackFlow);
        float refillEdge=1.0-smoothstep(.024,.074,abs(refill*5.2-.25-frontUv.y));
        float initialEdge=edge*block*.49*smoothstep(.04,.20,assembly)*(1.0-smoothstep(.84,1.0,assembly));
        diffuseColor.rgb=mix(settled,vec3(.70,.98,1.0),
          max(dotShape*tick*rackLed, max(initialEdge, feeding*refillEdge*block*.23)));
      #endif
    `)
  }
  return material
}

// One geometry made of jambs and thin shelf lips. The panel and LEDs sit behind
// these bars rather than painted at the closest face of the cabinet.
function rackGrille(){
  const positions:number[]=[],normals:number[]=[],indices:number[]=[]
  const unit=new T.BoxGeometry(1,1,1)
  const pp=unit.getAttribute("position"), nn=unit.getAttribute("normal")
  const src=unit.getIndex()!
  const slat=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const base=positions.length/3
    for(let i=0;i<pp.count;i++){
      positions.push(x+pp.getX(i)*w,y+pp.getY(i)*h,z+pp.getZ(i)*d)
      normals.push(nn.getX(i),nn.getY(i),nn.getZ(i))
    }
    for(let i=0;i<src.count;i++)indices.push(base+src.getX(i))
  }
  for(const edge of [-1,1])slat(edge*.445,0,.536,.082,1,.074)
  for(let row=0;row<=SERVER_TRAYS;row++)slat(0,.5-row/SERVER_TRAYS,.53,.81,.008,.066)
  unit.dispose()
  const g=new T.BufferGeometry()
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3))
  g.setAttribute("normal",new T.Float32BufferAttribute(normals,3))
  g.setIndex(indices)
  return g
}

export const SKY_DEPTH_PAN = [ .23,.43,.64 ] as const

function digitsTexture(frame:number) {
  return texture(48,384,g=>{
    g.font="600 26px monospace";g.textAlign="center";g.textBaseline="middle"
    for(let i=0;i<10;i++){
      const a=Math.pow(Math.sin(((i+1)/11)*Math.PI),.58)*(.70+((i*7+frame*3)%5)*.065)
      g.fillStyle=`rgba(255,255,255,${a})`
      const digit=skyBit(frame%3,i,frame)
      const y=20+i*37.0
      g.strokeStyle="#1b64816b";g.lineWidth=2.3
      g.strokeText(digit,24,y)
      g.fillText(digit,24,y)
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
  const grilleGeo=rackGrille()
  const rack=new T.Group()
  scene.add(rack)
  const cityTiers=[
    // Asymmetric streets of open sky instead of an uninterrupted row of towers.
    // Stagger the peaks between the rows so they still separate when the view pans.
    { z:-56,base:-.77,width:.36,height:1.46,depth:.36,order:-7,
      towers:[[-7.65,.76],[-5.43,1.38],[-3.72,.61],[-.73,1.18],[2.58,.69],[4.02,1.36],[6.78,.81]] },
    { z:-41,base:-1.25,width:.50,height:2.04,depth:.58,order:-6,
      towers:[[-6.24,.76],[-1.66,1.27],[3.89,.78],[6.38,1.13]] },
    { z:-27,base:-1.56,width:.66,height:2.41,depth:.72,order:-5,
      towers:[[-5.37,1.12],[1.56,1.28]] },
  ] as const
  type Building={body:T.Group}
  const crossingBanks:Array<{
    building:Building,sprite:T.Sprite,dx:number,dy:number,dz:number,
    w:number,h:number,alpha:number,phase:number,drift:number,front:boolean,
  }>=[]
  const cityPuffs=[0,1,2].map(serverSmokeTexture)
  const rackMaps=[serverMetalTexture(true),serverMetalTexture(false)]
  const rackFlow={value:0}
  const cityMaterials=cityTiers.map((_,tier)=>({
    front:serverMaterial(rackMaps[0],rackFlow,tier),
    flank:serverMaterial(rackMaps[1],rackFlow,tier,true),
    cap:new T.MeshBasicMaterial({color:["#7e9bb4","#718da5","#68859b"][tier],toneMapped:false}),
    trim:new T.MeshBasicMaterial({color:["#799bb2","#6b899e","#5b778c"][tier],toneMapped:false}),
  }))
  for(const [tierIndex,tier] of cityTiers.entries()){
    const {front,flank,cap,trim}=cityMaterials[tierIndex]
    for(const [index,[x,profile]] of tier.towers.entries()){
      const z=tier.z+(index%4-1.5)*1.25
      const height=tier.height*profile
      const width=tier.width*(.87+(index%3)*.13)
      const body=new T.Group()
      body.position.set(x,Math.tan(SKY_BATTLE_PITCH)*z+tier.base,z)
      body.rotation.y=x<0?.24:-.24
      const tower=new T.Mesh(rackGeo,[flank,flank,cap,cap,front,flank])
      tower.position.y=height*.5
      tower.scale.set(width,height,tier.depth)
      tower.renderOrder=tier.order
      body.add(tower)
      const frame=new T.Mesh(grilleGeo,trim)
      frame.position.y=height*.5
      frame.scale.set(width,height,tier.depth)
      frame.renderOrder=tier.order+.02
      body.add(frame)
      // Stepped roofs break up the rack silhouettes in the near and middle rows.
      if(tierIndex>0 && (index+tierIndex)%3!==0){
        const top=new T.Mesh(rackGeo,cap)
        top.position.set(-width*.11,height+.052,-tier.depth*.16)
        top.scale.set(width*.56,.105,tier.depth*.59)
        top.renderOrder=tier.order
        body.add(top)
      }
      body.traverse(node=>node.layers.set(tierIndex+1))
      rack.add(body)
      const building={body}
      // Pairs wrap a single bank around selected buildings in every depth tier.
      // The rear lobe disappears into the silhouette; the drifting front lobes
      // cross the equipment at the same altitude and spill over the building edge.
      const carriesCloud=tierIndex===2||tierIndex===1&&[1,2,3,4].includes(index)
        ||tierIndex===0&&[3,5,7,9].includes(index)
      if(carriesCloud){
        const phase=index*1.37+tierIndex*2.1
        const direction=x<=0?1:-1
        const altitude=height*(.51+.09*(index%3)+(tierIndex===2?.16:0))
        const widthCloud=tierIndex===2?2.48:tierIndex===1?1.76:1.28
        const heightCloud=tierIndex===2?1.18:tierIndex===1?.89:.58
        const puffs=[
          {x:direction*width*.58,y:altitude+.08,z:-tier.depth*.9,w:widthCloud*1.10,h:heightCloud*.98,alpha:.51,order:tier.order-.31},
          {x:-direction*width*.20,y:altitude-.04,z:tier.depth*.82,w:widthCloud,h:heightCloud,alpha:.81,order:tier.order+.30},
          {x:direction*width*.46,y:altitude+.075,z:tier.depth*1.15,w:widthCloud*.65,h:heightCloud*.72,alpha:.68,order:tier.order+.35},
        ]
        for(const [j,p] of puffs.entries()){
          const variant=(index+j+tierIndex)%3
          const material=new T.SpriteMaterial({map:cityPuffs[variant],color:"#ffffff",
            transparent:true,opacity:p.alpha,depthWrite:false,toneMapped:false})
          const sprite=new T.Sprite(material)
          sprite.renderOrder=p.order
          sprite.layers.set(tierIndex+1)
          scene.add(sprite)
          crossingBanks.push({building,sprite,dx:p.x,dy:p.y,dz:p.z,w:p.w,h:p.h,alpha:p.alpha,phase,drift:.19+tierIndex*.06,front:p.z>0})
        }
      }
    }
  }
  const codeTextures=Array.from({length:SKY_CODE_FRAMES},(_,i)=>digitsTexture(i))
  const code={
    sprites: [] as {sprite:T.Sprite,x:number,y:number,z:number,target:number,period:number,phase:number,opacity:number,glyph:number}[]
  }
  // A chorus of distant data columns. Model-space depths lift them above the server horizon,
  // but the whole layer is painted before the cloud banks, geometric racks and combat sprites.
  const codePositions=[[-12.7,-4.3,-53],[-10.9,-2.6,-56],[-8.3,-4.1,-48],[-6.5,-3.9,-51],[-4.73,-4.2,-56],
    [-3.21,-3.4,-52],[-1.75,-5.15,-57],[-.42,-3.51,-54],[1.12,-4.62,-53],[2.03,-3.70,-48],
    [3.43,-4.27,-55],[4.91,-3.53,-49],[6.14,-3.91,-51],[7.91,-3.26,-55],[10.8,-3.75,-49]]
  for(const [i,[x,y,z]] of codePositions.entries()){
    const opacity=.53+(i%4)*.058
    const sprite=new T.Sprite(new T.SpriteMaterial({map:codeTextures[i%3],color:"#ffffff",depthWrite:false,
      transparent:true,opacity,toneMapped:false}))
    sprite.scale.set(.36+(i%3)*.045,2.67+(i%4)*.31,1)
    sprite.position.set(x,y-.38,z)
    sprite.renderOrder=-8
    sprite.layers.set(1)
    scene.add(sprite)
    const target=cityTiers[0].towers.reduce<number>((p,a)=>Math.abs(a[0]-x)<Math.abs(p-x)?a[0]:p,cityTiers[0].towers[0][0])
    code.sprites.push({sprite,x,y:y-.38,z,target,period:4.45+(i%4)*.54,phase:i*.263,opacity,glyph:i%3})
  }
  return {
    useOriginal(image:CanvasImageSource){
      const next=[0,1,2].map(i=>mistTexture(image,i))
      if(next.some(Boolean)){
        for(const {sprite,plume} of clouds){sprite.material.map=next[plume];sprite.material.needsUpdate=true}
        mist.forEach(t=>t?.dispose());mist=next
      }
    },
    update(time:number,staticFrame:boolean,showCode=true){
      const t=staticFrame?0:time
      rackFlow.value=staticFrame?3:t
      for(const c of crossingBanks){
        const body=c.building.body
        const current=t*c.drift+c.phase
        const wind=Math.sin(current)
        const lift=Math.cos(current*.78+c.phase)*.13
        const breathe=Math.sin(current*1.17)*.11
        c.sprite.position.set(body.position.x+c.dx+wind*(c.front?.49:.30),
          body.position.y+c.dy+lift+Math.tan(SKY_BATTLE_PITCH)*c.dz,body.position.z+c.dz)
        c.sprite.scale.set(c.w*(1+breathe),c.h*(1-breathe*.60),1)
        c.sprite.material.opacity=c.alpha*(.9+.1*Math.cos(current*.82))
      }
      for(const c of clouds) {
        c.sprite.position.set(c.x+Math.sin(c.phase+t*c.rate)*(.48+(c.z>0?.62:.36)),
          c.y+Math.sin(c.phase*.9+t*c.rate*.53)*.21,c.z)
      }
      for(const [i,c] of code.sprites.entries()){
        const cycle=(t/c.period+c.phase)%1
        const settle=T.MathUtils.smoothstep(cycle,.40,.92)
        c.sprite.visible=showCode
        const glyph=skyCodeFrame(t,i)
        if(glyph!==c.glyph){
          c.glyph=glyph
          c.sprite.material.map=codeTextures[glyph]
        }
        c.sprite.position.set(T.MathUtils.lerp(c.x,c.target,settle*.80)+Math.sin(i+t*.12)*.08,
          c.y+(staticFrame?0:(.60-cycle)*3.05),c.z)
        c.sprite.material.opacity=staticFrame?c.opacity*.54:
          c.opacity*Math.min(1,.24+cycle*5,.14+(1-cycle)*6)*(.42+.58*skyBuild(t,i))
      }
    },
    releaseTextures(){mist.forEach(t=>t?.dispose());cityPuffs.forEach(t=>t?.dispose());rackMaps.forEach(t=>t?.dispose());codeTextures.forEach(t=>t?.dispose())},
  }
}

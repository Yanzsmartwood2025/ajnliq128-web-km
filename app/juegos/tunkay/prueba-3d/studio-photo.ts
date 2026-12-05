import * as T from "three"

type Cutout={id:string; box:[number,number,number,number]; outline?:Array<[number,number]>; z:number}
const equipment:Cutout[]=[
  {id:"left-amp",box:[474,318,64,96],z:-5.18,outline:[[474,322],[495,322],[495,319],[517,318],[518,322],[536,322],[537,412],[475,413]]},
  {id:"black-guitar",box:[549,297,48,116],z:-4.75,outline:[[562,299],[570,298],[575,305],[572,346],[576,346],[582,355],[585,378],[583,393],[595,409],[594,412],[578,410],[570,400],[556,412],[551,410],[555,404],[560,394],[550,386],[554,378],[552,355],[557,349],[562,352],[563,322],[561,311]]},
  {id:"drum-kit",box:[632,293,181,123],z:-5.02,outline:[[635,301],[657,296],[662,293],[668,294],[669,297],[687,301],[692,308],[667,314],[668,338],[678,340],[684,320],[717,317],[722,320],[754,319],[757,311],[749,306],[750,301],[770,297],[774,293],[782,293],[785,297],[803,301],[805,306],[791,311],[784,313],[784,344],[789,349],[790,381],[807,404],[811,411],[800,413],[789,399],[793,415],[779,414],[773,396],[763,415],[750,415],[752,402],[741,413],[699,416],[677,411],[671,399],[664,414],[651,414],[655,403],[648,403],[640,413],[632,414],[638,399],[639,378],[638,344],[655,341],[656,313],[638,310]]},
  {id:"white-guitar",box:[832,303,51,111],z:-4.69,outline:[[861,306],[872,303],[871,314],[866,320],[861,347],[867,349],[870,357],[874,381],[872,391],[867,396],[882,410],[879,413],[867,409],[859,400],[846,406],[839,413],[833,413],[834,407],[843,394],[839,388],[842,378],[845,370],[844,358],[848,349],[853,351]]},
  {id:"right-amp",box:[901,317,66,97],z:-5.25,outline:[[902,323],[924,323],[925,319],[945,319],[946,323],[965,322],[966,412],[902,413]]},
]

function makeCanvas(w:number,h:number){
  const c=document.createElement("canvas");c.width=w;c.height=h
  const context=c.getContext("2d")
  return context?{c,context}:null
}

function texFrom(c:HTMLCanvasElement){
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  return t
}

export function splitStudioPhoto(original:T.Texture, scene:T.Scene, anisotropy:number){
  const image=original.image as HTMLImageElement
  if(image.naturalWidth!==1440||image.naturalHeight!==810)return null
  const repaired=makeCanvas(1440,810)
  if(!repaired)return null
  repaired.context.drawImage(image,0,0)
  const replacement=makeCanvas(510,130)
  if(!replacement)return null
  // Fill only behind the five original props, from the adjacent clean wall.
  // Keep original console, cables, rack, side logo, walls and original light.
  replacement.context.drawImage(image,465,251,510,40,0,0,510,114)
  replacement.context.drawImage(image,465,420,510,16,0,114,510,16)
  replacement.context.globalCompositeOperation="destination-in"
  const vertical=replacement.context.createLinearGradient(0,0,0,130)
  vertical.addColorStop(0,"transparent");vertical.addColorStop(.055,"white")
  vertical.addColorStop(.938,"white");vertical.addColorStop(1,"transparent")
  replacement.context.fillStyle=vertical
  replacement.context.fillRect(0,0,510,130)
  repaired.context.drawImage(replacement.c,465,287)
  const wall=texFrom(repaired.c);wall.anisotropy=anisotropy
  const textures=[wall]
  const group=new T.Group();group.name="studio-original-instruments"
  const propMaterials:T.Material[]=[]
  for(const piece of equipment){
    const [x,y,w,h]=piece.box
    const mask=makeCanvas(w+4,h+4)
    if(!mask)continue
    const ctx=mask.context
    ctx.drawImage(image,x,y,w,h,2,2,w,h)
    if(piece.outline){
      ctx.globalCompositeOperation="destination-in"
      ctx.beginPath()
      piece.outline.forEach(([px,py],i)=>i?ctx.lineTo(px-x+2,py-y+2):ctx.moveTo(px-x+2,py-y+2))
      ctx.closePath()
      ctx.fillStyle="white"
      ctx.fill()
    }
    const map=texFrom(mask.c)
    map.anisotropy=Math.min(anisotropy,4)
    textures.push(map)
    const mat=new T.MeshBasicMaterial({map,alphaTest:.10,transparent:false,toneMapped:false,side:T.DoubleSide})
    propMaterials.push(mat)
    const unitX=14.6/1440
    const unitY=4.73/426
    const prop=new T.Mesh(new T.PlaneGeometry((w+4)*unitX,(h+4)*unitY),mat)
    prop.name="studio-"+piece.id
    prop.position.set((x+w/2-720)*unitX,(h+4)*unitY/2+.024,piece.z)
    group.add(prop)
  }
  if(group.children.length!==equipment.length){
    group.traverse(item=>{if(item instanceof T.Mesh)item.geometry.dispose()})
    textures.forEach(texture=>texture.dispose());propMaterials.forEach(material=>material.dispose())
    return null
  }
  scene.add(group)
  return {wall,textures,materials:propMaterials}
}

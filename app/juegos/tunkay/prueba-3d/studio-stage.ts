import * as T from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { splitStudioPhoto } from "./studio-photo"

interface StudioOrbit { yaw: number; pitch: number }
interface StudioBattleFrame {
  width: number
  height: number
  scale: number
  center: number
  floor: number
  time: number
}

const front = { yaw: 0, pitch: 0 }
const radius = 7.8
const photoSource = "/tunkay/nayla-studio.webp"
const photoCut = 426 / 810

function stagePanel() {
  const points:number[] = [], uvs:number[] = [], indices:number[] = []
  for(let i=0;i<=36;i++){
    const u=i/36, x=(u-.5)*14.6
    const wing=Math.max(0,Math.abs(x)-3.12)
    const z=-5.83+wing*wing*.125
    points.push(x,.010,z,x,4.74,z)
    uvs.push(u,1-photoCut,u,1)
    if(i){const j=(i-1)*2;indices.push(j,j+2,j+1,j+1,j+2,j+3)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute("position",new T.Float32BufferAttribute(points,3))
  g.setAttribute("uv",new T.Float32BufferAttribute(uvs,2))
  g.setIndex(indices)
  return g
}

function floorPanel() {
  const g = new T.RingGeometry(0, radius, 64, 18)
  g.rotateX(-Math.PI / 2)
  const pos = g.getAttribute("position"), uv = g.getAttribute("uv")
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i)
    const near = T.MathUtils.clamp((z + 5.84) / (radius + 5.84), 0, 1)
    // Reproject only the clear floor pixels; no drums or other objects are duplicated.
    const halfWidth = T.MathUtils.lerp(7.75, 10.9, near)
    uv.setXY(i, T.MathUtils.clamp(.5 + pos.getX(i) / (2 * halfWidth), .015, .985),
      (1 - photoCut) * (1 - Math.pow(near, .78)))
  }
  return g
}

function floorSurround() {
  const g = new T.PlaneGeometry(45, 46, 20, 25)
  g.rotateX(-Math.PI / 2)
  g.translate(0,-.027,16.9)
  const pos = g.getAttribute("position"), uv = g.getAttribute("uv")
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i), distance = Math.max(z + 5.84, 0)
    const x = T.MathUtils.clamp(.5 + pos.getX(i) / (16 + distance * .45), .005, .995)
    const v=(1-photoCut)*(1-Math.pow(T.MathUtils.clamp(distance/32,0,1),.65))
    uv.setXY(i, x, v)
  }
  return g
}

export function createStudioStage(target: HTMLElement) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" })
  const introPixelRatio = Math.min(window.devicePixelRatio || 1, 1.6)
  renderer.setPixelRatio(introPixelRatio)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  const scene = new T.Scene()
  scene.background = new T.Color("#100e11")
  const camera = new T.PerspectiveCamera(38, 1, .1, 44)
  const battleCamera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 42)

  scene.add(new T.HemisphereLight("#bbbecd", "#49301f", 1.45))
  const key = new T.DirectionalLight("#ffd4a0", 2.05)
  key.position.set(-4, 7, 2)
  scene.add(key)
  const fill = new T.PointLight("#8eabc5", 13, 15)
  fill.position.set(5.1, 3, -2.2)
  scene.add(fill)

  const photoMat = new T.MeshBasicMaterial({ color: "#272226", toneMapped: false, side: T.DoubleSide })
  const floorMat = new T.MeshBasicMaterial({ color: "#342922", toneMapped: false })
  const apronMat = new T.MeshBasicMaterial({ color: "#332821", toneMapped: false })
  const architecturalMaterials:T.Material[]=[]
  scene.add(new T.Mesh(stagePanel(),photoMat))
  scene.add(new T.Mesh(floorPanel(),floorMat))
  scene.add(new T.Mesh(floorSurround(),apronMat))

  const material=(color:string,glow?:string)=>{
    const m=new T.MeshStandardMaterial({color,roughness:.70,metalness:.13,emissive:glow??"#000000",emissiveIntensity:.32})
    architecturalMaterials.push(m)
    return m
  }
  const felt=material("#3b4650","#1a2830")
  const frame=material("#252a32","#17202a")
  const wood=material("#805239","#3b2015")
  const glass=material("#30424a","#192b33")
  const roof=material("#353d47","#26303a")
  const roofInsert=material("#47505d","#37414c")
  roof.emissiveIntensity=.55
  roofInsert.emissiveIntensity=.57
  const fixture=new T.MeshBasicMaterial({color:"#ffcf91",toneMapped:false})
  architecturalMaterials.push(fixture)
  const roomGeometry=new Map<T.Material,T.BufferGeometry[]>()
  const box=(m:T.Material,w:number,h:number,d:number,x:number,y:number,z:number,tilt=0)=>{
    const shape=new T.BoxGeometry(w,h,d).rotateX(tilt).translate(x,y,z)
    const batch=roomGeometry.get(m)
    if(batch)batch.push(shape)
    else roomGeometry.set(m,[shape])
  }
  // Raked ceiling lets the shallow orthographic fight lens see its underside,
  // beams and fixtures instead of the exterior of a horizontal roof slab.
  const roofRise=.69, roofTilt=-Math.atan(roofRise)
  const roofAt=(z:number)=>4.66+(z+5.8)*roofRise
  const slope=Math.hypot(1,roofRise)
  for(const z of [-3.8,.2,4.2,8.2]){
    for(const [column,x] of [-10.5,-7.5,-4.5,-1.5,1.5,4.5,7.5,10.5].entries()){
      box(column%2===0?roof:roofInsert,3.01,.12,4.01*slope,x,roofAt(z),z,roofTilt)
      box(frame,3.05,.085,.051,x,roofAt(z-1.98)-.09,z-1.98,roofTilt)
    }
  }
  for(const x of [-7.48,-4.36,-1.22,1.22,4.36,7.48]){
    box(frame,.13,.12,16*slope,x,roofAt(2.2)-.14,2.2,roofTilt)
    if(Math.abs(x)>7.4)continue
    for(const offset of [-.29,-.16,0,.16,.29])box(wood,.079,.066,15.9*slope,x+offset,roofAt(2.2)-.16,2.2,roofTilt)
  }
  const roofRows=[-4.72,-2.75,-.78,1.26,3.25,5.31,7.58]
  const roofLights=(row:number)=>row%2===0?[-6.2,-2.9,0,2.9,6.2]:[-5.2,-1.52,1.52,5.2]
  for(const [row,z] of roofRows.entries()){
    for(const x of roofLights(row)){
      box(frame,.52,.16,.37,x,roofAt(z)-.14,z,roofTilt)
      box(fixture,.32,.033,.20,x,roofAt(z)-.25,z,roofTilt)
    }
  }

  // Back the far sightlines too: a battle camera panning left or right may
  // partially look outside the inner room, so extend real acoustic bays.
  for(const side of [-1,1]){
    for(const offset of [8.3,10.35,12.40,14.45]){
      const wx=offset*side
      box(felt,2.10,5.16,.28,wx,2.59,-5.96)
      box(frame,2.12,.075,.24,wx,2.64,-5.75)
      box(wood,.092,4.72,.13,wx-.94,2.54,-5.76)
      box(wood,.062,4.72,.11,wx-.73,2.54,-5.77)
      box(glass,.73,1.25,.084,wx+.25,3.06,-5.75)
    }
    box(wood,9.6,.10,.30,side*10.7,4.69,-5.69)
    box(wood,9.6,.10,.30,side*10.7,.14,-5.69)
  }
  for(const side of [-1,1]){
    const x=side*7.47
    box(frame,.31,4.87,13.3,x,2.42,1.81)
    // Finish the upper corners as well as the foreground sides.
    box(wood,.20,.12,13.1,x-side*.20,.12,1.82)
    box(wood,.20,.11,13.1,x-side*.20,4.37,1.82)
    for(const z of [-3.25,-.85,1.6,4.05,6.5]){
      box(felt,.18,3.42,2.27,x-side*.19,2.21,z)
      box(frame,.22,.054,2.10,x-side*.28,2.35,z)
      box(frame,.22,3.6,.085,x-side*.26,2.21,z-1.04)
    }
    for(const z of [-2.63,-2.43,-2.23,-2.03,2.30,2.50,2.70,2.90,5.51,5.71,5.91])
      box(wood,.145,3.17,.081,x-side*.32,2.22,z)
    // Glazing at the surround is architectural, not another copy of the
    // original recording-booth mic/gear. The original booth remains intact.
    box(frame,.168,1.60,2.25,x-side*.31,2.63,.68)
    box(glass,.192,1.37,2.03,x-side*.333,2.63,.68)
    for(const z of [.32,1.01])box(frame,.234,1.38,.039,x-side*.348,2.63,z)
    box(wood,.22,.068,2.03,x-side*.38,1.90,.68)
  }
  for(const [m,pieces] of roomGeometry){
    const geometry=mergeGeometries(pieces)
    if(geometry)scene.add(new T.Mesh(geometry,m))
    pieces.forEach(piece=>piece.dispose())
  }
  const haloMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){float r=length((p-.5)*2.);float glow=exp(-r*r*4.5)*(1.-smoothstep(.58,1.,r));gl_FragColor=vec4(.99,.65,.39,glow*.42);}`,
  })
  architecturalMaterials.push(haloMaterial)
  const halos:T.BufferGeometry[]=[]
  for(const [row,z] of roofRows.entries()){
    for(const x of roofLights(row)){
      halos.push(new T.PlaneGeometry(1.67,1.12)
        .rotateX(-Math.PI/2+roofTilt).translate(x,roofAt(z)-.279,z))
    }
  }
  const haloSurface=mergeGeometries(halos)
  if(haloSurface)scene.add(new T.Mesh(haloSurface,haloMaterial))
  halos.forEach(halo=>halo.dispose())
  const reflectionMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){vec2 d=p-.5;float light=exp(-dot(d*vec2(4.,3.2),d*vec2(4.,3.2))*2.6);float fade=sin(3.14159*p.x)*sin(3.14159*p.y);gl_FragColor=vec4(1.,.69,.40,light*fade*.12);}`,
    blending:T.AdditiveBlending,
  })
  architecturalMaterials.push(reflectionMat)
  for(const [x,z,w,long] of [[-6.05,1.9,1.2,6.2],[-3.25,1.5,.9,5.5],[0,2.22,1.54,6.8],[3.25,1.5,.92,5.5],[5.98,1.9,1.1,6.2]]){
    const glow=new T.Mesh(new T.PlaneGeometry(w,long),reflectionMat)
    glow.rotation.x=-Math.PI/2;glow.position.set(x,.023,z);scene.add(glow)
  }
  const rim = new T.MeshStandardMaterial({ color: "#292125", roughness: .57, metalness: .29 })
  const edge = new T.MeshStandardMaterial({ color: "#ae7957", roughness: .48, metalness: .45 })
  for (const [r, tube, y, material] of [
    [7.22, .018, .017, edge],
    [7.71, .039, .019, rim],
  ] as const) {
    const m = new T.Mesh(new T.TorusGeometry(r, tube, 5, 80), material)
    m.rotation.x = -Math.PI / 2
    m.position.y = y
    scene.add(m)
  }

  let texture: T.Texture | undefined, disposed = false, raf = 0
  let layers:ReturnType<typeof splitStudioPhoto>=null
  let battleMode = false, bufferWidth = 0, bufferHeight = 0
  let goal = { ...front }, now = { ...front }
  const gaze = new T.Vector3()
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
  renderer.domElement.setAttribute("aria-hidden", "true")
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;pointer-events:none"
  target.append(renderer.domElement)

  function render() {
    const yaw = now.yaw, pitch = now.pitch
    camera.position.set(Math.sin(yaw) * 4.4, 2.23 + pitch * 2.0, 6.45 - (1 - Math.cos(yaw)) * 1.4)
    gaze.set(yaw * 2.6, .47 + pitch * 3.4, -4.82)
    camera.lookAt(gaze)
    renderer.render(scene, camera)
  }
  function animate() {
    raf = 0
    if (disposed || battleMode) return
    if (motion.matches) now = { ...goal }
    else {
      now.yaw = T.MathUtils.lerp(now.yaw, goal.yaw, .22)
      now.pitch = T.MathUtils.lerp(now.pitch, goal.pitch, .22)
    }
    if (Math.abs(goal.yaw - now.yaw) + Math.abs(goal.pitch - now.pitch) > .001) {
      raf = requestAnimationFrame(animate)
    } else now = { ...goal }
    render()
  }
  function change(orbit: StudioOrbit) {
    if (battleMode && !disposed) {
      battleMode = false
      renderer.setPixelRatio(introPixelRatio)
      resize()
    }
    goal = {
      yaw: T.MathUtils.clamp(Number.isFinite(orbit.yaw) ? orbit.yaw : 0, -.46, .46),
      pitch: T.MathUtils.clamp(Number.isFinite(orbit.pitch) ? orbit.pitch : 0, -.29, .29),
    }
    if (!raf && !disposed) raf = requestAnimationFrame(animate)
  }
  function resize() {
    if (disposed || battleMode) return
    const width = Math.max(1, target.clientWidth), height = Math.max(1, target.clientHeight)
    camera.aspect = width / height
    // Keep the drum kit in frame in portrait instead of cropping it to fit a desktop lens.
    camera.fov = T.MathUtils.clamp(T.MathUtils.radToDeg(2 * Math.atan(Math.tan(T.MathUtils.degToRad(33) / 2) * Math.max(1, 1.25 / camera.aspect))), 33, 56)
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    render()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(target)
  resize()

  new T.TextureLoader().load(photoSource, (loaded) => {
    if (disposed) { loaded.dispose(); return }
    texture = loaded
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    layers=splitStudioPhoto(loaded,scene,texture.anisotropy)
    renderer.domElement.dataset.studioLayers=layers?"original-cutouts":"original-photo"
    for (const material of [photoMat, floorMat, apronMat]) {
      material.color.set(material===apronMat?"#9c897a":"#ffffff")
      material.map=material===photoMat&&layers?layers.wall:texture
      material.needsUpdate = true
    }
    if (!battleMode) render()
  })

  function drawBattle(frame: StudioBattleFrame, pass: 'back' | 'front' = 'back') {
    if (disposed || !texture || pass === 'front') return null
    const { width, height, scale, center, floor } = frame
    if (![width, height, scale, center, floor].every(Number.isFinite) || width <= 0 || height <= 0 || scale <= 0) return null
    if (raf) { cancelAnimationFrame(raf); raf = 0 }
    if (!battleMode) {
      battleMode = true
      renderer.setPixelRatio(1)
      bufferWidth = bufferHeight = 0
    }
    if (bufferWidth !== width || bufferHeight !== height) {
      bufferWidth = width
      bufferHeight = height
      renderer.setSize(width, height, false)
    }
    // Width and tracked camera use game units, not a second independent zoom.
    const k = 34, pitch = .117, z = 27
    // A portrait pull-back must not miniaturize the room into a floating strip.
    const projected = k * Math.max(scale, height / 365)
    const halfWidth = width / (2 * projected), halfHeight = height / (2 * projected)
    const x = T.MathUtils.clamp((center - 600) / k, -3.2, 3.2)
    const y = (floor - height / 2) / (projected * Math.cos(pitch))
    battleCamera.left = -halfWidth
    battleCamera.right = halfWidth
    battleCamera.top = halfHeight
    battleCamera.bottom = -halfHeight
    battleCamera.position.set(x, y + z * Math.tan(pitch), z)
    battleCamera.lookAt(x, y, 0)
    battleCamera.updateProjectionMatrix()
    renderer.render(scene, battleCamera)
    return renderer.domElement
  }

  return {
    change,
    drawBattle,
    reset: () => change(front),
    dispose() {
      if (disposed) return
      disposed = true
      observer.disconnect()
      if (raf) cancelAnimationFrame(raf)
      scene.traverse((item) => {
        if (item instanceof T.Mesh) item.geometry.dispose()
      })
      for(const material of [photoMat,floorMat,apronMat,rim,edge,...architecturalMaterials,...(layers?.materials??[])])material.dispose()
      layers?.textures.forEach(t=>t.dispose())
      texture?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

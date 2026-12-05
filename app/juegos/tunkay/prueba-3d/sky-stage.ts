import * as T from "three"

type Orbit = { yaw:number, pitch:number }
type BattleFrame = { width:number, height:number, scale:number, center:number, floor:number, time:number, reducedMotion?:boolean }
const BATTLE_UNITS = 135 // 554 playable world units fit within the deck's 4.68-unit half-span.
const DECK_Y = .16
const home:Orbit = { yaw:.07, pitch:.27 }
const vertices = 12
const outline = (i:number) => Math.PI * 2 * (i + .5) / vertices
const clamp = T.MathUtils.clamp

function platformShell(rings:Array<[number,number]>) {
  const points:number[] = [], uv:number[] = [], indices:number[] = []
  for(const [radius,y] of rings) {
    for(let i=0;i<vertices;i++) {
      const angle=outline(i), corner=i%3===0?.985:1
      const x=Math.cos(angle)*radius*corner, z=Math.sin(angle)*radius*corner
      points.push(x*4.68,y,z*2.68)
      uv.push(x*.5+.5,z*.5+.5)
    }
  }
  for(let row=1;row<rings.length;row++)for(let i=0;i<vertices;i++){
    const a=(row-1)*vertices+i, b=(row-1)*vertices+(i+1)%vertices
    const c=a+vertices, d=b+vertices
    indices.push(a,c,b,b,c,d)
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute("position",new T.Float32BufferAttribute(points,3))
  mesh.setAttribute("uv",new T.Float32BufferAttribute(uv,2))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}

function skyCanvasTexture(){
  const c=document.createElement("canvas")
  c.width=c.height=96
  const g=c.getContext("2d")
  if(!g)return null
  const haze=g.createRadialGradient(43,41,0,49,49,47)
  haze.addColorStop(0,"#d8f1ff")
  haze.addColorStop(.34,"#bde6ffbb")
  haze.addColorStop(.65,"#98cef75a")
  haze.addColorStop(1,"#88b6dc00")
  g.fillStyle=haze
  g.fillRect(0,0,96,96)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

export function createSkyStage(target:HTMLElement) {
  const renderer = new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:"low-power"})
  const scenicDpr=Math.min(window.devicePixelRatio||1,1.5)
  renderer.setPixelRatio(scenicDpr)
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.16
  const scene = new T.Scene()
  scene.background = new T.Color("#7aa3c7")
  const camera = new T.PerspectiveCamera(34,1,.1,140)
  const battleCamera = new T.OrthographicCamera(-1,1,1,-1,.1,140)
  const canvas=renderer.domElement
  canvas.setAttribute("aria-hidden","true")
  canvas.dataset.art="procedural"
  canvas.dataset.stage="sky"
  Object.assign(canvas.style,{display:"block",width:"100%",height:"100%",position:"absolute",inset:"0",pointerEvents:"none"})
  target.append(canvas)

  scene.add(new T.HemisphereLight("#e9faff","#29578d",2.15))
  const sun=new T.DirectionalLight("#e6f9ff",2.75)
  sun.position.set(-5,8,-6)
  scene.add(sun)
  const fill = new T.DirectionalLight("#aacbff",.9)
  fill.position.set(4,1,5)
  scene.add(fill)

  const platform=new T.Group()
  scene.add(platform)
  const rotor=new T.Group()
  platform.add(rotor)
  const mat=(color:string, metalness:number,roughness:number)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
  const surface=mat("#7caccb",.38,.35)
  const side=mat("#24456c",.63,.41)
  const steel=mat("#426c92",.51,.45)
  const trim=new T.MeshBasicMaterial({color:"#69c5f3",side:T.DoubleSide,toneMapped:false})
  const highlight=new T.MeshBasicMaterial({color:"#beeefd",side:T.DoubleSide,toneMapped:false})
  const inlay=new T.MeshBasicMaterial({color:"#437ca7",side:T.DoubleSide,toneMapped:false})
  const ring=(bands:Array<[number,number]>,m:T.Material)=>{
    const o=new T.Mesh(platformShell(bands),m)
    platform.add(o)
    return o
  }
  ring([[.001,.16],[.74,.16],[.91,.14],[.975,.065]],surface)
  ring([[.975,.066],[1,.015],[.998,-.20],[.982,-.24]],steel)
  ring([[.984,-.17],[.992,-.26],[.986,-.32],[.95,-.35]],trim)
  ring([[.95,-.35],[.97,-.39],[.93,-.55],[.79,-.76]],side)
  rotor.add(ring([[.80,-.73],[.75,-.82],[.64,-.86]],inlay))
  rotor.add(ring([[.64,-.82],[.57,-.95],[.30,-1.2],[.025,-1.22]],steel))
  rotor.add(ring([[.25,-1.203],[.19,-1.225],[.05,-1.238]],trim))
  ring([[.891,.153],[.899,.152]],highlight)
  ring([[.61,.164],[.614,.164]],inlay)

  // Fine inlaid path rather than a floating decal on the deck.
  const lineMaterial=new T.LineBasicMaterial({color:"#72a3c4",transparent:true,opacity:.67})
  const strokes:T.Vector3[]=[]
  for(let i=0;i<vertices;i++){
    const a=outline(i), dx=Math.cos(a), dz=Math.sin(a)
    strokes.push(new T.Vector3(dx*4.68*.622,.167,dz*2.68*.622),new T.Vector3(dx*4.68*.886,.163,dz*2.68*.886))
    const b=a+.12
    strokes.push(new T.Vector3(Math.cos(b)*4.68*.76,.168,Math.sin(b)*2.68*.76),new T.Vector3(Math.cos(b)*4.68*.82,.168,Math.sin(b)*2.68*.82))
  }
  platform.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(strokes),lineMaterial))
  const nodeGeometry=new T.BoxGeometry(.37,.09,.20)
  const braceGeometry=new T.BoxGeometry(.32,.38,.42)
  for(let i=0;i<vertices;i++){
    const a=outline(i)+Math.PI/vertices
    const lamp=new T.Mesh(nodeGeometry,i%3===0?highlight:trim)
    lamp.position.set(Math.cos(a)*4.54,-.25,Math.sin(a)*2.60)
    lamp.rotation.y=-a-Math.PI/2
    platform.add(lamp)
    if(i%2)continue
    const brace=new T.Mesh(braceGeometry,steel)
    brace.position.set(Math.cos(a)*4.02,-.65,Math.sin(a)*2.26)
    brace.rotation.set(0,-a,-.16)
    rotor.add(brace)
  }

  const haze=skyCanvasTexture()
  if(haze){
    // Soft near clouds have independent positions; they cross at different
    // speeds behind/below the platform when the viewer changes angle.
    for(let i=0;i<14;i++){
      const a=2.399963*i
      const dist=2.35+.32*(i%5)
      const cloud=new T.Sprite(new T.SpriteMaterial({
        map:haze,transparent:true,opacity:.09 + .04*(i%4),depthWrite:false,toneMapped:false,
        color:i%3===1?"#9ed4ef":"#c6e7ff",
      }))
      cloud.position.set(Math.cos(a)*dist*1.73,-1.90-.34*(i%5),Math.sin(a)*dist)
      cloud.scale.set(3.36+.77*(i%4),1.16+.33*(i%3),1)
      scene.add(cloud)
    }
  }

  const distantMaterial = new T.ShaderMaterial({
    uniforms:{source:{value:null as T.Texture|null}, aspect:{value:1}, drift:{value:0}, rise:{value:0}},
    depthWrite:false,depthTest:false,toneMapped:false,
    vertexShader:`
      varying vec2 p;
      void main(){p=uv; gl_Position=vec4(position.xy, .99, 1.);}
    `,
    fragmentShader:`
      varying vec2 p;
      uniform sampler2D source;
      uniform float aspect;
      uniform float drift;
      uniform float rise;
      void main(){
        float x=clamp(.5+(p.x-.5)*clamp(aspect*.54,.24,.92)+drift,.025,.975);
        // Exclude the arena's baked flat cloud floor. Keep original towers
        // and separate lower clouds, blended behind the new platform.
        vec3 upper=texture2D(source,vec2(x,clamp(mix(.39,.97,p.y)+rise,.38,.998))).rgb;
        vec3 lower=texture2D(source,vec2(x,clamp(mix(.015,.16,p.y*2.)+rise,.003,.19))).rgb;
        vec3 air=mix(lower,upper,smoothstep(.27,.55,p.y));
        vec3 blue=vec3(.42,.62,.77);
        air=mix(air,blue,.15 + .11*(1.-smoothstep(.12,.68,p.y)));
        gl_FragColor=vec4(air,1.);
        #include <colorspace_fragment>
      }
    `,
  })
  const distant=new T.Mesh(new T.PlaneGeometry(2,2),distantMaterial)
  distant.frustumCulled=false
  distant.visible=false
  distant.renderOrder=-10
  scene.add(distant)
  let active=true, lost=false, battle=false
  let orbit={...home}
  let width=1,height=1,battleWidth=0,battleHeight=0
  function render(){
    if(!active||lost||battle)return
    const aspect=width/height
    // Keep the whole solid platform available even on 9:16. Perspective
    // flattens a little on narrow phones instead of clipping its edges.
    const distance=Math.max(15.1,15.1/(Math.min(1,aspect)*.82+.18))
    const yaw=orbit.yaw,pitch=orbit.pitch
    rotor.rotation.y=yaw*.27
    camera.position.set(Math.sin(yaw)*Math.cos(pitch)*distance,Math.sin(pitch)*distance-.55,Math.cos(yaw)*Math.cos(pitch)*distance)
    camera.lookAt(0,-.64,0)
    distantMaterial.uniforms.aspect.value=aspect
    distantMaterial.uniforms.drift.value=yaw*.095
    distantMaterial.uniforms.rise.value=(pitch-home.pitch)*.06
    canvas.dataset.yaw=yaw.toFixed(3)
    canvas.dataset.pitch=pitch.toFixed(3)
    renderer.render(scene,camera)
  }
  let deckPhoto:T.Texture|null=null
  const photo=new T.TextureLoader().load("/tunkay/aria-cloud.webp", loaded=>{
    if(!active){loaded.dispose();return}
    loaded.colorSpace=T.SRGBColorSpace
    distantMaterial.uniforms.source.value=loaded
    // Use a clean original patch of cloud as a surface finish, not as a screen
    // overlay. It follows the shape, depth and lighting of the glass deck.
    deckPhoto=loaded.clone()
    deckPhoto.offset.set(.36,.315)
    deckPhoto.repeat.set(.29,.037)
    deckPhoto.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
    deckPhoto.needsUpdate=true
    surface.map=deckPhoto
    surface.needsUpdate=true
    distant.visible=true
    canvas.dataset.art="original"
    render()
  },undefined,()=>{ /* A clean blue fallback stays behind the platform. */ })
  const resize=()=>{
    width=Math.max(1,target.clientWidth);height=Math.max(1,target.clientHeight)
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    if(!battle){renderer.setSize(width,height,false);render()}
  }
  const observe=new ResizeObserver(resize)
  observe.observe(target)
  const onLost=(event:Event)=>{event.preventDefault();lost=true}
  const onRestored=()=>{lost=false;battleWidth=0;battleHeight=0;resize()}
  canvas.addEventListener("webglcontextlost",onLost)
  canvas.addEventListener("webglcontextrestored",onRestored)
  resize()
  function leaveBattle(){
    if(!battle)return
    battle=false
    renderer.setPixelRatio(scenicDpr)
    resize()
  }
  return {
    change(view:Orbit){
      orbit={yaw:Number.isFinite(view.yaw)?clamp(view.yaw,-.76,.76):home.yaw,
        pitch:Number.isFinite(view.pitch)?clamp(view.pitch,.13,.56):home.pitch}
      leaveBattle()
      render()
    },
    reset(){orbit={...home};leaveBattle();render()},
    drawBattle(frame:BattleFrame,pass:"back"|"front"="back"):HTMLCanvasElement|null{
      if(pass==="front"||!active||lost||canvas.dataset.art!=="original"||!Number.isFinite(frame.scale)||frame.scale<=0
        || !Number.isFinite(frame.width)||!Number.isFinite(frame.height)
        || !Number.isFinite(frame.center)||!Number.isFinite(frame.floor))return null
      const w=Math.max(1,Math.round(frame.width)), h=Math.max(1,Math.round(frame.height))
      if(!battle){battle=true;battleWidth=0;battleHeight=0;renderer.setPixelRatio(1)}
      if(w!==battleWidth||h!==battleHeight){
        renderer.setSize(w,h,false)
        battleWidth=w;battleHeight=h
      }
      rotor.rotation.y=!frame.reducedMotion&&Number.isFinite(frame.time)?(frame.time*.065)%(Math.PI*2):0
      const gain=BATTLE_UNITS*frame.scale
      const pitch=.16
      const centerX=(frame.center-600)/BATTLE_UNITS
      const centerY=DECK_Y+(frame.floor-h/2)/(gain*Math.cos(pitch))
      battleCamera.left=-w/(2*gain)
      battleCamera.right=w/(2*gain)
      battleCamera.top=h/(2*gain)
      battleCamera.bottom=-h/(2*gain)
      battleCamera.updateProjectionMatrix()
      battleCamera.position.set(centerX,centerY+Math.sin(pitch)*24,Math.cos(pitch)*24)
      battleCamera.lookAt(centerX,centerY,0)
      distantMaterial.uniforms.aspect.value=w/h
      distantMaterial.uniforms.drift.value=clamp(centerX*.014,-.08,.08)
      distantMaterial.uniforms.rise.value=0
      canvas.dataset.yaw="0"
      canvas.dataset.pitch=String(pitch)
      renderer.render(scene,battleCamera)
      return canvas
    },
    dispose(){
      if(!active)return
      active=false
      observe.disconnect()
      canvas.removeEventListener("webglcontextlost",onLost)
      canvas.removeEventListener("webglcontextrestored",onRestored)
      const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>()
      scene.traverse(node=>{
        if(node instanceof T.Sprite)return // Three owns the shared Sprite geometry.
        if("geometry" in node && node.geometry instanceof T.BufferGeometry)geometries.add(node.geometry)
        if("material" in node){
          const m=node.material
          if(m instanceof T.Material)materials.add(m)
        }
      })
      geometries.forEach(g=>g.dispose())
      materials.forEach(m=>m.dispose())
      haze?.dispose();deckPhoto?.dispose();photo.dispose();renderer.dispose()
      canvas.remove()
    }
  }
}

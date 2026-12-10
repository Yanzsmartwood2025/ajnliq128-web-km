import * as T from "three"
import { skyCleanBackdrop } from "../../../../public/tunkay/sky-digital.mjs"
import { SKY_DEPTH_PAN, createSkyWeather, SKY_BATTLE_PITCH, skyFloorPhoto } from "./sky-weather"

type Orbit = { yaw:number, pitch:number }
type BattleFrame = { width:number, height:number, scale:number, center:number, floor:number, time:number, reducedMotion?:boolean, atmosphere?:boolean }
const BATTLE_UNITS = 135 // 554 playable world units fit within the deck's 4.68-unit half-span.
const DECK_Y = .16
const home:Orbit = { yaw:.07, pitch:.27 }
const vertices = 72
const outline = (i:number) => Math.PI * 2 * (i + .5) / vertices
const clamp = T.MathUtils.clamp

function platformShell(rings:Array<[number,number]>) {
  const points:number[] = [], uv:number[] = [], indices:number[] = [], tint:number[] = []
  for(const [band,[radius,y]] of rings.entries()) {
    for(let i=0;i<vertices;i++) {
      const angle=outline(i)
      const outlineAmount = T.MathUtils.smoothstep(radius,.66,1.03)
      const corner=1+outlineAmount*(Math.sin(angle*7+.2)*.046+Math.cos(angle*11)*.027+Math.sin(angle*19)*.015)
      const x=Math.cos(angle)*radius*corner, z=Math.sin(angle)*radius*corner
      const roll=Math.max(0,.16-y)
      const edge=outlineAmount*(Math.sin(angle*10+radius*3)*.133+Math.cos(angle*17-radius*2)*.075)
      const thickness=Math.min(1,roll*3.5)
      points.push(x*4.68,y+edge*thickness,z*2.68)
      if(band<6)uv.push(x*.455+.5,z*.49+.5)
      else uv.push(x*.455+.5,.93-Math.min(.86,roll*.65)+z*.071)
      const backRim = T.MathUtils.smoothstep(radius,.52,.965)*T.MathUtils.smoothstep(-z,.08,.64)
      const fade=(1-T.MathUtils.smoothstep(roll+edge*.52,.09,1.16))*(1-backRim)
      tint.push(1,1,1,fade)
    }
  }
  for(let row=1;row<rings.length;row++)for(let i=0;i<vertices;i++){
    const a=(row-1)*vertices+i, b=(row-1)*vertices+(i+1)%vertices
    const c=a+vertices, d=b+vertices
    indices.push(a,b,c,b,d,c)
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute("position",new T.Float32BufferAttribute(points,3))
  mesh.setAttribute("uv",new T.Float32BufferAttribute(uv,2))
  mesh.setAttribute("color",new T.Float32BufferAttribute(tint,4))
  mesh.setIndex(indices)
  const slice=vertices*6*5
  mesh.addGroup(0,slice,0)
  mesh.addGroup(slice,indices.length-slice,1)
  mesh.computeVertexNormals()
  return mesh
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
  camera.layers.enableAll()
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
  // Preserve the baked bright/dark detail of the authored cumulus instead of shading the deck like glass.
  const surface = new T.MeshBasicMaterial({color:"#fcffff",toneMapped:false,side:T.DoubleSide,
    vertexColors:true,transparent:true,depthWrite:false})
  const rim = new T.MeshStandardMaterial({color:"#d1e5f3",roughness:1,side:T.DoubleSide,
    emissive:"#7aabd3",emissiveIntensity:.28,vertexColors:true,transparent:true,depthWrite:false})
  const shell = new T.Mesh(platformShell([[.001,DECK_Y],[.27,DECK_Y],[.56,DECK_Y],[.76,DECK_Y],
    [.907,.145],[1,.038],[1.008,-.23],[.982,-.43],[.905,-.73],[.77,-.97],[.43,-1.18],[.001,-1.27]]),[surface,rim])
  shell.renderOrder=1
  platform.add(shell)
  // A faint residual circuit underneath the cloud, with no metallic floor in the play area.
  const underMaterial=new T.MeshBasicMaterial({color:"#aff6ff",transparent:true,opacity:.085,depthWrite:false,side:T.DoubleSide})
  const underRing=new T.Mesh(new T.TorusGeometry(2.28,.025,7,52,Math.PI*1.55),underMaterial)
  underRing.rotation.x=-Math.PI/2
  underRing.position.y=-1.33
  underRing.scale.y=.60
  rotor.add(underRing)
  const pulseGeometry=new T.BoxGeometry(.18,.047,.35)
  for(let i=0;i<9;i++){
    const a=i/9*Math.PI*2
    const pulse=new T.Mesh(pulseGeometry,underMaterial)
    pulse.position.set(Math.cos(a)*2.43,-1.29,Math.sin(a)*1.39)
    pulse.rotation.y=-a+Math.PI/2
    rotor.add(pulse)
  }
  const weather=createSkyWeather(scene)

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
        // Use the authored central skyline; the original picture's large side racks
        // are intentionally outside the crop at any landscape or portrait aspect.
        float x=clamp(.505+(p.x-.5)*clamp(aspect*.30,.24,.43)+drift*.27,.277,.745);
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
  distant.layers.set(1)
  scene.add(distant)
  let active=true, lost=false, battle=false, onscreen=true
  let motion=window.matchMedia("(prefers-reduced-motion: reduce)")
  let ambient=0, scheduled=0, lastRender=0
  let orbit={...home}
  let width=1,height=1,battleWidth=0,battleHeight=0
  function render(){
    if(!active||lost||battle)return
    const aspect=width/height
    // Keep the whole solid platform available even on 9:16. Perspective
    // flattens a little on narrow phones instead of clipping its edges.
    const distance=Math.max(15.1,15.1/(Math.min(1,aspect)*.82+.18))
    const yaw=orbit.yaw,pitch=orbit.pitch
    weather.update(ambient,motion.matches)
    canvas.dataset.skyTime=ambient.toFixed(2)
    rotor.rotation.y=yaw*.27+(motion.matches?0:ambient*.061)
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
  let rimPhoto:T.Texture|null=null
  let cleanPhoto:T.Texture|null=null
  const photo=new T.TextureLoader().load("/tunkay/aria-cloud.webp", loaded=>{
    if(!active){loaded.dispose();return}
    loaded.colorSpace=T.SRGBColorSpace
    const clean=skyCleanBackdrop(loaded.image)
    const source=clean??loaded.image
    cleanPhoto=clean?new T.CanvasTexture(clean):null
    if(cleanPhoto)cleanPhoto.colorSpace=T.SRGBColorSpace
    distantMaterial.uniforms.source.value=cleanPhoto??loaded
    deckPhoto=skyFloorPhoto(source)
    if(deckPhoto)deckPhoto.wrapT=T.MirroredRepeatWrapping
    surface.map=deckPhoto
    surface.needsUpdate=true
    rimPhoto=skyFloorPhoto(source,true)
    rim.map=rimPhoto
    rim.needsUpdate=true
    weather.useOriginal(source)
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
  const canAnimate=()=>active&&!lost&&!battle&&onscreen&&!document.hidden&&!motion.matches
  function tick(n:number){
    scheduled=0
    if(!canAnimate())return
    if(!lastRender || n-lastRender>=42){
      if(lastRender)ambient+=Math.min(n-lastRender,100)*.001
      lastRender=n
      render()
    }
    scheduled=requestAnimationFrame(tick)
  }
  function syncMotion(){
    if(canAnimate()){
      if(!scheduled){lastRender=0;scheduled=requestAnimationFrame(tick)}
    }else{
      if(scheduled)cancelAnimationFrame(scheduled)
      scheduled=0;lastRender=0
    }
  }
  const updateMedia=()=>{syncMotion();if(motion.matches)render()}
  const visible=new IntersectionObserver(([entry])=>{onscreen=entry.isIntersecting;syncMotion()})
  visible.observe(target)
  motion.addEventListener("change",updateMedia)
  document.addEventListener("visibilitychange",syncMotion)
  const onLost=(event:Event)=>{event.preventDefault();lost=true;syncMotion()}
  const onRestored=()=>{lost=false;battleWidth=0;battleHeight=0;resize();syncMotion()}
  canvas.addEventListener("webglcontextlost",onLost)
  canvas.addEventListener("webglcontextrestored",onRestored)
  resize()
  syncMotion()
  function leaveBattle(){
    if(!battle)return
    battle=false
    renderer.setPixelRatio(scenicDpr)
    resize()
    syncMotion()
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
      if(!battle){battle=true;battleWidth=0;battleHeight=0;renderer.setPixelRatio(1);syncMotion()}
      if(w!==battleWidth||h!==battleHeight){
        renderer.setSize(w,h,false)
        battleWidth=w;battleHeight=h
      }
      const still=Boolean(frame.reducedMotion)||motion.matches||frame.atmosphere===false
      const time=Number.isFinite(frame.time)?Math.max(0,frame.time):0
      rotor.rotation.y=!still?(time*.065)%(Math.PI*2):0
      canvas.dataset.skyTime=(still?0:time).toFixed(2)
      const gain=BATTLE_UNITS*frame.scale
      const pitch=SKY_BATTLE_PITCH
      const centerX=(frame.center-600)/BATTLE_UNITS
      weather.update(time,still,frame.atmosphere!==false)
      const centerY=DECK_Y+(frame.floor-h/2)/(gain*Math.cos(pitch))
      battleCamera.left=-w/(2*gain)
      battleCamera.right=w/(2*gain)
      battleCamera.top=h/(2*gain)
      battleCamera.bottom=-h/(2*gain)
      battleCamera.updateProjectionMatrix()
      distantMaterial.uniforms.aspect.value=w/h
      distantMaterial.uniforms.drift.value=clamp(centerX*.010,-.065,.065)
      distantMaterial.uniforms.rise.value=0
      canvas.dataset.yaw="0"
      canvas.dataset.pitch=String(pitch)
      canvas.dataset.skyPan=SKY_DEPTH_PAN.map(p=>(centerX*p).toFixed(3)).join("/")
      // Fixed scenery in each layer, with a slower camera farther away.
      // The final deck camera is unchanged, so the fighters keep their 2D floor anchor.
      const background=scene.background,autoClear=renderer.autoClear
      try{
        for(const [i,ratio] of [...SKY_DEPTH_PAN,1].entries()){
          if(i){scene.background=null;renderer.autoClear=false;renderer.clearDepth()}
          const x=centerX*ratio
          battleCamera.layers.set(i===3?0:i+1)
          battleCamera.position.set(x,centerY+Math.sin(pitch)*24,Math.cos(pitch)*24)
          battleCamera.lookAt(x,centerY,0)
          renderer.render(scene,battleCamera)
        }
      }finally{scene.background=background;renderer.autoClear=autoClear}
      return canvas
    },
    dispose(){
      if(!active)return
      active=false
      syncMotion()
      observe.disconnect()
      visible.disconnect()
      motion.removeEventListener("change",updateMedia)
      document.removeEventListener("visibilitychange",syncMotion)
      canvas.removeEventListener("webglcontextlost",onLost)
      canvas.removeEventListener("webglcontextrestored",onRestored)
      const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>()
      scene.traverse(node=>{
        if(!(node instanceof T.Sprite)&&"geometry" in node && node.geometry instanceof T.BufferGeometry)geometries.add(node.geometry)
        if("material" in node){
          const m=node.material
          if(m instanceof T.Material)materials.add(m)
          else if(Array.isArray(m))m.forEach(x=>{if(x instanceof T.Material)materials.add(x)})
        }
      })
      geometries.forEach(g=>g.dispose())
      materials.forEach(m=>m.dispose())
      weather.releaseTextures();deckPhoto?.dispose();rimPhoto?.dispose();cleanPhoto?.dispose();photo.dispose();renderer.dispose()
      canvas.remove()
    }
  }
}

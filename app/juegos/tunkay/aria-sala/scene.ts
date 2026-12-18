import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'

export type Action = 'caminar'|'saltar'|'mirar-izquierda'|'mirar-derecha'|'asentir'|'parpadear'|'quieta'
export type SceneController = {act:(a:Action)=>boolean,face:(open:number,round:number)=>void,dispose:()=>void}

const ROOM_X=1.55, ROOM_Z=1.1, GRAVITY=9.8, JUMP=3.1
const CROUCH=.13
const MODEL='/aria-sala/aria-plateada.glb'

export function createRoom(canvas:HTMLCanvasElement, onState:(s:'ready'|'error')=>void):SceneController{
  const scene=new T.Scene()
  scene.background=new T.Color(0x142433)
  scene.fog=new T.Fog(0x142433,7,15)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.07
  const camera=new T.PerspectiveCamera(38,1,.05,20)
  camera.position.set(.25,1.38,3.8)
  camera.lookAt(0,1.05,0)
  let followX=0
  const hemi=new T.HemisphereLight(0xe7efff,0x564443,2.5)
  const key=new T.DirectionalLight(0xffead5,2.9)
  key.position.set(2,3,4)
  const rim=new T.DirectionalLight(0x80adde,2.1)
  rim.position.set(-2,1,-3)
  scene.add(hemi,key,rim)
  function surface(g:T.BufferGeometry, color:number, x:number,y:number,z:number){
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.91}))
    mesh.position.set(x,y,z)
    scene.add(mesh)
    return mesh
  }
  surface(new T.BoxGeometry(4,.05,3.3),0x374858,0,-.026,0)
  surface(new T.BoxGeometry(4,2.65,.12),0x253947,0,1.325,-1.65)
  surface(new T.BoxGeometry(.08,2.65,3.3),0x203543,-2,1.325,0)
  const back=surface(new T.PlaneGeometry(1.5,1.4),0x304854,0,1.42,-1.58)
  back.material.emissive=new T.Color(0x264154);back.material.emissiveIntensity=.52
  for(let i=0;i<4;i++)surface(new T.BoxGeometry(.022,2.44,.025),0x65808e,-1.6+i*1.05,1.28,-1.55)
  const shadow=new T.Mesh(new T.CircleGeometry(.36,32),new T.MeshBasicMaterial({color:0x131e27,transparent:true,opacity:.54,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  shadow.position.y=.002
  scene.add(shadow)
  const transport=new T.Group(), pivot=new T.Group()
  transport.add(pivot);scene.add(transport)
  let disposed=false, model:T.Object3D|null=null,time=0,last=0,raf=0
  let vy=0,jumpDelay=0,land=0,x=0, direction=1, walking=0, actionClock=0, act:Action='quieta'
  let jaw=0, lips=0, rootLift=0, mixer:T.AnimationMixer|null=null, walkClip:T.AnimationAction|null=null
  const bones=new Map<string,T.Bone>()
  const morphs:T.Mesh[]=[]
  const baseline=new Map<T.Bone,T.Euler>()
  const decoder=new DRACOLoader().setDecoderPath('/aria-sala/draco/')
  const loader=new GLTFLoader().setDRACOLoader(decoder)
  loader.load(MODEL,(file)=>{
    if(disposed){release(file.scene);return}
    model=file.scene
    const box=new T.Box3().setFromObject(model)
    const center=box.getCenter(new T.Vector3())
    model.position.sub(new T.Vector3(center.x,box.min.y,center.z))
    pivot.add(model)
    model.traverse(o=>{
      const m=o as T.Mesh
      if(m.isMesh&&m.morphTargetDictionary&&m.morphTargetInfluences)morphs.push(m)
      const b=o as T.Bone
      if(b.isBone){bones.set(b.name.toLowerCase().replace(/[^a-z0-9]/g,''),b);baseline.set(b,b.rotation.clone())}
    })
    const walk=file.animations.find(a=>/walk|camina/i.test(a.name))||file.animations[0]
    if(walk){
      const inPlace=walk.clone()
      inPlace.tracks=inPlace.tracks.filter(track=>!/(?:root|hips|armature)\.position$/i.test(track.name))
      mixer=new T.AnimationMixer(model);walkClip=mixer.clipAction(inPlace)
    }
    onState('ready')
  },undefined,()=>{if(!disposed)onState('error')})
  function release(object:T.Object3D){
    const mats=new Set<T.Material>(),geo=new Set<T.BufferGeometry>(),maps=new Set<T.Texture>()
    object.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;geo.add(m.geometry);for(const mat of Array.isArray(m.material)?m.material:[m.material])mats.add(mat)})
    mats.forEach(m=>{for(const t of Object.values(m))if(t?.isTexture)maps.add(t);m.dispose()})
    maps.forEach(t=>t.dispose())
    geo.forEach(g=>g.dispose())
  }
  const resize=()=>{
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.position.z=camera.aspect<1.07?4.18:3.7
    camera.updateProjectionMatrix()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas);resize()
  function applyMorph(name:string,value:number){
    for(const mesh of morphs){
      const index=mesh.morphTargetDictionary?.[name]
      if(index!==undefined&&mesh.morphTargetInfluences)mesh.morphTargetInfluences[index]=value
    }
  }
  function bone(keys:RegExp){
    for(const [name,b] of bones)if(keys.test(name))return b
  }
  const limit=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
  function loop(now:number){
    if(disposed)return
    const dt=last?Math.min(.04,(now-last)/1000):0
    last=now;time+=dt;actionClock+=dt
    if(walking>0){
      walking=Math.max(0,walking-dt)
      x=limit(x+direction*.76*dt,-ROOM_X,ROOM_X)
      if(Math.abs(x)>=ROOM_X)walking=0
    }
    transport.position.x=x
    transport.position.z=limit(transport.position.z,-ROOM_Z,ROOM_Z)
    if(jumpDelay>0){
      jumpDelay=Math.max(0,jumpDelay-dt)
      if(jumpDelay===0)vy=JUMP
    }
    land=Math.max(0,land-dt)
    const airborne=vy!==0||transport.position.y>0
    if(airborne){
      vy-=GRAVITY*dt
      transport.position.y+=vy*dt
      if(transport.position.y<=0){vy=0;transport.position.y=0;land=.17}
    }
    shadow.position.x=x
    shadow.scale.setScalar(1+.21*transport.position.y)
    shadow.material.opacity=.54/(1+transport.position.y)
    if(model){
      const turn=walking>0?.52*direction:act==='mirar-izquierda'?-.23:act==='mirar-derecha'?.23:0
      pivot.rotation.y=T.MathUtils.damp(pivot.rotation.y,turn,7,dt)
      const nod=act==='asentir'?Math.sin(Math.PI*2*Math.min(1,actionClock/.85))*.085:0
      const head=bone(/(?:head|cabeza)$/)
      if(head&&baseline.has(head))head.rotation.x=baseline.get(head)!.x+nod
      else pivot.rotation.x=T.MathUtils.damp(pivot.rotation.x,nod*.63,12,dt)
      const stride=walking>0?Math.sin(time*15):0
      rootLift=T.MathUtils.damp(rootLift,walking>0?Math.abs(stride)*.024:0,15,dt)
      const bend=jumpDelay>0?(1-jumpDelay/CROUCH)*.42:airborne?.22+Math.sin(Math.PI*limit(transport.position.y/.5,0,1))*.20:land>0?Math.sin(Math.PI*land/.17)*.37:0
      pivot.position.y=rootLift-(airborne?0:bend*.17)
      if(walkClip&&mixer&&walking>0){
        if(walking>0&&!walkClip.isRunning())walkClip.reset().fadeIn(.12).play()

        mixer.update(dt)
      }else{
        if(walkClip?.isRunning())walkClip.stop()
        for(const [pattern,amount] of [[/(?:left|right)upleg$/,bend*-.74],[/(?:left|right)leg$/,bend*1.55],[/(?:left|right)foot$/,bend*-.63],[/(?:left|right)arm$/,bend*.34]] as const){
          for(const [name,b] of bones)if(pattern.test(name)&&baseline.has(b))
            b.rotation.x=T.MathUtils.damp(b.rotation.x,baseline.get(b)!.x+amount,23,dt)
        }
        for(const [regex,factor] of [[/(?:upleg|thigh|muslo)l(?:eft)?$|(?:left)(?:upleg|thigh)$/,.33],[/(?:upleg|thigh|muslo)r(?:ight)?$|(?:right)(?:upleg|thigh)$/,-.33],[/(?:upperarm|arm|brazo)l(?:eft)?$|leftarm$/,-.21],[/(?:upperarm|arm|brazo)r(?:ight)?$|rightarm$/,.21]] as const){
          const b=bone(regex)
          if(walking>0&&b&&baseline.has(b))b.rotation.x=T.MathUtils.damp(b.rotation.x,baseline.get(b)!.x+factor*stride,12,dt)
        }
      }
      const regular=1-Math.abs(((time+1.2)%4.6)-4.47)/.085
      const manual=act==='parpadear'?1-Math.abs(actionClock-.16)/.14:0
      const blink=limit(Math.max(regular,manual),0,1)
      for(const k of ['blinkLeft','blinkRight'])applyMorph(k,blink)
      applyMorph('mouthOpen',jaw)
      applyMorph('mouthRound',lips)
    }
    // A portrait crop cannot fit the same lateral travel as a wide camera.
    // Track most (not all) of her motion to keep her body within the room's framing.
    followX=T.MathUtils.damp(followX,x*(camera.aspect<.8?.83:camera.aspect<1.15?.61:.26),14,dt)
    camera.position.x=.25+followX
    camera.lookAt(followX,1.05,0)
    renderer.render(scene,camera)
    raf=requestAnimationFrame(loop)
  }
  raf=requestAnimationFrame(loop)
  return {
    act(action){
      if(!model)return false
      if(action==='saltar'){
        if(transport.position.y>0||vy!==0||jumpDelay>0)return false
        walking=0;jumpDelay=CROUCH
      }
      if(action==='caminar'){
        direction=x>.3?-1:1
        walking=1.37
      }
      if(action==='quieta')walking=0
      act=action;actionClock=0
      return true
    },
    face(o,r){jaw=limit(o,0,1);lips=limit(r,0,1)},
    dispose(){disposed=true;cancelAnimationFrame(raf);observer.disconnect();decoder.dispose();release(scene);renderer.dispose()}
  }
}

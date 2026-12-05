import * as T from "three"

export const BRIDGE_WEATHER_EVENT = "tunkay-bridge-weather"
export type BridgeWeatherKind = "lightning" | "gust"
export interface BridgeWeatherDetail { kind: BridgeWeatherKind; intensity: number }

const smooth = (x: number) => (x = Math.max(0, Math.min(1, x)), x*x*(3-2*x))
function envelope(age: number, rise: number, length: number) {
  if (age < 0 || age >= length) return 0
  return smooth(age/rise) * (1-smooth((age-rise)/(length-rise)))
}

// These low-resolution-shaped cloud banks are independent depth layers, not a
// fullscreen overlay. Lightning lights the internal cloud texture without drawing a bolt.
export function createBridgeWeather(scene: T.Scene, target: HTMLElement) {
  const vertexShader=`
    varying vec2 uv0;
    void main() { uv0 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
  `
  const noise=`
    float rnd(vec2 q) {
      vec3 p=fract(vec3(q.xyx)*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float grain(vec2 p) {
      vec2 f=fract(p); f=f*f*(3.0-2.0*f); vec2 z=floor(p);
      return mix(mix(rnd(z),rnd(z+vec2(1.,0.)),f.x),mix(rnd(z+vec2(0.,1.)),rnd(z+vec2(1.)),f.x),f.y);
    }
    float cloud(vec2 p) { return grain(p)*.55+grain(p*2.08)*.28+grain(p*4.22)*.12+grain(p*8.55)*.05; }
  `
  const profiles = [
    { depth: 61, elevation: 8.8, x: -8.4, w: 60, h: 14, speed: .067, strength: .47, tone: "#182a4c", lit: 1, order: -2.8, follow: .16 },
    { depth: 34, elevation: -.4, x: 5.6, w: 48, h: 7.3, speed: -.109, strength: .57, tone: "#667f9a", lit: .27, order: -.8, follow: .29 },
    { depth: 14, elevation: -3.6, x: -4.9, w: 42, h: 18, speed: .146, strength: .52, tone: "#283e57", lit: .07, order: .7, follow: .46 },
  ]
  const layers = profiles.map((profile,i) => {
    const material = new T.ShaderMaterial({
      transparent:true, depthWrite:false, side:T.DoubleSide, toneMapped:false,
      uniforms:{
        amount:{value:0}, drift:{value:0}, gust:{value:0}, strength:{value:profile.strength}, lit:{value:profile.lit},
        colorTint:{value:new T.Color(profile.tone)}, focal:{value:.39}, seed:{value:i*21.77},
        centerBand:{value:i===0?.49:i===1?.53:.38}, thickness:{value:i===0?.42:i===1?.40:.36},
      },
      vertexShader,
      fragmentShader:`
        varying vec2 uv0;
        uniform float amount, drift, gust, strength, lit, focal, seed, centerBand, thickness;
        uniform vec3 colorTint;
        ${noise}
        void main() {
          vec2 p=uv0;
          vec2 field=vec2(p.x*9.2-drift,p.y*3.9+seed);
          float n=cloud(field);
          float edges=smoothstep(0.0,.17,p.x)*(1.0-smoothstep(.82,1.0,p.x));
          float feather=1.0-smoothstep(.05,thickness,abs(p.y-centerBand+(n-.5)*.32));
          float fog=smoothstep(.31,.81,n)*feather*edges;
          float glow=exp(-dot((p-vec2(focal,.50))*vec2(6.4,3.6),(p-vec2(focal,.50))*vec2(6.4,3.6)));
          float flash=amount*glow*lit*(.16 + .83*smoothstep(.27,.74,n+.11)) * edges * feather;
          vec3 silver=vec3(.52,.71,1.);
          vec3 tint=mix(colorTint,silver,clamp(flash*1.7,0.,.9));
          gl_FragColor=vec4(tint,min(.82,fog*strength*(1.+.47*gust)+flash*.76));
          #include <colorspace_fragment>
        }
      `,
    })
    const mesh=new T.Mesh(new T.PlaneGeometry(profile.w,profile.h),material)
    mesh.position.set(profile.x,profile.elevation,-profile.depth)
    mesh.renderOrder=profile.order
    scene.add(mesh)
    return {mesh,material,profile}
  })
  const lastStart = { lightning:-Infinity, gust:-Infinity }
  const nextStart = { lightning:4.7, gust:2.2 }
  let flashes=0, winds=0, lastTime=0
  const gustIntervals=[9.4,12.9,10.8,14.7]
  const skyIntervals=[18.1,24.3,20.5,27.0]
  function emit(kind: BridgeWeatherKind, intensity: number) {
    target.dispatchEvent(new CustomEvent<BridgeWeatherDetail>(BRIDGE_WEATHER_EVENT,{bubbles:true,detail:{kind,intensity}}))
  }

  return {
    alignBattle(camera: T.OrthographicCamera, worldX: number) {
      const visibleWidth=camera.right-camera.left, visibleHeight=camera.top-camera.bottom
      const forward=new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion)
      const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion)
      for(const [i,{mesh,profile}] of layers.entries()){
        const w=Math.max(visibleWidth*1.53,i===0?visibleHeight*1.78:visibleHeight*1.36)
        const h=visibleHeight * [ .67,.45,.60 ][i]
        mesh.scale.set(w/profile.w,h/profile.h,1)
        mesh.quaternion.copy(camera.quaternion)
        mesh.position.copy(camera.position).addScaledVector(forward,[96,58,43][i])
          .addScaledVector(up,visibleHeight*[.29,-.065,-.395][i])
        mesh.position.x-=worldX*profile.follow
      }
    },
    update(time: number) {
      if(time+1<lastTime){
        nextStart.lightning=4.7;nextStart.gust=2.2
        lastStart.lightning=lastStart.gust=-Infinity
      }
      lastTime=time
      if (time >= nextStart.lightning) {
        lastStart.lightning=time
        nextStart.lightning=time+skyIntervals[flashes%skyIntervals.length]
        for(const {material} of layers) material.uniforms.focal.value=[.37,.61,.45,.55][flashes%4]
        flashes++
        emit("lightning",.49)
      }
      if (time >= nextStart.gust) {
        lastStart.gust=time
        nextStart.gust=time+gustIntervals[winds++%gustIntervals.length]
        emit("gust",.42)
      }
      const flash=envelope(time-lastStart.lightning,.19,1.12)
      const gust=envelope(time-lastStart.gust,.56,3.1)
      for(const {material,profile} of layers){
        material.uniforms.amount.value=flash
        material.uniforms.gust.value=gust
        material.uniforms.drift.value=time*profile.speed+gust*.115
      }
      target.dataset.bridgeLightning=flash>.16?"lit":"calm"
    },
    clear() {
      lastStart.lightning=lastStart.gust=-Infinity
      for(const {material} of layers) {
        material.uniforms.amount.value=0
        material.uniforms.gust.value=0
        material.uniforms.drift.value=0
      }
      target.dataset.bridgeLightning="calm"
    },
    dispose() {
      for(const {mesh,material} of layers){
        mesh.removeFromParent()
        mesh.geometry.dispose()
        material.dispose()
      }
    },
  }
}

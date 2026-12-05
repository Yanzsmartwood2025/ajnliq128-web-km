import * as T from "three"

export const BRIDGE_WEATHER_EVENT = "tunkay-bridge-weather"
export type BridgeWeatherKind = "lightning" | "gust"
export interface BridgeWeatherDetail { kind: BridgeWeatherKind; intensity: number }

const envelopes = {
  lightning: { rise: .24, length: 1.35, peak: .34 },
  gust: { rise: .56, length: 3.1, peak: .23 },
}
const smooth = (x: number) => (x = Math.max(0, Math.min(1,x)), x*x*(3-2*x))

function envelope(age: number, rise: number, length: number) {
  if (age < 0 || age >= length) return 0
  return smooth(age/rise) * (1-smooth((age-rise)/(length-rise)))
}

export function createBridgeWeather(scene: T.Scene, target: HTMLElement) {
  // Keep lightning local to the distant sky. Never change camera exposure or scene lighting.
  const paths = [
    [[-.9,3.9],[-.76,3.37],[-.39,3.1],[-.56,2.59],[-.20,2.3],[-.35,1.76],[.07,1.37],[.17,.91],[.59,.56]],
    [[-.56,2.59],[-1.13,2.26],[-1.25,1.88],[-1.75,1.56]],
    [[-.35,1.76],[.25,1.61],[.54,1.12],[.93,.94]],
  ]
  const points: number[] = []
  for (const path of paths) for (let i=1;i<path.length;i++) {
    const a=path[i-1], b=path[i]
    points.push(a[0],a[1],0,b[0],b[1],0)
  }
  const glowGeometry = new T.BufferGeometry()
  glowGeometry.setAttribute("position",new T.Float32BufferAttribute(points,3))
  const lightningMaterial = new T.LineBasicMaterial({color:"#b1cbf6",transparent:true,opacity:0,depthWrite:false,toneMapped:false})
  const bolt = new T.LineSegments(glowGeometry,lightningMaterial)
  bolt.position.set(-10.0,8.9,-34)
  bolt.renderOrder = 1
  bolt.visible = false
  scene.add(bolt)

  // One bounded distant sheet, not an overlay. The bridge and cliffs occlude it.
  const gustMaterial = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide,
    uniforms:{ amount:{value:0}, drift:{value:0} },
    vertexShader:`
      varying vec2 uv0;
      void main() { uv0 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader:`
      varying vec2 uv0;
      uniform float amount;
      uniform float drift;
      float rnd(vec2 q) { return fract(sin(dot(q,vec2(31.47,91.73)))*3458.347); }
      float haze(vec2 p) {
        vec2 f=fract(p); f=f*f*(3.0-2.0*f); vec2 z=floor(p);
        return mix(mix(rnd(z),rnd(z+vec2(1.,0.)),f.x),mix(rnd(z+vec2(0.,1.)),rnd(z+vec2(1.)),f.x),f.y);
      }
      void main() {
        vec2 p=uv0;
        float mask=smoothstep(0.0,.15,p.x)*(1.0-smoothstep(.83,1.0,p.x))*
          smoothstep(.0,.22,p.y)*(1.0-smoothstep(.63,1.0,p.y));
        float mist=pow(haze(vec2(p.x*7.1-drift*.54,p.y*5.6+drift*.13)),1.6);
        vec2 q=vec2((p.x+p.y*.29-drift*.056)*75.,p.y*16.+drift*4.8);
        float grain=rnd(floor(q)); vec2 f=fract(q);
        float drop=(1.0-smoothstep(.035,.083,abs(f.x-.5)))*
          smoothstep(.05,.29,f.y)*(1.0-smoothstep(.62,.90,f.y))*step(.91,grain);
        gl_FragColor=vec4(.55,.67,.79,min(.12,mask*amount*(mist*.37+drop*.48)));
      }
    `,
  })
  const gust = new T.Mesh(new T.PlaneGeometry(36,12.5),gustMaterial)
  gust.position.set(-.75,1.25,-15)
  gust.renderOrder = 1
  gust.visible = false
  scene.add(gust)

  const lastStart = { lightning:-Infinity, gust:-Infinity }
  const nextStart = { lightning:7.8, gust:2.2 }
  let flashes = 0
  let winds = 0
  const gustIntervals = [9.4,12.9,10.8,14.7]
  const skyIntervals = [18.1,24.3,20.5,27.0]
  function emit(kind: BridgeWeatherKind, intensity: number) {
    target.dispatchEvent(new CustomEvent<BridgeWeatherDetail>(BRIDGE_WEATHER_EVENT,{bubbles:true,detail:{kind,intensity}}))
  }

  return {
    update(time: number) {
      if (time >= nextStart.lightning) {
        lastStart.lightning = time
        nextStart.lightning = time + skyIntervals[flashes % skyIntervals.length]
        bolt.position.x = [-10,-7,-12,-8][flashes % skyIntervals.length]
        flashes++
        emit("lightning",.49)
      }
      if (time >= nextStart.gust) {
        lastStart.gust = time
        nextStart.gust = time + gustIntervals[winds % gustIntervals.length]
        winds++
        emit("gust",.42)
      }
      const l=envelopes.lightning, w=envelopes.gust
      lightningMaterial.opacity = l.peak * envelope(time-lastStart.lightning,l.rise,l.length)
      bolt.visible = lightningMaterial.opacity > .005
      gustMaterial.uniforms.amount.value = w.peak * envelope(time-lastStart.gust,w.rise,w.length)
      gustMaterial.uniforms.drift.value = time
      gust.visible = gustMaterial.uniforms.amount.value > .005
    },
    clear() {
      bolt.visible = false
      gust.visible = false
      lastStart.lightning = lastStart.gust = -Infinity
    },
    dispose() {
      bolt.removeFromParent()
      gust.removeFromParent()
      glowGeometry.dispose()
      lightningMaterial.dispose()
      gust.geometry.dispose()
      gustMaterial.dispose()
    },
  }
}

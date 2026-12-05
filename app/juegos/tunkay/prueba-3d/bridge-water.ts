import * as T from "three"

const vertexShader = `
  varying vec2 st;
  void main() {
    st = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const fragmentPrefix = `
  varying vec2 st;
  uniform float tick;
  uniform float seed;
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 234.68));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
`
// Map the water's longitudinal UV from the rock mouth (0) to the mist (1),
// independent of camera angle. A shallow feeder bends directly into the drop.
type Strand = {offset: number, breadth: number, depth: number, phase: number, baseFlow?: boolean}
const streams: Strand[] = [
  // A softly transparent central body joins the smaller whitewater fibers.
  {offset:0, breadth:.68, depth:-.14, phase:.2, baseFlow:true},
  {offset:-.35, breadth:.39, depth:-.07, phase:1.2},
  {offset:-.08, breadth:.48, depth:.19, phase:2.5},
  {offset:.21, breadth:.33, depth:-.03, phase:3.9},
  {offset:.39, breadth:.19, depth:.06, phase:5.3},
]

function streamGeometry(width: number, height: number, strand: Strand) {
  const strips = 56, cross = 5
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  for (let row = 0; row <= strips; row++) {
    const v = row / strips
    // A short, nearly horizontal sheet is hidden up in the notch; it slides
    // onto the projecting lip with no detached top edge.
    const feeder = v < .045
    const t = feeder ? 0 : (v - .045) / .955
    const uLip = Math.min(1, v / .045)
    const bent = 1 - Math.exp(-t * 14)
    const fan = T.MathUtils.smoothstep(t, .55, 1)
    const tracking = Math.sin(t * 11 + strand.phase) * (.027 + .047 * t)
    const lane = strand.offset * (.40 + .61 * bent + .40 * fan) + tracking * bent
    const half = width * strand.breadth * (.25 + .25 * bent + .20 * fan)
    const y = feeder ? .13 * (1 - uLip * uLip) : -height * Math.pow(t, 1.16)
    const depth = feeder ? -.78 * (1 - uLip) : .74 * bent + .36 * t
    for (let col = 0; col <= cross; col++) {
      const u = col / cross, s = 2 * u - 1
      const curl = (1 - s * s) * (.036 + .083 * bent)
      const face = Math.sin(t * 15 + strand.phase + s * .7) * .10 * bent
      positions.push(lane * width + s * half, y, depth + strand.depth + curl + face)
      uv.push(u, v)
      if (row && col) {
        const d = row * (cross + 1) + col, c = d - 1, b = d - cross - 1, a = b - 1
        indices.push(a,c,b,b,c,d)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  return geometry
}

export function createWaterfall(scene: T.Scene, x: number, y: number, z: number, width: number, height: number, seed: number) {
  const fall = new T.Group()
  fall.position.set(x,y + height / 2,z)
  scene.add(fall)
  const tick = {value:0}
  for (const [i,strand] of streams.entries()) {
    const water = new T.ShaderMaterial({
      transparent:true, depthWrite:false, side:T.DoubleSide,
      uniforms:{tick, seed:{value:seed + strand.phase}, baseFlow:{value:strand.baseFlow ? 1 : 0}},
      vertexShader,
      fragmentShader:fragmentPrefix + `
        uniform float baseFlow;
        void main() {
          float v=st.y, u=st.x;
          float jitter=(noise(vec2(v*17.0-tick*.7,seed*8.0))-.5)*.18;
          float edge=abs(u-.5+jitter);
          float body=1.0-smoothstep(.19,.49,edge);
          float ribbon=noise(vec2(u*17.0+seed,v*10.5-tick*2.1));
          float detail=noise(vec2(u*63.0-seed,v*37.0-tick*7.4));
          float thread=smoothstep(.25,.90,ribbon*.72+detail*.28);
          float breaks=noise(vec2(u*6.5+seed,v*16.0-tick*2.8));
          float foam=mix(1.0,smoothstep(.18,.73,breaks),smoothstep(.65,.96,v));
          float mouth=smoothstep(.0,.025,v);
          float fade=1.0-smoothstep(.74,.998,v);
          float alpha=body*mouth*fade*foam*mix(.12+.41*thread,.13+.13*ribbon,baseFlow);
          vec3 tint=mix(
            mix(vec3(.25,.39,.52),vec3(.56,.69,.79),thread),
            mix(vec3(.31,.44,.54),vec3(.40,.53,.63),ribbon),baseFlow);
          gl_FragColor=vec4(tint,alpha);
        }
      `,
    })
    const stream = new T.Mesh(streamGeometry(width,height,strand),water)
    stream.name = `bridge-water-strand-${i}`
    fall.add(stream)
  }

  const spray = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide,
    uniforms:{tick, seed:{value:seed}},
    vertexShader,
    fragmentShader:fragmentPrefix + `
      void main() {
        vec2 p=st-vec2(.5,.47);
        float clouds=noise(vec2(st.x*6.0+seed-tick*.24, st.y*5.5-tick*.43));
        float fine=noise(vec2(st.x*16.0+tick*.27,st.y*12.0-tick*.85));
        float mask=1.0-smoothstep(.11,.48,length(vec2(p.x,p.y*1.1)));
        gl_FragColor=vec4(.46,.57,.68,mask*(.031+clouds*.14+fine*.036));
      }
    `,
  })
  const mistGeometry = new T.PlaneGeometry(width * 2.65,height * .25)
  for (const [i,angle] of [-.48,.62,1.57].entries()) {
    const mist = new T.Mesh(mistGeometry,spray)
    mist.name = `bridge-water-mist-${i}`
    mist.position.set((i-1)*width*.20,-height*.88+i*.18,1.1+i*.27)
    mist.rotation.set(-.24+i*.10,angle,-.11+i*.13)
    fall.add(mist)
  }
  return {
    update(time: number) { tick.value = time },
  }
}

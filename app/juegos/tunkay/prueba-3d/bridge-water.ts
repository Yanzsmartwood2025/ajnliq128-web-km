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
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
  }
`

export function createWaterfall(scene: T.Scene, x: number, y: number, z: number, width: number, height: number, seed: number) {
  const water = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: {tick:{value:0}, seed:{value:seed}},
    vertexShader,
    fragmentShader: fragmentPrefix + `
      void main() {
        float v = st.y, u = st.x;
        float drift = (noise(vec2(v*4.5 + tick*.14, seed*10.1)) - .5) * mix(.19,.057,v);
        float edge = abs((u-.5+drift) / mix(.56,.33,v));
        float shape = 1.0-smoothstep(.53,.95,edge);
        float ribbon = noise(vec2((u+drift)*24.0+seed, v*7.0 + tick*1.8));
        float detail = noise(vec2((u+drift)*98.0-seed, v*19.0 + tick*4.8));
        float thread = (ribbon*.68 + detail*.32) * (.65 + noise(vec2(u*34.0, seed*2.0))*.55);
        float lip = smoothstep(.0,.14,v) * (1.0-smoothstep(.96,1.0,v));
        float a = shape * lip * (.07 + .47*thread) * mix(.51,1.0,v);
        vec3 col = mix(vec3(.22,.40,.57), vec3(.62,.79,.88), smoothstep(.26,.91,thread));
        gl_FragColor = vec4(col,a);
      }
    `,
  })
  const fall = new T.Mesh(new T.PlaneGeometry(width, height), water)
  fall.position.set(x,y,z)
  fall.rotation.y = -.13 + seed * .025
  scene.add(fall)

  const spray = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: {tick:{value:0}, seed:{value:seed}},
    vertexShader,
    fragmentShader: fragmentPrefix + `
      void main() {
        vec2 p = st - vec2(.5,.44);
        float mask = 1.0 - smoothstep(.09,.51,length(vec2(p.x,p.y*.92)));
        float wisps = noise(vec2(st.x*5.5 - tick*.31 + seed,st.y*4.5 - tick*.39));
        float fine = noise(vec2(st.x*13.0 + tick*.13,st.y*11.0 - tick*.23));
        gl_FragColor = vec4(.49,.63,.74,mask * (.053 + wisps*.18 + fine*.046));
      }
    `,
  })
  const mist = new T.Mesh(new T.PlaneGeometry(width * 2.8,height * .35), spray)
  mist.position.set(x,y-height*.43,z+.65)
  scene.add(mist)
  return {
    update(time: number) {
      water.uniforms.tick.value = time
      spray.uniforms.tick.value = time
    }
  }
}

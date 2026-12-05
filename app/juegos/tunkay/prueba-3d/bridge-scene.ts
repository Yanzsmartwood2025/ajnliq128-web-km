import * as T from "three"
import { cliffPhoto, deckPhoto, postPhoto, ravinePhoto, ropePhoto, sourceImage } from "./bridge-photo"
import { createWaterfall } from "./bridge-water"

interface Orbit { yaw: number; pitch: number }
const deckY = (x: number) => .72 + .0077 * x * x
const worldWidth = 13.6
const railZ = 1.39
const final = { yaw: -.10, pitch: .10 }

function woodTexture() {
  const c = document.createElement("canvas")
  c.width = 256
  c.height = 256
  const g = c.getContext("2d")
  if (!g) return null
  let rng = 901
  const rand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0
    return rng / 4294967296
  }
  g.fillStyle = "#6b5140"
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 950; i++) {
    const y = rand() * 256
    const x = rand() * 256
    const d = rand() * 120 + 4
    g.strokeStyle = rand() > .48 ? `rgba(236,195,126,${rand() * .18})` : `rgba(21,14,12,${rand() * .46})`
    g.beginPath()
    g.moveTo(x, y)
    g.bezierCurveTo(x + d / 3, y - 2 * rand(), x + d * .66, y + 2 * rand(), x + d, y)
    g.stroke()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function skyTexture() {
  const c = document.createElement("canvas")
  c.width = 128
  c.height = 128
  const g = c.getContext("2d")
  if (!g) return null
  const sky = g.createLinearGradient(0, 0, 0, 128)
  sky.addColorStop(0, "#101c35")
  sky.addColorStop(.48, "#243d62")
  sky.addColorStop(1, "#647e97")
  g.fillStyle = sky
  g.fillRect(0, 0, 128, 128)
  const haze = g.createRadialGradient(91, 20, 6, 91, 20, 62)
  haze.addColorStop(0, "#9bc2dc65")
  haze.addColorStop(.65, "#708fab36")
  haze.addColorStop(1, "#4e78a300")
  g.fillStyle = haze
  g.fillRect(0, 0, 128, 128)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function createBridge(target: HTMLElement) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.33
  const scene = new T.Scene()
  const sky = skyTexture()
  scene.background = sky ?? new T.Color("#20334c")
  scene.fog = new T.FogExp2("#4a6380", .029)
  const camera = new T.PerspectiveCamera(38, 1, .1, 150)
  scene.add(new T.HemisphereLight("#adc8ee", "#281b1b", 2.25))
  const moon = new T.DirectionalLight("#acd6fd", 2.6)
  moon.position.set(-12, 14, -7)
  scene.add(moon)
  const moonDisc = new T.Mesh(new T.SphereGeometry(1.35, 16, 12), new T.MeshBasicMaterial({
    color: "#a9c9e5", fog: false, toneMapped: false,
  }))
  moonDisc.position.set(7.5, 13.6, -49)
  scene.add(moonDisc)
  const key = new T.DirectionalLight("#ffdfb4", 1.2)
  key.position.set(5, 6, 13)
  scene.add(key)

  const tex = woodTexture()
  const wood = new T.MeshStandardMaterial({ color: "#a98c70", map: tex, roughness: .91 })
  const beam = new T.MeshStandardMaterial({ color: "#7a6050", map: tex, roughness: .95 })
  const rope = new T.MeshStandardMaterial({ color: "#ad8d59", roughness: 1 })
  const cord = new T.MeshStandardMaterial({ color: "#665237", roughness: 1 })
  const iron = new T.MeshStandardMaterial({ color: "#444653", roughness: .64, metalness: .42 })
  const unit = new T.BoxGeometry(1, 1, 1)
  const anchor = new T.Object3D()
  const local = (material: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const m = new T.Mesh(unit, material)
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    scene.add(m)
    return m
  }
  const deckGeometry = unit.clone()
  const deck = new T.InstancedMesh(deckGeometry, wood, 46)
  for (let i = 0; i < 46; i++) {
    const x = -worldWidth + 2 * worldWidth * i / 45
    anchor.position.set(x, deckY(x), .026 * Math.sin(i * 10))
    anchor.rotation.set(.024 * Math.cos(i * 2.1), .017 * Math.sin(i * 5.4), .016 * x + .009 * Math.cos(i * 8.2))
    anchor.scale.set(.57 + .024 * Math.sin(i * 2), .17 + .039 * Math.cos(i), 2.65 + .055 * Math.cos(i * 4))
    anchor.updateMatrix()
    deck.setMatrixAt(i, anchor.matrix)
    deck.setColorAt(i, new T.Color().setRGB(.57 + .28 * ((i * 17) % 11) / 10, .53 + .27 * ((i * 23) % 13) / 12, .51 + .24 * ((i * 31) % 7) / 6))
  }
  scene.add(deck)
  const tube = (points: T.Vector3[], radius: number, material: T.Material, smooth = 18) => {
    const path = new T.CatmullRomCurve3(points)
    const geo = new T.TubeGeometry(path, smooth, radius, 7, false)
    const uv = geo.getAttribute("uv")
    const repeat = Math.max(1, Math.round(path.getLength() / .68))
    for (let i = 0; i < uv.count; i++) uv.setX(i,uv.getX(i)*repeat)
    const m = new T.Mesh(geo, material)
    scene.add(m)
  }
  const endpoint = [-13.7, -7.6, 0, 7.6, 13.7]
  const hand = (x: number, side: number, level: number) => {
    const within = Math.min(3, Math.max(0, endpoint.findIndex(v => x <= v) - 1))
    const span = endpoint[within + 1] - endpoint[within]
    const t = T.MathUtils.clamp((x - endpoint[within]) / span, 0, 1)
    return new T.Vector3(x, deckY(x) + level - .21 * Math.sin(t * Math.PI), side * railZ + .06 * Math.sin(t * Math.PI) * side)
  }
  function rail(side: number, level: number) {
    for (let i = 0; i < endpoint.length - 1; i++) {
      const pts = Array.from({ length: 13 }, (_, j) => {
        const t = T.MathUtils.lerp(endpoint[i], endpoint[i + 1], j / 12)
        return hand(t, side, level)
      })
      tube(pts, level > .8 ? .055 : .046, rope, 20)
    }
  }
  for (const direction of [-1, 1]) {
    rail(direction, 1.44)
    rail(direction, .68)
    tube(Array.from({ length: 17 }, (_, i) => {
      const x = -14 + 28 * i / 16
      return new T.Vector3(x, deckY(x) - .22, direction * .98)
    }), .11, cord, 36)
    for (const x of endpoint) {
      const z = direction * railZ
      const y = deckY(x)
      const p = local(beam, x, y + .61, z, .21, 2.05, .23)
      p.rotation.x = direction * .035
      p.rotation.z = .02 * Math.sin(x)
      local(wood, x, y + 1.62, z, .26, .13, .28)
      for (const level of [.68, 1.44]) local(iron, x, y + level, z, .24, .11, .26)
    }
    for (let i = 0; i < 23; i++) {
      const x = -13.2 + i * 1.17
      if (endpoint.some(v => Math.abs(x - v) < .26)) continue
      const a = hand(x, direction, 1.44)
      const c = hand(x + .14 * Math.sin(i), direction, .68)
      const end = new T.Vector3(c.x + .03 * Math.cos(i), deckY(x) - .09, direction * 1.32)
      tube([a, a.clone().lerp(c, .5).add(new T.Vector3(.035, 0, .017)), c, end], .022, cord, 7)
      for (const p of [a, c]) {
        const knot = local(rope, p.x, p.y, p.z, .102, .095, .11)
        knot.rotation.z = .50
      }
    }
  }

  const rock = new T.IcosahedronGeometry(1, 0)
  const cliff = new T.MeshStandardMaterial({ color: "#52627b", roughness: 1, flatShading: true })
  const distant = new T.MeshStandardMaterial({ color: "#3c5672", roughness: 1, flatShading: true })
  const distantLayer = new T.Group()
  scene.add(distantLayer)
  const stone = (mat: T.Material, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const o = new T.Mesh(rock, mat)
    o.position.set(x, y, z)
    o.rotation.set(i * .23, i * 1.09, i * .84)
    o.scale.set(sx, sy, sz)
    if (mat === distant) distantLayer.add(o)
    else scene.add(o)
  }
  for (const side of [-1, 1]) {
    stone(cliff, 0, side * 16.5, -3.2, -.5, 5.2, 7.4, 3.5)
    stone(cliff, 7, side * 15.1, 1.1, 0, 2.8, 1.6, 2.5)
  }
  for (let i = 0; i < 37; i++) {
    const side = i % 2 ? -1 : 1
    stone(cliff, i, side * (14.3 + (i % 6) * 1.27), -.7 - (i % 4) * 1.51, (i % 7 - 3) * 1.03, 1.75 + i % 4 * .55, 1.8 + i % 5 * .40, 1.48 + i % 3 * .55)
  }
  for (let i = 0; i < 28; i++) {
    const x = -53 + 5.3 * (i % 20)
    const y = -4.5 + Math.sin(i * 1.84) * 2.2
    stone(distant, i, x, y, -17 - (i % 8) * 4.13, 4.5 + i % 3 * 2.2, 5 + Math.abs(Math.sin(i * 1.5)) * 10.5, 5.8)
  }
  const waterBank = new T.MeshStandardMaterial({ color: "#344657", map: null, roughness: 1, flatShading: true })
  stone(waterBank, 0, -3.6, -8.9, -22.15, 1.65, 11.9, .85)
  stone(waterBank, 0, -4.25, -8.7, -22.47, .84, 10.7, .69)

  const photoTextures: T.Texture[] = []
  const films: T.Mesh[] = []
  const backdrop = (map: T.Texture, y: number, w: number, h: number, z: number) => {
    const film = new T.Mesh(new T.PlaneGeometry(w,h), new T.MeshBasicMaterial({
      map, transparent: true, toneMapped: false, fog: false, depthWrite: false,
    }))
    film.position.set(0,y,z)
    film.renderOrder = -3
    scene.add(film)
    films.push(film)
  }
  const falls = [
    createWaterfall(scene,-3.2,-4.8,-21,2.25,12.0,1),
  ]

  renderer.domElement.setAttribute("aria-hidden", "true")
  renderer.domElement.dataset.art = "procedural"

  target.append(renderer.domElement)
  let current = { ...final }
  let width = 1
  let height = 1
  let dead = false
  let onscreen = true
  let contextLost = false
  let frame = 0
  let last = 0
  let elapsed = 0
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
  const change = (orbit: Orbit) => {
    current = orbit
    renderer.domElement.dataset.yaw = String(orbit.yaw)
    renderer.domElement.dataset.pitch = String(orbit.pitch)
    const portrait = width / height < .8
    for (const [i, film] of films.entries()) {
      film.scale.x = portrait ? .62 : Math.max(1,width/height * .45)
      film.position.x = portrait && i === 1 ? -22 : 0
    }
    const d = portrait ? 19.5 : 20.8
    const p = 3.0 + Math.sin(orbit.pitch) * d
    camera.position.set(Math.sin(orbit.yaw) * d, p, Math.cos(orbit.yaw) * d)
    camera.lookAt(.15, 1.1, 0)
    renderer.render(scene, camera)
  }
  const size = () => {
    width = Math.max(1, target.clientWidth)
    height = Math.max(1, target.clientHeight)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    change(current)
  }
  const observer = new ResizeObserver(size)
  observer.observe(target)
  size()
  sourceImage("/tunkay/arena.webp").then(async image => {
    const masked = await sourceImage("/tunkay/arena-foreground.webp").catch(() => null)
    if (dead) return
    const apply = (material: T.MeshStandardMaterial, map: T.Texture | null, color: string) => {
      if (!map) return
      map.wrapS = T.RepeatWrapping
      photoTextures.push(map)
      material.map = map
      material.color.set(color)
      material.needsUpdate = true
    }
    apply(wood,deckPhoto(image),"#ccd1d7")
    // With source-textured planks preserve its brightness, varying only slightly by board.
    for (let i=0;i<deck.count;i++) deck.setColorAt(i,new T.Color().setScalar(.77 + .20*((i*17)%11)/10))
    if (deck.instanceColor) deck.instanceColor.needsUpdate = true
    apply(beam,postPhoto(image),"#c0c7ce")
    const braid = ropePhoto(masked ?? image, Boolean(masked))
    apply(rope,braid,"#dac6a5")
    if (braid) {
      cord.map = braid
      cord.color.set("#a7987d")
      cord.needsUpdate = true
    }
    const cliffMap = cliffPhoto(image)
    apply(cliff,cliffMap,"#aebfda")
    if (cliffMap) {
      waterBank.map = cliffMap
      waterBank.color.set("#536580")
      waterBank.needsUpdate = true
    }
    const upper = ravinePhoto(image,true), lower = ravinePhoto(image,false)
    if (upper && lower) {
      photoTextures.push(upper,lower)
      backdrop(lower,-13,132,37,-42)
      backdrop(upper,2.4,134,43,-41)
      distantLayer.visible = false
      moonDisc.visible = false
      renderer.domElement.dataset.art = "original"
    } else {
      upper?.dispose()
      lower?.dispose()
    }
    change(current)
  }).catch(() => { /* Remains a real 3D scene if its optional photos cannot be read. */ })
  const mayAnimate = () => !dead && !contextLost && onscreen && !document.hidden && !motion.matches
  const tick = (n: number) => {
    frame = 0
    if (!mayAnimate()) return
    if (!last || n-last >= 40) {
      if (last) elapsed += Math.min(100,n-last) / 1000
      last = n
      for (const fall of falls) fall.update(elapsed)
      renderer.domElement.dataset.waterTime = elapsed.toFixed(2)
      renderer.render(scene,camera)
    }
    frame = requestAnimationFrame(tick)
  }
  function syncMotion() {
    if (mayAnimate() && !frame) {last = 0; frame = requestAnimationFrame(tick)}
    if (!mayAnimate() && frame) {cancelAnimationFrame(frame);frame = 0;last = 0}
  }
  const loseContext = () => {contextLost = true;syncMotion()}
  renderer.domElement.addEventListener("webglcontextlost",loseContext)
  const visibility = new IntersectionObserver(([entry]) => {onscreen = entry.isIntersecting;syncMotion()})
  visibility.observe(target)
  motion.addEventListener("change",syncMotion)
  document.addEventListener("visibilitychange",syncMotion)
  syncMotion()
  return {
    change,
    reset: () => change(final),
    dispose() {
      dead = true
      syncMotion()
      renderer.domElement.removeEventListener("webglcontextlost",loseContext)
      observer.disconnect()
      visibility.disconnect()
      motion.removeEventListener("change",syncMotion)
      document.removeEventListener("visibilitychange",syncMotion)
      const geometries = new Set<T.BufferGeometry>()
      const materials = new Set<T.Material>()
      scene.traverse(node => {
        if (!(node instanceof T.Mesh)) return
        geometries.add(node.geometry)
        for (const m of Array.isArray(node.material) ? node.material : [node.material]) materials.add(m)
      })
      geometries.forEach(g => g.dispose())
      materials.forEach(m => m.dispose())
      tex?.dispose()
      sky?.dispose()
      photoTextures.forEach(v=>v.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

export const BRIDGE_ORBIT = final

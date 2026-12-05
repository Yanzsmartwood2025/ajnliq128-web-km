import * as T from "three"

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

function stagePanel(upper = false) {
  const points: number[] = [], uvs: number[] = [], indices: number[] = []
  for (let i = 0; i <= 36; i++) {
    const u = i / 36
    const x = (u - .5) * 14.6
    // Keep the entire instrument group on the flat center: only lateral walls wrap.
    const wing = Math.max(0, Math.abs(x) - 3.15)
    const z = -5.83 + wing * wing * .125
    points.push(x, upper ? 4.735 : .010, z - (upper ? .005 : 0), x, upper ? 12 : 4.74, z)
    uvs.push(u, upper ? 1 : 1 - photoCut, u, upper ? .978 : 1)
    if (i) {
      const j = (i - 1) * 2
      indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3))
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2))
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

function photoSurface(kind: "floor" | "ceiling") {
  const g = new T.PlaneGeometry(45, 46, 20, 25)
  g.rotateX(-Math.PI / 2)
  g.translate(0, kind === "floor" ? -.027 : 4.73, 16.9)
  const pos = g.getAttribute("position"), uv = g.getAttribute("uv")
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i), distance = Math.max(z + 5.84, 0)
    const x = T.MathUtils.clamp(.5 + pos.getX(i) / (16 + distance * .45), .005, .995)
    const v = kind === "floor"
      ? (1 - photoCut) * (1 - Math.pow(T.MathUtils.clamp(distance / 32, 0, 1), .65))
      : 1 - .084 * T.MathUtils.clamp(distance / 16, 0, 1)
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
  const ceilingMat = new T.MeshBasicMaterial({ color: "#141417", toneMapped: false, side: T.BackSide })
  const topMat = new T.MeshBasicMaterial({ color: "#131317", toneMapped: false, side: T.DoubleSide })
  const ceilingExtension = new T.Mesh(stagePanel(true), topMat)
  ceilingExtension.visible = false
  scene.add(new T.Mesh(stagePanel(), photoMat))
  scene.add(new T.Mesh(floorPanel(), floorMat))
  scene.add(new T.Mesh(photoSurface("floor"), apronMat))
  scene.add(new T.Mesh(photoSurface("ceiling"), ceilingMat), ceilingExtension)

  const surround = new T.MeshStandardMaterial({ color: "#232228", roughness: .87, side: T.BackSide, emissive: "#121217" })
  const room = new T.Mesh(new T.CylinderGeometry(radius, radius, 4.2, 72, 1, true), surround)
  room.position.y = 2.1
  scene.add(room)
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
      ceilingExtension.visible = false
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
    for (const material of [photoMat, floorMat, apronMat, ceilingMat, topMat]) {
      material.color.set(material === apronMat ? "#8b7565" : material === ceilingMat ? "#76747a" : material === topMat ? "#55515a" : "#ffffff")
      material.map = texture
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
      ceilingExtension.visible = true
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
      for (const material of [photoMat, floorMat, apronMat, ceilingMat, topMat, surround, rim, edge]) material.dispose()
      texture?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

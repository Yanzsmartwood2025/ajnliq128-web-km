"use client"

import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"

const clipNames = ["Reposo", "Caminar", "Golpe"]

function makeDummy() {
  const root = new THREE.Group()
  const material = new THREE.MeshStandardMaterial({ color: 0x89aacc, roughness: 0.72 })
  const add = (parent: THREE.Group, radius: number, height: number, y: number) => {
    const part = new THREE.Mesh(new THREE.CapsuleGeometry(radius, height), material)
    part.position.y = y
    parent.add(part)
  }
  const pivot = (x: number, y: number) => {
    const joint = new THREE.Group()
    joint.position.set(x, y, 0)
    root.add(joint)
    return joint
  }
  add(root, .22, .36, 1.19)
  add(root, .16, .08, 1.73)
  const arms = [-.31, .31].map(x => pivot(x, 1.42))
  const legs = [-.13, .13].map(x => pivot(x, .81))
  arms.forEach(arm => add(arm, .078, .46, -.25))
  legs.forEach(leg => add(leg, .1, .59, -.36))
  return { root, arms, legs }
}

export default function Tunkay3DPage() {
  const host = useRef<HTMLDivElement>(null)
  const load = useRef<(file: File) => void>(() => {})
  const select = useRef<(clip: number) => void>(() => {})
  const [fight, setFight] = useState(true)
  const [names, setNames] = useState(clipNames)
  const [status, setStatus] = useState("Modelo de prueba")
  const [selected, setSelected] = useState(0)

  useEffect(() => {
    const element = host.current
    if (!element || fight) return
    setNames(clipNames)
    setSelected(0)
    setStatus("Modelo de prueba")
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      setStatus("WebGL no está disponible en este navegador.")
      return
    }
    const backdrop = element.previousElementSibling as HTMLDivElement
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera()
    camera.position.set(0, .864, 6)
    camera.lookAt(0, .864, 0)
    scene.add(new THREE.HemisphereLight(0xc0dcff, 0x514338, 2.3))
    const light = new THREE.DirectionalLight(0xaacfff, 2)
    light.position.set(-3, 5, 4)
    scene.add(light)
    const dummy = makeDummy()
    const actor = new THREE.Group()
    scene.add(actor)
    actor.add(dummy.root)
    actor.rotation.y = .92
    let model: THREE.Object3D | undefined
    let mixer: THREE.AnimationMixer | undefined
    let clips: THREE.AnimationClip[] = []
    let action: THREE.AnimationAction | undefined
    let mode = 0
    let elapsed = 0
    let previous = performance.now()
    let generation = 0
    const dispose = (root: THREE.Object3D) => {
      const textures = new Set<THREE.Texture>()
      root.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return
        node.geometry.dispose()
        for (const material of [node.material].flat()) {
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) textures.add(value)
          }
          material.dispose()
        }
      })
      textures.forEach(texture => texture.dispose())
    }
    select.current = index => {
      mode = index
      elapsed = 0
      setSelected(index)
      if (!mixer || !clips[index]) return
      const next = mixer.clipAction(clips[index])
      if (action && action !== next) action.fadeOut(.15)
      action = next.reset().fadeIn(.15).play()
    }
    load.current = async file => {
      const attempt = ++generation
      setStatus("Cargando GLB…")
      try {
        const gltf = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "")
        if (attempt !== generation) {
          dispose(gltf.scene)
          return
        }
        const box = new THREE.Box3().setFromObject(gltf.scene)
        const height = box.max.y - box.min.y
        if (!Number.isFinite(height) || height <= 0) {
          dispose(gltf.scene)
          throw new Error("Invalid model bounds")
        }
        if (model) {
          mixer?.stopAllAction()
          actor.remove(model)
          dispose(model)
        }
        dummy.root.visible = false
        model = new THREE.Group()
        model.scale.setScalar(1.9 / height)
        model.position.set(-(box.min.x + box.max.x) * model.scale.x / 2, -box.min.y * model.scale.y,
          -(box.min.z + box.max.z) * model.scale.z / 2)
        model.add(gltf.scene)
        actor.add(model)
        clips = gltf.animations
        action = undefined
        mixer = new THREE.AnimationMixer(gltf.scene)
        select.current(0)
        setNames(clips.map((clip, index) => clip.name || "Animación " + (index + 1)))
        setStatus(file.name + " · " + clips.length + " animaciones")
      } catch {
        if (attempt === generation) setStatus("No pude abrir ese GLB.")
      }
    }
    element.append(renderer.domElement)
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height) return
      const artHeight = Math.max(width * 653 / 1160, height * .66 / .615, height * .34 / .385)
      backdrop.style.backgroundSize = "auto " + artHeight + "px"
      backdrop.style.backgroundPosition = "center " + (height * .66 - artHeight * .615) + "px"
      const aspect = width / height
      camera.left = -2.7 * aspect
      camera.right = 2.7 * aspect
      camera.top = 2.7
      camera.bottom = -2.7
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    resize()
    renderer.setAnimationLoop(time => {
      const dt = Math.min(.05, (time - previous) / 1000)
      previous = time
      elapsed += dt
      mixer?.update(dt)
      if (!model) {
        const stride = mode === 1 ? Math.sin(elapsed * 9) * .65 : 0
        const strike = mode === 2 ? Math.sin(elapsed * 6) ** 6 * 1.45 : 0
        dummy.arms[0].rotation.x = -stride - strike
        dummy.arms[1].rotation.x = stride
        dummy.legs[0].rotation.x = stride
        dummy.legs[1].rotation.x = -stride
        dummy.root.position.y = Math.sin(elapsed * 3) * .015
      }
      renderer.render(scene, camera)
    })
    return () => {
      generation++
      observer.disconnect()
      renderer.setAnimationLoop(null)
      mixer?.stopAllAction()
      dispose(actor)
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [fight])

  if (fight) return (
    <main className="fixed inset-0 bg-black">
      <iframe title="Tunkay · Combate de prueba" src="/tunkay/index.html"
        allow="fullscreen" className="h-full w-full border-0" />
      <button type="button" className="absolute right-3 top-[38%] rounded border border-slate-500 bg-black/80 px-3 py-2 text-white"
        onClick={() => setFight(false)}>Probar GLB</button>
    </main>
  )

  return (
    <main className="fixed inset-0 overflow-hidden bg-[#050b16] text-white">
      <div className="absolute inset-0 bg-no-repeat" style={{ backgroundImage: "url('/tunkay/arena.webp')" }} />
      <div ref={host} className="absolute inset-0" />
      <div className="absolute inset-x-0 top-0 flex flex-wrap items-center gap-3 bg-black/75 p-3">
        <button className="underline" type="button" onClick={() => setFight(true)}>Volver al combate</button>
        <label className="cursor-pointer rounded border border-slate-400 px-3 py-1">
          Abrir GLB
          <input className="sr-only" type="file" accept=".glb" onChange={event => {
            const file = event.currentTarget.files?.[0]
            if (file) load.current(file)
            event.currentTarget.value = ""
          }} />
        </label>
        <span role="status">{status}</span>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex max-h-[25vh] flex-wrap gap-2 overflow-auto bg-black/75 p-3">
        {names.map((name, index) => (
          <button key={index} type="button" aria-pressed={selected === index}
            className="rounded border border-slate-400 px-3 py-1 aria-pressed:bg-sky-800"
            onClick={() => select.current(index)}>{name}</button>
        ))}
      </div>
    </main>
  )
}

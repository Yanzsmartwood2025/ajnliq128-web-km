"use client"

import { useEffect, useRef, useState } from "react"
import type { KeyboardEvent, PointerEvent } from "react"
import { BRIDGE_ORBIT, createBridge } from "./bridge-scene"
import styles from "./bridge.module.css"

export default function BridgePreview() {
  const surface = useRef<HTMLDivElement | null>(null)
  const world = useRef<ReturnType<typeof createBridge> | null>(null)
  const orbit = useRef({ ...BRIDGE_ORBIT })
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [status, setStatus] = useState<"waiting" | "ready" | "unavailable">("waiting")

  useEffect(() => {
    const element = surface.current
    if (!element) return
    let session: ReturnType<typeof createBridge> | undefined
    function lost() {
      drag.current = null
      world.current = null
      setStatus("unavailable")
    }
    try {
      session = createBridge(element)
      world.current = session
      element.querySelector("canvas")?.addEventListener("webglcontextlost", lost)
      setStatus("ready")
    } catch {
      setStatus("unavailable")
    }
    return () => {
      element.querySelector("canvas")?.removeEventListener("webglcontextlost", lost)
      session?.dispose()
      world.current = null
    }
  }, [])

  function rotate(horizontal: number, vertical = 0) {
    if (!world.current) return
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
    orbit.current = {
      yaw: clamp(orbit.current.yaw + horizontal, -.27, .27),
      pitch: clamp(orbit.current.pitch + vertical, -.07, .20),
    }
    world.current.change(orbit.current)
  }

  function reset() {
    orbit.current = { ...BRIDGE_ORBIT }
    world.current?.reset()
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (status !== "ready" || event.button !== 0 || drag.current) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.dataset.dragging = "true"
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current
    if (active?.id !== event.pointerId) return
    rotate((event.clientX - active.x) * .0023, (event.clientY - active.y) * -.0015)
    active.x = event.clientX
    active.y = event.clientY
  }

  function stop(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    delete event.currentTarget.dataset.dragging
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const increments: Record<string, [number, number]> = {
      ArrowLeft: [-.08, 0], ArrowRight: [.08, 0], ArrowUp: [0, .06], ArrowDown: [0, -.06],
    }
    const increment = increments[event.key]
    if (!(increment || event.key === "Home") || status !== "ready") return
    event.preventDefault()
    if (increment) rotate(...increment)
    else reset()
  }

  return (
    <main className={styles.page}>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>TUNKAY / LABORATORIO DE ESCENARIOS</p>
        <h1>Puente de Joziel <span>3D</span></h1>
        <p>El arte original viste el puente. Arrastra para ver el volumen y deja quieta la cámara para ver la cascada. Esta prueba no cambia el juego.</p>
      </div>
      <div className={styles.stage} data-status={status}>
        <div ref={surface} className={styles.surface} role="region" aria-label="Escena del puente" aria-describedby="bridge-camera-help"
          tabIndex={status === "ready" ? 0 : -1} onKeyDown={onKeyDown} onPointerDown={down} onPointerMove={move}
          onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} />
        {status !== "ready" && <div className={styles.fallback} role="status">
          {status === "waiting" ? "Preparando la vista 3D…" : "La vista 3D no está disponible en este navegador. Esta imagen es la referencia del puente 2D."}
        </div>}
        {status === "ready" && <p className={styles.badge} aria-hidden="true">PERSPECTIVA · PRUEBA DE VOLUMEN</p>}
      </div>
      <div className={styles.controls}>
        <div className={styles.buttons} aria-label="Controles de cámara">
          <button type="button" disabled={status !== "ready"} onClick={() => rotate(-.10)} aria-label="Girar a la izquierda">←</button>
          <button type="button" disabled={status !== "ready"} onClick={reset}>Centrar cámara</button>
          <button type="button" disabled={status !== "ready"} onClick={() => rotate(.10)} aria-label="Girar a la derecha">→</button>
        </div>
        <a href="/juegos/tunkay">Abrir juego 2D ↗</a>
      </div>
      <p id="bridge-camera-help" className={styles.help}>Arrastra o usa las flechas. La cámara gira dentro de un arco corto para comparar el volumen sin perder el puente.</p>
    </main>
  )
}

"use client"

import { useEffect, useRef } from "react"

type ArenaId = "bridge" | "cloud" | "studio"
type BattleFrame = {width:number; height:number; scale:number; center:number; floor:number; time:number; reducedMotion?:boolean; atmosphere?:boolean; bridgeMotion?:{amount:number; x:number}}
type Pass = "back" | "front"
type Session = {
  drawBattle: (frame: BattleFrame, pass?: Pass) => HTMLCanvasElement | null
  dispose: () => void
}
type Host = { arena: ArenaId; draw: Session["drawBattle"] }
type StageWindow = Window & { __tunkayStageHost?: Host }

function validFrame(f: BattleFrame) {
  return f && [f.width,f.height,f.scale,f.center,f.floor,f.time].every(Number.isFinite)
    && f.width >= 1 && f.height >= 1 && f.width <= 1280 && f.height <= 1280
    && f.scale > 0 && f.scale < 20 && f.center > -200 && f.center < 1400
    && f.floor >= 0 && f.floor <= f.height && f.time >= 0
    && (f.bridgeMotion == null || [f.bridgeMotion.amount,f.bridgeMotion.x].every(v=>Number.isFinite(v)&&v>=0&&v<=1))
}

export default function ArenaStageHost() {
  const target = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const surface = target.current
    if (!surface || window.parent === window) return
    // This frame is only consumed by the same-origin game document.
    try { if (window.parent.location.origin !== window.location.origin) return } catch { return }
    const id = new URLSearchParams(location.search).get("arena")
    if (id !== "bridge" && id !== "cloud" && id !== "studio") return
    const arena = id as ArenaId
    const host = window as StageWindow
    let cancelled = false
    let session: Session | null = null
    let unavailable = false
    function fail() { unavailable = true; delete host.__tunkayStageHost }
    void (async () => {
      try {
        const make = arena === "bridge"
          ? (await import("../prueba-3d/bridge-scene")).createBridge
          : arena === "cloud"
            ? (await import("../prueba-3d/sky-stage")).createSkyStage
            : (await import("../prueba-3d/studio-stage")).createStudioStage
        if (cancelled) return
        session = make(surface)
        surface.querySelector("canvas")?.addEventListener("webglcontextlost",fail,{once:true})
        host.__tunkayStageHost = {
          arena,
          draw(frame,pass="back") {
            if (!session || unavailable || cancelled || !validFrame(frame) || (pass!=="back"&&pass!=="front")) return null
            try { return session.drawBattle(frame,pass) } catch { fail(); return null }
          },
        }
      } catch { fail() }
    })()
    return () => {
      cancelled=true
      fail()
      session?.dispose()
    }
  },[])
  return <div ref={target} aria-hidden="true" style={{position:"fixed",inset:0,overflow:"hidden",pointerEvents:"none"}} />
}

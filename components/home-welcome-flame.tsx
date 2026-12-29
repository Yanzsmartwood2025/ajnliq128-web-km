'use client'

import { useEffect, useRef } from 'react'

const flameVideo = '/tunkay/flame-mark.mp4'

// The original six-second mark is white on black. Crop its padding, then
// convert brightness to opacity; the glass beneath remains truly transparent.
export function HomeWelcomeFlame() {
  const holder = useRef<HTMLSpanElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const box = holder.current, video = videoRef.current, canvas = canvasRef.current
    if (!box || !video || !canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, last = -Infinity, failed = false, mounted = true
    const usesVideoFrames = typeof video.requestVideoFrameCallback === 'function'
    function hideCanvas() {
      box!.removeAttribute('data-flame-playing')
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height)
    }
    function stop() {
      if (usesVideoFrames) video!.cancelVideoFrameCallback(frame)
      else cancelAnimationFrame(frame)
      frame = 0
      video!.pause()
      hideCanvas()
    }
    function fail() {
      failed = true
      stop()
    }
    function schedule() {
      if (!mounted || failed || motion.matches || document.hidden || video!.paused) return
      frame = usesVideoFrames ? video!.requestVideoFrameCallback(draw) : requestAnimationFrame(draw)
    }
    function draw(now: number) {
      frame = 0
      if (!mounted || failed || motion.matches || document.hidden || video!.paused) return
      if (video!.readyState >= 2 && now - last >= 50) {
        last = now
        try {
          const w = canvas!.width, h = canvas!.height
          // Observed throughout this exact 540×540 clip: flame bounds
          // x150–390, y100–393. Leave a small margin for the animated tips.
          ctx!.drawImage(video!, 147, 96, 246, 301, 0, 0, w, h)
          const pixels = ctx!.getImageData(0, 0, w, h)
          const data = pixels.data
          for (let i = 0; i < data.length; i += 4) {
            const light = Math.max(data[i], data[i + 1], data[i + 2])
            data[i + 3] = Math.max(0, Math.min(255, (light - 12) * 255 / 243))
            data[i] = data[i + 1] = data[i + 2] = 255
          }
          ctx!.putImageData(pixels, 0, 0)
          box!.setAttribute('data-flame-playing', '')
        } catch { fail(); return }
      }
      schedule()
    }
    async function sync() {
      stop()
      if (failed || !mounted || motion.matches || document.hidden) return
      if (!video!.hasAttribute('src')) video!.src = flameVideo
      try {
        await video!.play()
        if (!mounted || failed || motion.matches || document.hidden) {
          video!.pause(); return
        }
        if (!frame) schedule()
      } catch {
        if (mounted && !motion.matches && !document.hidden) fail()
      }
    }
    video.addEventListener('error', fail)
    motion.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    void sync()
    return () => {
      mounted = false
      stop()
      video.removeEventListener('error', fail)
      motion.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      video.removeAttribute('src')
      video.load()
    }
  }, [])

  return (
    <span ref={holder} className="home-welcome-flame" aria-hidden="true">
      <img src="/assets/home/fuego.png" width={910} height={1128} alt="" decoding="async" />
      <video ref={videoRef} loop muted playsInline preload="none" tabIndex={-1} />
      <canvas ref={canvasRef} width={96} height={119} />
    </span>
  )
}

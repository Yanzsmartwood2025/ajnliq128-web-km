'use client'

import { useEffect, useRef } from 'react'

// Render the original white flame onto a transparent canvas, not a black video tile.
export function WhiteFlameVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stillRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const still = stillRef.current
    if (!video || !canvas || !still) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let last = -Infinity
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      if (document.hidden || reduce.matches || video.readyState < 2 || now - last < 1000 / 24) return
      last = now
      const size = canvas.width
      const scale = Math.min(size / video.videoWidth, size / video.videoHeight)
      if (!Number.isFinite(scale) || scale <= 0) return
      const w = video.videoWidth * scale, h = video.videoHeight * scale
      ctx.clearRect(0, 0, size, size)
      ctx.drawImage(video, (size - w) / 2, (size - h) / 2, w, h)
      const pixels = ctx.getImageData(0, 0, size, size)
      const data = pixels.data
      for (let i = 0; i < data.length; i += 4) {
        const light = Math.max(data[i], data[i + 1], data[i + 2])
        const alpha = Math.max(0, Math.min(255, (light - 12) * 255 / 243))
        data[i + 3] = Math.round(alpha * data[i + 3] / 255)
        data[i] = data[i + 1] = data[i + 2] = 255
      }
      ctx.putImageData(pixels, 0, 0)
      still.style.visibility = 'hidden'
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      if (document.hidden || reduce.matches) {
        video.pause()
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        still.style.visibility = 'visible'
        return
      }
      void video.play().catch(() => { still.style.visibility = 'visible' })
      frame = requestAnimationFrame(draw)
    }
    document.addEventListener('visibilitychange', sync)
    reduce.addEventListener('change', sync)
    sync()
    return () => {
      cancelAnimationFrame(frame)
      video.pause()
      document.removeEventListener('visibilitychange', sync)
      reduce.removeEventListener('change', sync)
    }
  }, [])

  return (
    <div role="img" aria-label="La Flama Blanca" style={{ position: 'relative', width: '100%', height: '100%', pointerEvents: 'none', userSelect: 'none' }}>
      <img ref={stillRef} src="/icons/desktop-flame-192.png" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
      <video ref={videoRef} src="/tunkay/flame-mark.mp4" muted loop playsInline preload="metadata" aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
      <canvas ref={canvasRef} width={160} height={160} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
    </div>
  )
}

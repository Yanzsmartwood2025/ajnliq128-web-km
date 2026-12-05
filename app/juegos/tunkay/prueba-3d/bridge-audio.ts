type AudioName = "wind" | "wood" | "thunder"
type WeatherKind = "lightning" | "gust"

const audioRoot = "/tunkay/audio/bridge-3d/"
const names: AudioName[] = ["wind", "wood", "thunder"]

// Browser audio is created only on the visitor's explicit click.
export function createBridgeAudio() {
  const SafariContext = (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  const Context = window.AudioContext || SafariContext
  if (!Context) throw new Error("Audio no disponible")
  const context = new Context()
  const destination = context.createGain()
  destination.gain.value = .6
  destination.connect(context.destination)
  const buffers = new Map<AudioName, AudioBuffer>()
  const active = new Set<AudioBufferSourceNode>()
  const abort = new AbortController()
  let loading: Promise<void> | null = null
  let wind: AudioBufferSourceNode | null = null
  let windGain: GainNode | null = null
  let enabled = false
  let onscreen = true
  let closed = false
  let sequence = 0
  let woodTime = -10
  let thunderTime = -10

  function loadSounds() {
    if (loading) return loading
    loading = Promise.all(names.map(async name => {
      const response = await fetch(audioRoot + name + ".mp3", { signal: abort.signal })
      if (!response.ok) throw Error("Audio de escena no disponible")
      const decoded = await context.decodeAudioData(await response.arrayBuffer())
      if (!closed) buffers.set(name, decoded)
    })).then(() => undefined).catch(error => {
      loading = null
      throw error
    })
    return loading
  }

  const canPlay = () => enabled && onscreen && !closed && !document.hidden

  function play(name: AudioName, gain: number, delay = 0, rate = 1, loop = false) {
    const buffer = buffers.get(name)
    if (!buffer || !canPlay() || context.state !== "running") return null
    const source = context.createBufferSource()
    const volume = context.createGain()
    const now = context.currentTime
    source.buffer = buffer
    source.playbackRate.value = rate
    source.loop = loop
    volume.gain.setValueAtTime(loop ? 0 : gain, now)
    if (loop) volume.gain.linearRampToValueAtTime(gain, now + .55)
    source.connect(volume).connect(destination)
    active.add(source)
    source.onended = () => {
      active.delete(source)
      source.disconnect()
      volume.disconnect()
    }
    source.start(now + delay)
    return { source, volume }
  }

  function sync() {
    if (!canPlay()) {
      for (const source of active) { try { source.stop() } catch {} }
      active.clear()
      wind = null
      windGain = null
      return
    }
    if (!wind) {
      const playing = play("wind", .55, 0, 1, true)
      if (playing) { wind = playing.source; windGain = playing.volume }
    }
  }

  function syncVisibility() {
    if (canPlay() && context.state !== "running") void context.resume().then(sync, () => {})
    else sync()
  }
  document.addEventListener("visibilitychange", syncVisibility)

  function weather(kind: WeatherKind, intensity: number) {
    if (!canPlay() || context.state !== "running" || !Number.isFinite(intensity)) return
    const level = Math.max(0, Math.min(1, intensity))
    const now = context.currentTime
    if (kind === "gust") {
      if (windGain) {
        const gain = windGain.gain
        gain.cancelScheduledValues(now)
        gain.setValueAtTime(gain.value, now)
        gain.linearRampToValueAtTime(.61 + .15 * level, now + .45)
        gain.linearRampToValueAtTime(.55, now + 2.2)
      }
      if (now - woodTime >= 2) {
        woodTime = now
        play("wood", .49 + .14 * level, .21, .84 + level * .13)
      }
    } else if (now - thunderTime >= 6) {
      thunderTime = now
      play("thunder", .27 + .14 * level, 1.22 - level * .36, .97)
    }
  }

  return {
    async start() {
      const request = ++sequence
      enabled = true
      try {
        await Promise.all([context.resume(),loadSounds()])
      } catch (error) {
        if (request !== sequence || closed) return false
        enabled = false
        sync()
        throw error
      }
      if (request !== sequence || closed || !enabled) return false
      sync()
      if (canPlay()) {
        woodTime = context.currentTime
        play("wood", .46, .66, .91)
      }
      return true
    },
    stop() { ++sequence; enabled = false; sync() },
    weather,
    setVisible(value: boolean) { onscreen = value; syncVisibility() },
    dispose() {
      ++sequence
      enabled = false
      closed = true
      abort.abort()
      sync()
      document.removeEventListener("visibilitychange", syncVisibility)
      destination.disconnect()
      void context.close().catch(() => {})
    },
  }
}

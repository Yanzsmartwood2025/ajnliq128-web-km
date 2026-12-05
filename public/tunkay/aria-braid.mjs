// Calibrated on the original directional atlases. These points track Aria's
// anatomical right temple, not whichever side happens to face the camera.
const ROOTS = {
  idle: {right: {0: [92, 44]}, left: {0: [88, 45]}},
  spin: {
    right: {0: [91, 48], 1: [97, 49], 3: [89, 48]},
    left: {0: [86, 48], 1: [88, 48], 3: [85, 48]}
  },
  airhit: {
    right: {0: [117, 64], 3: [102, 52]},
    left: {0: [71, 64], 3: [82, 50]}
  }
}

const clamp01 = n => Math.max(0, Math.min(1, n))
const smooth = n => { const t = clamp01(n); return t * t * (3 - 2 * t) }
const cubic = (a, b, c, d, t) => {
  const rest = 1 - t
  return rest ** 3 * a + 3 * rest ** 2 * t * b + 3 * rest * t ** 2 * c + t ** 3 * d
}

// Continuous gameplay arc for the braid tether; exact old takeoff and landing.
export function ariaPortalArc(portal, floor, duration = .64) {
  const t = clamp01(portal.time / duration)
  if (t === 0) return {x:portal.fromX, y:portal.fromY}
  if (t === 1) return {x:portal.toX, y:floor}
  const u = smooth(t), phase = Math.PI * u
  const x = portal.fromX + (portal.toX-portal.fromX) * (.5 - .5*Math.cos(phase))
  const envelope = Math.sin(Math.PI*t)
  const halfSpan = Math.abs(portal.toX-portal.fromX)*.5
  const lift = Math.min(118, 55 + halfSpan*.28)
  const hangingSag = Math.min(62, 14 + halfSpan*.24) * envelope**4
  const y = portal.fromY + (floor-portal.fromY)*u - envelope*(lift-hangingSag)
  return {x,y}
}

export function ariaBraidRoot(stem, frame, side, left, top, scale) {
  const roots = ROOTS[stem]?.[side]
  const [x, y] = roots?.[frame] ?? roots?.[0] ?? ROOTS.idle[side][0]
  return {x: left + x * scale.x, y: top + y * scale.y, front: side === 'right'}
}

export const ARIA_BRAID_SEGMENTS = 12

function dampedImpulse(phase, start, frequency, damping) {
  const t = phase - start
  return t > 0 ? Math.sin(t * frequency) * Math.exp(-t * damping) : 0
}

// Each link picks up the wind-up/recoil after its neighbor. Using attack time
// instead of frame history keeps the same path at any render frequency.
export function ariaBraidJointOffsets(phase, span, portal = false) {
  const activity = smooth(phase / .1) * smooth((1 - phase) / .18)
  const amplitude = Math.min(portal ? 33 : 46, Math.max(14, span * (portal ? .16 : .3)))
  const joints = new Array(ARIA_BRAID_SEGMENTS + 1)
  joints[0] = joints[ARIA_BRAID_SEGMENTS] = 0
  for (let i = 1; i < ARIA_BRAID_SEGMENTS; i++) {
    const u = i / ARIA_BRAID_SEGMENTS
    const localPhase = phase - (portal ? .18 : .26) * u ** 1.16
    const whip = dampedImpulse(localPhase, portal ? .055 : .10, 21, 3.4)
    const recoil = dampedImpulse(localPhase, .48, 17, 4.3)
    const envelope = Math.sin(Math.PI * u) * Math.sqrt(u) * (1 - .24 * u)
    joints[i] = activity * amplitude * envelope * (whip - .66 * recoil)
  }
  return joints
}

function braidJointOffset(joints, t) {
  const index = t * ARIA_BRAID_SEGMENTS
  const i = Math.floor(index)
  const u = index - i
  const a = joints[Math.max(0, i - 1)]
  const b = joints[i]
  const c = joints[Math.min(ARIA_BRAID_SEGMENTS, i + 1)]
  const d = joints[Math.min(ARIA_BRAID_SEGMENTS, i + 2)]
  // Smooth the joins without changing the underlying delay of the links.
  return b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * b - a - 3 * c + d)))
}

export function ariaBraidCurve(root, dir, time, portal, lash) {
  const phase = clamp01((portal ? portal.time ?? time : time) / (portal ? .64 : .43))
  const away = lash?.aerial?Math.min(1,Math.abs(lash.pulse)*2):0
  const reach = lash?.aerial ? (1-.48*smooth(away)) :
    smooth((phase - .09) / .23) * (1 - smooth((phase - .49) / .51))
  const windup = smooth(phase / .17) * (1 - smooth((phase - .14) / .20))
  const {x, y} = root
  const endX = portal?.x ?? (lash ? x+(lash.x-x)*reach-dir*(12*windup+3)*(1-reach) : x + dir * (165 * reach - 12 * windup - 3))
  const endY = portal?.y ?? (lash ? y+(lash.y-y)*reach+33*(1-reach) : y + 37 - 24 * reach + 6 * Math.sin(phase * Math.PI))
  const dx = endX - x
  const dy = endY - y
  const length = Math.hypot(dx, dy)
  // Keep the authored resting path and endpoints; only the interior bends.
  const tension = portal ? Math.sin(Math.PI * phase) ** 2 : 0
  const overhead=lash?.aerial?(lash.zone==='low'?17:lash.zone==='face'?43:30):0
  const control1X = lash?.aerial?x+dir*(23+away*13):portal ? x + dx*.27*tension - dir*5*(1-tension) : x-dir*(5+8*windup)
  const control1Y = y + (lash?.aerial?-overhead-away*9:portal ? dy*.30*tension - Math.min(16,length*.16)*(1-tension) : 17-8*reach)
  const control2X = lash?.aerial?endX-dx*.39-dir*5:endX - dx * .38
  const control2Y = endY - dy * .36 + (lash?.aerial?(lash.zone==='low'?32:-21)-away*11:portal ? Math.min(27, length * .19)*(1-tension) : 7 + 11 * reach)
  const slip = (portal ? 3 : 4 + 5 * reach) * Math.sin(phase * Math.PI * 2.2)
  const joints = ariaBraidJointOffsets(phase, length, Boolean(portal))
  const normalX = -dir * dy / Math.max(1, length)
  const normalY = dir * dx / Math.max(1, length)
  const points = []
  for (let i = 0; i <= 26; i++) {
    const t = i / 26
    const envelope = Math.sin(Math.PI * t) * t
    const bend = braidJointOffset(joints, t)*(1-.84*tension)
    points.push({
      x: cubic(x, control1X, control2X, endX, t) + normalX * bend,
      y: cubic(y, control1Y, control2Y, endY, t) + slip * envelope + normalY * bend
    })
  }
  return points
}

export function drawAriaBraid(ctx, root, dir, time, portal, lash) {
  const points = ariaBraidCurve(root, dir, time, portal, lash)
  const tip = points.at(-1)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (portal) {
    ctx.lineWidth = 2
    ctx.strokeStyle = '#eaffff'
    ctx.fillStyle = '#8feafe50'
    ctx.beginPath()
    ctx.ellipse(tip.x, tip.y, 23, 8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.font = 'bold 9px monospace'
    ctx.fillStyle = '#fff'
    ctx.fillText('0101', tip.x - 11, tip.y - 10)
  }
  const phase = clamp01(time / .43)
  if (!portal&&!lash?.aerial) ctx.globalAlpha *= Math.min(1, .45 + phase * 11, .18 + (1 - phase) * 9)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    const t = i / (points.length - 1)
    const width = 2.8 - 1.45 * t
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineWidth = width + (lash?.aerial?1.65:.75)
    ctx.strokeStyle = lash?.aerial?'#4c2544':'#6b4466'
    ctx.stroke()
    ctx.lineWidth = width
    ctx.strokeStyle = t > .90 ? '#ed8fb9' : i % 2 ? '#dcaac8' : '#e2bdd3'
    ctx.stroke()
  }
  let spacing = 0, index = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    const dx = b.x - a.x, dy = b.y - a.y
    const dist = Math.hypot(dx, dy)
    if (dist < .001) continue
    spacing += dist
    if (spacing < 4.4) continue
    spacing %= 4.4
    const side = index++ % 2 ? 1 : -1
    const width = .75 * (1 - .55 * i / points.length)
    ctx.beginPath()
    ctx.moveTo(b.x + dy / dist * width * side, b.y - dx / dist * width * side)
    ctx.lineTo(b.x + dx / dist * 1.3, b.y + dy / dist * 1.3)
    ctx.lineWidth = .56
    ctx.strokeStyle = '#f5dae9'
    ctx.stroke()
  }
  if(lash && !lash.reducedMotion){
    // White energy chases the actual braid, not a disconnected slash overlay.
    const travel=lash.aerial?1-Math.abs(lash.pulse)*1.62:phase*2.9
    ctx.strokeStyle='#fff'
    ctx.shadowColor='#fff'
    ctx.shadowBlur=7
    ctx.lineWidth=1.8
    for(let i=1;i<points.length;i++){
      const strength=Math.max(0,1-Math.abs(travel-i/(points.length-1))/.47)
      if(!strength)continue
      ctx.globalAlpha=strength*.92
      ctx.beginPath()
      ctx.moveTo(points[i-1].x,points[i-1].y)
      ctx.lineTo(points[i].x,points[i].y)
      ctx.stroke()
    }
    ctx.globalAlpha=1
    ctx.shadowBlur=0
  }
  for (const [index, t] of [.55, .67, .79, .89].entries()) {
    const bead = points[Math.round(t * (points.length - 1))]
    ctx.beginPath()
    ctx.arc(bead.x, bead.y, index === 3 ? 1.45 : 1.07, 0, Math.PI * 2)
    ctx.fillStyle = '#56c9c8'
    ctx.fill()
  }
  ctx.restore()
}

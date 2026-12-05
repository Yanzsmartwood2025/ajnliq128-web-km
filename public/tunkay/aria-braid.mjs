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

export function ariaBraidRoot(stem, frame, side, left, top, scale) {
  const roots = ROOTS[stem]?.[side]
  const [x, y] = roots?.[frame] ?? roots?.[0] ?? ROOTS.idle[side][0]
  return {x: left + x * scale.x, y: top + y * scale.y, front: side === 'right'}
}

export function ariaBraidCurve(root, dir, time, portal) {
  const phase = clamp01((portal ? portal.time ?? time : time) / (portal ? .64 : .43))
  const reach = smooth((phase - .09) / .23) * (1 - smooth((phase - .49) / .51))
  const windup = smooth(phase / .17) * (1 - smooth((phase - .14) / .20))
  const {x, y} = root
  const endX = portal?.x ?? x + dir * (165 * reach - 12 * windup - 3)
  const endY = portal?.y ?? y + 37 - 24 * reach + 6 * Math.sin(phase * Math.PI)
  const dx = endX - x
  const dy = endY - y
  const length = Math.hypot(dx, dy)
  // Shape the emerging strand down along the hairline and let the outer
  // braid follow with one delayed swing rather than snaking independently.
  const control1X = x - dir * (5 + 8 * windup)
  const control1Y = y + (portal ? -Math.min(16, length * .16) : 17 - 8 * reach)
  const control2X = endX - dx * .38
  const control2Y = endY - dy * .36 + (portal ? Math.min(27, length * .19) : 7 + 11 * reach)
  const slip = (portal ? 3 : 4 + 5 * reach) * Math.sin(phase * Math.PI * 2.2)
  const points = []
  for (let i = 0; i <= 26; i++) {
    const t = i / 26
    const envelope = Math.sin(Math.PI * t) * t
    points.push({
      x: cubic(x, control1X, control2X, endX, t),
      y: cubic(y, control1Y, control2Y, endY, t) + slip * envelope
    })
  }
  return points
}

export function drawAriaBraid(ctx, root, dir, time, portal) {
  const points = ariaBraidCurve(root, dir, time, portal)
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
  if (!portal) ctx.globalAlpha *= Math.min(1, .45 + phase * 11, .18 + (1 - phase) * 9)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    const t = i / (points.length - 1)
    const width = 2.8 - 1.45 * t
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineWidth = width + .75
    ctx.strokeStyle = '#6b4466'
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
  for (const [index, t] of [.55, .67, .79, .89].entries()) {
    const bead = points[Math.round(t * (points.length - 1))]
    ctx.beginPath()
    ctx.arc(bead.x, bead.y, index === 3 ? 1.45 : 1.07, 0, Math.PI * 2)
    ctx.fillStyle = '#56c9c8'
    ctx.fill()
  }
  ctx.restore()
}

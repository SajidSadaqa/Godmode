import { anticipate, domeBase, drawDome } from './reels'
const tau = 2 * Math.PI
export const copper = '#ffa35c',
  cyan = '#60d9ff'
export const tint = (s) => (s.provider === 'claude' ? copper : cyan)
function pulse(c, x, y, r, color, a = 1) {
  c.save()
  c.globalAlpha *= a
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.2, color + '84')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.restore()
}
function line(c, x1, y1, x2, y2, col, w = 1) {
  c.beginPath()
  c.moveTo(x1, y1)
  c.lineTo(x2, y2)
  c.strokeStyle = col
  c.lineWidth = w
  c.stroke()
}
function ring(c, x, y, rx, ry, col, w = 1, a = 0, b = tau) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, a, b)
  c.lineWidth = w
  c.strokeStyle = col
  c.stroke()
}
// Return the position and the actual tap area for each robot in CSS pixels.
export function seats(rows, w, h, scrubbing) {
  const n = rows.length,
    small = w <= 620,
    short = h < 540,
    compact = w / h < 1.04
  const cols = small || compact ? Math.min(n, 2) : n <= 4 ? n : 3
  const count = Math.ceil(n / cols) || 1
  const top = short ? 73 : small ? 121 : Math.max(129, h * 0.166)
  const footer = short ? 59 : small ? 127 : Math.max(91, h * 0.109)
  const base = h - footer - (scrubbing ? (short ? 92 : small ? 111 : 129) : 0)
  const rowHeight = Math.max(66, (base - top) / count)
  const width = Math.min((w - (small ? 7 : 36)) / Math.max(1, cols), rowHeight * 1.59)
  const label = short ? 36 : small ? 46 : 56
  return rows.map((s, i) => {
    const r = Math.floor(i / cols),
      col = i % cols,
      items = Math.min(cols, n - r * cols)
    const x = w * 0.5 + (col - (items - 1) * 0.5) * width
    const size = Math.max(42, Math.min(width * (small ? 1.078 : 1.019), rowHeight - label + 3))
    const offset =
      count === 1 && !compact && items >= 3 && !short ? Math.abs(col - (items - 1) * 0.5) : 0
    const y =
      top +
      rowHeight * (r + 0.5) -
      label * 0.5 -
      size * 0.5 -
      (short ? 0 : 6) +
      (count === 1 && !short && h > 595 ? rowHeight * 0.088 - offset * size * 0.086 : 0)
    return { x, y, size, width, label, s, baseline: y + size }
  })
}
function station(c, p, q, selected, hover) {
  const { x, y, size, s } = p
  const col = tint(s),
    status = q.mode === 'failed' ? '#ff7053' : col
  const k = q.active ? 1 : s.status === 'done' ? 0.47 : 0.62
  const a = q.progress * 1.6
  // Floor lighting, footprint and the ground-plane marker for a selected robot.
  c.save()
  c.translate(x, y)
  const scale = 1
  c.translate(0, size * 0.831)
  c.scale((scale * size) / 384, (scale * size) / 384)
  c.translate(-192, -319)
  c.save()
  c.translate(192, 330)
  c.scale(1, 0.268)
  pulse(c, 0, 0, 245, '#010313', 1)
  pulse(c, 0, 8, 224, status, k * 0.49)
  c.restore()
  c.save()
  c.globalAlpha = k
  for (let j = 0; j < 3; j++) {
    const u = a + (j * tau) / 3
    ring(c, 192, 328, 167, 52, status + '8f', 1.2, u, u + 1.19)
    if (q.active) pulse(c, 192 + 167 * Math.cos(u), 328 + 52 * Math.sin(u), 9, status, 0.92)
  }
  c.restore()
  if (hover || selected) ring(c, 192, 328, 171, 54, selected ? '#ffd28b' : '#e2efff', 1.3)
  if (q.active) pulse(c, 191, 165, 156, col, 0.146)
  c.globalAlpha = s.status === 'quiet' ? 0.66 : 1
  if (!drawDome(c, s, q, 0, 0, 384)) ring(c, 192, 179, 26, 26, col, 2, a, a + 3.61)
  c.globalAlpha = 1
  if (q.moving) {
    const ink = q.accent || col
    const phase = q.progress * 4
    const v = q.progress
    // Light on the console and action-dependent projection from its emitting edge.
    pulse(c, 142, 207, 54, ink, 0.15 + 0.12 * v)
    c.save()
    c.translate(100, 191)
    c.transform(1, 0.15, -0.08, 1, 0, 0)
    c.globalAlpha = 0.88
    const beam = c.createLinearGradient(0, -60, 0, 20)
    beam.addColorStop(0, ink + '02')
    beam.addColorStop(0.57, ink + '26')
    beam.addColorStop(1, ink + '04')
    c.fillStyle = beam
    c.beginPath()
    c.moveTo(-23, -59)
    c.lineTo(39, -59)
    c.lineTo(69, 12)
    c.lineTo(19, 12)
    c.fill()
    if (['run', 'tool', 'computing', 'write', 'edit'].includes(q.mode)) {
      for (let j = 0; j < 5; j++) {
        const span = (10 + [9, 14, 20, 16, 7][j]) * Math.min(1, Math.max(0, v * 6 - j))
        line(c, -11, -43 + j * 7, -11 + span, -43 + j * 7, ink, 1.64)
      }
      c.fillStyle = '#fff'
      c.fillRect(-10, -10, 6, 3)
    } else if (['read', 'review', 'render', 'search', 'internet'].includes(q.mode)) {
      if (q.mode === 'read') {
        c.strokeStyle = ink
        c.strokeRect(-11, -51, 31, 41)
        for (let j = 0; j < 5; j++) line(c, -6, -44 + 6 * j, 13 - (j % 3) * 3, -44 + 6 * j, ink, 1.4)
        line(c, -15, -50 + v * 40, 25, -50 + v * 40, '#fff', 1.9)
      } else {
        ring(c, 7, -27, 23, 21, ink + 'aa', 1)
        ring(c, 7, -27, 16, 17, ink, 1.8, phase, phase + 4)
        line(c, 7, -27, 7 + 20 * Math.cos(phase), -27 + 20 * Math.sin(phase), ink, 1.5)
        pulse(c, 7, -27, 14, ink, 0.86)
      }
    } else if (q.mode === 'failed') {
      c.fillStyle = ink
      c.font = 'bold 39px sans-serif'
      c.fillText('!', 0, -16)
    } else if (q.mode === 'passed' || q.mode === 'returned' || q.mode === 'finish') {
      line(c, -7, -32, 3, -22, ink, 3)
      line(c, 3, -22, 22, -43, ink, 3)
    } else {
      const j = ['arriving', 'message', 'receive', 'prompt'].includes(q.mode) ? 8 : 1.4
      for (let i = 0; i < 13; i++) {
        const h = 3 + j * (1.1 + Math.sin(phase * 1.89 + i * 0.93))
        line(c, i * 3.8 - 14, -26 - h * 0.5, i * 3.8 - 14, -26 + h * 0.5, ink, 1.89)
      }
    }
    c.restore()
    if (q.event?.peerId && ['handoff', 'followup', 'receive'].includes(q.mode)) {
      const phase = Math.min(1, q.age / 1480),
        r = phase * (q.mode === 'receive' ? -1 : 1)
      pulse(c, 142 - 61 * r, 136 - 93 * r, 28, ink, 0.88)
      ring(c, 142 - 61 * r, 136 - 93 * r, 7, 7, ink, 1.5)
    }
  }
  c.restore()
}
function link(c, a, b, q, send) {
  const x0 = a.x,
    y0 = a.baseline - a.size * 0.55,
    x1 = b.x,
    y1 = b.baseline - b.size * 0.59
  const viaX = (x0 + x1) * 0.5 + (Math.abs(x0 - x1) < 50 ? b.size * 0.56 : 0)
  const viaY = (y0 + y1) * 0.5 - Math.min(a.size, b.size) * 0.45
  c.save()
  c.beginPath()
  c.moveTo(x0, y0)
  c.quadraticCurveTo(viaX, viaY, x1, y1)
  c.setLineDash(send ? [] : [3, 5])
  c.lineWidth = send ? 1.76 : 1.18
  c.strokeStyle = send ? '#ffc97d' : '#a6d9ff68'
  c.stroke()
  if (send) {
    const u = q.reduced ? 0.5 : q.progress * q.progress * (3 - 2 * q.progress)
    const at = (a, b, d) => a * (1 - u) ** 2 + 2 * (1 - u) * u * b + d * u * u
    const xx = at(x0, viaX, x1),
      yy = at(y0, viaY, y1)
    pulse(c, xx, yy, 16, '#ffb149')
    pulse(c, xx, yy, 5, '#ffffff')
  }
  c.restore()
}
export function ensemble(canvas, ref) {
  const c = canvas.getContext('2d')
  const actors = new Map(),
    posesById = new Map()
  let frame,
    stamp = 0,
    dirty = true,
    closed = false,
    cacheKey = '',
    images = {}
  function wake() {
    if (!closed && !frame && !document.hidden) frame = requestAnimationFrame(render)
  }
  function loaded() {
    dirty = true
    wake()
  }
  function update() {
    const { w, h, slots, ts, reduced, offline, quality } = ref.current
    const key = [w, h, quality].join(':')
    if (cacheKey !== key) {
      cacheKey = key
      const cap = quality === 'full' ? 2430000 : quality === 'lite' ? 1070000 : 1630000
      const scale = Math.min(devicePixelRatio, 1.6, Math.sqrt(cap / (w * h)))
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
      c.imageSmoothingQuality = 'high'
    }
    const now = performance.now()
    for (const { s } of slots) {
      actors.set(s.id, s.actor)
      if (!images[s.provider]) {
        const im = (images[s.provider] = domeBase(s))
        im?.addEventListener('load', loaded)
      }
    }
    for (const id of actors.keys())
      if (!slots.some((p) => p.s.id === id)) {
        actors.delete(id)
        posesById.delete(id)
      }
    loaded()
  }
  function render(now) {
    frame = null
    if (document.hidden || closed) return
    const { w, h, reduced, slots, selected, hover, quality } = ref.current
    if (!dirty && now - stamp < (quality === 'lite' ? 39 : quality === 'full' ? 25 : 32)) {
      wake()
      return
    }
    stamp = now
    dirty = false
    c.clearRect(0, 0, w, h)
    const poses = new Map(slots.map((p) => [p.s.id, actors.get(p.s.id)?.frame(now)]))
    let active = false
    const passed = new Set()
    for (const p of slots) {
      const q = poses.get(p.s.id),
        id = q?.event?.peerId
      if (!q?.moving || !id || !['receive', 'handoff', 'followup'].includes(q.mode)) continue
      const other = slots.find((v) => v.s.id === id)
      if (!other) continue
      const [a, b] = q.event.incoming ? [other, p] : [p, other]
      const key = [a.s.id, b.s.id].sort().join('/')
      if (!passed.has(key)) link(c, a, b, q, true)
      passed.add(key)
    }
    for (const p of slots) {
      const a = slots.find((v) => v.s.id === p.s.parentId)
      if (a && !passed.has([a.s.id, p.s.id].sort().join('/'))) link(c, a, p, null, false)
    }
    for (const p of slots) {
      const act = actors.get(p.s.id),
        q = poses.get(p.s.id)
      if (!act || !q) continue
      active = active || q.moving
      if (posesById.get(p.s.id) !== q.mode) {
        anticipate(p.s, q.mode, true)
        posesById.set(p.s.id, q.mode)
      }
      station(c, p, q, p.s.id === selected, p.s.id === hover)
    }
    if (!reduced && active) wake()
  }
  document.addEventListener('visibilitychange', loaded)
  return {
    update,
    close() {
      closed = true
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', loaded)
      for (const img of Object.values(images)) img?.removeEventListener('load', loaded)
    },
  }
}

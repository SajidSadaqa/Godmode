// A damped camera carriage. Pointer force is integrated in seconds, so Free Look
// produces the same release on a 30 Hz laptop and a high-refresh display.
export function movement(level, notify, prior) {
  const p = { x: 0, y: 0, angle: 0, pitch: 0, omega: 0, ...prior }
  let drag,
    dx = p.x,
    dy = p.y,
    vx = 0,
    vy = 0,
    targetPitch = p.pitch
  const on = (e) => !e.target.closest?.('button,aside,.replayBox,header,footer,input,select')
  function begin(e) {
    if (!on(e) || e.button !== 0 || e.pointerType !== 'mouse' || level < 1 || level > 4) return
    drag = { x: e.clientX, y: e.clientY, t: performance.now(), at: p.pitch }
    p.omega = 0
  }
  function move(e) {
    if (e.pointerType !== 'mouse') return
    dx = e.clientX / innerWidth - 0.5
    dy = e.clientY / innerHeight - 0.5
    if (!drag) return
    const now = performance.now(),
      dt = Math.max((now - drag.t) * 0.001, 0.008)
    const turn = ((e.clientX - drag.x) / Math.max(250, innerHeight)) * 3.42
    p.angle += turn
    p.omega = Math.max(-3.7, Math.min(3.7, p.omega * 0.42 + (turn / dt) * 0.58))
    targetPitch = Math.max(-0.72, Math.min(0.72, drag.at + ((e.clientY - drag.y) / innerHeight) * 2.46))
    drag.x = e.clientX
    drag.t = now
    notify()
  }
  function end() {
    if (drag && performance.now() - drag.t > 130) p.omega = 0
    drag = null
  }
  function reset() {
    end()
    dx = dy = 0
  }
  const handlers = {
    pointermove: move,
    pointerdown: begin,
    pointerup: end,
    pointercancel: end,
    blur: reset,
  }
  Object.entries(handlers).forEach(([n, f]) => window.addEventListener(n, f, { passive: true }))
  return {
    advance(dt, still) {
      if (still) return { x: 0, y: 0, angle: 0, pitch: 0, omega: 0 }
      const blend = 1 - Math.exp(-dt * 3.8)
      p.pitch += (targetPitch - p.pitch) * blend
      if (!drag) {
        const decay = Math.exp(-3.38 * dt)
        p.angle += (p.omega * (1 - decay)) / 3.38
        p.omega *= decay
        if (Math.abs(p.omega) < 0.0008) p.omega = 0
      }
      let rest = dt
      while (rest > 0) {
        const v = Math.min(rest, 0.015)
        vx += (74 * (dx - p.x) - 14 * vx) * v
        vy += (64 * (dy - p.y) - 13 * vy) * v
        p.x += vx * v
        p.y += vy * v
        rest -= v
      }
      return p
    },
    close() {
      Object.entries(handlers).forEach(([n, f]) => window.removeEventListener(n, f))
    },
  }
}
export function skyline(c, w, h, t, stars) {
  // Camera-relative flight paths above the streets. Lights arrive and disappear
  // beyond the window, under the depth mask of the room.
  c.save()
  for (let j = 0; j < 14; j++) {
    const [x, y, z] = stars[j + 171]
    const drift = 0.013 + 0.026 * z * z
    const q = (x + t * drift) % 1
    const progress = q * q * (3 - 2 * q)
    const a = j % 2 ? progress : 1 - progress,
      sgn = j % 2 ? 1 : -1
    const radius = 0.39 + z * z * 1.25
    const xx = w * a,
      yy = h * (0.16 + 0.41 * y + 0.038 * Math.cos(3.5 * q + j))
    c.globalAlpha = (0.39 + z * 0.48) * Math.sin(q * Math.PI)
    c.strokeStyle = j % 3 ? '#a7e1ff' : '#ffb45b'
    c.lineWidth = radius * 0.66
    c.beginPath()
    c.moveTo(xx, yy)
    c.lineTo(xx - sgn * radius * 6, yy + radius * 0.253)
    c.stroke()
    c.fillStyle = '#faffff'
    c.beginPath()
    c.arc(xx, yy, radius, 0, 6.284)
    c.fill()
    if (z > 0.77) {
      c.globalAlpha *= 0.31
      c.fillStyle = c.strokeStyle
      c.beginPath()
      c.arc(xx, yy, radius * 2, 0, 6.284)
      c.fill()
    }
  }
  c.restore()
}

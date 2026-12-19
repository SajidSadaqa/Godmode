import { movement } from './interaction'
import { tunnel } from './flight'
import { ephemeris, orbitGold, orbitLight, systemDust, mapFiles } from './orbital'
import { solarFilm, drawStar, spot } from './flame'
import { planetCanvas } from './planetLite'
import { randomAt } from './galactic'
const { sqrt, sin, cos, min, max, round, exp, PI, hypot } = Math
const gallery = new Map()
function image(name) {
  if (!gallery.has(name)) {
    const im = new Image()
    im.src = '/scenes/' + name + '.webp'
    gallery.set(
      name,
      im
        .decode()
        .then(() => im)
        .catch((e) => {
          gallery.delete(name)
          throw e
        })
    )
  }
  return gallery.get(name)
}
function size(canvas, w, h, cap) {
  const scale = min(1.28, devicePixelRatio, sqrt(cap / (w * h)))
  canvas.width = round(w * scale)
  canvas.height = round(h * scale)
  const ctx = canvas.getContext('2d')
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  return ctx
}
function satellites(c, s, body, t, isLite) {
  const { w, h } = s
  const r = body.r * 1.42,
    orbit = 0.303
  c.save()
  c.translate(body.x, body.y)
  c.rotate(0.3)
  c.beginPath()
  c.ellipse(0, 0, r, r * orbit, 0, 0, 2 * PI)
  c.strokeStyle = 'rgba(154,212,255,.19)'
  c.lineWidth = 0.9
  c.stroke()
  c.restore()
  if (isLite) orbitGold(c, body, t, 0, true)
}
function lanes(ctx, s, t) {
  if (s.arr.length < 2) return
  const source = s.arr.find((o) => o.picked) || s.arr[0]
  const { w, h } = s
  for (const item of s.arr) {
    if (item === source) continue
    const [x, y] = source.point,
      [xx, yy] = item.point,
      dx = (xx - x) * w,
      dy = (yy - y) * h
    const elevation = hypot(dx, dy) * 0.279
    ctx.beginPath()
    ctx.moveTo(w * x, h * y)
    ctx.quadraticCurveTo(w * x + dx * 0.5, h * y + dy * 0.5 - elevation, w * xx, h * yy)
    ctx.strokeStyle = '#efc17473'
    ctx.lineWidth = 1.06
    ctx.stroke()
    if (s.reduced || s.offline) continue
    const a = (t * 0.157 + xx) % 1,
      u = a * a * (3 - 2 * a)
    spot(ctx, w * x + dx * u, h * y + dy * u - 2 * (1 - u) * u * elevation, 8, '255,201,117', 0.93)
  }
}
export function makeAstronomy(canvas, fx, ref, ready, can3D) {
  const baseCanvas = canvas.parentElement.querySelector('canvas.corona')
  const level = ref.current.level,
    system = level === 2
  const option = ref.current.quality,
    full = option === 'full'
  const entry = canvas.closest('.world')
  const orbit = ref.current.orbit
  const input = movement(level, request, orbit.camera)
  const rand = randomAt(221)
  const stars = Array.from({ length: 420 }, () => [rand(), rand(), rand(), rand() * 2 * PI])
  const film = system ? solarFilm(entry.querySelector('.solarMedia')) : null
  let current = canvas,
    ctx,
    back,
    sizeKey = '',
    glView = null,
    surfaces = null,
    pending = true
  let assets = {},
    closed = false,
    frame = 0,
    t = 0,
    last = 0,
    focus = 0,
    velocity = 0,
    dirty = true
  let slow = 0,
    total = 0,
    measured = 0,
    fallback = false
  let didPaint = false,
    deadline = 0
  const sky = entry.querySelector('.sky')
  function request() {
    if (!frame && !closed && !document.hidden && !pending) frame = requestAnimationFrame(draw)
  }
  function refresh() {
    if (closed) return
    const s = ref.current
    film?.run(!document.hidden && !s.reduced)
    const key = s.w + '/' + s.h
    if (sizeKey !== key) {
      sizeKey = key
      ctx = size(fx, s.w, s.h, 930000)
      back = size(baseCanvas, s.w, s.h, full ? 1750000 : system ? 890000 : 560000)
    }
    dirty = true
    request()
  }
  function lite() {
    if (closed || fallback) return
    fallback = true
    canvas.removeEventListener('webglcontextlost', lite)
    surfaces?.dispose()
    surfaces = null
    if (glView) {
      glView = null
      canvas.removeAttribute('data-gl')
      canvas.style.display = 'none'
      current = document.createElement('canvas')
      current.className = 'gl'
      canvas.after(current)
    }
    surfaces = planetCanvas(current, assets, ref.current)
    pending = false
    didPaint = false
    refresh()
  }
  function draw(now) {
    frame = 0
    if (closed || pending || document.hidden) return
    const s = ref.current,
      { w, h, reduced } = s
    const target = system && s.starFocus ? 1 : 0
    const elapsed = last ? now - last : 0
    const fps = t < 1.39 || Math.abs(target - focus) > 0.001 || full || glView ? 60 : 30
    if (last && now < deadline - 1.6 && !dirty) return request()
    const interval = 1000 / fps
    deadline =
      deadline && Math.abs(deadline - now) < interval * 0.76 ? deadline + interval : now + interval
    const dt = last ? min(0.124, elapsed * 0.001) : 0
    if (!dirty && !reduced && glView && option === 'auto' && last && elapsed < 490) {
      total += elapsed
      measured++
      if (measured >= 28) {
        if (total / measured > 75) {
          if (++slow === 2) return lite()
          surfaces.low()
        }
        total = measured = 0
      }
    }
    last = now
    dirty = false
    if (!reduced) {
      t += dt
      orbit.time += dt
    }
    const m = input.advance(dt, reduced)
    if (!reduced) orbit.camera = m
    const skyTime = reduced ? 0 : orbit.time
    if (reduced) focus = target
    else {
      let rest = dt
      while (rest > 0) {
        const v = min(rest, 0.013)
        velocity += (83 * (target - focus) - 14.1 * velocity) * v
        focus += v * velocity
        rest -= v
      }
      if (Math.abs(target - focus) + Math.abs(velocity) < 0.0001) {
        focus = target
        velocity = 0
      }
    }
    // Keep the large star field on its own compositor layer.
    back.clearRect(0, 0, w, h)
    if (!reduced)
      sky.style.transform =
        'translate3d(' +
        (-m.x * 12 + 4 * sin(t * 0.047)).toFixed(2) +
        'px,' +
        (-m.y * 10).toFixed(2) +
        'px,0) scale(1.05)'
    const plan = ephemeris(s, skyTime, m, focus)
    for (let i = 0; i < stars.length; i++) {
      const [x, y, z, q] = stars[i]
      const sz = 0.46 + z * z * 1.7
      const dx = x * w + z * m.x * 21 + 5 * sin(0.063 * t + q),
        dy = y * h + z * m.y * 14 + 3 * sin(0.125 * t + q)
      back.globalAlpha = 0.254 + 0.21 * sin(0.742 * t * z + q)
      back.fillStyle = i % 3 ? '#9dd3ff' : '#ffe1b3'
      back.fillRect(dx, dy, sz, sz)
    }
    back.globalAlpha = 1
    if (system) {
      if (focus < 0.98) systemDust(back, s, skyTime, plan, false, focus)
      drawStar(back, plan.sun, t, full || focus > 0.3)
      const buttons = entry.querySelectorAll('.target')
      for (const [i, b] of plan.bodies.entries()) {
        const ui = buttons[i]
        if (ui) {
          const ax = b.x - b.point[0] * w,
            ay = b.y - b.point[1] * h
          ui.style.setProperty('--offset-x', ax.toFixed(3) + 'px')
          ui.style.setProperty('--offset-y', ay.toFixed(3) + 'px')
          ui.style.setProperty('--ball', b.r.toFixed(2) + 'px')
        }
      }
      const radius = plan.sun.r.toFixed(2) + 'px'
      if (entry.style.getPropertyValue('--star-r') !== radius)
        entry.style.setProperty('--star-r', radius)
    } else satellites(back, s, plan.bodies[0], skyTime, !glView)
    for (const [i, b] of plan.bodies.entries()) {
      if (b.x + 2 * b.r < 0 || b.y + 2 * b.r < 0 || b.x - 2 * b.r > w || b.y - 2 * b.r > h) continue
      orbitLight(back, b)
      if (system && i < 3 && focus < 0.98) orbitGold(back, b, skyTime, i, true)
    }
    surfaces.draw(s, plan, skyTime)
    ctx.clearRect(0, 0, w, h)
    if (system) {
      if (focus < 0.98) systemDust(ctx, s, skyTime, plan, true, focus)
      if (focus < 0.98) plan.bodies.slice(0, 3).forEach((b, i) => orbitGold(ctx, b, skyTime, i, false))
    } else {
      if (!glView) orbitGold(ctx, plan.bodies[0], skyTime, 0, false)
      lanes(ctx, s, t)
    }
    if (!reduced && t < 1.4 && s.from !== s.level) tunnel(ctx, t, w, h, stars, s.level > s.from)
    if (!didPaint) {
      didPaint = true
      ready(!glView ? 'lite' : full ? 'full' : 'balanced')
    }
    if (!reduced) request()
  }
  const resume = () => {
    last = 0
    deadline = 0
    refresh()
  }
  document.addEventListener('visibilitychange', resume)
  const names = mapFiles
  Promise.all(names.map(image))
    .then(async (images) => {
      if (closed) return
      assets = Object.fromEntries(names.map((k, i) => [k, images[i]]))
      if (!can3D) return lite()
      try {
        glView = canvas.getContext('webgl2', {
          alpha: true,
          antialias: full,
          powerPreference: 'low-power',
        })
        if (!glView) return lite()
        canvas.dataset.gl = 'yes'
        canvas.addEventListener('webglcontextlost', lite)
        const { planetWebGL } = await import('./planets3d')
        if (closed || fallback) return
        const surface = await planetWebGL(canvas, glView, assets, ref.current)
        if (closed || fallback) {
          surface.dispose()
          return
        }
        surfaces = surface
        pending = false
        refresh()
      } catch (error) {
        if (!closed) console.warn('Planet view switched to Lite', error.message)
        lite()
      }
    })
    .catch((error) => {
      if (closed) return
      console.warn('Orbital texture did not load', error.message)
      entry.classList.add('unavailable')
      ready('lite')
    })
  refresh()
  return {
    refresh,
    close() {
      closed = true
      cancelAnimationFrame(frame)
      canvas.removeEventListener('webglcontextlost', lite)
      document.removeEventListener('visibilitychange', resume)
      input.close()
      film?.close()
      surfaces?.dispose()
    },
  }
}

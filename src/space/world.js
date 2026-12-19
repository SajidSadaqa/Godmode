import { makeHorizon } from './horizon'
import { layTrack, starlight } from './transit'
import { overviewOrbits } from './planetLite'
import { makeAstronomy } from './astronomy'
import { galaxyCanvas, galaxyTexture, bridge } from './galactic'
import { movement, skyline } from './interaction'
import { tunnel } from './flight'
// The map and the two-galaxy view use light canvas overlays. Allocate WebGL only
// when a 3D scale is visited. On software renderers use the same navigation in 2D.
const tau = Math.PI * 2
const rand = (n) => {
  let a = n
  return () => ((a = (Math.imul(1664525, a) + 1013904223) | 0) >>> 0) / 4294967296
}
function shine(ctx, x, y, r, tint = '255,174,75', intensity = 0.65) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, 'rgba(' + tint + ',' + intensity + ')')
  g.addColorStop(0.27, 'rgba(' + tint + ',' + 0.23 * intensity + ')')
  g.addColorStop(1, 'rgba(' + tint + ',0)')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
}
const towers = new Image()
function fixed(ctx, s) {
  const { w, h, level, arr, portrait } = s,
    r = Math.min(w, h)
  if (level === 4 && towers.complete && towers.naturalWidth) {
    const cut = towers.width / 4
    for (const [i, o] of arr.entries()) {
      const [cx, cy] = o.point
      const k = h * [0.105, 0.109, 0.096, 0.112][i]
      const a = k * [0.821, 0.592, 0.687, 0.546][i] * Math.min(1, (w / h) * 1.18)
      const y = cy * h - k * (4 - (7.291 - 3.64) * Math.cos(0.146))
      ctx.filter = o.picked ? 'brightness(.91)' : 'brightness(.75)'
      ctx.drawImage(towers, i * cut, 0, cut, towers.height, cx * w - 1.6 * a, y, 3.2 * a, 8 * k)
      ctx.filter = 'none'
      shine(ctx, cx * w, cy * h + k * (i === 2 ? 2.55 : 2.11), k * 0.76, '31,155,255', 0.26)
    }
  }
}
let hardware
export function accelerated() {
  if (hardware !== undefined) return hardware
  const probe = document.createElement('canvas')
  try {
    const ctx = probe.getContext('webgl2', {
      failIfMajorPerformanceCaveat: true,
      powerPreference: 'low-power',
    })
    if (!ctx) return (hardware = false)
    const ext = ctx.getExtension('WEBGL_debug_renderer_info')
    const gpu = ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''
    hardware = !/swiftshader|llvmpipe|software|basic render/i.test(gpu)
    ctx.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    hardware = false
  }
  return hardware
}
export function makeWorld(glCanvas, fx, ref, ready) {
  if (ref.current.level === 2 || ref.current.level === 3) {
    const mode = ref.current.quality
    return makeAstronomy(glCanvas, fx, ref, ready, mode === 'full' || (mode === 'auto' && accelerated()))
  }
  const ctx = fx.getContext('2d', { alpha: true })
  const r = rand(46),
    stars = Array.from({ length: 430 }, () => [r(), r(), r(), r() * tau])
  let slow = 0,
    reverted = false,
    closed = false,
    asset,
    frame,
    prev = 0,
    t = 0,
    dirty = true,
    mode = 'lite',
    average = 0,
    frames = 0
  const level = ref.current.level,
    option = ref.current.quality
  let mouse = { x: 0, y: 0, angle: 0 }
  const maps =
    level === 1
      ? [galaxyTexture(false), galaxyTexture(true)]
      : level === 0
        ? [galaxyTexture(false, true)]
        : []
  const mini =
    level === 0
      ? overviewOrbits(() => {
          if (!closed) refresh()
        })
      : null
  const earth =
    level === 0
      ? makeHorizon(glCanvas, ref, () => {
          dirty = true
          request()
        })
      : null
  const input = movement(level, request)
  const sky = glCanvas.parentElement?.querySelector('.sky')
  let transit
  function resize(c, w, h, cap) {
    const d = Math.min(devicePixelRatio, 1.38, Math.sqrt(cap / (w * h)))
    c.width = Math.round(w * d)
    c.height = Math.round(h * d)
    const context = c.getContext('2d')
    context.setTransform(c.width / w, 0, 0, c.height / h, 0, 0)
    return context
  }
  let key = '',
    sign = '',
    burst = -100,
    deadline = 0,
    budget = 0
  function refresh() {
    if (closed) return
    const s = ref.current,
      { w, h, reduced, arr } = s
    const signature = w + ':' + h + ':' + mode + ':' + arr.map((o) => o.id + o.picked).join(',')
    if (signature !== key) {
      key = signature
      if (level === 0 || level === 4) {
        transit?.close()
        transit = layTrack(sky, s)
      }
      resize(
        fx,
        w,
        h,
        level === 6
          ? 580000
          : level === 1 && mode === 'lite'
            ? [1000000, 745000, 531000][budget]
            : 1250000
      )
      if (mode === 'lite' && level >= 2 && level <= 4 && !glCanvas.dataset.gl) {
        const lite = resize(glCanvas, w, h, 1750000)
        fixed(lite, s)
      }
    }
    asset?.refresh(s)
    dirty = true
    if (sign !== s.signal) {
      sign = s.signal
      burst = t
    }
    request()
  }
  function request() {
    if (!frame && !closed && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function draw(now) {
    frame = 0
    if (closed || document.hidden) return
    const s = ref.current,
      { reduced, w, h, portrait } = s
    const fps = s.reduced
      ? 12
      : t < 1.35 && level !== 0
        ? 60
        : mode === 'full'
          ? 60
          : level === 1
            ? mode === 'lite'
              ? 30
              : 60
            : level === 0
              ? 30
              : mode === 'lite'
                ? level === 6
                  ? 15
                  : 30
                : 30
    if (reduced && !dirty) return
    const elapsed = now - prev
    if (now < deadline - 1.65 && !dirty) {
      request()
      return
    }
    const interval = 1000 / fps
    deadline =
      deadline && Math.abs(now - deadline) < interval * 0.76 ? deadline + interval : now + interval
    if (
      !reduced &&
      level === 1 &&
      !asset &&
      mode === 'lite' &&
      prev &&
      elapsed < 300 &&
      budget < 2 &&
      t > 1.5
    ) {
      average += elapsed
      if (++frames >= 22) {
        if (average / frames > 40) {
          budget++
          key = ''
          refresh()
        }
        frames = average = 0
      }
    }
    if (prev && !reduced && s.quality === 'auto' && asset && elapsed < 600) {
      average += elapsed
      frames++
      if (frames === 19) {
        if (average / frames > 83) {
          if (++slow > 1) {
            return downgrade()
          }
          asset.low()
        }
        frames = 0
        average = 0
      }
    }
    const dt = prev ? Math.min(0.12, elapsed * 0.001) : 0
    prev = now
    dirty = false
    if (!reduced) {
      t += dt
      if (transit) s.orbit.railTime = (s.orbit.railTime || 0) + dt
    }
    mouse = input.advance(dt, reduced)
    if (sky && !reduced && level !== 0) {
      // Size the city once in CSS. Scaling its live train canvas every
      // frame forces a full resample on software compositors.
      const scale = level === 6 ? 1.045 : 1.025
      const css =
        level === 4
          ? 'translate3d(' +
            Math.round(-mouse.x * w * 0.0181) +
            'px,' +
            Math.round(-mouse.y * h * 0.0116) +
            'px,0)'
          : 'translate3d(' +
            (-mouse.x * 1.81).toFixed(3) +
            '%,' +
            (-mouse.y * 1.16).toFixed(3) +
            '%,0) scale(' +
            scale +
            ')'
      if (sky.style.transform !== css) sky.style.transform = css
    }
    asset?.draw(s, t, mouse)
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    if (level > 0 && level < 4) {
      for (const [x, y, z, q] of stars) {
        if (level === 0 && y > 0.5 - x * 0.52) continue
        const a = Math.sin(q + t * (0.53 + z * 0.68)) * 0.32 + 0.5
        const xx = x * w + mouse.x * z * 24 + z * 8 * Math.sin(q + 0.071 * t),
          yy = y * h + mouse.y * z * 9 + z * 5 * Math.sin(q + 0.097 * t)
        ctx.fillStyle = 'rgba(211,230,255,' + a + ')'
        const sz = z * z * 1.41 + 0.31
        ctx.fillRect(xx, yy, sz, sz)
        if (z > 0.968) shine(ctx, xx, yy, 7, '116,192,255', a * 0.7)
      }
    }
    if (level === 0) {
      earth?.draw(s, t, dt)
      starlight(ctx, s, t, mouse, stars)
      galaxyCanvas(ctx, s, t, mouse, false, true)
      if (!portrait) mini(ctx, w * 0.136, h * 0.179, w / 1672, t)
      const pts = s.points
      for (let j = 0; j < 4; j++)
        shine(ctx, pts[j][0] * w, pts[j][1] * h, 21 + 7 * Math.sin(2.3 * t + j), '255,169,32', 0.61)
    }
    if (transit) fx.dataset.train = transit.draw(ctx, s, s.orbit.railTime || 0).toFixed(2)
    if (level === 1) {
      if (!asset && !glCanvas.dataset.gl) {
        galaxyCanvas(ctx, { ...s, budget }, t, mouse, false)
        galaxyCanvas(ctx, { ...s, budget }, t, mouse, true)
      }
      bridge(ctx, { ...s, budget }, t, mouse)
    }
    if (level === 4) {
      for (let i = 0; i < 14; i++) {
        const a = stars[i],
          v = (a[0] + t * (0.02 + a[1] * 0.021)) % 1,
          u = v * v * (3 - 2 * v)
        const x = u * w,
          y = (0.32 + a[2] * 0.54 + 0.053 * Math.sin(u * 7 + i)) * h
        ctx.globalAlpha = Math.sin(Math.PI * u) * 0.84
        ctx.strokeStyle = i % 3 ? '#a6ebff' : '#ffe5a9'
        ctx.lineWidth = 1.36
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - 41 * v * (1 - v), y - Math.cos(u * 7 + i) * 3)
        ctx.stroke()
        shine(ctx, x, y, 10, i % 3 ? '65,216,255' : '255,155,29', 1)
      }
    }
    if (level === 6) skyline(ctx, w, h, t, stars)
    if (!reduced && t < 1.4 && s.from !== s.level && (s.from < 4 || s.level < 4))
      tunnel(ctx, t, w, h, stars, s.level > s.from)
    ctx.restore()
    if (!reduced) request()
  }
  function visible() {
    if (!document.hidden) {
      prev = 0
      deadline = 0
      refresh()
    }
  }
  function mapReady() {
    key = ''
    refresh()
  }
  if (level === 4 && !towers.src) towers.src = '/scenes/terraces.webp'
  for (const map of maps) map.addEventListener('load', mapReady)
  towers.addEventListener('load', mapReady)
  document.addEventListener('visibilitychange', visible)

  function downgrade() {
    if (closed || reverted) return
    reverted = true
    const original = glCanvas
    original.removeEventListener('webglcontextlost', downgrade)
    if (asset) {
      asset.dispose()
      asset = null
    }
    original.style.display = 'none'
    original.removeAttribute('data-gl')
    if (level >= 2 && level <= 4) {
      const replacement = document.createElement('canvas')
      replacement.className = 'gl'
      original.after(replacement)
      glCanvas = replacement
    }
    key = ''
    lite()
  }
  function lite() {
    if (closed) return
    mode = 'lite'
    if (level === 1 && maps.some((m) => !m.complete)) {
      Promise.allSettled(maps.map((m) => m.decode())).then(() => {
        if (!closed) {
          ready(mode)
          refresh()
        }
      })
    } else {
      ready(mode)
      refresh()
    }
  }
  if (level < 1 || option === 'lite' || (option === 'auto' && !accelerated())) lite()
  else {
    const gl = glCanvas.getContext('webgl2', {
      alpha: true,
      antialias: option === 'full',
      powerPreference: 'low-power',
      premultipliedAlpha: true,
    })
    if (!gl) lite()
    else {
      glCanvas.dataset.gl = 'yes'
      glCanvas.addEventListener('webglcontextlost', downgrade)
      import('./renderer')
        .then(async ({ setup }) => {
          if (closed) return
          const instance = await setup(glCanvas, gl, ref.current)
          if (closed || reverted) {
            instance.dispose()
            return
          }
          asset = instance
          mode = option === 'full' ? 'full' : 'balanced'
          ready(mode)
          refresh()
        })
        .catch((e) => {
          if (closed) return
          console.warn('3D unavailable, using Lite mode.', e.name, e.message?.slice(0, 110))
          downgrade()
        })
    }
  }
  return {
    refresh,
    close() {
      closed = true
      cancelAnimationFrame(frame)
      glCanvas.removeEventListener('webglcontextlost', downgrade)
      earth?.dispose()
      transit?.close()
      input.close()
      document.removeEventListener('visibilitychange', visible)
      for (const map of maps) map.removeEventListener('load', mapReady)
    },
  }
}

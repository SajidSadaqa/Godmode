import { limb } from './horizon'
const { min, max, cos, sin, PI, hypot, atan2 } = Math
const clamp = (x) => min(1, max(0, x))
import {
  track,
  passage,
  panorama,
  vertical,
  cityFraming,
  incline,
  spacing,
  viaduct,
  behindBuildings,
} from './skyrail'
function pool(ctx, x, y, r, color, amount) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, 'rgba(' + color + ',' + amount + ')')
  g.addColorStop(0.28, 'rgba(' + color + ',' + amount * 0.36 + ')')
  g.addColorStop(1, 'rgba(' + color + ',0)')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
}
// A rigid carriage is placed between two rail bogies. The rolling stock is
// extruded in 3D in local metres and orthographically projected from above.
// Yaw and foreshortening are independent of the direction of travel.
function wagon(c, route, d, step, h, front, tail, direction, t, service) {
  const [x0, y0] = route.at(d - step * 0.436),
    [x1, y1] = route.at(d + step * 0.436)
  const len = hypot(x1 - x0, (y1 - y0) / incline),
    ax = (x1 - x0) / len,
    az = (y1 - y0) / (incline * len)
  const bx = -az,
    bz = ax,
    x = (x0 + x1) / 2,
    y = (y0 + y1) / 2
  const end = front ? direction : tail ? -direction : 0
  const light = end && front,
    side = bz >= 0 ? 1 : -1
  const H = h * 0.922,
    R = h * 0.456,
    L = len * 0.541
  function P(a, b, z) {
    return [x + ax * a + bx * b, y + incline * (az * a + bz * b) - z]
  }
  function poly(pts, fill, stroke, weight = 0.55) {
    c.beginPath()
    for (const [u, v] of pts) c.lineTo(u, v)
    c.closePath()
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (stroke) {
      c.lineWidth = weight
      c.strokeStyle = stroke
      c.stroke()
    }
  }
  function line(p, q, color, w = 1) {
    c.beginPath()
    c.moveTo(...p)
    c.lineTo(...q)
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  // Two pivots per carriage, sprung above the beam.
  function edge(a, b, e, f, col) {
    poly(
      [
        P(a, side * R * 0.66, e),
        P(b, side * R * 0.66, e),
        P(b, side * R * 0.66, f),
        P(a, side * R * 0.66, f),
      ],
      col
    )
  }
  edge(-L - 3, L + 3, 0, H * 0.33, '#040d1c')
  if (!front) edge(-L - 5.5, -L + 2, H * 0.17, H * 0.906, '#15293c')
  if (!tail) edge(L - 2, L + 5.5, H * 0.17, H * 0.906, '#15293c')
  const cap = end !== 0,
    dir = end || 1,
    shoulder = cap ? L - 0.324 * len : L - 0.05 * len
  // Longitudinal sections. Shape the cab continuously as it approaches the nose.
  const stations = cap
    ? [
        [-L, 0.89, 0.91],
        [-L + 2, 1, 1],
        [shoulder - 3, 1, 1],
        [shoulder + 1, 0.99, 0.988],
        [L - 0.218 * len, 0.978, 0.957],
        [L - 0.138 * len, 0.925, 0.84],
        [L - 0.059 * len, 0.755, 0.662],
        [L - 0.016 * len, 0.47, 0.544],
        [L, 0.17, 0.502],
      ]
    : [
        [-L, 0.9, 0.93],
        [-L + 2, 1, 1],
        [L - 2, 1, 1],
        [L, 0.91, 0.93],
      ]
  const section = (s, w, z) => {
    const [a, b, v] = s
    return P(a * dir, w * side * R * b, H * (0.107 + z * (v - 0.107)))
  }
  const near = az * dir > 0
  const surface = [
    [-0.82, 0.925],
    [-0.52, 0.993],
    [-0.21, 1],
    [0.37, 1],
    [0.71, 0.961],
    [0.88, 0.87],
    [0.953, 0.763],
    [1, 0.57],
    [1, 0.403],
    [0.98, 0.257],
    [0.897, 0.133],
    [0.714, 0.049],
    [0.48, 0],
  ]
  function band(i, a, b, col) {
    const s = stations[i],
      e = stations[i + 1]
    poly([section(s, ...a), section(e, ...a), section(e, ...b), section(s, ...b)], col, col, 0.49)
  }
  const paint = [
    '#89b2c9',
    '#afc8d9',
    '#e9d8c9',
    '#bda8a5',
    '#608da2',
    service.light,
    '#133952',
    '#082033',
    '#22546d',
    '#a99475',
    '#b66831',
    '#071e38',
  ]
  if (!near && !cap) {
    const s = stations[0]
    const shell = [...surface.map((p) => section(s, ...p)), section(s, -0.64, 0), section(s, -1, 0.64)]
    poly(shell, '#092035', '#0e3046')
  }
  for (let turn = 0; turn < stations.length - 1; turn++) {
    const i = near ? turn : stations.length - 2 - turn
    const cockpit = cap && i > 2 && i < 7
    for (let j = 11; j >= 0; j--) {
      let color = paint[j]
      if (cockpit && j < 8)
        color = j <= 2 ? '#09243a' : j === 3 ? '#1a5269' : j === 4 ? '#386883' : '#0c283f'
      if (cap && i === 7) color = j < 3 ? '#e2c9ab' : j < 9 ? '#8c8991' : '#21293a'
      band(i, surface[j], surface[j + 1], color)
    }
  }
  const far = side * R,
    glass = far * 0.984
  const start = -L + 5,
    finish = cap ? shoulder - 3 : L - 5,
    cab = finish - start
  // An illuminated edge on every car keeps the amber service legible
  // against the warm roads, including the far end of the expressway.
  line(
    P(start * dir, glass * 0.86, H * 0.897),
    P(finish * dir, glass * 0.86, H * 0.897),
    '#7cffff',
    2.18
  )
  line(
    P(start * dir, -far * 0.44, H * 0.986),
    P(finish * dir, -far * 0.44, H * 0.986),
    service.trim,
    1.56
  )
  line(
    P(start * dir, glass * 0.92, H * 0.293),
    P(finish * dir, glass * 0.92, H * 0.293),
    '#ffb46c',
    1.21
  )
  const count = max(3, Math.round(cab / 8.2))
  for (let j = 0; j < count; j++) {
    const u = start + (cab * j) / count + 0.84,
      v = start + (cab * (j + 1)) / count - 0.86
    const bright = 0.49 + 0.31 * cos(t * 0.43 + j * 1.55 + d * 0.016)
    const col = j % 4 === 0 ? '#ffca83' : bright < 0.36 ? '#5295b4' : j % 2 ? '#a9f0ff' : service.light
    poly(
      [
        P(dir * u, glass, H * 0.75),
        P(dir * v, glass, H * 0.75),
        P(dir * v, glass, H * 0.518),
        P(dir * u, glass, H * 0.518),
      ],
      col
    )
    const dot = P(dir * (u + v) * 0.5, glass * 1.01, H * 0.527)
    c.fillStyle = '#133248'
    c.beginPath()
    c.arc(dot[0], dot[1], h * 0.046, 0, PI * 2)
    c.fill()
    if (j === 1 || j === count - 2) {
      line(P(u * dir, glass, H * 0.857), P(u * dir, glass, H * 0.239), '#07233d', 0.7)
      line(P(v * dir, glass, H * 0.857), P(v * dir, glass, H * 0.239), '#a5dbd6', 0.58)
    }
  }
  for (const u of [-0.74, -0.44, -0.14]) {
    const a = len * 0.24 * u * dir
    line(P(a - 2, -R * 0.45, H), P(a - 2, R * 0.31, H), '#496b81', 1.37)
  }
  line(
    P(-L + 2, -far * 0.66, H * 0.974),
    P(dir === 1 ? shoulder : L - 2, -far * 0.66, H * 0.974),
    '#ffe1bf',
    0.77
  )
  const centre = section(stations[1], 0.795, 0.9)
  pool(c, centre[0], centre[1], h * 0.42, '49,195,229', 0.33)
  if (cap) {
    const tip = stations.at(-2)
    if (near)
      poly(
        [
          section(tip, -0.81, 0.11),
          section(tip, 0.8, 0.11),
          section(tip, 0.96, 0.692),
          section(tip, 0.17, 1),
          section(tip, -0.83, 0.73),
        ],
        '#153341'
      )
    const tint = light ? '78,219,255' : '255,63,17'
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (const r of [-1, 1]) {
      if (!near && r === -1) continue
      const [a, b] = section(tip, r * 0.763, 0.66)
      c.fillStyle = light ? '#f7ffff' : '#ff4623'
      c.beginPath()
      c.ellipse(a, b, 1.85, 1.42, 0, 0, PI * 2)
      c.fill()
      pool(c, a, b, light ? 22 : 12, tint, 0.95)
      if (light) pool(c, a, b, 8, '190,251,255', 0.95)
      if (light) {
        const [v, w] = P(dir * (L + 53), r * R * 0.65, 0)
        const [v1, w1] = P(dir * (L + 53), r * R * 1.25, H * 0.52)
        const beam = c.createLinearGradient(a, b, v, w)
        beam.addColorStop(0, '#c4ffffca')
        beam.addColorStop(1, '#54ceff00')
        poly(
          [
            [a, b],
            [v, w],
            [v1, w1],
            [v, w1 - 2],
          ],
          beam
        )
      }
    }
    c.restore()
  }
}
// Cache the fixed bridge on camera changes. It sits below traffic and moves
// with the city plate, including the parallax of the background camera.
export function layTrack(parent, s) {
  const spec = s.level === 4 ? cityFraming(s.w / s.h) : s.portrait ? vertical : panorama
  const bottom = document.createElement('canvas')
  const moving = s.level === 4 ? document.createElement('canvas') : null
  const layers = moving ? [bottom, moving] : [bottom]
  const scale = s.level === 4 ? Math.max(s.w / spec.width, s.h / spec.height) * 1.025 : 0
  const w = scale ? spec.width * scale : s.w,
    h = scale ? spec.height * scale : s.h
  for (const layer of layers) {
    layer.setAttribute('aria-hidden', 'true')
    layer.className = 'transit'
    const cap = layer === moving ? 1200000 : 1700000
    const k = Math.min(1.1, Math.sqrt(cap / (spec.width * spec.height)))
    layer.width = Math.round(spec.width * k)
    layer.height = Math.round(spec.height * k)
    layer.style.cssText =
      'position:absolute;pointer-events:none;left:50%;top:50%;transform:translate(-50%,-50%);width:' +
      w +
      'px;height:' +
      h +
      'px'
    layer.getContext('2d').setTransform(layer.width / spec.width, 0, 0, layer.height / spec.height, 0, 0)
    parent.appendChild(layer)
  }
  viaduct(bottom.getContext('2d'), spec)
  const city = moving?.getContext('2d')
  return {
    draw(c, s, t) {
      if (city) city.clearRect(0, 0, spec.width, spec.height)
      return drawRail(city || c, spec, t, city ? spec.width : s.w, city ? spec.height : s.h)
    },
    close() {
      for (const layer of layers) {
        layer.remove()
        layer.width = layer.height = 1
      }
    },
  }
}
function drawRail(c, spec, t, w, h) {
  const path = track(spec)
  const { coaches, d, service } = passage(spec, t)
  if (!coaches.length) return d
  c.save()
  c.scale(w / spec.width, h / spec.height)
  behindBuildings(c, spec)
  for (const { j, pos, x, y, s } of coaches) {
    const local = {
      at(q) {
        const [a, b] = path.at(q)
        return [(a - x) / s, (b - y) / s]
      },
    }
    c.save()
    c.translate(x, y - 0.8 * s)
    c.scale(s, s)
    c.save()
    c.translate(0, 2.2)
    c.scale(1, 0.274)
    pool(c, 0, 0, 53, '0,5,19', 0.97)
    c.restore()
    wagon(c, local, pos, spacing, 25.7, j === 0, j === service.cars - 1, 1, t, service)
    if (!j) {
      const [u, v] = local.at(pos + spacing * 0.5)
      c.save()
      c.globalCompositeOperation = 'lighter'
      pool(c, u, v - 8, 19, '68,201,255', 0.7)
      c.translate(u, v - 8)
      c.scale(1, 0.09)
      pool(c, 0, 0, 45, '142,231,255', 0.72)
      c.restore()
    }
    c.save()
    c.translate(0, 3.3)
    c.scale(1, 0.185)
    pool(c, 0, 0, 35, j ? '67,192,248' : '89,222,255', j ? 0.21 : 0.52)
    c.restore()
    c.restore()
  }
  c.restore()
  return d
}
const starLights = []
function spark(color) {
  if (starLights[color]) return starLights[color]
  const can = document.createElement('canvas')
  can.width = can.height = 40
  const ctx = can.getContext('2d')
  pool(ctx, 20, 20, 20, color, 0.77)
  ctx.fillStyle = '#f5f9ff'
  ctx.fillRect(18, 18, 4, 4)
  starLights[color] = can
  return can
}
export function starlight(c, s, t, m, stars) {
  const { w, h, portrait: p } = s
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let j = 0; j < stars.length; j++) {
    const [x, y, z, phase] = stars[j],
      depth = 0.13 + z * z
    const u = ((x + t * (0.00132 + 0.009 * depth) + 1.06) % 1.12) - 0.06
    const v =
      y * (p ? 0.442 : 0.681) -
      u * 0.153 +
      0.058 * sin(u * 2.3 + phase) +
      0.077 * depth * sin(t * 0.074 + phase)
    const edge = limb(u, p),
      k = clamp((edge - v) * 12)
    if (k < 0.04 || v < 0 || u > (p ? 1 : 0.78)) continue
    const xx = w * u + m.x * depth * 33,
      yy = v * h + m.y * depth * 18
    const energy = (0.64 + 0.19 * sin(phase + t * (0.63 + z)) + 0.17 * cos(t * 0.994 + phase)) * k
    c.globalAlpha = energy
    if (z > 0.763) {
      const r = (z - 0.72) * 26 + 1.3
      c.drawImage(
        spark(j % 9 === 0 ? '255,175,109' : j % 4 === 0 ? '188,132,255' : '104,183,255'),
        xx - r,
        yy - r,
        2 * r,
        2 * r
      )
    } else {
      c.fillStyle = j % 7 ? '#9bd8ff' : '#ffcf90'
      const size = 0.67 + depth * 1.49
      c.fillRect(xx, yy, size, size)
    }
  }
  // Short trails seen against the dark sky only.
  for (let i = 0; i < 2; i++) {
    const cycle = (t + i * 6.635 + 4.62) / (i ? 17.372 : 13.264),
      x = cycle - Math.floor(cycle)
    if (x > 0.103) continue
    const u = x / 0.103
    const xx = (i ? 0.592 : 0.382) - u * 0.238,
      yy = (i ? 0.006 : 0.097) + u * 0.203
    if (yy > limb(xx, p)) continue
    const x1 = w * xx,
      y1 = h * yy,
      x2 = x1 + w * 0.075,
      y2 = y1 - h * 0.062
    const trace = c.createLinearGradient(x1, y1, x2, y2)
    trace.addColorStop(0, '#e9fcff')
    trace.addColorStop(1, '#8badff00')
    c.globalAlpha = sin(PI * u) * 0.8
    c.lineWidth = 1.23
    c.strokeStyle = trace
    c.beginPath()
    c.moveTo(x1, y1)
    c.lineTo(x2, y2)
    c.stroke()
    pool(c, x1, y1, 8, '120,215,255', 0.94)
  }
  c.restore()
}

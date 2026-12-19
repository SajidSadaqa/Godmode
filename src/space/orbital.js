import { spot } from './flame.js'
import { randomAt } from './galactic.js'
const { PI, sin, cos, sqrt, max, min, abs, hypot, pow, exp, atan2 } = Math
const tau = 2 * PI
export const materials = [
  { name: 'ocean', tone: [0.16, 0.59, 1.28], roll: -0.244, spin: 0.061 },
  { name: 'dune', tone: [1.14, 0.81, 0.49], roll: 0.341, spin: 0.075 },
  { name: 'storm', tone: [1.23, 0.82, 0.58], roll: -0.122, spin: 0.082 },
  { name: 'oxide', tone: [1.44, 0.47, 0.184], roll: 0.274, spin: 0.047 },
  { name: 'ice', tone: [0.224, 0.544, 1.35], roll: -0.307, spin: 0.059 },
]
export const mapFiles = ['ocean', 'clouds', 'night', 'storm', 'dune', 'oxide', 'ice', 'rings']
const norm = (x, y, z) => {
  const q = hypot(x, y, z) || 1
  return [x / q, y / q, z / q]
}
const particles = Float32Array.from({ length: 1240 * 5 }, randomAt(724030))
function ellipse(point, origin, d, mult) {
  const u = point[0] * origin.w - origin.x,
    v = point[1] * origin.h - origin.y
  const roll = origin.portrait ? 0.124 : -0.193
  const c = cos(roll),
    s = sin(roll)
  const x = c * u + s * v,
    y = c * v - s * u
  const squash = origin.portrait ? 1.36 : 0.531
  const r = hypot(x, y / squash)
  return { a: atan2(y / squash, x), r: r * mult, b: squash * r * mult, c, s, roll }
}
function along(o, f) {
  return [o.r * o.c * cos(f) - o.b * o.s * sin(f), o.r * o.s * cos(f) + o.b * o.c * sin(f)]
}
// A camera tracking a reference orbit. The relative angular speed determines
// drift in frame. Motion is continuous within each flight or point of interest.
export function ephemeris(s, t, m, focus) {
  const { w, h, portrait, level } = s,
    d = min(w, h)
  const globe = level === 3,
    tilt = m.pitch
  const lens = 1 + focus * 1.39,
    travel = 1 + focus * 4.15
  const sun = {
    x: w * 0.5,
    y: h * (portrait ? 0.486 : 0.493),
    w,
    h,
    portrait,
    r: d * (portrait ? 0.147 : 0.128) * lens,
  }
  const bodies = []
  const show = globe ? [{ point: [0.5, 0.48], id: s.selected?.id, picked: true }] : s.arr
  for (let i = 0; i < show.length; i++) {
    const idx = globe ? s.material || 0 : i % materials.length
    const mat = materials[idx],
      o = show[i]
    const orbit = ellipse(globe ? s.originPoint : o.point, sun, d, travel)
    const drift =
      sin(t * (0.116 + 0.016 * idx)) * (0.092 + 0.009 * idx) + 0.061 * sin(m.angle) + m.x * 0.027
    const [dx, dy] = along(orbit, orbit.a + drift)
    const x = globe ? w * 0.5 : sun.x + dx,
      y = globe ? h * 0.48 : sun.y + dy
    const ring = mat.name === 'dune'
    const r = globe
      ? min(h * (ring ? 0.304 : 0.355), w * (ring ? 0.254 : 0.462))
      : d *
        (portrait ? [0.091, 0.071, 0.066, 0.057][i] : [0.091, 0.069, 0.061, 0.045, 0.047][i]) *
        (o.picked ? 1.081 : 1) *
        lens
    const z = ([-0.13, 0.081, -0.099, 0.091, -0.018][idx] + sin(t * 0.107) * 0.015) * d * travel
    const light = norm(-dx, dy, -z)
    const roll = mat.roll + 0.022 * sin(t * 0.21 + idx) + m.x * 0.062
    const tip = ring ? 0.418 + 0.076 * sin(0.193 * t) + 0.123 * tilt : 0.107 + tilt * 0.49 + 0.062 * m.y
    const lon = [0.57, 0.062, 0.37, 0.71, 0.14][idx] + (t * mat.spin + m.angle + 0.153 * m.x) / tau
    const axis = [-sin(roll) * cos(tip), cos(roll) * cos(tip), sin(tip)]
    const power = globe ? 1.16 : min(1.35, 0.94 + (0.16 * d) / max(0.23 * d, hypot(dx, dy, z)))
    bodies.push({
      idx,
      name: mat.name,
      tone: mat.tone,
      orbit,
      point: o.point,
      picked: o.picked,
      x,
      y,
      z,
      r,
      light,
      axis,
      roll,
      tip,
      lon,
      power,
      ring,
      globe,
    })
  }
  return { sun, bodies }
}
export function systemDust(c, s, t, plan, near, focus) {
  const { sun, bodies } = plan
  const { w, h } = s,
    d = min(w, h)
  const ratio = s.portrait ? 1.36 : 0.531,
    rot = s.portrait ? 0.124 : -0.193
  const scale = 1 + focus * 4.15
  const ct = cos(rot),
    st = sin(rot)
  c.save()
  c.translate(sun.x, sun.y)
  c.rotate(rot)
  if (!near) {
    c.lineWidth = 0.84
    for (const b of bodies) {
      c.beginPath()
      c.ellipse(0, 0, b.orbit.r, b.orbit.b, 0, 0, tau)
      c.strokeStyle = b.picked ? '#ffdda349' : '#bad3ed27'
      c.stroke()
    }
  }
  const middle = d * (s.portrait ? 0.416 : 0.516)
  // Belt particles orbit at different speeds. Grain size, apparent streak
  // length and illumination depend on radius and depth.
  for (let i = 0; i < particles.length; i += 5) {
    const q = particles[i],
      z = particles[i + 1],
      temp = particles[i + 2],
      depth = particles[i + 3],
      grain = particles[i + 4]
    const R = middle * scale * (1 + (q - 0.5) * (0.17 + depth * depth * 0.63))
    const omega = 0.106 * ((middle * scale) / R) ** 1.5
    const a = t * omega + z * tau
    const back = sin(a) < 0
    if (near === back) continue
    const x = R * cos(a),
      y = R * (ratio * sin(a) + (temp - 0.5) * 0.085 * q)
    const xx = sun.x + x * ct - y * st,
      yy = sun.y + x * st + y * ct
    if (xx < 0 || yy < 0 || xx > w || yy > h) continue
    if (near) {
      let hidden = false
      for (const b of bodies)
        if ((xx - b.x) ** 2 + (yy - b.y) ** 2 < b.r * b.r) {
          hidden = true
          break
        }
      if (hidden) continue
    }
    const k = (0.762 + 0.252 * sin(a)) * (0.286 + pow(grain, 5) * 1.52) * scale
    c.fillStyle = temp < 0.27 ? '#9eacc2' : temp < 0.76 ? '#d6baa1' : '#fae5c8'
    c.globalAlpha = (1 - focus) * (0.25 + 0.49 * grain) * (0.74 + 0.26 * sin(t * 0.63 + temp * 15))
    c.fillRect(x, y, k, k * 0.86)
    if (grain > 0.956 && k > 1.23) {
      c.fillStyle = '#ffe4a0'
      c.fillRect(x + (x < 0 ? k * 0.62 : 0), y, 0.41, k * 0.81)
    }
  }
  c.restore()
}
export function orbitLight(c, b) {
  // Falloff outside the air column. The near limb is determined by the same
  // world-space direction used in both surface shaders.
  const { x, y, r, tone, light: l } = b
  const col = tone.map((v) => min(255, Math.round(v * 214))).join(',')
  c.save()
  c.globalCompositeOperation = 'lighter'
  const k = c.createRadialGradient(x, y, r * 0.965, x, y, r * 1.574)
  for (const [pos, a] of [
    [0, 0.234],
    [0.064, 0.096],
    [0.159, 0.049],
    [0.47, 0.013],
    [1, 0],
  ])
    k.addColorStop(pos, 'rgba(' + col + ',' + a + ')')
  c.fillStyle = k
  c.fillRect(x - r * 1.58, y - r * 1.58, 3.16 * r, 3.16 * r)
  spot(c, x + l[0] * r * 0.78, y - l[1] * r * 0.78, r * 0.98, col, 0.174)
  c.restore()
}
export function orbitGold(c, b, t, i, back) {
  const r = b.r * (1.34 + 0.12 * (i % 3)),
    a = t * (0.372 - 0.033 * i) + i * 2.34
  const tilt = -0.386 + i * 0.082
  if (sin(a) < 0 !== back) return
  const v = r * 0.278 * sin(a)
  const x = b.x + cos(a) * r * cos(tilt) - v * sin(tilt),
    y = b.y + cos(a) * r * sin(tilt) + v * cos(tilt)
  const radius = max(1.18, b.r * (b.globe ? 0.0121 : 0.037))
  const light = c.createRadialGradient(
    x + radius * b.light[0] * 0.63,
    y - radius * b.light[1] * 0.63,
    0,
    x,
    y,
    radius
  )
  light.addColorStop(0, '#ffffff')
  light.addColorStop(0.32, '#dad6d0')
  light.addColorStop(0.76, '#595458')
  light.addColorStop(1, '#100f17')
  c.fillStyle = light
  c.beginPath()
  c.arc(x, y, radius, 0, tau)
  c.fill()
}

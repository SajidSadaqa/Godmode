// A common orbital model for the shader and canvas paths. Angles are in
// radians, lengths in fractions of a galactic radius, time in seconds.
const { PI, sin, cos, min, max, exp, pow, log, abs, sqrt } = Math,
  TAU = 2 * PI
export function randomAt(seed) {
  let v = seed | 0
  return () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function stellarData(warm, n) {
  const rand = randomAt(warm ? 5764 : 432)
  const norm = () => rand() + rand() + rand() - 1.5
  const d = warm ? -1 : 1,
    phi = warm ? 1.2 : -0.18
  const data = new Float32Array(n * 8)
  for (let i = 0; i < n; i++) {
    const r = 0.014 + pow(rand(), 1.29) * 0.985
    const cluster = rand() > 0.23
    const az = cluster
      ? d * (3.61 * log(0.115 + r) + 0.46 * r) +
        phi +
        (rand() < 0.5 ? 0 : PI) +
        norm() * (0.21 + rand() * 0.81)
      : rand() * TAU
    const z = norm() * (cluster ? 0.052 + 0.041 * (1 - r) : 0.173)
    const speed = d * (0.075 + 0.176 * (1 - r) ** 2.6) * (0.89 + rand() * 0.23)
    const luminous = pow(rand(), 4),
      energy = 1 - max(0, r - 0.62) * 2.18
    const size = (0.43 + 1.39 * luminous) * energy
    const power = (0.31 + 0.42 * rand() + 0.24 * luminous) * energy
    data.set([r, az, z, speed, size, power, rand(), rand() * TAU], 8 * i)
  }
  return data
}
export function profile(s, t, m, warm, mini = false) {
  const { w, h, portrait: p } = s
  const x = mini ? (p ? 0.234 : 0.132) : p ? (warm ? 0.46 : 0.6) : warm ? 0.726 : 0.296
  const y = mini ? (p ? 0.161 : 0.155) : p ? (warm ? 0.726 : 0.296) : warm ? 0.54 : 0.4
  const size = mini
    ? min(w * (p ? 0.347 : 0.183), h * (p ? 0.185 : 0.344))
    : p
      ? min(w * 0.764, h * 0.415)
      : min(w * 0.339, h * 0.71)
  const tilt = mini ? 0.402 : warm ? 0.674 : 0.498
  const roll = mini ? -0.27 : warm ? -0.412 : 0.235
  const dir = warm ? -1 : 1
  const phase = dir * (t * (warm ? 0.078 : 0.092) + 0.046 * sin(0.49 * t))
  const orbit = phase + m.angle * (mini ? 0.085 : 0.89)
  const arrival = mini || s.reduced ? 0 : exp(-t * 3.4) * cos(3 * t)
  const yaw = roll + 0.044 * sin(0.158 * t + (warm ? 0.41 : 0)) + m.x * 0.119 + m.angle * 0.076
  const inc = min(
    0.93,
    max(
      0.22,
      tilt + (mini ? 0.012 : 0.052) * cos(0.238 * t + (warm ? 1.37 : 0.3)) + 0.28 * m.y + 0.32 * m.pitch
    )
  )
  const radius = size * (1 + 0.018 * sin(0.34 * t)) * (1 - 0.072 * arrival)
  return { x: x * w, y: y * h, roll: yaw, inc, r: radius, orbit, dir }
}
const cached = {}
export function galaxyTexture(warm, mini = false) {
  const name = mini ? 'azur-small' : warm ? 'auric' : 'azur'
  if (!cached[name]) {
    const img = new Image()
    img.src = '/scenes/' + name + '.webp'
    cached[name] = img
  }
  return cached[name]
}
function sparkle(r, g, b) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d'),
    fill = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [u, v] of [
    [0, 1],
    [0.08, 0.97],
    [0.158, 0.415],
    [0.25, 0.183],
    [0.48, 0.072],
    [1, 0],
  ])
    fill.addColorStop(u, 'rgba(' + r + ',' + g + ',' + b + ',' + v + ')')
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, 64, 64)
  return c
}
const bright =
  typeof document === 'undefined'
    ? []
    : [sparkle(88, 173, 255), sparkle(255, 183, 126), sparkle(246, 240, 255), sparkle(232, 126, 255)]
const cache = [stellarData(false, 1536), stellarData(true, 1536)]
export function galaxyCanvas(c, s, t, m, warm, mini = false) {
  const d = profile(s, t, m, warm, mini),
    map = galaxyTexture(warm, mini)
  if (!map.complete || !map.naturalWidth) return
  const r = d.r
  if (!map.clean) {
    const z = min(map.naturalWidth, mini ? 485 : 1152),
      o = document.createElement('canvas')
    o.width = o.height = z
    const g = o.getContext('2d', { willReadFrequently: true })
    g.drawImage(map, 0, 0, z, z)
    g.globalCompositeOperation = 'destination-in'
    const mask = g.createRadialGradient(z * 0.5, z * 0.5, 0, z * 0.5, z * 0.5, 0.5 * z)
    mask.addColorStop(0, '#fff')
    mask.addColorStop(0.57, '#fff')
    mask.addColorStop(0.81, 'rgba(255,255,255,.67)')
    mask.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = mask
    g.fillRect(0, 0, z, z)
    // Store gas opacity once. Opaque black pixels outside the arms would
    // otherwise need a screen blend of the entire viewport on every frame.
    if (!mini) {
      const img = g.getImageData(0, 0, z, z),
        rgb = img.data
      for (let i = 0; i < rgb.length; i += 4) {
        const high = max(rgb[i], rgb[i + 1], rgb[i + 2])
        if (!high) {
          rgb[i + 3] = 0
          continue
        }
        const k = 255 / high
        rgb[i + 3] = rgb[i + 3] / k
        rgb[i] *= k
        rgb[i + 1] *= k
        rgb[i + 2] *= k
      }
      g.putImageData(img, 0, 0)
    }
    map.clean = o
  }
  c.save()
  c.translate(d.x, d.y)
  c.rotate(d.roll)
  if (mini) {
    // Occlude the fixed illustration inside the moving nucleus.
    const fog = c.createRadialGradient(0, 0, 0, 0, 0, r)
    fog.addColorStop(0, '#020614')
    fog.addColorStop(0.38, '#040617eb')
    fog.addColorStop(0.93, '#02061000')
    c.save()
    c.scale(1, 0.596)
    c.fillStyle = fog
    c.fillRect(-r, -r, r * 2, r * 2)
    c.restore()
  }
  c.globalCompositeOperation = mini ? 'screen' : 'source-over'
  c.save()
  c.scale(1, d.inc)
  c.rotate(d.orbit)
  c.globalAlpha = mini ? 0.76 : 0.93
  c.drawImage(map.clean, -r, -r, 2 * r, 2 * r)
  // Broader, slower dust halo. The projected stars are separate particles.
  if (!mini && s.budget !== 2) {
    c.rotate(-d.orbit * 0.39 - 0.2 * d.dir)
    c.globalAlpha = 0.086
    c.drawImage(map.clean, -1.129 * r, -1.129 * r, r * 2.258, r * 2.258)
  }
  c.restore()
  c.globalCompositeOperation = 'lighter'
  const index = warm ? 1 : 0
  const points = cache[index]
  const jmax = mini ? 279 : s.budget === 2 ? 714 : 1080
  const mag = Math.min(1.65, Math.max(0.63, r / 550))
  const depth = Math.sqrt(1 - d.inc * d.inc)
  const scale = m.angle * (mini ? 0.085 : 0.89)
  for (let j = 0; j < jmax; j++) {
    const i = j * 8,
      R = points[i],
      A = points[i + 1] + t * points[i + 3] + scale,
      Z = points[i + 2]
    const y0 = R * sin(A),
      persp = r / (1 + 0.177 * (y0 * depth + Z * d.inc))
    const x = R * cos(A) * persp,
      y = (y0 * d.inc - Z * depth) * persp
    const temp = points[i + 6],
      k = points[i + 4] * mag,
      alpha = points[i + 5]
    const ix = temp > 0.91 ? 3 : temp > 0.643 ? 2 : index
    c.globalAlpha = min(1, alpha * (0.84 + 0.15 * sin(t * 0.94 + points[i + 7])))
    if (k > 0.95 || j % 13 === 0) {
      const w = k * (j % 13 === 0 ? 9 : 4.79)
      c.drawImage(bright[ix], x - w, y - w, 2 * w, 2 * w)
    } else {
      c.fillStyle = ix === 0 ? '#8cd8ff' : ix === 1 ? '#ffcc9a' : '#ebd4fa'
      c.fillRect(x, y, k + 0.43, k + 0.43)
    }
  }
  c.restore()
}
const trailSeeds = Float32Array.from({ length: 640 * 4 }, randomAt(930))
export function bridge(c, s, t, m) {
  const { w, h, portrait } = s
  const a = profile(s, t, m, false),
    b = profile(s, t, m, true)
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dist = Math.hypot(dx, dy)
  const unit = Math.min(w, h)
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.translate(a.x, a.y)
  c.rotate(Math.atan2(dy, dx))
  // Tidal streams curve out of the near arms. The endpoints orbit their own core.
  for (let j = 0; j < (s.budget === 2 ? 330 : 560); j++) {
    const u = (trailSeeds[j * 4] + 0.03 * t * (0.69 + 0.67 * trailSeeds[j * 4 + 2])) % 1
    const v = trailSeeds[j * 4 + 1],
      q = trailSeeds[j * 4 + 2],
      k = trailSeeds[j * 4 + 3]
    const fall = sin(PI * u) ** 1.8
    const amp = 0.092 + 0.045 * sin(t * 0.254)
    const swell = unit * (0.013 + 0.062 * q ** 3)
    const x = u * dist
    const y =
      unit * amp * sin(TAU * u + 0.48 * sin(t * 0.337)) * (1.02 - 0.38 * fall) +
      swell * (v - 0.5) * 2 +
      unit * 0.022 * m.y
    const width = (2 + q * q * 17) * (portrait ? 0.82 : 1)
    c.globalAlpha = (0.13 + 0.29 * k) * fall
    c.drawImage(bright[u < 0.25 ? 0 : u > 0.75 ? 1 : 3], x - width, y - width, width * 2, width * 2)
  }
  c.restore()
}

// Software fallback. Project the sphere once into a normal/UV table, then
// sample moving longitudes, relight the terminator, and update the cloud mask.
const { max, min, round, abs, sqrt, sin, cos, pow, atan2, asin, PI, hypot } = Math
const tau = PI * 2
function read(image, w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(image, 0, 0, w, h)
  return { data: g.getImageData(0, 0, w, h).data, w, h }
}
function pixels(k) {
  const n = k * k
  const C = document.createElement('canvas')
  C.width = k
  C.height = k
  const ctx = C.getContext('2d'),
    img = ctx.createImageData(k, k)
  const nx = new Float32Array(n),
    ny = new Float32Array(n),
    nz = new Float32Array(n),
    rim = new Float32Array(n)
  const u = new Float32Array(n),
    v = new Float32Array(n),
    ids = new Uint32Array(n)
  let count = 0
  for (let py = 0, i = 0; py < k; py++)
    for (let px = 0; px < k; px++, i++) {
      const x = ((px + 0.5) * 2) / k - 1,
        y = 1 - ((py + 0.5) * 2) / k,
        s = 1 - x * x - y * y
      if (s < 0) continue
      nx[i] = x
      ny[i] = y
      nz[i] = sqrt(s)
      rim[i] = pow(1 - nz[i], 2.83)
      ids[count++] = i
      img.data[i * 4 + 3] = min(255, k * s * 111)
    }
  return { C, ctx, img, nx, ny, nz, rim, u, v, ids, count, tip: 1000 }
}
function ring(c, b, back, rings) {
  const { x, y, r, roll, tip, light: l } = b
  const cs = cos(roll),
    sn = sin(roll),
    a = sin(tip)
  const along = cs * l[0] + sn * l[1],
    across = (sn * l[0] - cs * l[1]) * a + l[2] * cos(tip)
  const phi = atan2(-across, -along),
    strength = hypot(along, across)
  const middle = phi < 0 ? phi + tau : phi
  c.save()
  c.translate(x, y)
  c.rotate(-roll)
  c.scale(1, a)
  const n = b.globe ? 195 : r < 27 ? 39 : 74
  const size = (r * 1.135) / n,
    phase = back ? PI : 0
  c.lineWidth = size * 1.165
  for (let i = 0; i < n; i++) {
    const q = i / n,
      radius = 1.18 + q * 1.135,
      R = radius * r
    const gap = q > 0.675 && q < 0.729 ? 0.11 : q < 0.082 ? 0.21 : 1
    const detail = 0.881 + 0.162 * sin(q * 461) + 0.096 * cos(253 * q)
    const value = 0.535 + 0.161 * sin(q * 84) + 0.087 * cos(q * 135) + 0.093 * sin(267 * q)
    const j = Math.min(511, Math.floor(q * 512)) * 4
    const optical = rings ? rings.data[j + 3] / 255 : value
    const opacity = min(1, max(0.032, optical * gap * detail * 1.17))
    c.globalAlpha = opacity
    c.strokeStyle = rings
      ? rings.palette[j / 4]
      : q < 0.42
        ? '#bea68a'
        : q > 0.712
          ? '#c8b69a'
          : '#ffe3b6'
    c.beginPath()
    c.arc(0, 0, R, phase, phase + PI)
    c.stroke()
    // A ray to the Sun intersects the planet when its closest approach
    // lies within a unit radius. The shadow narrows at the outer edge.
    const threshold = sqrt(1 - 1 / (radius * radius))
    if (strength <= threshold) continue
    const width = Math.acos(threshold / strength)
    c.globalAlpha = opacity * 0.902
    c.strokeStyle = '#040911'
    for (let k = -1; k <= 1; k++) {
      const mid = middle + k * tau
      const from = max(phase, mid - width),
        to = min(phase + PI, mid + width)
      if (from < to) {
        c.beginPath()
        c.arc(0, 0, R, from, to)
        c.stroke()
      }
    }
  }
  c.restore()
}
function shade(g, b, table, images, clock) {
  const { nx, ny, nz, u, v, ids, count, img, ctx, C, rim } = table
  const { light, axis, roll, tip, lon, power, tone, globe } = b
  const earth = b.name === 'ocean'
  const [lx, ly, lz] = light,
    [ax, ay, az] = axis
  const sl = ax * lx + ay * ly + az * lz
  const tex = images[b.name],
    day = tex.data,
    night = images.night?.data,
    clouds = images.clouds?.data
  const w = tex.w,
    h = tex.h,
    mask = w - 1
  const r0 = cos(roll),
    r1 = sin(roll),
    t0 = cos(tip),
    t1 = sin(tip)
  if (abs(table.tip - tip) > 0.009 || abs(table.roll - roll) > 0.012) {
    table.tip = tip
    table.roll = roll
    for (let p = 0; p < count; p++) {
      const i = ids[p],
        x = nx[i],
        y = ny[i],
        z = nz[i]
      const side = x * r0 + y * r1,
        a = y * r0 - x * r1
      u[i] = w * (1.5 + atan2(side, z * t0 - a * t1) / tau)
      v[i] = min(h - 1, max(0, (0.5 - asin(max(-1, min(1, a * t0 + z * t1))) / PI) * h))
    }
  }
  const plus = ((lon % 1) + 1) * w
  const cloudPhase = clock * 0.000401 * w
  const data = img.data,
    invHalf = 1 / hypot(lx, ly, lz + 1)
  const [cr, cg, cb] = tone
  for (let p = 0; p < count; p++) {
    const i = ids[p],
      x = nx[i],
      y = ny[i],
      z = nz[i],
      addr = i * 4
    const l = lx * x + ly * y + lz * z
    let a = max(0.01, min(1, l * 8 + 0.48))
    let lux = sqrt(max(0, l * 0.955 + 0.035)) * power * a
    if (b.ring && abs(sl) > 0.01) {
      const k = -(x * ax + y * ay + z * az) / sl
      if (k > 0) {
        const d = 1 + 2 * k * l + k * k
        if (d > 1.5 && d < 5.08) lux *= d > 3.6 && d < 3.97 ? 0.79 : 0.32
      }
    }
    const U = u[i] + plus,
      V = (v[i] | 0) * w,
      j = (V + ((U | 0) & mask)) * 4
    const weight = U - (U | 0),
      next = (V + ((U + 1) & mask)) * 4
    let red = day[j] + (day[next] - day[j]) * weight
    let green = day[j + 1] + (day[next + 1] - day[j + 1]) * weight
    let blue = day[j + 2] + (day[next + 2] - day[j + 2]) * weight
    const haze = (0.244 + max(-0.12, l) * 0.75) * rim[i]
    if (earth) {
      const off = (V + (((U | 0) + w / 2) & mask)) * 4
      const off1 = (V + (((U | 0) + 1 + w / 2) & mask)) * 4
      const cloudU = U + cloudPhase + w * 0.5
      const c0 = clouds[(V + ((cloudU | 0) & mask)) * 4]
      const c1 = clouds[(V + ((cloudU + 1) & mask)) * 4]
      const cl = (c0 + (c1 - c0) * (cloudU - (cloudU | 0))) / 255
      const cloud = min(1, cl * 1.16)
      const water = min(1, max(0, (blue - red) * 0.026))
      const n = night[off] + (night[off1] - night[off]) * weight
      const lights = (1 - a) * min(1.36, max(0, (n - 16) * 0.012)) * (1 - cloud * 0.56)
      const shine = max(0, (l + z) * invHalf)
      const spec = shine > 0.932 ? water * (1 - cloud) * pow(shine, 112) * lux : 0
      const base = (1 - cloud) * lux
      const air = (0.049 + 0.15 * rim[i]) * a
      const global = 0.025 + base
      red = red * global + 250 * lights + 235 * cloud * lux + 157 * spec + 19 * air
      green = green * global + 153 * lights + 239 * cloud * lux + 143 * spec + 74 * air
      blue = blue * global + 64 * lights + 249 * cloud * lux + 134 * spec + 231 * air
    } else {
      red *= 0.034 + lux
      green *= 0.048 + lux * 0.953
      blue *= 0.077 + lux * 0.891
    }
    data[addr] = red + 212 * haze * cr + 1
    data[addr + 1] = green + 218 * haze * cg + 3
    data[addr + 2] = blue + 236 * haze * cb + 8
  }
  ctx.putImageData(img, 0, 0)
  if (b.ring) ring(g, b, true, images.rings)
  g.drawImage(C, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2)
  if (b.ring) ring(g, b, false, images.rings)
}
export function planetCanvas(canvas, assets, s) {
  const maps = {},
    cache = []
  const c = canvas.getContext('2d')
  const dim = s.level === 2 ? 512 : 2048
  for (const [name, image] of Object.entries(assets)) {
    if (name === 'deep') continue
    if (name === 'rings') {
      const band = (maps.rings = read(image, 512, 1))
      band.palette = Array.from({ length: 512 }, (_, j) => {
        const k = 0.913 + 0.071 * sin(j * 0.079) + 0.04 * sin(j * 0.91)
        return (
          'rgb(' +
          [0, 1, 2].map((i) => round(band.data[4 * j + i] * k * [1, 0.962, 0.925][i])).join(',') +
          ')'
        )
      })
      continue
    }
    const w = name === 'ocean' || name === 'clouds' || name === 'night' ? dim : Math.min(dim, 1024)
    maps[name] = read(image, w, w / 2)
  }
  let key = '',
    cap = 598,
    load = 0,
    draws = 0,
    hadBodies = true
  return {
    draw(s, plan, t) {
      const id = s.w + '/' + s.h
      if (key !== id) {
        const scale = min(1.26, devicePixelRatio, sqrt(1320000 / (s.w * s.h)))
        canvas.width = round(s.w * scale)
        canvas.height = round(s.h * scale)
        c.setTransform(canvas.width / s.w, 0, 0, canvas.height / s.h, 0, 0)
        key = id
      }
      if (hadBodies) c.clearRect(0, 0, s.w, s.h)
      hadBodies = false
      const then = performance.now()
      for (const [i, b] of plan.bodies.entries()) {
        if (b.x + b.r * 2.5 < 0 || b.y + b.r * 2.5 < 0 || b.x - b.r * 2.5 > s.w || b.y - b.r * 2.5 > s.h)
          continue
        hadBodies = true
        const size = b.globe
          ? min(s.reduced ? 705 : cap, max(246, round(b.r * 2.12)))
          : min(224, max(74, round(b.r * 2.24)))
        if (!cache[i] || abs(cache[i].C.width - size) > 12) cache[i] = pixels(size)
        shade(c, b, cache[i], maps, t)
      }
      if (!s.reduced && s.level === 3 && cap > 358) {
        load += performance.now() - then
        if (++draws === 21) {
          if (load / draws > 16) cap = max(358, round(cap * 0.832))
          draws = load = 0
        }
      }
    },
    dispose() {
      cache.length = 0
    },
  }
}

// The small planets in the overview share the illuminated spherical texture
// projection with the system. Only a few thousand pixels need to be shaded.
const miniMaps = {}
export function overviewOrbits(refresh) {
  const orbs = [
    ['ice', 171, 0.49, 8, -0.188],
    ['oxide', 288, 0.074, 15, -0.22],
    ['dune', 417, -0.286, 21, 0.317],
    ['storm', 528, 0.102, 13, -0.14],
  ]
  const tables = orbs.map(([name, , , k]) => {
    if (!miniMaps[name]) {
      const photo = new Image()
      photo.src = '/scenes/' + name + '.webp'
      photo
        .decode()
        .then(() => {
          miniMaps[name] = read(photo, 256, 128)
          refresh()
        })
        .catch(() => {})
    }
    return pixels(Math.round(k * 2.5))
  })
  return (c, x, y, scale, t) => {
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    c.rotate(-0.126)
    for (let i = 0; i < orbs.length; i++) {
      const [name, d, phase, r, roll] = orbs[i]
      if (!miniMaps[name]) continue
      const a = phase + 0.241 * sin(t * (0.13 - i * 0.021) + phase * 2)
      const tip = name === 'dune' ? 0.331 + 0.053 * sin(t * 0.24) : 0.062
      const xx = d * cos(a),
        yy = d * sin(a) * 0.179
      c.beginPath()
      c.ellipse(0, 0, d, d * 0.179, 0, -0.96, 1.59)
      c.lineWidth = 0.81
      c.strokeStyle = '#a8d2ff4d'
      c.stroke()
      const norm = 1 / hypot(xx, yy, d * 0.342)
      const light = [-xx * norm, yy * norm, norm * d * 0.342]
      const axis = [-sin(roll) * cos(tip), cos(roll) * cos(tip), sin(tip)]
      const tone = i === 0 ? [0.22, 0.64, 1.32] : [1.2, 0.86, 0.48]
      shade(
        c,
        {
          name,
          x: xx,
          y: yy,
          r,
          light,
          axis,
          roll,
          tip,
          lon: t * (0.02 + i * 0.005) + phase,
          power: 1.286,
          tone,
          globe: false,
          ring: name === 'dune',
        },
        tables[i],
        miniMaps,
        t
      )
    }
    c.restore()
  }
}

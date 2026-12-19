// A camera skimming Earth. Static screen-space intersections with the limb,
// then separate rotating geography, night emission and high cloud layers.
// Orbit controls and illumination stay functional on Canvas 2D.
const { min, max, cos, sin, PI, atan2, asin, sqrt, pow, exp } = Math
const tau = PI * 2
const clamp = (x) => max(0, min(1, x))
const smooth = (x) => {
  const a = clamp(x)
  return a * a * (3 - 2 * a)
}
const wide = [
  [
    [0, 684],
    [91, 591],
    [175, 523],
    [281, 434],
    [375, 365],
    [471, 304],
    [572, 254],
    [690, 208],
    [802, 175],
    [942, 143],
    [1057, 120],
    [1155, 105],
    [1200, 89],
    [1240, 64],
    [1305, -15],
    [1450, -92],
  ],
  [
    [0, 793],
    [120, 730],
    [200, 649],
    [253, 612],
    [312, 616],
    [420, 565],
    [448, 559],
    [466, 552],
    [489, 552],
    [568, 509],
    [677, 486],
    [744, 483],
    [831, 429],
    [930, 389],
    [987, 402],
    [1067, 389],
    [1116, 337],
    [1195, 289],
    [1244, 270],
    [1304, 163],
    [1371, 172],
    [1380, 107],
    [1414, 77],
    [1450, 63],
  ],
]
const tall = [
  [
    [0, 735],
    [68, 674],
    [173, 593],
    [276, 531],
    [373, 485],
    [505, 444],
    [662, 411],
    [769, 390],
    [816, 371],
    [875, 331],
    [916, 274],
    [941, 222],
  ],
  [
    [0, 894],
    [87, 848],
    [132, 816],
    [211, 813],
    [263, 792],
    [298, 741],
    [317, 706],
    [344, 735],
    [438, 729],
    [546, 694],
    [651, 634],
    [706, 659],
    [758, 612],
    [801, 575],
    [848, 521],
    [880, 549],
    [917, 486],
    [941, 440],
  ],
]
function line(path, x) {
  let i = 1
  while (i < path.length - 1 && path[i][0] < x) i++
  const [x0, y0] = path[i - 1],
    [x1, y1] = path[i]
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
}
export function limb(x, portrait = false) {
  return line((portrait ? tall : wide)[0], x * (portrait ? 941 : 1672)) / (portrait ? 1672 : 941)
}
export function cutout(portrait) {
  const [a, b] = portrait ? tall : wide
  const w = portrait ? 941 : 1672,
    h = portrait ? 1672 : 941
  return (
    'polygon(' +
    [...a, ...b.slice().reverse()]
      .map(([x, y]) => ((x * 100) / w).toFixed(2) + '% ' + ((y * 100) / h).toFixed(2) + '%')
      .join(',') +
    ')'
  )
}
const width = 2048,
  height = 1024,
  wrap = width - 1
async function getMap(name) {
  const img = new Image()
  img.src = '/scenes/' + name + '.webp'
  await img.decode()
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, width, height)
  const pixels = ctx.getImageData(0, 0, width, height).data
  c.width = c.height = 1
  return pixels
}
let maps
async function surface() {
  const [day, night, sky] = await Promise.all(['ocean', 'night', 'clouds'].map(getMap))
  const ground = new Uint8ClampedArray(day.length),
    cloud = new Uint8Array(day.length / 4)
  for (let i = 0; i < cloud.length; i++) {
    const j = i * 4,
      d = (i ^ (width >> 1)) * 4
    const water = clamp((day[d + 2] - day[d] - 7) / 27)
    const land = day[d + 1] * 0.45 + day[d] * 0.35 + day[d + 2] * 0.2
    const terrain = clamp((land - 9) / 118)
    const shoal = clamp((day[d + 1] - 9) / 63) * water
    const glow = clamp((night[j] - 18) / 122)
    const blurred =
      (night[j - 4] + night[j + 4] + night[j - width * 4] + night[j + width * 4]) * 0.25 || night[j]
    const light = clamp((night[j] - 29 + (night[j] - blurred) * 1.08) / 173)
    // Store lower-frequency coastline and haze separately from the point lights.
    ground[j] = (terrain * (1 - water * 0.78) + shoal * 0.46) * 255
    ground[j + 1] = light * (1 - water * 0.49) * 255
    ground[j + 2] = water * 167 + shoal * 88
    ground[j + 3] = glow * (1 - water * 0.84) * 255
    cloud[i] = clamp((sky[j] - 19) / 225) * 255
  }
  return { ground, cloud }
}
function view(canvas, s, ctx) {
  const p = s.portrait,
    w = p ? 941 : 1672,
    h = p ? 1672 : 941,
    [top, ground] = p ? tall : wide
  const cap = s.quality === 'full' ? 1616 : s.quality === 'lite' ? 1136 : 1376
  const k = min(p ? cap * 0.67 : cap, max(500, s.w * min(devicePixelRatio, 1.28))) / w
  const W = (canvas.width = Math.round(k * w)),
    H = (canvas.height = Math.round(k * h))
  const image = ctx.createImageData(W, H)
  const n = W * H,
    ids = new Uint32Array(Math.ceil(n * 0.42))
  const uMap = new Float32Array(ids.length),
    vMap = new Float32Array(ids.length),
    rim = new Float32Array(ids.length),
    shade = new Float32Array(ids.length)
  const left = p ? 535 : 699,
    rad = p ? 1190 : 1680
  let size = 0
  for (let px = 0; px < W; px++) {
    const x = (px + 0.5) / k
    const a = line(top, x),
      b = line(ground, x)
    if (!p && x > 1220) continue
    const obscured = smooth((p ? 937 - x : 1216 - x) / (p ? 149 : 255))
    const angle = ((x - left) * 1.64) / rad,
      xx = sin(angle),
      yy = cos(angle)
    for (let py = max(0, Math.floor(a * k)); py < min(H, b * k); py++) {
      const y = (py + 0.5) / k,
        delta = y - a
      const mix = smooth((delta - 6) / 33) * smooth((b - y) / (p ? 67 : 74)) * obscured
      if (mix < 0.003) continue
      const r = 1 - (max(0, delta) * 1.31) / rad
      const z = sqrt(max(0.00001, 1 - r * r))
      const ny = r * yy,
        nx = r * xx
      const tip = p ? -0.52 : -0.48
      const lat = asin(clamp((ny * cos(tip) + z * sin(tip)) * 0.5 + 0.5) * 2 - 1)
      const lon = atan2(nx, z * cos(tip) - ny * sin(tip))
      const index = py * W + px
      image.data[4 * index + 3] = Math.round(255 * mix)
      ids[size] = index
      uMap[size] = width * (1.5 + lon / tau)
      vMap[size] = (0.5 - lat / PI) * height - 0.5
      rim[size] = pow(1 - z, 4.04)
      shade[size] = clamp(0.72 - 0.61 * nx + 0.44 * ny - 0.72 * z)
      size++
    }
  }
  return { image, ids, uMap, vMap, rim, shade, size }
}
function irradiate(ctx, g, source, spin, tilt, drift) {
  const { ground, cloud } = source
  const { image, ids, uMap, vMap, rim, shade, size } = g
  const buf = image.data,
    offset = width * ((spin % 1) + 1),
    rowOffset = height * tilt,
    stride = width * 4
  for (let j = 0; j < size; j++) {
    const f = uMap[j] + offset,
      ix = f | 0,
      t = f - ix
    const row = min(height - 1.001, max(0, vMap[j] + rowOffset)),
      iy = row | 0
    const y = iy * width,
      b = row - iy
    const l = (1 - t) * (1 - b),
      r = t * (1 - b),
      ll = (1 - t) * b,
      rr = t * b
    const i = (y + (ix & wrap)) * 4,
      k = (y + ((ix + 1) & wrap)) * 4,
      m = i + stride,
      n = k + stride
    const terrain = ground[i] * l + ground[k] * r + ground[m] * ll + ground[n] * rr
    const light = ground[i + 1] * l + ground[k + 1] * r + ground[m + 1] * ll + ground[n + 1] * rr
    const water = ground[i + 2] * l + ground[k + 2] * r + ground[m + 2] * ll + ground[n + 2] * rr
    const haze = ground[i + 3] * l + ground[k + 3] * r + ground[m + 3] * ll + ground[n + 3] * rr
    const x = f + drift,
      cp = x | 0,
      c1 = y + (cp & wrap),
      c2 = y + ((cp + 1) & wrap)
    const a = cloud[c1] + (cloud[c2] - cloud[c1]) * (x - cp)
    const c = cloud[c1 + width] + (cloud[c2 + width] - cloud[c1 + width]) * (x - cp)
    const v = (a + (c - a) * b) * 0.00392157
    const glow = rim[j],
      sun = shade[j]
    const air = v * (0.25 + 0.7 * sun),
      opacity = 1 - 0.72 * air
    const lit = terrain * (0.49 + 0.76 * sun)
    const city = (light * 1.066 + haze * 0.342) * (1 - v * 0.72)
    const h = 4 * ids[j]
    buf[h] = (3 + lit * 0.148) * opacity + city * 1.35 + air * 121 + glow * 35
    buf[h + 1] = (17 + lit * 0.333 + water * 0.092) * opacity + city * 0.698 + air * 148 + glow * 136
    buf[h + 2] = (28 + lit * 0.359 + water * 0.239) * opacity + city * 0.179 + air * 186 + glow * 211
  }
  ctx.putImageData(image, 0, 0)
}
export function makeHorizon(canvas, ref, request) {
  const ctx = canvas.getContext('2d', { alpha: true })
  const root = canvas.parentElement,
    handle = root.querySelector('.earthTarget')
  let g,
    source,
    closed = false,
    key = '',
    last = -100,
    lastSpin,
    changed = true,
    drift = 0
  const orbit = ref.current.orbit
  const state = orbit.horizon || (orbit.horizon = { spin: 0.102, tilt: 0, velocity: 0 })
  let grab,
    dragged = false
  function wake() {
    changed = true
    request()
  }
  function down(e) {
    if (e.button !== 0 || !e.isPrimary) return
    handle.setPointerCapture(e.pointerId)
    dragBegin(e)
    handle.classList.add('grabbing')
  }
  function dragBegin(e) {
    grab = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      t: performance.now(),
      tilt: state.tilt,
    }
    dragged = false
    state.velocity = 0
    wake()
  }
  function move(e) {
    if (!grab || e.pointerId !== grab.id) return
    const now = performance.now(),
      dt = max(0.012, (now - grab.t) * 0.001)
    const dx = e.clientX - grab.x,
      dy = e.clientY - grab.y
    if (Math.hypot(e.clientX - grab.startX, e.clientY - grab.startY) > 5) dragged = true
    const delta = (-(dx * 0.92 - dy * 0.34) / max(320, ref.current.w)) * 0.41
    state.spin += delta
    state.tilt = max(
      -0.13,
      min(0.32, grab.tilt - ((e.clientY - grab.startY) * 0.52) / max(330, ref.current.h))
    )
    state.velocity = max(-0.29, min(0.29, state.velocity * 0.52 + (delta / dt) * 0.48))
    grab.x = e.clientX
    grab.y = e.clientY
    grab.t = now
    wake()
  }
  function up(e) {
    if (!grab || e.pointerId !== grab.id) return
    if (performance.now() - grab.t > 130 || ref.current.reduced) state.velocity = 0
    if (e.type === 'pointercancel') dragged = true
    grab = null
    handle.classList.remove('grabbing')
    wake()
  }
  function click(e) {
    if (dragged && e.detail !== 0) {
      e.preventDefault()
      e.stopPropagation()
    }
    dragged = false
  }
  function arrows(e) {
    const turn = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0, ArrowDown: 0 }[e.key]
    if (turn === undefined) return
    e.preventDefault()
    e.stopPropagation()
    state.spin += turn * 0.023
    if (!turn) state.tilt = min(0.32, max(-0.13, state.tilt + (e.key === 'ArrowUp' ? 0.024 : -0.024)))
    wake()
  }
  const callbacks = {
    pointerdown: down,
    pointermove: move,
    pointerup: up,
    pointercancel: up,
    lostpointercapture: up,
    click,
    keydown: arrows,
  }
  for (const [n, f] of Object.entries(callbacks)) handle?.addEventListener(n, f)
  ;(maps ??= surface())
    .then((m) => {
      if (!closed) {
        source = m
        wake()
      }
    })
    .catch(() => {
      maps = null
      if (handle) handle.title = 'Explore the planet'
    })
  return {
    draw(s, t, dt) {
      if (!source || closed) return
      const shape = [s.w, s.h, s.quality, s.portrait].join('/')
      if (shape !== key) {
        g = view(canvas, s, ctx)
        key = shape
        changed = true
      }
      if (!s.reduced && !grab) {
        state.velocity *= exp(-3.18 * dt)
        state.spin += (state.velocity - 0.00234) * dt
      }
      if (!s.reduced) drift += dt * 1.07
      if (!changed && t - last < (Math.abs(state.velocity) > 0.002 || grab ? 0.001 : 0.047)) return
      if (s.reduced && !changed && state.spin === lastSpin) return
      irradiate(ctx, g, source, state.spin, state.tilt, drift)
      last = t
      lastSpin = state.spin
      changed = false
      const deg = ((state.spin + 1.5) % 1) * 360 - 180
      handle?.style.setProperty('--turn', deg.toFixed(1) + 'deg')
      canvas.dataset.longitude = deg.toFixed(2)
      canvas.dataset.latitude = String(Math.round(-state.tilt * 180))
    },
    dispose() {
      closed = true
      for (const [n, f] of Object.entries(callbacks)) handle?.removeEventListener(n, f)
      g = source = null
    },
  }
}

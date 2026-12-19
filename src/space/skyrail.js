// Calibrated to the annotated points on the two skyport cameras and the
// downtown camera. Each station is [x, rail contact y, projected scale].
// The first and last cars always cross the gate outside the frame.
export const panorama = {
  width: 1672,
  height: 941,
  speed: 189,
  first: 10.16,
  line: [
    [1755, 112, 0.408],
    [1640, 159, 0.419],
    [1533, 222, 0.428],
    [1444, 287, 0.438],
    [1371, 318, 0.439],
    [1287, 332, 0.456],
    [1204, 339, 0.467],
    [1158, 346, 0.476],
    [1132, 361, 0.489],
    [1151, 374, 0.5],
    [1194, 379, 0.513],
    [1245, 391, 0.529],
    [1269, 414, 0.54],
    [1227, 436, 0.556],
    [1139, 448, 0.576],
    [1026, 466, 0.593],
    [917, 493, 0.606],
    [816, 518, 0.617],
    [742, 535, 0.625],
    [705, 552, 0.634],
    [718, 569, 0.656],
    [767, 578, 0.679],
    [827, 587, 0.698],
    [909, 606, 0.711],
    [978, 625, 0.724],
    [1014, 648, 0.752],
    [998, 671, 0.786],
    [948, 687, 0.815],
    [867, 700, 0.854],
    [780, 719, 0.884],
    [698, 744, 0.927],
    [631, 775, 0.976],
    [578, 808, 1.014],
    [525, 832, 1.046],
    [454, 843, 1.082],
    [357, 842, 1.109],
    [255, 833, 1.141],
    [149, 831, 1.178],
    [55, 839, 1.209],
    [-112, 868, 1.26],
  ],
  // Join the skyline and foreground viaduct over the existing alignment.
  spans: [[0, 39]],
  piers: [
    1.43, 2.21, 3.8, 4.61, 5.47, 6.7, 8, 10.47, 12.79, 14.64, 15.48, 17.15, 18.71, 20.8, 22.28, 23.3,
    32.44, 33.49, 34.65, 35.79, 36.74, 37.72, 38.63,
  ],
  cover: [
    // Office rooftop and near tower.
    [
      [935, 1030],
      [976, 799],
      [986, 730],
      [1001, 668],
      [1027, 608],
      [1060, 556],
      [1118, 498],
      [1176, 452],
      [1244, 414],
      [1307, 383],
      [1376, 352],
      [1444, 327],
      [1496, 310],
      [1521, 293],
      [1576, 265],
      [1640, 243],
      [1710, 207],
      [1800, 1000],
    ],
    [
      [958, 756],
      [956, 690],
      [962, 681],
      [962, 609],
      [1013, 596],
      [1060, 604],
      [1060, 745],
    ],
    [
      [976, 608],
      [979, 565],
      [981, 565],
      [982, 544],
      [1004, 539],
      [1006, 521],
      [1056, 513],
      [1082, 520],
      [1082, 596],
      [1045, 612],
    ],
    // Three taller towers in front of the upper two bends.
    [
      [1398, 292],
      [1390, 222],
      [1393, 146],
      [1402, 135],
      [1401, 110],
      [1441, 110],
      [1447, 153],
      [1457, 158],
      [1466, 219],
      [1473, 232],
      [1478, 305],
      [1423, 326],
    ],
    [
      [1297, 315],
      [1295, 279],
      [1302, 265],
      [1311, 230],
      [1329, 226],
      [1340, 262],
      [1345, 303],
      [1346, 318],
      [1313, 320],
    ],
    [
      [1099, 463],
      [1106, 418],
      [1111, 406],
      [1112, 360],
      [1115, 360],
      [1116, 396],
      [1128, 403],
      [1138, 424],
      [1157, 429],
      [1156, 458],
      [1116, 489],
    ],
    [
      [899, 552],
      [900, 485],
      [903, 474],
      [907, 461],
      [907, 432],
      [910, 432],
      [911, 459],
      [919, 460],
      [922, 447],
      [926, 447],
      [927, 462],
      [943, 470],
      [945, 522],
      [935, 540],
    ],
    [
      [821, 548],
      [821, 501],
      [831, 501],
      [832, 475],
      [858, 470],
      [864, 512],
      [863, 557],
    ],
  ],
}
export const vertical = {
  width: 941,
  height: 1672,
  first: 10.16,
  line: [
    [997, 652, 0.447],
    [956, 667, 0.467],
    [907, 693, 0.481],
    [861, 726, 0.49],
    [807, 759, 0.513],
    [753, 778, 0.538],
    [690, 778, 0.546],
    [624, 778, 0.556],
    [573, 793, 0.563],
    [596, 812, 0.577],
    [638, 815, 0.596],
    [723, 829, 0.613],
    [789, 840, 0.628],
    [838, 864, 0.644],
    [816, 887, 0.659],
    [770, 885, 0.676],
    [702, 872, 0.682],
    [631, 856, 0.687],
    [566, 856, 0.694],
    [495, 865, 0.709],
    [457, 884, 0.724],
    [483, 906, 0.737],
    [521, 904, 0.759],
    [598, 919, 0.771],
    [665, 940, 0.792],
    [721, 950, 0.813],
    [763, 974, 0.831],
    [716, 993, 0.85],
    [641, 999, 0.872],
    [559, 1019, 0.893],
    [480, 1044, 0.931],
    [404, 1076, 0.966],
    [347, 1111, 1],
    [307, 1149, 1.039],
    [251, 1189, 1.066],
    [175, 1213, 1.093],
    [80, 1225, 1.136],
    [-110, 1231, 1.19],
  ],
  spans: [[0, 37]],
  piers: [
    2.58, 3.8, 5.42, 7.22, 9.72, 11.28, 13.34, 15.62, 17.1, 19.23, 20.84, 22.35, 23.44, 33.59, 34.87,
    35.91,
  ],
  cover: [
    [
      [566, 1103],
      [621, 1055],
      [677, 1027],
      [711, 997],
      [739, 960],
      [797, 903],
      [822, 889],
      [828, 819],
      [837, 786],
      [904, 722],
      [958, 687],
      [962, 1381],
      [270, 1400],
    ],
    [
      [683, 972],
      [681, 920],
      [687, 903],
      [692, 885],
      [713, 883],
      [723, 894],
      [726, 966],
    ],
    [
      [795, 745],
      [794, 681],
      [811, 628],
      [825, 636],
      [828, 667],
      [847, 676],
      [854, 694],
      [863, 746],
      [847, 767],
      [815, 779],
    ],
    [
      [647, 816],
      [647, 756],
      [666, 741],
      [680, 770],
      [687, 811],
    ],
    [
      [563, 905],
      [564, 859],
      [570, 848],
      [577, 802],
      [583, 801],
      [584, 836],
      [594, 841],
      [602, 839],
      [604, 882],
      [605, 902],
    ],
    [
      [62, 1277],
      [61, 1151],
      [124, 1120],
      [170, 1131],
      [175, 1193],
      [191, 1195],
      [192, 1275],
    ],
  ],
}
// The second camera looks back from street level. Its rail stays inside the
// background camera, behind all the live buildings in Lite and WebGL.
export const downtown = {
  width: 1320,
  height: 742,
  first: 10.16,
  line: [
    [1431, 288, 0.396],
    [1311, 284, 0.405],
    [1190, 291, 0.419],
    [1080, 301, 0.432],
    [985, 309, 0.444],
    [907, 316, 0.452],
    [884, 330, 0.469],
    [957, 348, 0.493],
    [1026, 357, 0.509],
    [1092, 371, 0.531],
    [1122, 388, 0.558],
    [1112, 409, 0.576],
    [1063, 432, 0.607],
    [980, 462, 0.63],
    [874, 489, 0.653],
    [772, 514, 0.684],
    [707, 538, 0.701],
    [688, 561, 0.719],
    [705, 576, 0.733],
    [760, 589, 0.76],
    [828, 604, 0.781],
    [904, 627, 0.81],
    [945, 650, 0.839],
    [938, 673, 0.869],
    [880, 692, 0.899],
    [787, 697, 0.925],
    [674, 682, 0.941],
    [575, 660, 0.971],
    [495, 645, 0.993],
    [416, 643, 1.021],
    [317, 659, 1.043],
    [195, 672, 1.069],
    [58, 659, 1.112],
    [-125, 617, 1.166],
  ],
  spans: [[0, 33]],
  piers: [
    2.65, 3.81, 5.3, 7.54, 8.35, 10.92, 12.21, 13.3, 14.05, 15.13, 16.3, 18.45, 20.78, 21.94, 23.95,
    25.38, 26.37, 27.44, 28.47, 29.79, 30.6, 31.73, 32.75,
  ],
  cover: [
    [
      [1151, 369],
      [1153, 265],
      [1170, 219],
      [1187, 202],
      [1197, 242],
      [1204, 256],
      [1205, 365],
    ],
    [
      [1210, 401],
      [1211, 266],
      [1243, 218],
      [1253, 140],
      [1319, 143],
      [1352, 470],
    ],
    [
      [1061, 424],
      [1063, 359],
      [1072, 353],
      [1078, 320],
      [1091, 304],
      [1105, 318],
      [1116, 361],
      [1119, 413],
      [1111, 429],
    ],
    [
      [1037, 569],
      [1037, 473],
      [1044, 467],
      [1053, 472],
      [1057, 467],
      [1067, 475],
      [1068, 516],
      [1087, 517],
      [1093, 582],
    ],
    [
      [913, 533],
      [914, 447],
      [929, 434],
      [933, 423],
      [940, 440],
      [942, 498],
      [943, 533],
    ],
    [
      [781, 579],
      [782, 455],
      [807, 449],
      [810, 423],
      [840, 421],
      [856, 453],
      [858, 533],
      [847, 565],
    ],
    [
      [758, 596],
      [759, 550],
      [768, 529],
      [772, 528],
      [773, 488],
      [788, 476],
      [791, 587],
    ],
    [
      [779, 738],
      [782, 609],
      [800, 606],
      [801, 568],
      [830, 560],
      [851, 570],
      [859, 630],
      [870, 634],
      [874, 731],
    ],

    [
      [-9, 792],
      [-17, 482],
      [78, 474],
      [130, 517],
      [132, 580],
      [158, 583],
      [169, 639],
      [182, 640],
      [182, 770],
    ],
  ],
}
const { min, max, hypot } = Math
export const incline = 0.39
const routes = new WeakMap()
// Cover crops the sides of the downtown plate on tall displays. Carry the
// alignment into the visible streets and retain the actual tower silhouettes.
export function cityFraming(aspect) {
  const f = Math.min(1, (aspect * downtown.height) / downtown.width)
  if (f > 0.94) return downtown
  const mid = downtown.width / 2
  const line = downtown.line.map(([x, y, z]) => [mid + (x - mid) * f, y, z * (0.54 + 0.46 * f)])
  return { ...downtown, line }
}
function spline(a, b, c, d, u) {
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
}
// Arc length in carriage units, taking the local focal scale into account.
// Rigid couplers therefore contract in the distance, just like the cars.
export function track(spec) {
  if (routes.has(spec)) return routes.get(spec)
  const sample = [],
    distance = [],
    points = spec.line,
    sub = 32
  let total = 0,
    prior
  for (let j = 0; j < points.length - 1; j++)
    for (let k = 0; k < sub; k++) {
      const p = [0, 1, 2].map((i) =>
        spline(
          points[max(0, j - 1)][i],
          points[j][i],
          points[j + 1][i],
          points[min(points.length - 1, j + 2)][i],
          k / sub
        )
      )
      if (prior) total += (hypot(p[0] - prior[0], (p[1] - prior[1]) / incline) * 2) / (p[2] + prior[2])
      distance.push(total)
      sample.push(p)
      prior = p
    }
  function at(d) {
    let lo = 0,
      hi = sample.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (distance[mid] > d) hi = mid
      else lo = mid
    }
    const u = (d - distance[lo]) / (distance[hi] - distance[lo])
    return sample[lo].map((x, i) => x + (sample[hi][i] - x) * u)
  }
  // Ease the rail alignment where the painted expressway bends more sharply
  // than a carriage can rotate. Sample in metres, independent of screen scale.
  const fair = sample.map((point, i) => {
    const d = distance[i]
    const window = spec === vertical ? 76 : 86
    if (d < window || d > total - window) return point
    const p = point.map((v) => v * 4)
    for (const sign of [-1, 1])
      for (let j = 1; j <= 3; j++) {
        const neighbour = at(d + (sign * j * window) / 3)
        for (let axis = 0; axis < 3; axis++) p[axis] += neighbour[axis] * (4 - j)
      }
    return p.map((v) => v / 16)
  })
  total = 0
  for (let i = 0; i < fair.length; i++) {
    const p = fair[i],
      prev = fair[i - 1]
    if (i) total += (hypot(p[0] - prev[0], (p[1] - prev[1]) / incline) * 2) / (p[2] + prev[2])
    sample[i] = p
    distance[i] = total
  }
  const path = { total, at, sample, sub, distance }
  routes.set(spec, path)
  return path
}

// A new service enters from the east after the previous train has cleared the
// west edge. Transit never reverses on screen and the station clock survives
// camera changes. Livery, consist length and headway vary between departures.
const departures = [
  { cars: 7, rate: 0.96, wait: 1.17, trim: '#86f5ff', light: '#66dfff' },
  { cars: 6, rate: 1.06, wait: 2.37, trim: '#ffdb93', light: '#ffad59' },
  { cars: 8, rate: 1, wait: 0.84, trim: '#9bf3ff', light: '#6edbff' },
  { cars: 5, rate: 1.03, wait: 2.93, trim: '#b9adff', light: '#c293ff' },
]
export const spacing = 68
export function passage(spec, time) {
  const path = track(spec)
  let t = time + spec.first
  // Keep the same departure, direction and journey fraction across cameras.
  const span = departures.map(
    (d) => (track(panorama).total + d.cars * spacing) / (panorama.speed * d.rate) + d.wait
  )
  const period = span.reduce((a, b) => a + b, 0)
  t %= period
  let k = 0
  while (k < span.length - 1 && t > span[k]) t -= span[k++]
  const service = departures[k],
    u = Math.min(1, t / (span[k] - service.wait))
  const d = (path.total + service.cars * spacing) * (u + 0.013 * Math.sin(4 * Math.PI * u))
  const coaches = []
  for (let j = 0; j < service.cars; j++) {
    const pos = d - spacing * (j + 0.5)
    if (pos < 0 || pos > path.total) continue
    const [x, y, s] = path.at(pos)
    coaches.push({ j, pos, x, y, s })
  }
  return { coaches: coaches.sort((a, b) => a.y - b.y), d, k, service }
}
export function behindBuildings(c, spec) {
  for (const polygon of spec.cover) {
    c.beginPath()
    c.rect(-50, -50, spec.width + 100, spec.height + 100)
    c.moveTo(...polygon[0])
    for (const [x, y] of polygon) c.lineTo(x, y)
    c.closePath()
    c.clip('evenodd')
  }
}
export function viaduct(c, spec) {
  const { sample, sub } = track(spec)
  const at = (i) => sample[Math.min(sample.length - 1, Math.max(0, Math.round(i * sub)))]
  c.save()
  behindBuildings(c, spec)
  for (const n of spec.piers) {
    const [x, y, s] = at(n)
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    const foot = c.createLinearGradient(0, 7, 0, 108)
    foot.addColorStop(0, '#030e21')
    foot.addColorStop(0.32, '#061124ed')
    foot.addColorStop(1, '#071a3600')
    c.fillStyle = foot
    c.beginPath()
    c.moveTo(-21, 4)
    c.lineTo(22, 4)
    c.lineTo(7, 23)
    c.lineTo(6, 108)
    c.lineTo(-6, 108)
    c.lineTo(-7, 22)
    c.fill()
    const rim = c.createLinearGradient(0, 12, 0, 98)
    rim.addColorStop(0, '#ffbb6f')
    rim.addColorStop(0.1, '#81766d')
    rim.addColorStop(0.48, '#2a4559b8')
    rim.addColorStop(1, '#21506600')
    c.fillStyle = rim
    c.fillRect(-5.9, 22, 4.7, 78)
    c.fillStyle = '#ffb46c'
    c.fillRect(-6, 21, 14, 1.2)
    c.fillRect(3, 28, 1, 5)
    c.restore()
  }
  c.lineJoin = 'round'
  c.lineCap = 'round'
  for (const [a, b] of spec.spans) {
    const edges = []
    for (let i = Math.round(a * sub); i <= Math.min(sample.length - 1, Math.ceil(b * sub)); i++) {
      const [x, y, s] = sample[i],
        prev = sample[Math.max(0, i - 1)],
        next = sample[Math.min(sample.length - 1, i + 1)]
      const dx = next[0] - prev[0],
        dz = (next[1] - prev[1]) / incline,
        mag = hypot(dx, dz)
      edges.push((v, h) => [x - ((v * dz) / mag) * s, y + s * (h + (v * incline * dx) / mag)])
    }
    const back = edges.slice().reverse()
    function strip(a, b, z, t, color, edge = 0.45) {
      c.beginPath()
      for (const e of edges) c.lineTo(...e(a, z))
      for (const e of back) c.lineTo(...e(b, t))
      c.closePath()
      c.fillStyle = color
      c.fill()
      if (edge) {
        c.lineWidth = edge
        c.strokeStyle = color
        c.stroke()
      }
    }
    strip(-13, 13, 11.2, 11.2, '#040b18')
    strip(-13, -13, 0, 11, '#071223')
    strip(13, 13, 0, 11, '#0c172b')
    for (const side of [-13, 13]) {
      strip(side, side, 5.2, 8.4, '#38415a')
      strip(side, side, 4.2, 5.45, '#b07d51')
      strip(side, side, 3.4, 4.87, '#ffbf75')
      strip(side, side, 1.1, 2.7, '#79726c')
    }
    strip(-13, 13, 0, 0, '#19263c')
    strip(-12, -8, 0, 0, '#504c4c')
    strip(8, 12, 0, 0, '#514848')
    for (const rail of [-11, -6, 6, 11]) {
      strip(rail - 0.81, rail + 0.81, -1.1, -1.1, Math.abs(rail) > 9 ? '#a07f65' : '#919da9')
      strip(rail - 0.41, rail + 0.41, -1.95, -1.95, Math.abs(rail) > 9 ? '#ffd292' : '#cbe9f8')
    }
    let last
    for (const e of edges) {
      const [x, y] = e(0, 0)
      if (last && hypot(x - last[0], y - last[1]) < 19) continue
      last = [x, y]
      const p = e(-13, 3),
        q = e(13, 3)
      const [u, v] = p[1] > q[1] ? p : q
      c.fillStyle = '#fff8df'
      c.fillRect(u - 1.21, v, 2.42, 1.28)
      const g = c.createRadialGradient(u, v, 0, u, v, 7)
      g.addColorStop(0, '#ffbb67bb')
      g.addColorStop(1, '#ff871100')
      c.fillStyle = g
      c.fillRect(u - 7, v - 7, 14, 14)
    }
  }
  c.restore()
}

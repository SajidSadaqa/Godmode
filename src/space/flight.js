import { flushSync } from 'react-dom'

let flight
const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10)
export function dive(from, to, commit, reduced, rect) {
  const root = document.documentElement
  if (flight) flight.skipTransition()
  if (from === to || reduced || document.hidden || !document.startViewTransition) {
    commit()
    return
  }
  const key =
    from === 0
      ? [
          '',
          '.sourcePin',
          '.mapPin:nth-of-type(2)',
          '.mapPin:nth-of-type(3)',
          '.towerTarget',
          '.lastPin',
          '.lastPin',
        ][to] || '.lastPin'
      : from === 5
        ? '.unit.marked .unitWindow'
        : '.target.lit,.target,.galaxyPin.lit'
  const el = document.querySelector(key)
  const box = rect || el?.getBoundingClientRect()
  const x = box ? (box.left + box.width / 2) / innerWidth : 0.5
  const y = box ? (box.top + box.height / 2) / innerHeight : 0.5
  const forward = to > from
  const enterOffice = from === 5 && to === 6
  const approach = from === 2 && to === 3 && box?.radius > 0
  const size = approach
    ? Math.min(5.15, (innerHeight * 0.355) / box.radius)
    : box && enterOffice
      ? Math.min(4.85, innerWidth / Math.max(1, box.width))
      : 2.23
  const v = root.style
  const zoom = forward ? size : 0.54
  v.setProperty('--out-scale', zoom)
  v.setProperty('--shift-x', (0.5 - x) * 100 * zoom + '%')
  v.setProperty('--shift-y', (0.5 - y) * 100 * zoom + '%')
  v.setProperty('--cam-tilt', (forward ? 1 : -1) * (x < 0.5 ? 0.8 : -0.8) + 'deg')
  v.setProperty('--in-scale', forward ? (enterOffice || approach ? 0.91 : 0.72) : 1.39)
  v.setProperty('--from-x', '0%')
  v.setProperty('--from-y', '3%')
  v.setProperty('--cam-settle', forward ? 1.015 : 0.988)
  root.classList.toggle('localTrip', from >= 4 && to >= 4)
  root.classList.add('travelling')
  let committed = false
  const once = () => {
    if (committed) return
    committed = true
    flushSync(commit)
    if (from === 6 && to === 5) {
      const box = document.querySelector('.unit.marked .unitWindow')?.getBoundingClientRect()
      if (!box || !box.width) return
      const x = (box.left + box.width / 2) / innerWidth,
        y = (box.top + box.height / 2) / innerHeight
      const mag = Math.min(4.85, innerWidth / box.width)
      v.setProperty('--out-scale', 1 / mag)
      v.setProperty('--shift-x', (x - 0.5) * 100 + '%')
      v.setProperty('--shift-y', (y - 0.5) * 100 + '%')
      v.setProperty('--in-scale', mag)
      v.setProperty('--from-x', (0.5 - x) * mag * 100 + '%')
      v.setProperty('--from-y', (0.5 - y) * mag * 100 + '%')
    }
  }
  try {
    const tx = document.startViewTransition(once)
    flight = tx
    const end = () => {
      if (flight === tx) {
        flight = null
        root.classList.remove('travelling', 'localTrip')
      }
    }
    tx.ready.catch(() => {})
    tx.finished.then(end, () => {
      once()
      end()
    })
  } catch {
    once()
    root.classList.remove('travelling', 'localTrip')
  }
}
// A short, physical push through a particle volume between astronomical scales.
// Inverse depth controls apparent velocity. The same camera curve drives reversal.
export function tunnel(c, t, w, h, stars, forward) {
  if (t < 0 || t > 1.4) return
  const u = Math.min(1, t / 1.4),
    phase = smooth(u)
  const alpha = Math.sin(Math.PI * u) ** 2
  const push = forward ? phase : 1 - phase
  c.save()
  c.translate(w * (0.5 + 0.014 * Math.sin(u * Math.PI * 2)), h * (0.5 - 0.063 * alpha))
  c.rotate((forward ? 1 : -1) * 0.059 * alpha)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < Math.min(285, stars.length); i++) {
    const [a, b, z, q] = stars[i]
    const depth = z * 1.8 + 1.13 - push * 1.17
    if (depth <= 0.03) continue
    const x = (a - 0.5) * w,
      y = (b - 0.5) * h
    const r = 1 / depth,
      tail = 1 / (depth + 0.17 * alpha)
    c.globalAlpha = Math.min(1, alpha * 0.84 * r)
    c.lineWidth = Math.max(0.42, r * 0.74)
    c.strokeStyle = q > 5.64 ? '#ffdca1' : '#b4dfff'
    c.beginPath()
    c.moveTo(x * tail, y * tail)
    c.lineTo(x * r, y * r)
    c.stroke()
  }
  c.restore()
}

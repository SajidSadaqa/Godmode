import pages from './reels.json' with { type: 'json' }
import edges from './trajectory.json' with { type: 'json' }
import { clips } from './tracks.js'

// The common poses remain available. Bring in the intervening 3D poses only
// while a specific action needs them. Bound the working set on small devices.
const basics = new Map(),
  sheets = new Map()
const limit = typeof navigator !== 'undefined' && (navigator.deviceMemory || 4) <= 4 ? 5 : 8
const pageOf = (i) => (i < 40 ? 0 : 1 + Math.floor((i - 40) / 24))
const familyOf = (s) => (s?.provider === 'claude' && pages.amber ? 'amber' : 'cyan')
function image(family, page) {
  if (!pages[family] || page >= pages[family]) return
  const key = family + '-' + page,
    storage = page ? sheets : basics
  let img = storage.get(key)
  if (!img) {
    img = new Image()
    img.src = '/scenes/pilot-' + key + '.webp'
  }
  if (page) sheets.delete(key)
  storage.set(key, img)
  if (sheets.size > limit) sheets.delete(sheets.keys().next().value)
  return img
}
export function primary(s) {
  return image(familyOf(s), 0)
}
export function anticipate(s, mode, dome = false) {
  const { keys } = clips[mode]
  const need = new Set()
  for (let i = 1; i < keys.length; i++) {
    const sheet = edges[keys[i - 1] + '>' + keys[i]]
    if (sheet) for (const cell of sheet) if (cell >= 40) need.add(pageOf(cell))
  }
  for (const p of need) image((dome ? 'dome-' : '') + familyOf(s), p)
}
export function drawCell(ctx, s, q, previous) {
  const page = pageOf(q.cell),
    slide = page ? image(familyOf(s), page) : null
  const full = slide?.naturalWidth > 0
  const sheet = full ? slide : primary(s)
  const cell = full ? q.cell : q.index
  if (!sheet?.naturalWidth || previous === cell) return previous
  const cols = full ? 6 : 8,
    index = full ? (cell - 40) % 24 : cell
  const { width: w, height: h } = ctx.canvas
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(
    sheet,
    (index % cols) * 272,
    Math.floor(index / cols) * 264,
    272,
    264,
    (w * 36) / 336,
    (h * 32) / 300,
    (w * 272) / 336,
    (h * 264) / 300
  )
  ctx.canvas.dataset.pose = cell
  return cell
}

export function domeBase(s) {
  return image('dome-' + familyOf(s), 0)
}
export function drawDome(c, s, q, x, y, size) {
  const page = pageOf(q.cell)
  const slide = page ? image('dome-' + familyOf(s), page) : null
  const full = slide?.naturalWidth > 0
  const sheet = full ? slide : domeBase(s)
  if (!sheet?.naturalWidth) return false
  const cols = full ? 6 : 8,
    index = full ? (q.cell - 40) % 24 : q.index,
    cell = sheet.naturalWidth / cols
  c.drawImage(
    sheet,
    (index % cols) * cell,
    Math.floor(index / cols) * cell,
    cell,
    cell,
    x,
    y,
    size,
    size
  )
  return true
}

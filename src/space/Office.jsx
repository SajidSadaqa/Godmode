import React, { useRef, useEffect, useLayoutEffect } from 'react'
import { Actor } from './motions'
import { instrument, mini } from './screens'
import { anticipate, primary, drawCell } from './reels'
import { useBeat } from './beat'

const rooms = ['observatory', 'garden', 'library', 'atelier']
export const decor = (s) => rooms[(parseInt(s?.id?.slice(-5), 16) || 0) % rooms.length]
const display = [
  [0.1755, 0.328],
  [0.44124, 0.32417],
  [0.44255, 0.56976],
  [0.18336, 0.59479],
]
const consoleGlass = [
  [0.45325, 0.3445],
  [0.5582, 0.34548],
  [0.55698, 0.57655],
  [0.45421, 0.5721],
]
// Exact four-corner calibration measured from the two glass meshes in Blender.
function align(screen, uv, w, h, source) {
  // Sample vertical columns inside the four measured corners. No CSS perspective
  // divide is required, even on engines that flatten a canvas's 3D transform.
  const [a, b, c, d] = uv,
    x0 = Math.min(...uv.map((p) => p[0])),
    x1 = Math.max(...uv.map((p) => p[0])),
    y0 = Math.min(...uv.map((p) => p[1])),
    y1 = Math.max(...uv.map((p) => p[1]))
  const unit = 100
  Object.assign(screen.style, {
    left: x0 * unit + '%',
    top: y0 * unit + '%',
    width: (x1 - x0) * unit + '%',
    height: (y1 - y0) * unit + '%',
  })
  const cw = (screen.width = source.width),
    ch = (screen.height = source.height)
  const ctx = screen.getContext('2d')
  const xx = (x) => (cw * (x - x0)) / (x1 - x0),
    yy = (y) => (ch * (y - y0)) / (y1 - y0)
  const mix = (a, b, u) => a + u * (b - a)
  for (let i = 0; i < cw; i += 3) {
    const u = i / cw,
      v = (i + 3) / cw
    const x = xx(mix(a[0], b[0], u)),
      x2 = xx(mix(d[0], c[0], u)),
      y = yy(mix(a[1], b[1], u)),
      y2 = yy(mix(d[1], c[1], u))
    const dx = (xx(mix(a[0], b[0], v)) - x) / 3,
      dy = (yy(mix(a[1], b[1], v)) - y) / 3
    ctx.setTransform(dx, dy, (x2 - x) / ch, (y2 - y) / ch, x, y)
    ctx.drawImage(source, i, 0, Math.min(4, cw - i), ch, 0, 0, Math.min(4, cw - i), ch)
  }
}
export default function Office({
  selected,
  ts,
  reduced,
  offline,
  small = false,
  flipped = false,
  style,
  profile,
  arrival,
  departure,
  owners,
  panorama = false,
}) {
  const { s } = useBeat(selected)
  const box = useRef(),
    a = useRef(),
    b = useRef(),
    c = useRef(),
    driver = useRef()
  useLayoutEffect(() => {
    const update = () => {
      const w = box.current.clientWidth,
        h = box.current.clientHeight
      const paint = s && (small || panorama) ? mini : instrument
      const u = document.createElement('canvas'),
        v = document.createElement('canvas')
      paint(u, s, false, flipped)
      paint(v, s, true, flipped)
      align(a.current, display, w, h, u)
      align(b.current, consoleGlass, w, h, v)
    }
    update()
  }, [
    s?.last,
    s?.latest?.action,
    s?.latest?.call,
    s?.id,
    s?.status,
    s?.identity?.model,
    offline,
    flipped,
    small,
    panorama,
  ])
  useLayoutEffect(() => {
    const actor = selected?.actor || new Actor(null)
    const canvas = c.current,
      ctx = canvas.getContext('2d')
    const film = primary(selected)
    let frame,
      previous = -1,
      stamp = 0,
      closed = false,
      act = ''
    function wake() {
      if (!closed && !frame && !document.hidden) frame = requestAnimationFrame(draw)
    }
    function draw(now) {
      frame = null
      if (closed || document.hidden) return
      if (now - stamp < 27 && previous >= 0) return wake()
      stamp = now
      const q = actor.frame(now)
      const accelerated = owners && canvas.closest('.building')?.classList.contains('animated')
      if (box.current?.dataset.motion !== q.mode) {
        canvas.dataset.movement = q.mode
        box.current?.setAttribute('data-motion', q.mode)
      }
      if (act !== q.mode && !accelerated) {
        act = q.mode
        anticipate(selected, act)
      }
      if (!accelerated) previous = drawCell(ctx, selected, q, previous)
      if (canvas.dataset.contact !== String(q.contact)) canvas.dataset.contact = String(q.contact)
      if (q.moving && !accelerated) wake()
    }
    film.addEventListener('load', wake)
    document.addEventListener('visibilitychange', wake)
    driver.current = { actor, wake }
    if (owners) owners.set(s.id, driver.current)
    return () => {
      if (owners) owners.delete(s.id)
      closed = true
      cancelAnimationFrame(frame)
      film.removeEventListener('load', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [s?.id, selected?.actor])
  useLayoutEffect(() => {
    driver.current.wake()
  }, [
    s?.id,
    s?.last,
    s?.latest?.action,
    s?.status,
    selected?.actor?.version,
    selected?.actor?.paused,
    reduced,
    offline,
  ])
  useEffect(() => {
    if (reduced || offline || (!arrival && !departure)) return
    const { actor, wake } = driver.current
    const link = arrival || departure
    const target = arrival ? 'catch' : 'pass'
    const timer = window.setTimeout(
      () => {
        if (!link?.event) return
        const event = {
          ...link.event,
          peerId: arrival ? link.sender : link.recipient,
          incoming: !!arrival,
        }
        actor.cue(target, performance.now(), event, link.manual)
        driver.current.rig?.()
        wake()
      },
      arrival ? 1450 : 0
    )
    return () => window.clearTimeout(timer)
  }, [arrival?.seq, departure?.seq, offline, reduced])
  const room = profile || decor(s)
  const custom = small || profile
  return (
    <div
      ref={box}
      className={
        'baked ' +
        (panorama ? 'panorama ' : '') +
        (small ? 'unitRoom ' : '') +
        (flipped ? 'mirrored ' : '') +
        (s?.provider === 'claude' ? 'warmBot ' : '') +
        (s?.status || '')
      }
      style={style}
      aria-hidden="true"
    >
      <img
        className={custom || panorama ? '' : 'widePass'}
        src={'/scenes/' + (panorama ? 'station' : custom ? room : 'indirect') + '.webp'}
        draggable="false"
        alt=""
      />
      <canvas ref={a} className="calibrated" />
      <canvas ref={b} className="calibrated" />
      <canvas ref={c} className="puppet" width={336} height={300} />
      {!panorama && (
        <>
          <span className="lightbulb tableLight" />
          <span className="lightbulb pendantLight" />
        </>
      )}
      <span className="screenPool" />
      <svg className="steam" width="42" height="64" viewBox="0 0 42 64" fill="none">
        <path d="M18 62 Q30 50 18 38 T23 11" />
        <path d="M25 61 Q13 43 25 30 T21 4" />
      </svg>
      <span className="reflection" />
    </div>
  )
}

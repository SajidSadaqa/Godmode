import { clock, flags, clip, projectName, actionLabel } from '../model.js'
import { engine } from '../identity.js'
import { focusOf, changeLabel } from './focus.js'

// Both desk cameras receive the same event as the physical actor. No arbitrary
// tool arguments or invented terminal output are used to fill either monitor.
function surface(c, s, flip, w, h) {
  if (c.width !== w) c.width = w
  if (c.height !== h) c.height = h
  const ctx = c.getContext('2d')
  ctx.save()
  if (flip) {
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
  }
  const warm = s?.provider === 'claude',
    tone = s?.status === 'error' ? '#ff8768' : warm ? '#ffbd72' : '#6deaff'
  const soft = warm ? '#e3ba9a' : '#aad7e8'
  const bg = ctx.createLinearGradient(0, 0, w * 0.96, h)
  bg.addColorStop(0, warm ? '#22161d' : '#041322')
  bg.addColorStop(1, warm ? '#41251c' : '#073443')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  const bar = (x, y, a, b, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, a, b)
  }
  const label = (
    value,
    x,
    y,
    px,
    tint = '#effcff',
    limit = w - x - 22,
    bold = 550,
    mono = false,
    align = 'left'
  ) => {
    const t = String(value ?? '')
    if (!t) return
    const face = mono ? 'Plex, monospace' : 'Inter, sans-serif'
    ctx.fillStyle = tint
    ctx.textAlign = align
    ctx.font = bold + ' ' + px + 'px ' + face
    const size = ctx.measureText(t).width
    if (size > limit) ctx.font = bold + ' ' + Math.max(px * 0.78, (px * limit) / size) + 'px ' + face
    let val = t
    while (val.length > 2 && ctx.measureText(val).width > limit) val = val.slice(0, -2) + '…'
    ctx.fillText(val, x, y)
  }
  function graph(hist, x, y, width, height, n) {
    if (!hist?.length) return
    const bins = Array(n).fill(0),
      end = hist.at(-1).t
    for (const e of hist) {
      const i = n - 1 - Math.floor((end - e.t) / 60000)
      if (i >= 0 && i < n) bins[i]++
    }
    const high = Math.max(1, ...bins),
      step = width / n
    for (let i = 0; i < 4; i++) bar(x, y - (height * i) / 3, width, 1, soft + '3e')
    bins.forEach((v, i) => {
      const a = (v / high) * height
      if (v) bar(x + i * step, y - a, step * 0.67, a, tone)
    })
  }
  function finish() {
    for (let y = 0; y < h; y += 6) bar(0, y, w, 1, '#09213526')
    ctx.restore()
  }
  return { label, bar, finish, graph, tone, soft }
}
function target(s) {
  if (!s) return 'Standby'
  const e = s.latest
  if (e.peerId) return (e.incoming ? 'From ' : 'To ') + e.peerId.slice(-4).toUpperCase()
  if (
    !e.detail ||
    /^(?:Claude|Codex|Codex exec|Tool|Shell|File|edit|write|apply_patch|read_file|exec_command|web_search|websearch|send_message|followup_task|spawn_agent|js)$/i.test(
      e.detail
    )
  )
    return projectName(s)
  return e.detail
}
function icon(e) {
  const api = e?.origin || e?.action || ''
  if (/command|JavaScript/i.test(api)) return '❯'
  if (/file/i.test(api)) return '▤'
  if (e?.kind === 'error') return '!'
  if (e?.kind === 'result' && e.code === 0) return '✓'
  if (e?.peerId) return e.incoming ? '↙' : '↗'
  return '›'
}
export function instrument(c, s, second = false, flipped = false) {
  const w = second ? 400 : 840,
    h = second ? 500 : 472
  const { label, bar, graph, finish, tone, soft } = surface(c, s, flipped, w, h)
  const history = s?.events || [],
    e = s?.latest
  if (second) {
    label('MODEL', 28, 57, 29, tone, 300, 500, true)
    const parts = engine(s, true).split(' · ')
    label(parts[0], 26, 127, 49, 'white', 350, 620)
    label(parts[1] || (s?.identity?.effort && s.identity.effort + ' effort'), 28, 176, 32, soft, 350)
    bar(28, 209, 344, 2, tone + '55')
    label(history.length, 26, 297, 69, '#fff', 173, 600)
    label('events', 374, 295, 34, soft, 150, 500, false, 'right')
    graph(history, 29, 421, 346, 87, 20)
    label('Per minute · last 20 min', 29, 469, 25, soft, 350, 500, true)
  } else if (e) {
    label(s.name || s.label, 30, 58, 35, tone, 445, 560, true)
    label(clock(e.t), 810, 58, 32, soft, 310, 510, true, 'right')
    bar(30, 81, 780, 1.6, tone + '88')
    const info = focusOf(s, e.t)
    const hero = target(s)
    const title = e.kind === 'error' && e.origin ? e.origin + ' failed' : actionLabel(e)
    label(title, 28, 154, 51, e.kind === 'error' ? '#ff927b' : '#fff', 779, 620)
    label(icon(e), 30, 227, 40, tone, 60, 650)
    label(clip(hero, 48), 89, 226, 44, tone, 715, 540, true)
    const meta = info.meta || flags[s.status]
    label(meta, 32, 283, 32, soft, 770, 550, true)
    bar(30, 310, 780, 1.5, tone + '61')
    for (const [i, r] of history.slice(-3, -1).reverse().entries()) {
      const y = 374 + 64 * i
      label(clock(r.t), 32, y, 29, soft, 195, 510, true)
      label(actionLabel(r), 220, y, 32, r.kind === 'error' ? '#ff8873' : '#d8f1fd', 350)
      const brief =
        r.code != null
          ? 'exit ' + r.code
          : changeLabel(r.change) ||
            (r.peerId
              ? (r.incoming ? 'From ' : 'To ') + r.peerId.slice(-4).toUpperCase()
              : r.detail?.includes('_') && r.detail === r.detail.toLowerCase() && !r.detail.includes('.')
                ? ''
                : r.detail)
      label(brief, 811, y, 27, tone, 221, 490, true, 'right')
    }
  } else {
    label('NIGHTGLASS', 32, 66, 36, tone, 550, 500, true)
    label('Waiting for activity', 32, 215, 51, '#fff')
  }
  finish()
}
export function mini(c, s, second, flip) {
  const w = second ? 149 : 350,
    h = second ? 186 : 197
  const { label, bar, graph, finish, tone, soft } = surface(c, s, flip, w, h)
  const e = s.latest
  if (second) {
    label('EVENTS', 15, 36, 25, tone, 119, 520, true)
    label(s.events.length, 14, 98, 53, '#fff', 119, 600)
    graph(s.events, 14, 165, 123, 46, 12)
  } else {
    label(s.name || s.label, 16, 37, 26, tone, 197, 540, true)
    label(clock(e.t, true), 333, 37, 23, soft, 109, 500, true, 'right')
    bar(16, 51, 318, 2, tone + '46')
    label(actionLabel(e), 16, 99, 37, '#fff', 315, 610)
    label(target(s), 16, 144, 31, tone, 317, 540, true)
    const foot =
      [
        changeLabel(e.change),
        e.code != null ? 'Exit ' + e.code : null,
        e.ms != null ? e.ms + ' ms' : null,
      ]
        .filter(Boolean)
        .join(' · ') || engine(s, true)
    label(foot, 17, 181, 23, soft, 317, 530, true)
  }
  finish()
}

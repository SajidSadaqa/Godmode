import React, { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { ChevronDown, ChevronUp, MessagesSquare } from 'lucide-react'
import { apiHeaders, clip, clock } from '../model'
import { engine } from '../identity'
import { motionFor, stamp } from './motions'
import { focusOf } from './focus'
import { useBeat } from './beat'
import { glass } from './glass'
import './thought.css'

// Shared progress is requested separately, on explicit disclosure. It can
// never come from a reasoning block, tool payload or user prompt.
function Shared({ s, ts }) {
  const [value, set] = useState(null)
  const last = s.events.findLast((e) =>
    ['Agent update', 'Reply sent', 'Turn complete'].includes(e.action)
  )
  const after = s.started || 0
  useEffect(() => {
    if (!last || last.t < after) {
      set({ missing: true })
      return
    }
    const ac = new AbortController()
    set(null)
    fetch('/api/conversation/' + s.id, { signal: ac.signal, headers: apiHeaders, cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then((data) => {
        if (!ac.signal.aborted)
          set(
            data.messages.findLast((m) => m.role === 'assistant' && m.t >= after && m.t <= ts) || {
              missing: true,
            }
          )
      })
      .catch(() => {
        if (!ac.signal.aborted) set({ missing: true })
      })
    return () => ac.abort()
  }, [s.id, last?.t, after])
  return (
    <span className="sharedText">
      {!value ? (
        'Checking for updates…'
      ) : value.missing || value.t > ts ? (
        'No shared update in this turn yet.'
      ) : (
        <>
          <small>Shared at {clock(value.t)}</small>
          <span dir="auto">{clip(value.text.replace(/\s+/g, ' '), 180)}</span>
        </>
      )}
    </span>
  )
}
// The presentation surface screws into the top of the small desk display.
// It follows the projected bezel, not a fixed position on the screen.
function useMount(node, place, side) {
  useLayoutEffect(() => {
    if (place !== 'atDesk' || !node.current) return
    const lamp = node.current,
      world = lamp.closest('.world')
    function position() {
      const desk = world?.querySelector('.baked')
      if (!desk) return
      const box = desk.getBoundingClientRect(),
        frame = world.getBoundingClientRect()
      const x = box.left + (side === 'left' ? 0.493 : 0.507) * box.width - frame.left
      const y = box.top + box.height * 0.337 - frame.top
      world.style.setProperty('--mount-x', x + 'px')
      world.style.setProperty('--mount-y', y + 'px')
    }
    const resize = new ResizeObserver(position)
    resize.observe(world)
    const room = world?.querySelector('.baked')
    if (room) resize.observe(room)
    const watch = new MutationObserver(position)
    watch.observe(world, { childList: true })
    position()
    return () => {
      resize.disconnect()
      watch.disconnect()
    }
  }, [place, side])
}
const modelFor = {
  read: 0,
  write: 1,
  edit: 1,
  run: 2,
  tool: 2,
  search: 3,
  internet: 4,
  review: 5,
  render: 5,
  receive: 6,
  handoff: 6,
  followup: 6,
  message: 6,
  prompt: 6,
  wait: 7,
  stop: 7,
  arriving: 7,
  failed: 9,
}
export function artifact(e, mode) {
  if (e.kind === 'error') return 9
  if (e.kind === 'result' && e.code === 0 && e.action === 'Ran command') return 8
  if (e.kind === 'result') {
    if (e.action === 'Viewed image') return 5
    if (e.action === 'Edited file') return 1
    if (e.action === 'Agent finished') return 6
    return modelFor[motionFor({ kind: 'tool', action: e.origin || 'Call tool', detail: e.detail })] ?? 2
  }
  if (e.kind === 'end') return e.action === 'Turn stopped' ? 7 : 6
  return modelFor[mode] ?? 0
}
export default function Thought({
  selected,
  ts,
  offline,
  mini = false,
  side = 'right',
  place = '',
  inspect,
  style,
}) {
  const { s, q } = useBeat(selected)
  const canvas = useRef(),
    mount = useRef()
  const [open, set] = useState(false)
  const [recall, show] = useState(false)
  const info = focusOf(s, ts, offline)
  const tone = s?.status === 'error' ? 'danger' : s?.provider || 'codex'
  const expand = !!s && !mini && !offline && !s.reportedOnly
  const fresh = s && ts - s.last < (s.status === 'active' ? 18000 : 9000)
  const on =
    !!s &&
    !offline &&
    (open || recall || fresh || q?.moving || (s.status === 'active' && s.latest.kind === 'tool'))
  useMount(mount, place, side)
  useLayoutEffect(() => {
    if (s) glass(canvas.current, tone)
  }, [!!s, tone])
  useEffect(() => {
    set(false)
    show(false)
  }, [s?.id, offline])
  useEffect(() => {
    if (!recall) return
    const timer = setTimeout(() => show(false), 10500)
    return () => clearTimeout(timer)
  }, [recall])
  if (!s) return null
  const e = s.latest,
    eventKey = stamp(e)
  const item = artifact(e, info.mode)
  const label = engine(s) + ' · ' + info.title + ' · ' + info.sub + ' · ' + info.at
  const cls =
    'thought ' +
    (mini ? 'miniCloud ' : '') +
    place +
    ' ' +
    tone +
    ' ' +
    side +
    (on ? ' projecting' : '') +
    (open ? ' expanded' : '')
  const origin = mini ? null : (
    <button
      className="toggleLens"
      aria-label={'Recall last event for ' + s.label}
      title="Recall last task"
      onClick={() => {
        if (open) set(false)
        show(!recall)
      }}
    />
  )
  const core = (
    <>
      <canvas className="thoughtGlass" ref={canvas} aria-hidden="true" />
      <span className="projection" key={eventKey}>
        <span
          className="workObject"
          style={{ backgroundPosition: (item % 5) * 25 + '% ' + Math.floor(item / 5) * 100 + '%' }}
        />
        <span className="intent">
          {!mini && (
            <span className="thoughtCap">
              {info.heading}
              <time>{info.when}</time>
            </span>
          )}
          <b dir="auto">{mini ? info.brief : clip(info.title, 50)}</b>
          {!mini && (
            <span className="thoughtSub" dir="auto">
              {clip(info.sub, 44)}
            </span>
          )}
        </span>
      </span>
      {expand && (
        <span className="disclose">{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
      )}
    </>
  )
  return (
    <div
      className={cls}
      ref={mount}
      style={style}
      data-action={e.action}
      data-mode={q?.mode}
      data-item={item}
      title={label}
    >
      <span className="lightCone" aria-hidden="true">
        <i />
      </span>
      <span className="emitter">
        <i />
        {origin}
      </span>
      {mini ? (
        <span className="thoughtCore">{core}</span>
      ) : (
        <button
          className="thoughtCore"
          disabled={!on}
          aria-label={(expand ? 'Shared progress for ' : 'Activity for ') + s.label}
          aria-expanded={expand ? open : undefined}
          onClick={() => (expand ? set((v) => !v) : inspect?.(s.id))}
        >
          {core}
        </button>
      )}
      {open && expand && (
        <div className="shared" key={s.id}>
          <button className="quoteOpen" onClick={() => inspect?.(s.id)}>
            <MessagesSquare size={14} /> {s.name || s.label} <span>View activity ↗</span>
          </button>
          <Shared s={s} ts={ts} />
        </div>
      )}
    </div>
  )
}

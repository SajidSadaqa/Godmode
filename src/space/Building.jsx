import React, { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react'
import { ArrowUpRight, GitBranch, RadioTower, History } from 'lucide-react'
import { age, clock, detail, flags, projectName, toLabel, clip } from '../model'
import { tint } from './floor'
import { engine, engineInfo } from '../identity'
import Thought from './Thought'
import Office, { decor } from './Office'
import { useBeat } from './beat'
import { channels, handPath } from './links'
import './building.css'
import { accelerated } from './world'

const looks = ['observatory', 'garden', 'library', 'atelier']
export function layout(n, w, h, scrub) {
  const portrait = w / h < 0.87,
    phone = w <= 618,
    short = h < 547
  const ceiling = short ? 77 : phone ? 116 : Math.max(132, h * 0.153)
  const base = short ? 65 : phone ? 125 : Math.max(88, h * 0.103)
  const spaceH = Math.max(102, h - ceiling - base - (scrub ? (short ? 94 : phone ? 125 : 134) : 0))
  const spaceW = w - (phone ? 28 : Math.min(w * 0.098, 168))
  const cols = Math.max(1, Math.min(n, portrait ? 1 : n === 4 && w / h < 2.18 ? 2 : 3))
  const rows = Math.ceil(n / cols) || 1
  const narrow = w / cols < 355 || spaceH / rows < 194
  const beam = short ? 28 : narrow ? 37 : 46
  const maxW = Math.min(spaceW / cols, ((spaceH - 9) / rows - beam) * 1.91)
  const width = Math.max(112, Math.min(maxW, w * 0.83))
  const height = Math.max(90, Math.min(spaceH / rows, (width - 12) * 0.56 + beam + 4))
  const left = (w - cols * width) / 2
  const top = ceiling + (spaceH - height * rows) / 2
  return { cols, rows, width, height, beam, left, top, small: narrow || short, short }
}
export const pointAt = (idx, g) => ({
  x: ((idx % g.cols) + 0.5) * g.width,
  y: Math.floor(idx / g.cols) * g.height + g.height * 0.115,
})
function Packet({ d, seq }) {
  const ref = useRef(),
    route = useRef(),
    trail = useRef(),
    ripple = useRef()
  useEffect(() => {
    const node = ref.current,
      path = route.current
    const length = path.getTotalLength()
    const endpoint = path.getPointAtLength(length)
    ripple.current.setAttribute('transform', 'translate(' + endpoint.x + ' ' + endpoint.y + ')')
    let frame,
      start = performance.now()
    function move(now) {
      const elapsed = now - start
      const t = Math.max(0, Math.min(1, (elapsed - 553) / 1460))
      const u = 0.72 * t * t * (3 - 2 * t) + 0.28 * t
      const span = Math.min(126, length * 0.31) * Math.sin(Math.PI * t)
      trail.current.setAttribute(
        'stroke-dasharray',
        '0 ' + Math.max(0, u * length - span) + ' ' + Math.min(u * length, span) + ' ' + length
      )
      const impact = Math.min(1, Math.max(0, (elapsed - 1880) / 795))
      ripple.current.setAttribute('r', String(5 + 45 * (1 - (1 - impact) ** 2)))
      ripple.current.style.opacity = String(0.94 * Math.sin(Math.PI * impact) * (1 - impact))
      const p = path.getPointAtLength(u * length)
      const scale =
        0.43 +
        0.61 * Math.sin(Math.PI * Math.pow(t, 0.84)) +
        0.47 * Math.exp(-Math.pow((t - 0.944) / 0.084, 2))
      node.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') scale(' + scale + ')')
      node.style.opacity = String(
        Math.min(1, Math.max(0, (elapsed - 187) / 320), Math.max(0, 1 - (now - start - 2220) / 460))
      )
      if (now - start < 2700) frame = requestAnimationFrame(move)
    }
    frame = requestAnimationFrame(move)
    return () => cancelAnimationFrame(frame)
  }, [d, seq])
  return (
    <>
      <path
        ref={route}
        d={d}
        opacity=".24"
        stroke="#ffc056"
        fill="none"
        strokeDasharray="1 7"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        ref={trail}
        d={d}
        fill="none"
        stroke="#ffdd8c"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="0 9999"
      />
      <circle ref={ripple} fill="none" stroke="#ffe4a3" strokeWidth="2.6" r="0" />
      <g ref={ref} opacity="1" style={{ opacity: 0 }}>
        <circle r="24" fill="#ffa33145" />
        <circle r="17" fill="#ffd682" />
        <path
          d="M-9 -6 H9 V6 H-9 Z M-9 -6 L0 1 L9 -6"
          stroke="#493114"
          fill="none"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
      </g>
    </>
  )
}
function Wire({ link, grid, moving, marked }) {
  const { from, to } = link
  const a = pointAt(from, grid),
    b = pointAt(to, grid)
  const side = Math.sign(b.x - a.x) || (from % grid.cols === 0 ? 1 : -1)
  const via = ((from % grid.cols) + (side > 0 ? 1 : 0)) * grid.width
  const cap = grid.height * 0.115
  const base = Math.floor(from / grid.cols) * grid.height + 4
  const end = Math.floor(to / grid.cols) * grid.height + 4
  const bend = Math.min(22, cap * 0.68)
  const x1 = a.x + side * grid.width * 0.18,
    x2 = b.x - side * grid.width * 0.18
  const across = a.y === b.y
  const path = across
    ? 'M' +
      a.x +
      ' ' +
      a.y +
      ' C' +
      a.x +
      ' ' +
      base +
      ' ' +
      x1 +
      ' ' +
      base +
      ' ' +
      x1 +
      ' ' +
      base +
      ' H' +
      x2 +
      ' C' +
      b.x +
      ' ' +
      base +
      ' ' +
      b.x +
      ' ' +
      base +
      ' ' +
      b.x +
      ' ' +
      b.y
    : 'M' +
      a.x +
      ' ' +
      a.y +
      ' Q' +
      a.x +
      ' ' +
      base +
      ' ' +
      x1 +
      ' ' +
      base +
      ' H' +
      (via - side * bend) +
      ' Q' +
      via +
      ' ' +
      base +
      ' ' +
      via +
      ' ' +
      (base + Math.sign(b.y - a.y) * bend) +
      ' V' +
      (end - Math.sign(b.y - a.y) * bend) +
      ' Q' +
      via +
      ' ' +
      end +
      ' ' +
      (via + Math.sign(b.x - via) * bend) +
      ' ' +
      end +
      ' L' +
      b.x +
      ' ' +
      end +
      ' V' +
      b.y
  const hot = moving && marked
  const color = marked ? '#ffcc72' : '#86dafa'
  return (
    <g className={'wire ' + (hot ? 'travel' : '')}>
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeOpacity={marked ? 0.94 : 0.51}
        strokeDasharray={marked ? 'none' : '4 5'}
        strokeWidth={marked ? 1.8 : 1.2}
      />
      {[a, b].map((p, i) => (
        <g key={i} transform={'translate(' + p.x + ',' + p.y + ')'}>
          <circle r={marked ? 8 : 4.5} fill="#041022" stroke={color} strokeWidth="1" />
          <circle r={marked ? 3.4 : 2.4} fill={color} />
        </g>
      ))}
    </g>
  )
}
function Occupant({
  s: session,
  idx,
  g,
  ts,
  selected,
  choose,
  inspect,
  reduced,
  offline,
  incoming,
  outgoing,
  profile,
  owners,
}) {
  const { s } = useBeat(session)
  const flip = idx % g.cols < Math.floor(g.cols / 2)
  const action = detail(s.latest),
    title = [s.label, s.name, projectName(s), engineInfo(s), flags[s.status], action, age(ts - s.last)]
      .filter(Boolean)
      .join(' · ')
  return (
    <div
      className={
        'unit ' +
        (s.id === selected?.id ? 'marked ' : '') +
        (incoming ? 'incoming ' : '') +
        (offline ? 'quiet' : s.status)
      }
      style={{ '--tone': tint(s) }}
    >
      <button
        className="unitWindow"
        aria-label={'Focus ' + s.label}
        data-agent={s.id}
        data-room={profile}
        data-flip={flip ? 'yes' : 'no'}
        onClick={() => choose(6, s.id)}
        title={title}
      >
        <Office
          small
          selected={session}
          owners={owners}
          {...{ ts, reduced, offline, profile }}
          flipped={flip}
          arrival={incoming}
          departure={outgoing}
        />
        <span className="glassTint" />
        <span className={'roomCode ' + (flip ? 'across' : '')}>
          {String(idx + 1).padStart(2, '0')}
          <span> / </span>
          {clip(s.name || projectName(s), 17)}
        </span>
        <ArrowUpRight className="openOffice" size={16} />
      </button>
      <Thought selected={session} {...{ ts, offline }} mini side={flip ? 'left' : 'right'} />
      <button
        className="slab"
        aria-label={'Activity for ' + s.label}
        title={title}
        onClick={() => inspect(s.id)}
      >
        <span className="crewName">
          <span className="idLine">
            <i className={'indicator ' + (offline ? 'quiet' : s.status)} />
            {s.parentId && <GitBranch size={13} />}
            {s.label}
          </span>
          <span className="crewModel">{engine(s, true)}</span>
        </span>
        <span className="deskAction">
          {offline ? 'Offline' : s.status === 'quiet' ? 'Quiet · ' + s.latest.action : action}
        </span>
        <time>{age(ts - s.last)}</time>
      </button>
    </div>
  )
}
export default function Building({
  slots,
  route,
  openLink,
  rows,
  w,
  h,
  scrub,
  ts,
  selected,
  choose,
  inspect,
  reduced,
  offline,
  quality,
  onQuality,
}) {
  const g = layout(slots.length, w, h, scrub)
  const owners = useRef(new Map()),
    native = useRef(null),
    canvas = useRef(),
    snapshot = useRef()
  snapshot.current = { slots, g, reduced, actors: owners.current }
  useLayoutEffect(() => {
    let closed = false
    native.current = null
    const lite = () => {
      if (!closed) {
        native.current?.close()
        native.current = null
        for (const actor of owners.current.values()) actor.wake()
        onQuality('offices')
      }
    }
    if (slots.length && quality !== 'lite' && (quality === 'full' || accelerated())) {
      const holder = canvas.current
      import('./rig')
        .then(async ({ animateBuilding }) => {
          if (closed) return
          const live = await animateBuilding(holder, snapshot, quality, lite)
          if (closed) {
            live.close()
            return
          }
          native.current = live
          onQuality(quality === 'full' ? 'full' : 'balanced')
          live.update()
        })
        .catch((e) => {
          console.warn('Office lighting switched to Lite.', e.message)
          lite()
        })
    } else lite()
    return () => {
      closed = true
      native.current?.close()
      native.current = null
    }
  }, [quality, !!slots.length])
  useLayoutEffect(() => {
    for (const actor of owners.current.values()) actor.rig = () => native.current?.update()
    native.current?.update()
  })
  const [echo, setEcho] = useState(null)
  const [burst, setBurst] = useState(null)
  const last = useRef()
  const ids = slots.map((s) => s.id)
  const { traffic, links } = useMemo(() => channels(rows, ids, ts), [rows, ts, ids.join()])
  const lastLocal = traffic.find((p) => p.from >= 0 && p.to >= 0)
  const newest = route
    ? lastLocal
    : traffic.find((p) => rows.some((r) => r.id === p.sender) && rows.some((r) => r.id === p.recipient))
  useEffect(() => {
    if (!route) return
    const selected = traffic.find((p) => p.key === route.key)
    if (selected && selected.from >= 0 && selected.to >= 0)
      setEcho({ ...selected, manual: true, seq: performance.now() })
  }, [route?.key])
  useEffect(() => {
    if (!lastLocal || offline) {
      setBurst(null)
      return
    }
    const playing = slots.find((s) => s.id === lastLocal.sender)?.actor
    if (
      last.current !== lastLocal.key &&
      ts >= lastLocal.t &&
      ts - lastLocal.t < 2900 &&
      !playing?.paused
    ) {
      setEcho(null)
      setBurst({ ...lastLocal, seq: performance.now() })
    }
    last.current = lastLocal.key
  }, [lastLocal?.key, offline])
  useEffect(() => {
    if (!echo && !burst) return
    const handle = setTimeout(() => {
      setEcho(null)
      setBurst(null)
    }, 4300)
    return () => clearTimeout(handle)
  }, [echo, burst])
  if (!slots.length) return null
  const snapshotLink = offline ? null : echo || burst
  const playing =
    snapshotLink &&
    snapshotLink.t <= ts &&
    ids[snapshotLink.from] === snapshotLink.sender &&
    ids[snapshotLink.to] === snapshotLink.recipient
      ? snapshotLink
      : null
  const highlight = playing || newest
  const remote = highlight && (highlight.from < 0 || highlight.to < 0)
  const seen = new Set()
  const themes = slots.map((s, i) => {
    let name = decor(s)
    if (seen.size >= 4) seen.clear()
    while (seen.has(name)) name = looks[(looks.indexOf(name) + 1) % looks.length]
    seen.add(name)
    return name
  })
  return (
    <div
      className={'building ' + (g.small ? 'narrow ' : '') + (g.short ? 'low ' : '')}
      style={{
        left: g.left,
        top: g.top,
        width: g.cols * g.width,
        height: g.rows * g.height,
        '--span': g.cols,
        '--stories': g.rows,
        '--beam': g.beam + 'px',
      }}
    >
      <div className="steelRoof" />
      <div className="foundation" />
      <div className="wall leftWall" />
      <div className="wall rightWall" />
      <div className="riser">
        {slots.map((s, idx) => (
          <Occupant
            key={s.id}
            {...{ s, idx, g, ts, selected, choose, inspect, reduced, offline }}
            owners={owners.current}
            profile={themes[idx]}
            outgoing={playing?.from === idx ? playing : null}
            incoming={playing?.to === idx ? playing : null}
          />
        ))}
        {Array.from({ length: g.rows * g.cols - slots.length }, (_, i) => (
          <div className="vacant" key={i}>
            <span>Standby</span>
          </div>
        ))}
      </div>
      <canvas key={quality} ref={canvas} className="crewMotion" aria-hidden="true" />
      <svg className="wires" width={g.cols * g.width} height={g.rows * g.height} aria-hidden="true">
        {links.map((p) => (
          <Wire link={p} grid={g} key={p.key} marked={false} />
        ))}
        {highlight && !remote && highlight.from < slots.length && highlight.to < slots.length && (
          <Wire key={highlight.key} link={highlight} grid={g} marked moving={!!playing} />
        )}
      </svg>
      {playing && !reduced && (
        <svg
          className="wires delivery"
          width={g.cols * g.width}
          height={g.rows * g.height}
          aria-hidden="true"
        >
          <Packet d={handPath(playing.from, playing.to, g)} seq={playing.seq} />
        </svg>
      )}
      {highlight && (
        <button
          className={'dispatch ' + (playing ? 'moving' : '')}
          onClick={() =>
            remote
              ? openLink(highlight)
              : setEcho({ ...highlight, manual: true, seq: performance.now() })
          }
          title={remote ? 'See both agents and replay their handoff' : 'Replay this recorded connection'}
        >
          {remote ? (
            <ArrowUpRight size={14} />
          ) : playing ? (
            <RadioTower size={15} />
          ) : (
            <History size={14} />
          )}
          <span>{remote ? 'See both offices' : (echo ? 'Replay · ' : '') + highlight.action}</span>
          <b>
            {toLabel(highlight.sender)} → {toLabel(highlight.recipient)}
          </b>
          <time>{clock(highlight.t)}</time>
        </button>
      )}
    </div>
  )
}

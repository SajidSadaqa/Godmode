import React, { useState, useLayoutEffect, useEffect, useRef, useMemo } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Radio,
  LocateFixed,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { colors, providers, age, clip, detail, projectName, toLabel, flags } from '../model'
import { engine, engineInfo } from '../identity'
import Thought from './Thought'
import Office from './Office'
import { Earth, SkyDesk, Follow } from './Overview'
import { makeWorld } from './world'

const twin = [
  [0.296, 0.4],
  [0.726, 0.54],
]
const main = [
  [0.132, 0.155],
  [0.428, 0.302],
  [0.552, 0.518],
  [0.791, 0.663],
]
const tall = [
  [0.234, 0.161],
  [0.655, 0.366],
  [0.33, 0.49],
  [0.602, 0.779],
]
const starRoute = 'M132 155 C197 224 313 167 428 302 C564 337 569 427 552 518 C621 656 705 664 791 663'
const tallRoute = 'M234 161 C250 230 651 240 655 366 C630 430 406 400 330 490 C232 623 526 702 602 779'
function projectTag(name, max) {
  if (!name || name.length <= max) return name
  const suffix = Math.min(7, Math.floor(max * 0.36))
  return name.slice(0, max - suffix - 1).trimEnd() + '…' + name.slice(-suffix).trimStart()
}
const layouts = {
  2: [
    [0.279, 0.415],
    [0.746, 0.589],
    [0.38, 0.69],
    [0.657, 0.273],
    [0.125, 0.645],
  ],
  3: [
    [0.451, 0.349],
    [0.594, 0.443],
    [0.408, 0.54],
    [0.526, 0.64],
    [0.508, 0.433],
    [0.553, 0.3],
  ],
  4: [
    [0.224, 0.522],
    [0.433, 0.353],
    [0.644, 0.56],
    [0.786, 0.308],
  ],
}
const narrow = {
  2: [
    [0.285, 0.311],
    [0.765, 0.39],
    [0.226, 0.618],
    [0.728, 0.687],
  ],
  3: [
    [0.45, 0.396],
    [0.623, 0.48],
    [0.393, 0.538],
    [0.516, 0.6],
  ],
  4: [
    [0.2, 0.492],
    [0.42, 0.316],
    [0.687, 0.644],
    [0.82, 0.412],
  ],
}
export function Route({ points, path, signal, paused }) {
  return (
    <svg className="route" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>
      <path d={path} fill="none" stroke="#ff9534" strokeWidth="5.3" opacity=".87" filter="url(#soft)" />
      <path d={path} fill="none" stroke="#ffbc57" strokeWidth="2.45" vectorEffect="non-scaling-stroke" />
      <path d={path} fill="none" stroke="#fff9d9" strokeWidth="1.1" vectorEffect="non-scaling-stroke" />
      <path
        d={path}
        fill="none"
        stroke="#fff2c5"
        pathLength="100"
        strokeDasharray=".05 2.8"
        strokeLinecap="round"
        strokeWidth="3.8"
        vectorEffect="non-scaling-stroke"
      />
      {!paused && (
        <g>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <ellipse rx="6" ry="7" filter="url(#soft)" fill="#ff8d08" />
              <ellipse rx="2.3" ry="3.2" fill="#fff" />
              <animateMotion path={path} dur="10s" begin={-3.33 * i + 's'} repeatCount="indefinite" />
            </g>
          ))}
        </g>
      )}
      {signal && !paused && (
        <g key={signal}>
          <circle r="10" filter="url(#soft)" fill="#ffa82c" />
          <circle r="3" fill="white" />
          <animateMotion path={path} dur="1.5s" fill="freeze" />
        </g>
      )}
    </svg>
  )
}
function Pin({
  point,
  dir = 1,
  side = -1,
  heading,
  sub,
  click,
  active = false,
  theme = 'gold',
  className = '',
  tip,
  quiet,
}) {
  const [x, y] = point
  return (
    <button
      className={
        'pin ' +
        className +
        ' ' +
        (active ? 'lit ' : '') +
        (quiet ? 'rest ' : '') +
        (dir < 0 ? 'left ' : '') +
        (side > 0 ? 'below ' : '')
      }
      style={{ left: x * 100 + '%', top: y * 100 + '%', '--tone': colors[theme] || '#ffc36b' }}
      onClick={click}
      title={tip || [heading, sub].filter(Boolean).join(' – ')}
    >
      <span className="tracking">
        <span className="pinpoint" />
        <svg width="57" height="45" viewBox="0 0 57 45" preserveAspectRatio="none" className="leader">
          <path d="M0 45 L32 1 H57" stroke="currentColor" strokeWidth="1.15" fill="none" />
        </svg>
        <span className="pinText">
          <span className="pinName">
            {heading}
            <ArrowUpRight size={15} />
          </span>
          {sub && <small>{sub}</small>}
        </span>
      </span>
    </button>
  )
}

function Guide({ level, view, choose, inspect, ts, back, page, setPage, total, showSessions }) {
  const { provider, selected: s, space, root } = view
  const items = [
    null,
    'Choose a galaxy',
    providers[provider],
    space?.name,
    'Session ' + (root ? toLabel(root) : '—'),
    null,
    s?.name ? clip(s.name, 16) + ' · ' + s.label : s?.label,
  ]
  const counts = [
    null,
    '2 sources',
    view.spaces.length + ' projects',
    view.roots.length + ' sessions',
    view.family.length + ' agents',
    null,
    s ? engine(s) + ' · ' + age(ts - s.last) : 'Waiting for events',
  ]
  return (
    <>
      <div className="scope">
        <button onClick={back} className="scopeBack" aria-label="Previous scale">
          <ChevronLeft size={19} />
        </button>
        <div>
          <b>{items[level] || 'Waiting for activity'}</b>
          <small>{counts[level].replace(/^1 (\w+)s$/, '1 $1')}</small>
        </div>
      </div>
      {total > 1 && (
        <div className="pager">
          <button onClick={() => setPage((page + total - 1) % total)} aria-label="Previous group">
            <ChevronLeft size={16} />
          </button>
          <span>
            {page + 1} / {total}
          </span>
          <button onClick={() => setPage((page + 1) % total)} aria-label="Next group">
            <ChevronRight size={16} />
          </button>
        </div>
      )}
      {level === 6 && s && (
        <button className="readout" title={engineInfo(s)} onClick={() => inspect(s.id)}>
          <span className={'indicator ' + s.status} />
          <div>
            <b>{clip(detail(s.latest), 51)}</b>
            <small>{projectName(s)} · View activity</small>
          </div>
          <ArrowUpRight size={17} />
        </button>
      )}
      {level > 1 && !s && (
        <button className="emptySpace" onClick={showSessions}>
          No recent sessions here · Browse sources <ArrowUpRight size={16} />
        </button>
      )}
    </>
  )
}
function objectsFor(level, v) {
  switch (level) {
    case 2:
      return v.spaces.map((x) => ({
        id: x.id,
        name: x.name,
        extra: x.agents.length + (x.agents.length === 1 ? ' agent' : ' agents'),
        picked: v.space?.key === x.key,
        active: x.agents.some((a) => a.status === 'active'),
      }))
    case 3:
      return v.roots.map((x) => ({
        id: x.id,
        name: 'Session ' + toLabel(x.id),
        extra: x.latest.action,
        picked: v.root === x.id,
        active: x.status === 'active',
      }))
    case 4:
      return v.family.map((x) => ({
        id: x.id,
        name: x.name ? clip(x.name, 13) + ' · ' + toLabel(x.id) : x.label,
        extra: x.latest.action,
        picked: v.selected?.id === x.id,
        active: x.status === 'active',
      }))
    default:
      return []
  }
}
function useSize() {
  const [size, set] = useState([innerWidth, innerHeight])
  useEffect(() => {
    const size = () => set([innerWidth, innerHeight])
    window.addEventListener('resize', size)
    return () => window.removeEventListener('resize', size)
  }, [])
  return size
}
export default function Scene({
  follow,
  pinned,
  level,
  view,
  choose,
  inspect,
  open,
  ts,
  quality,
  reduced,
  signal,
  onQuality,
  from,
  offline,
  room,
  orbit,
}) {
  const [w, h] = useSize(),
    portrait = w / h < 0.91,
    compact = w < 840 || w / h < 1.18
  const { selected: s, provider, root, space, rows } = view
  const selectedIndex = Math.max(
    0,
    view.spaces.findIndex((v) => v.key === space?.key)
  )
  const [page, setPage] = useState(() =>
    level === 2 ? Math.floor(selectedIndex / (compact ? 4 : 5)) : 0
  )
  const [starFocus, focusStar] = useState(false)
  const material = level === 3 && room?.earth ? 0 : selectedIndex % (compact ? 4 : 5)
  const originPoint = (compact ? narrow : layouts)[2][material]
  useEffect(() => {
    if (!starFocus) return
    const escape = (e) => {
      if (e.key === 'Escape' && !document.querySelector('aside')) {
        e.stopImmediatePropagation()
        focusStar(false)
      }
    }
    document.addEventListener('keydown', escape, true)
    return () => document.removeEventListener('keydown', escape, true)
  }, [starFocus])
  const [lite, setLite] = useState(quality === 'lite')
  const [loaded, setLoaded] = useState(false)
  const stage = useRef(),
    art = useRef(),
    fx = useRef(),
    engine = useRef()
  const points = portrait ? tall : main
  const slots = (compact ? narrow : layouts)[level] || []
  const records = objectsFor(level, view)
  const total = slots.length ? Math.ceil(records.length / slots.length) : 0
  const index = Math.min(page, Math.max(total - 1, 0))
  const objects = records.slice(index * slots.length, (index + 1) * slots.length)
  const arr = objects.map((o, i) => ({ ...o, point: slots[i] }))
  const state = useRef()
  state.current = {
    level,
    starFocus,
    material,
    originPoint,
    orbit,
    selected: s,
    arr,
    points,
    portrait,
    compact,
    w,
    h,
    provider,
    signal,
    reduced,
    quality,
    from,
    rows,
    ts,
    offline,
    room,
  }
  useLayoutEffect(() => {
    setLoaded(false)
    const render = makeWorld(art.current, fx.current, state, (type) => {
      setLite(type === 'lite')
      setLoaded(true)
      onQuality(type)
    })
    engine.current = render
    return () => {
      render.close()
      engine.current = null
    }
  }, [level, quality])
  useEffect(() => {
    engine.current?.refresh()
  }, [
    s?.last,
    s?.id,
    s?.status,
    offline,
    index,
    w,
    h,
    arr.map((x) => x.id).join(','),
    provider,
    reduced,
    starFocus,
  ])
  const activity = s && s.latest
  const label = activity ? clip(detail(activity), 28) : 'Waiting for events'
  const project = space?.name || 'Projects'
  return (
    <section
      ref={stage}
      className={
        'world level' +
        level +
        ' ' +
        (starFocus ? 'solarClose ' : '') +
        (room?.flip ? 'flippedShot ' : '') +
        (portrait ? 'portrait ' : '') +
        (reduced ? 'still ' : '') +
        (loaded ? 'mounted' : '')
      }
      aria-label="World view"
    >
      <div className="sky" aria-hidden="true" />
      {level === 6 && (lite || !loaded) && (
        <Office
          selected={s}
          {...{ ts, reduced, offline }}
          profile={room?.profile}
          flipped={room?.flip}
        />
      )}
      {(level === 2 || level === 3) && <canvas className="corona" aria-hidden="true" />}
      {level === 2 && <div className="solarMedia" aria-hidden="true" />}
      <canvas ref={art} className="gl" aria-hidden="true" />
      <canvas ref={fx} className="fx" aria-hidden="true" />
      <div className="frameShade" />
      {level === 6 && s && (
        <Thought
          selected={s}
          {...{ ts, offline, inspect }}
          place="atDesk"
          side={room?.flip ? 'left' : 'right'}
        />
      )}
      {level === 0 && (
        <>
          <Earth {...{ portrait, choose, orbit, id: s?.id }} />
          <Route
            points={points}
            path={portrait ? tallRoute : starRoute}
            signal={signal}
            paused={reduced || offline || s?.status !== 'active'}
          />
          <Pin
            point={points[0]}
            side={h < 721 ? 1 : -1}
            heading={providers[provider]}
            click={() => choose(1)}
            className="mapPin sourcePin"
          />
          <Pin
            point={points[1]}
            heading={projectTag(project, compact ? 14 : 25)}
            tip={project}
            dir={portrait ? -1 : 1}
            click={() => choose(2)}
            className="mapPin"
          />
          <Pin
            point={points[2]}
            heading={root ? 'Session ' + toLabel(root) : 'Sessions'}
            click={() => (root ? choose(3) : open('sessions'))}
            className="mapPin"
          />
          <SkyDesk portrait={portrait} selected={s} {...{ inspect, choose, ts, offline, reduced }} />
          <Follow {...{ view, follow, pinned, ts, offline, open, choose }} />
          <button
            aria-label="Visit the city"
            className="towerTarget"
            title="Visit the city"
            onClick={() => choose(4)}
          />
        </>
      )}
      {level === 1 &&
        Object.keys(providers).map((k, i) => {
          const list = rows.filter((x) => x.provider === k),
            n = list.filter((x) => x.status === 'active').length
          return (
            <Pin
              key={k}
              point={
                portrait
                  ? [
                      [0.6, 0.296],
                      [0.46, 0.726],
                    ][i]
                  : twin[i]
              }
              heading={providers[k]}
              sub={list.length + ' recorded · ' + n + ' recent'}
              theme={k}
              dir={portrait ? -1 : i ? -1 : 1}
              side={1}
              active={n > 0}
              click={() => choose(2, list[0]?.id, k)}
              className="galaxyPin"
            />
          )
        })}
      {level === 2 && (
        <>
          <button
            className="starTarget"
            aria-label={starFocus ? 'Leave the Sun' : 'Inspect the Sun'}
            onClick={() => focusStar((v) => !v)}
          >
            <span>
              {starFocus ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
              {starFocus ? 'Return to system' : 'Inspect the Sun'}
            </span>
          </button>
          {starFocus && (
            <div className="solarNote">
              <strong>Solar activity</strong>
              <small>NASA / SDO · 304 Å · May 2015</small>
            </div>
          )}
        </>
      )}
      {(level === 2 || level === 3) && (
        <div className="planetWarning">Couldn’t load the planet maps. Reload this page.</div>
      )}
      {[2, 3, 4].includes(level) &&
        !starFocus &&
        arr.map((x, i) => (
          <Pin
            key={x.id}
            tip={x.name + ' · ' + x.extra}
            heading={
              level === 2
                ? projectTag(x.name, compact ? 13 : i === 1 ? 16 : 19)
                : clip(x.name, compact ? 14 : 22)
            }
            sub={x.extra}
            point={x.point}
            dir={
              level === 2 && !compact
                ? [1, 1, -1, 1, 1][i]
                : level === 3
                  ? x.point[0] < 0.5
                    ? -1
                    : 1
                  : x.point[0] > 0.59
                    ? -1
                    : 1
            }
            side={
              (level === 2 && (i === 2 || i === 3 || (!compact && i === 1))) ||
              (level === 3 && i >= 2 && i !== 5)
                ? 1
                : -1
            }
            active={x.active}
            quiet={!x.picked && !x.active}
            theme={x.picked ? 'gold' : provider}
            click={() => choose(level + 1, x.id)}
            className={'target item' + i}
          />
        ))}
      {level !== 0 && (
        <Guide
          {...{ level, view, choose, inspect, ts, page: index, setPage, total: starFocus ? 0 : total }}
          back={() => (starFocus ? focusStar(false) : choose(level - 1))}
          showSessions={() => open('sessions')}
        />
      )}
    </section>
  )
}

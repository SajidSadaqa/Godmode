import React, { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { Bot, ChevronLeft, ChevronRight, ArrowUpRight, GitBranch } from 'lucide-react'
import { age, detail, flags, projectName, toLabel, clip } from '../model'
import { engine, engineInfo } from '../identity'
import Thought from './Thought'
import { ensemble, seats, tint } from './floor'
import './crew.css'
import Building from './Building'

function useViewport() {
  const [pair, set] = useState([innerWidth, innerHeight])
  useEffect(() => {
    const size = () => set([innerWidth, innerHeight])
    window.addEventListener('resize', size)
    return () => window.removeEventListener('resize', size)
  }, [])
  return pair
}
// A seat belongs to an ID, never to its momentary position in the latest-event list.
// Put each connected provider represented in this group on the first page.
function seatOrder(order, rows, pinned, limit) {
  const ids = new Set(rows.map((s) => s.id))
  const seen = order.filter((id) => ids.has(id))
  if (!seen.length) {
    const primary = rows.find((r) => r.id === pinned) ?? rows[0]
    if (!primary) return []
    seen.push(primary.id)
    const secondary = rows.find((x) => x.provider !== primary.provider)
    for (const r of rows) {
      if (seen.length === limit - 1 && secondary && !seen.includes(secondary.id)) seen.push(secondary.id)
      if (!seen.includes(r.id)) seen.push(r.id)
    }
    return seen
  }
  const fresh = rows.filter((s) => !seen.includes(s.id)).map((s) => s.id)
  return [...seen, ...fresh]
}
export default function Crew({
  floorMemory,
  view,
  choose,
  inspect,
  open,
  ts,
  quality,
  reduced,
  scrub,
  offline,
  targetGroup,
  setGroup,
  onQuality,
}) {
  const [tower, toTower] = useState(true)
  const [w, h] = useViewport(),
    limit = tower
      ? w / h < 0.87
        ? 2
        : w < 790 || h < 538
          ? 3
          : 6
      : w <= 620 || w / h < 1.04
        ? 4
        : h < 532
          ? 4
          : 6
  const [page, pageTo] = useState(() => floorMemory.current?.page ?? 0),
    [hover, hoverTo] = useState(null)
  const { selected, rows, space, family } = view
  const groups = {
    all: rows,
    recent: rows.filter((x) => x.status === 'active'),
    project: space?.agents || [],
    session: family,
  }
  const route = targetGroup && typeof targetGroup === 'object' ? targetGroup : null
  const pair = route
    ? [route.sender, route.recipient].map((id) => rows.find((r) => r.id === id)).filter(Boolean)
    : []
  const group = route ? (pair.length === 2 ? 'link' : 'all') : targetGroup || 'all'
  const list = group === 'link' ? pair : groups[group],
    total = Math.max(1, Math.ceil(list.length / limit))
  const order = useRef(floorMemory.current || { key: null, ids: [] })
  const key =
    group +
    ':' +
    (group === 'project'
      ? space?.key
      : group === 'session'
        ? view.root
        : group === 'link'
          ? route.key
          : '')
  const reset = order.current.key !== key
  const ids = seatOrder(reset ? [] : order.current.ids, list, selected?.id, limit)
  order.current = { key, ids }
  const index = reset ? 0 : Math.min(page, total - 1)
  useLayoutEffect(() => {
    floorMemory.current = { key, ids, page: index, group: route || group }
  })
  const visible = ids
    .slice(index * limit, (index + 1) * limit)
    .map((id) => list.find((x) => x.id === id))
  const slots = seats(visible, w, h, scrub),
    can = useRef(),
    draw = useRef(),
    state = useRef()
  state.current = { slots, w, h, ts, hover, quality, reduced, offline, selected: selected?.id }
  useLayoutEffect(() => {
    if (reset) pageTo(0)
  }, [key])
  useLayoutEffect(() => {
    if (tower) {
      draw.current = null
      onQuality('offices')
      return
    }
    draw.current = ensemble(can.current, state)
    onQuality('crew')
    return () => draw.current.close()
  }, [tower])
  useLayoutEffect(() => draw.current?.update())
  const name =
    group === 'link'
      ? 'Linked offices'
      : group === 'session' && view.root
        ? 'Session ' + toLabel(view.root)
        : group === 'project' && space
          ? space.name
          : tower
            ? 'Agent offices'
            : 'Atrium'
  return (
    <section
      className={
        'world level5 mounted crew ' +
        (tower ? 'tower ' : '') +
        (slots.length > (w <= 620 || w / h < 1.04 ? 2 : 4) ? 'rows ' : '') +
        (reduced ? 'still' : '')
      }
      aria-label="Robot floor"
    >
      <div className="sky" />
      <div className="deckShade" />
      {!tower && <div className="atrium" />}
      <div className="horizon" />
      {tower ? (
        <Building
          key={key + index}
          {...{
            slots: visible,
            route,
            openLink: setGroup,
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
          }}
        />
      ) : (
        <canvas className="crewScene" ref={can} aria-hidden="true" />
      )}
      <div className="crewControls">
        <div className="crewTitle">
          <button
            className="scopeBack"
            onClick={() => (group === 'link' ? setGroup('all') : choose(4))}
            aria-label={group === 'link' ? 'Show all offices' : 'Agent city'}
          >
            <ChevronLeft size={17} />
          </button>
          <div>
            <strong>{clip(name, 21)}</strong>
            <small>
              {list.length} robot{list.length === 1 ? '' : 's'} ·{' '}
              {offline ? 'offline' : list.filter((x) => x.status === 'active').length + ' recent'}
            </small>
          </div>
        </div>
        <div className="crewFilters" aria-label="Agents on the floor">
          {Object.entries({ all: 'All', recent: 'Recent', project: 'Project', session: 'Session' }).map(
            ([value, label]) => (
              <button
                key={value}
                aria-pressed={value === group}
                onClick={() => {
                  setGroup(value)
                  pageTo(0)
                }}
              >
                {label}
                <span>{groups[value].length}</span>
              </button>
            )
          )}
        </div>
        <div className="floorTools">
          <button
            className="viewSwitch"
            onClick={() => {
              toTower(!tower)
              pageTo(0)
            }}
            title={tower ? 'Show the atrium' : 'Show offices'}
          >
            {tower ? 'Atrium' : 'Offices'}
          </button>
          {total > 1 && (
            <div className="turnPage">
              <button aria-label="Previous robots" onClick={() => pageTo((index + total - 1) % total)}>
                <ChevronLeft size={16} />
              </button>
              <span>
                {index + 1} / {total}
              </span>
              <button aria-label="Next robots" onClick={() => pageTo((index + 1) % total)}>
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
      {!tower &&
        slots.map(({ s, x, y, size, width, baseline }, i) => {
          const name = s.label,
            action = detail(s.latest)
          const state = offline ? 'Offline' : flags[s.status]
          const title = [name, projectName(s), engineInfo(s), state, action, age(ts - s.last)].join(
            ' · '
          )
          return (
            <React.Fragment key={s.id}>
              {size >= 125 && (
                <Thought
                  mini
                  selected={s}
                  {...{ ts, offline }}
                  place="atriumThought"
                  style={{
                    left: x - size * 0.173,
                    top: y + size * 0.493,
                    '--width': Math.min(192, width * 0.49, size * 0.628) + 'px',
                    '--height': Math.max(27, Math.min(size * 0.156, 51)) + 'px',
                    '--device': Math.min(33, size * 0.091) + 'px',
                    '--beamH': size * 0.329 + 'px',
                    '--offset': -size * 0.041 + 'px',
                  }}
                />
              )}
              <button
                className="selectRobot"
                title={title}
                aria-label={'Focus ' + name}
                data-agent={s.id}
                style={{
                  left: x,
                  top: y + size * 0.094,
                  width: Math.min(size * 0.864, width * 0.969),
                  height: size * 0.865,
                }}
                onMouseEnter={() => hoverTo(s.id)}
                onMouseLeave={() => hoverTo(null)}
                onClick={() => choose(6, s.id)}
              />
              <button
                className={'plate ' + (s.id === selected?.id ? 'front' : '')}
                aria-label={'Activity for ' + name}
                title={title}
                style={{ left: x, top: baseline, width: width * 0.956, '--tone': tint(s) }}
                onClick={() => inspect(s.id)}
              >
                <b>
                  <i className={'indicator ' + (offline ? 'quiet' : s.status)} />
                  {s.parentId && <GitBranch size={13} />}
                  <span>{name}</span>
                  <small>{engine(s, true)}</small>
                  <ArrowUpRight size={14} />
                </b>
                <em>{offline ? 'Offline' : s.status === 'quiet' ? 'Quiet' : action}</em>
                <span>{age(ts - s.last)}</span>
              </button>
            </React.Fragment>
          )
        })}
      {!slots.length && (
        <div className="noCrew">
          <Bot size={42} />
          <b>{group === 'recent' ? 'No recent activity' : 'No agents in this view'}</b>
          <button className="under" onClick={() => (rows.length ? setGroup('all') : open('settings'))}>
            {rows.length ? 'See all robots' : 'Check local connections'} <ArrowUpRight size={16} />
          </button>
        </div>
      )}
    </section>
  )
}

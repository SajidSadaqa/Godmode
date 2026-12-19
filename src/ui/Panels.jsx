import Connections from './Connections'
import { changeLabel } from '../space/focus'
import React, { useEffect, useRef, useState, useMemo } from 'react'
import {
  X,
  Search,
  ChevronRight,
  ChevronLeft,
  Play,
  Pause,
  ArrowUpRight,
  Radio,
  Power,
  Copy,
  Check,
  Monitor,
  Network,
  Hourglass,
  FolderOpen,
  MessageCircle,
  ChevronDown,
  Activity,
  Clock3,
  Volume2,
  VolumeX,
  EyeOff,
  GitBranch,
  Terminal,
  OctagonAlert,
  CheckCircle2,
  Layers3,
} from 'lucide-react'
import { engine, engineInfo, modelAt, modelName, clientBuild } from '../identity'
import {
  age,
  flags,
  colors,
  providers,
  projectName,
  detail,
  actionLabel,
  clock,
  apiHeaders,
  hour,
  toLabel,
} from '../model'

export function Badge({ name }) {
  return (
    <span className={'badge ' + name} style={{ color: colors[name] }}>
      <svg
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        {name === 'codex' ? (
          <>
            <path d="M9 5.5 2 12l7 6.5M15 5.5l7 6.5-7 6.5" />
          </>
        ) : (
          Array.from({ length: 7 }, (_, i) => (
            <path key={i} d="M12 2v20" transform={'rotate(' + (180 * i) / 7 + ' 12 12)'} />
          ))
        )}
      </svg>
    </span>
  )
}
function Row({ s, ts, inspect, marked }) {
  return (
    <button className={'row ' + (marked ? 'picked' : '')} onClick={() => inspect(s.id)}>
      <Badge name={s.provider} />
      <div>
        <div className="rowHeading">
          <strong>{s.label}</strong>
          <i className={'indicator ' + s.status} title={flags[s.status]} />
          <time>{age(ts - s.last)}</time>
        </div>
        <span className="rowProject">
          {s.parentId && <GitBranch size={12} />} {s.name ? s.name + ' · ' : ''}
          {projectName(s)}
        </span>
        <span className="rowModel" title={engineInfo(s)}>
          {engine(s)}
          {s.identity?.effort ? ' · ' + s.identity.effort + ' effort' : ''}
        </span>
        <span>{detail(s.latest)}</span>
      </div>
      <ChevronRight size={17} />
    </button>
  )
}
function List({ data, view, ts, inspect, choose, open, count, id, home }) {
  const [query, type] = useState(''),
    [filter, by] = useState('')
  const list = view.rows.filter(
    (s) =>
      (!filter || s.provider === filter || s.status === filter) &&
      [
        s.label,
        s.name,
        s.project,
        projectName(s),
        engineInfo(s),
        actionLabel(s.latest),
        s.latest.detail,
      ].some((x) => x?.toLowerCase().includes(query.toLowerCase()))
  )
  return (
    <>
      <div className="tabs">
        {[
          ['', 'All'],
          ['codex', 'Codex'],
          ['claude', 'Claude Code'],
          ['active', 'Recent'],
        ].map(([k, title]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => by(k)}>
            {title}
          </button>
        ))}
      </div>
      <label className="search">
        <Search size={17} />
        <input
          type="search"
          placeholder="Search model, agent, project or action"
          aria-label="Search sessions"
          value={query}
          onKeyDown={(e) => {
            if (e.key === 'Escape') type('')
          }}
          onChange={(e) => type(e.target.value)}
        />
      </label>
      <div className="subhead">
        <span>Past 24 hours · {list.length} sessions</span>
        <button onClick={home}>
          Follow latest <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="items">
        {list.map((s) => (
          <Row s={s} key={s.id} {...{ ts, inspect }} marked={s.id === id} />
        ))}
        {!list.length && (
          <p className="notice">
            {!data.ready
              ? 'Reading local session files…'
              : query
                ? 'No matching sessions.'
                : filter === 'active'
                  ? 'No unfinished sessions with activity in the last two minutes.'
                  : 'No sessions in this view yet.'}{' '}
            <button className="under" onClick={() => open('settings')}>
              Check sources
            </button>
          </p>
        )}
      </div>
    </>
  )
}
const icons = {
  tool: Terminal,
  start: Play,
  spawn: GitBranch,
  result: CheckCircle2,
  end: CheckCircle2,
  message: MessageCircle,
  error: OctagonAlert,
}
function Log({ s }) {
  const [n, more] = useState(38)
  return (
    <div className="log">
      {s.events
        .slice(-n)
        .reverse()
        .map((e, i) => {
          const Icon = icons[e.kind] || Activity
          const { model } = modelAt(s, e.t),
            other = model && model !== s.identity?.model
          const time = e.ms == null ? '' : e.ms < 1000 ? e.ms + ' ms' : (e.ms / 1000).toFixed(1) + ' s'
          return (
            <div
              className={'logRow ' + e.kind}
              title={model || 'Model not reported at this point'}
              key={e.t + '-' + (s.events.length - i)}
            >
              <Icon size={16} />
              <div>
                <b>{actionLabel(e)}</b>
                <small>
                  {[
                    e.peerId
                      ? (e.incoming ? 'From ' : 'To ') + e.peerId.slice(-4).toUpperCase()
                      : e.detail,
                    changeLabel(e.change),
                    time,
                    e.code != null ? 'Exit ' + e.code : null,
                    other ? modelName(model) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </div>
              <time>{clock(e.t)}</time>
            </div>
          )
        })}
      {s.events.length > n && (
        <button className="wideButton" onClick={() => more(n + 80)}>
          Load earlier events
        </button>
      )}
    </div>
  )
}
function Messages({ s, ts }) {
  const [data, set] = useState(null),
    [copied, copy] = useState(false)
  const lastText = s.events.findLast(
    (e) => e.kind === 'message' || e.kind === 'end' || e.action === 'User message'
  )?.t
  useEffect(() => {
    const ac = new AbortController()
    fetch('/api/conversation/' + s.id, { cache: 'no-store', signal: ac.signal, headers: apiHeaders })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then(set)
      .catch(() => {
        if (!ac.signal.aborted) set({ failed: true })
      })
    return () => ac.abort()
  }, [s.id, lastText])
  if (!data) return <p className="notice">Reading this session…</p>
  if (data.failed) return <p className="notice">Messages unavailable. The local log may have moved.</p>
  const list = data.messages.filter((m) => m.t <= ts)
  return (
    <div className="messages">
      {data.thread && (
        <button
          className="wideButton"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(data.thread)
              copy(true)
            } catch {
              copy('manual')
            }
          }}
        >
          {copied === true ? <Check size={15} /> : <Copy size={15} />}{' '}
          {copied === true ? 'Copied session ID' : copied === 'manual' ? data.thread : 'Copy session ID'}
        </button>
      )}
      <small>
        Visible messages only · newest first{data.clipped ? ' · extracts from a long session' : ''}
      </small>
      {list.reverse().map((m, i) => (
        <article key={i}>
          <b>{m.role === 'user' ? 'You' : s.label}</b>
          <time>{clock(m.t)}</time>
          <p>{m.text}</p>
        </article>
      ))}
      {!list.length && <p className="notice">No supported visible messages in this part of the log.</p>}
    </div>
  )
}
function Inspect({ view, ts, open, inspect, choose, close, live }) {
  const s = view.selected
  const [tab, to] = useState('Activity')
  if (!s)
    return (
      <button className="wideButton" onClick={() => open('sessions')}>
        Browse recorded sessions
      </button>
    )
  const parent = view.rows.find((x) => x.id === s.parentId)
  const kids = view.rows.filter((x) => x.parentId === s.id)
  return (
    <>
      <button className="under backList" onClick={() => open('sessions')}>
        <ChevronLeft size={16} /> All sessions
      </button>
      <div className="inspectTitle">
        <Badge name={s.provider} />
        <div>
          <strong>
            {s.name ? s.name + ' · ' : ''}
            {projectName(s)}
          </strong>
          <small>
            {flags[s.status]} · {age(ts - s.last)} · {s.events.length} events
          </small>
        </div>
      </div>
      <div className="engineBox" style={{ '--engine': colors[s.provider] }}>
        <div>
          <b>{engine(s)}</b>
          {s.identity?.effort && <span>{s.identity.effort} effort</span>}
        </div>
        {s.identity?.model && <code>{s.identity.model}</code>}
        <small>
          {clientBuild(s)}
          {s.started && <span> · Started {clock(s.started, true)}</span>}
        </small>
      </div>
      <div className="detailActions">
        <button onClick={() => choose(5, s.id)}>
          <Network size={15} /> Robot floor
        </button>
        <button onClick={() => choose(4, s.id)}>
          <Network size={15} /> Agent city
        </button>
        <button onClick={close}>
          <Monitor size={15} /> View desk
        </button>
      </div>
      {(parent || kids.length > 0) && (
        <div className="relations">
          {parent && (
            <button onClick={() => inspect(parent.id)}>
              Parent · {parent.label} <ArrowUpRight size={13} />
            </button>
          )}
          {kids.map((c) => (
            <button key={c.id} onClick={() => inspect(c.id)}>
              Child · {c.label} <ArrowUpRight size={13} />
            </button>
          ))}
        </div>
      )}
      <div className="tabs inspectTabs">
        {['Activity', 'Messages'].map((k) => (
          <button key={k} aria-pressed={k === tab} onClick={() => to(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="items">
        {tab === 'Activity' ? (
          <Log s={s} />
        ) : s.reportedOnly ? (
          <p className="notice">
            This agent appears in the parent log. There’s no separate conversation file in the current
            window.
          </p>
        ) : (
          <Messages s={s} ts={ts} />
        )}
      </div>
    </>
  )
}
function Settings({ data, open, quality, qualityTo, mode, motion, motionTo, sound, toggleAudio, hide }) {
  const [confirm, set] = useState('')
  async function stop() {
    if (!confirm) return set('confirm')
    try {
      const r = await fetch('/api/stop', { method: 'POST', headers: apiHeaders })
      set(r.ok ? 'done' : 'failed')
    } catch {
      set('failed')
    }
  }
  return (
    <div className="items prefs">
      <h3>Local sources</h3>
      {Object.entries(providers).map(([p, k]) => (
        <div className="source" key={p}>
          <Badge name={p} />
          <b>{k}</b>
          <span>
            {data.offline
              ? 'Disconnected'
              : !data.ready
                ? 'Reading…'
                : !data.sources[p]
                  ? 'Folder unavailable'
                  : data.sessions.filter((x) => x.provider === p).length + ' sessions'}
          </span>
        </div>
      ))}
      <button className="wideButton connectionLink" onClick={() => open('connections')}>
        Connect accounts &amp; devices <ChevronRight size={15} />
      </button>
      <p>
        Read-only on this computer. Recent means an event in the last two minutes without a recorded
        finish or error. Silence alone can’t confirm that a tool stopped.
      </p>
      <p>
        Up to 24 hours, 64 logs and 800 events per session.
        {data.limited ? ' Some long logs are sampled from their latest entries.' : ''} Messages are
        requested when you open the Messages tab or expand a thought bubble. Public updates can contain
        private information.
      </p>
      <h3>Graphics</h3>
      <div className="tabs">
        {[
          ['auto', 'Auto'],
          ['full', 'Full 3D'],
          ['lite', 'Lite'],
        ].map(([k, n]) => (
          <button aria-pressed={quality === k} key={k} onClick={() => qualityTo(k)}>
            {n}
          </button>
        ))}
      </div>
      <p>
        {quality === 'lite'
          ? 'Lite uses Blender renders and a 2D canvas.'
          : quality === 'full'
            ? 'Full 3D uses additional pixels and animation frames.'
            : 'Auto limits the pixel count and adapts to slow frames.'}{' '}
        {mode === 'lite'
          ? 'This view is using the light renderer.'
          : mode === 'offices'
            ? 'Offices use Blender lighting and animated poses.'
            : mode === 'crew'
              ? 'The atrium uses pre-rendered poses.'
              : ''}
      </p>
      <button className="setting" onClick={() => motionTo(motion === 'reduce' ? 'normal' : 'reduce')}>
        <span>Reduce motion</span>
        <b>{motion === 'reduce' ? 'On' : 'Off'}</b>
      </button>
      <button className="setting" onClick={toggleAudio}>
        <span>Sound on new events</span>
        <b>{sound ? 'On' : 'Off'}</b>
      </button>
      <button className="setting" onClick={hide}>
        <span>Hide controls</span>
        <EyeOff size={17} />
      </button>
      <h3>Watching agents</h3>
      <p>
        A bubble shows the recorded task. Open it for the latest shared message. The robots perform short
        gestures for events and wait for the next update. Model names and client versions come from the
        log.
      </p>
      <h3>Navigation</h3>
      <p>
        Choose a gold marker to dive in. Scroll, swipe or use ← → to change scale. Press 0 to follow the
        latest agent, B for the robot floor, S for sessions, T for tour, R for replay and H to toggle
        controls.
      </p>
      <button className="wideButton" disabled={confirm === 'done' || data.offline} onClick={stop}>
        <Power size={15} />
        {confirm === 'confirm'
          ? 'Confirm stop'
          : confirm === 'done'
            ? 'Server stopped'
            : confirm === 'failed'
              ? 'Retry stop'
              : 'Stop local server'}
      </button>
      {confirm === 'done' && <p>Close this tab. Open Nightglass again to reconnect.</p>}
    </div>
  )
}
export function Panel(props) {
  const { panel, view, close } = props
  const node = useRef()
  useEffect(() => {
    node.current?.focus()
  }, [panel])
  return (
    <div className="veil" onClick={close}>
      <aside
        ref={node}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={panel}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            close()
          }
          if (e.key === 'Tab') {
            const a = [...node.current.querySelectorAll('button:not(:disabled),input')]
            if (e.shiftKey && e.target === a[0]) {
              a.at(-1)?.focus()
              e.preventDefault()
            } else if (!e.shiftKey && e.target === a.at(-1)) {
              a[0]?.focus()
              e.preventDefault()
            }
          }
        }}
      >
        <div className="asideHead">
          <h2>
            {panel === 'sessions'
              ? 'Sessions'
              : panel === 'settings'
                ? 'Settings'
                : panel === 'connections'
                  ? 'Accounts & devices'
                  : view.selected?.label || 'Activity'}
          </h2>
          <button className="icon" onClick={close} aria-label="Close panel">
            <X />
          </button>
        </div>
        {panel === 'sessions' ? (
          <List {...props} />
        ) : panel === 'settings' ? (
          <Settings {...props} />
        ) : panel === 'connections' ? (
          <Connections {...props} />
        ) : (
          <Inspect key={view.selected?.id} {...props} />
        )}
      </aside>
    </div>
  )
}
export function Replay({ replay: r, closeReplay }) {
  const bins = useMemo(() => {
    const a = Array.from({ length: 135 }, () => [0, 0])
    for (const e of r.events)
      a[Math.min(134, Math.floor(((e.t - r.start) / r.range) * 135))][e.provider === 'codex' ? 0 : 1]++
    return a
  }, [r.events, r.start, r.range])
  const top = Math.max(1, ...bins.map(([a, b]) => a + b))
  return (
    <div className="replayBox">
      <div className="transport">
        <button
          aria-label={r.playing ? 'Pause replay' : 'Play replay'}
          onClick={r.play}
          disabled={!r.events.length}
        >
          {r.playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <strong>{r.live ? 'Live' : clock(r.t)}</strong>
        <small>{r.events.length} events</small>
        <select
          aria-label="Replay window"
          value={r.range}
          onChange={(e) => r.rangeTo(Number(e.target.value))}
        >
          {[0.25, 1, 6, 24].map((k) => (
            <option key={k} value={hour * k}>
              {k < 1 ? '15 min' : k + ' hr'}
            </option>
          ))}
        </select>
        <select
          aria-label="Replay speed"
          value={r.speed}
          onChange={(e) => r.move({ rate: Number(e.target.value) })}
        >
          {[...new Set([1, 5, 15, 60, 180, 600, 1200, r.speed])]
            .sort((a, b) => a - b)
            .map((k) => (
              <option key={k} value={k}>
                {k}×
              </option>
            ))}
        </select>
        <button className="skip" aria-pressed={r.skip} onClick={() => r.move({ skip: !r.skip })}>
          Skip gaps
        </button>
        <button className="return" onClick={closeReplay}>
          {r.live ? 'Close' : 'Go live'}
        </button>
      </div>
      <div className="hist">
        {bins.map(([a, b], i) => (
          <span
            key={i}
            style={{
              height: Math.max(2, Math.sqrt((a + b) / top) * 100) + '%',
              opacity: r.t < r.start + (i / 135) * r.range ? 0.4 : 1,
            }}
          >
            {b > 0 && <i style={{ flex: b }} />}
            {a > 0 && <u style={{ flex: a }} />}
          </span>
        ))}
        <input
          aria-label="Replay time"
          type="range"
          min={r.start}
          max={r.end}
          value={r.t}
          onChange={(e) => r.seek(Number(e.target.value))}
        />
      </div>
      <div className="tickLabels">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i}>{clock(r.start + (r.range * i) / 4, true)}</span>
        ))}
      </div>
    </div>
  )
}

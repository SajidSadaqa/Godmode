import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bot,
  Layers3,
  Maximize,
  Minimize,
  Settings2,
  VolumeX,
  Volume2,
  Pause,
  Play,
  History,
  LocateFixed,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Map as MapIcon,
} from 'lucide-react'
import { useFeed, useReplay, selection, providers, clock, enableTone, tone, stages } from './model'
import Scene from './space/Scene'
import Crew from './space/Crew'
import { Cast } from './space/motions'
import { dive } from './space/flight'
import { Panel, Replay } from './ui/Panels'
import './theme.css'
import './space/astronomy.css'

const read = (k, def) => {
  try {
    return localStorage.getItem('godmode.' + k) || def
  } catch {
    return def
  }
}
function setting(name, def) {
  const [v, update] = useState(() => read(name, def))
  return [
    v,
    (x) => {
      update(x)
      try {
        localStorage.setItem('godmode.' + name, x)
      } catch {}
    },
  ]
}
function Mark() {
  return (
    <svg
      className="mark"
      viewBox="0 0 50 50"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.26"
      aria-hidden="true"
    >
      {[0, 60, 120].map((a) => (
        <ellipse
          key={a}
          cx="25"
          cy="25"
          rx="23.2"
          ry="8.1"
          transform={'rotate(' + (a - 16) + ' 25 25)'}
        />
      ))}
      <circle cx="25" cy="25" r="2.35" fill="#ffe4ad" stroke="none" />
    </svg>
  )
}
function ico(label, act, svg, selected = false, extra = '') {
  return (
    <button
      className={'icon ' + extra + (selected ? ' chosen' : '')}
      title={label}
      aria-label={label}
      onClick={act}
    >
      {svg}
    </button>
  )
}
function App() {
  const data = useFeed(),
    replay = useReplay(data)
  const [where, setWhere] = useState({ level: 0, id: null, source: null, from: 0 })
  const { level, id, source, from } = where
  const [quality, qualityTo] = setting('quality', 'auto')
  const [motion, motionTo] = setting(
    'motion',
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduce' : 'normal'
  )
  const reduced = motion === 'reduce'
  const [hud, hudTo] = useState(true)
  const [mode, setMode] = useState('')
  const [panel, setPanel] = useState('')
  const [tour, setTour] = useState(false)
  const [sound, setSound] = useState(false)
  const [full, setFull] = useState(false)
  const [scrub, setScrub] = useState(false)
  const last = useRef(0),
    [signal, setSignal] = useState(0)
  // Once a project has an orbit, activity in a different project shouldn't swap its planet.
  const orbits = useRef({ time: 0, camera: null, slots: new Map() })
  const live = replay.live,
    connected = !data.offline && data.ready
  const cast = useMemo(() => new Cast(), [])
  const people = useMemo(
    () => cast.update(replay.rows, replay.t, performance.now(), reduced, live && !connected, replay),
    [replay.rows, replay.t, live, connected, reduced, replay.playing, replay.speed]
  )
  const view = useMemo(() => {
    const v = selection(people, id, source)
    const slots = orbits.current.slots
    for (const { key } of v.spaces) if (!slots.has(key)) slots.set(key, slots.size)
    v.spaces.sort((a, b) => slots.get(a.key) - slots.get(b.key))
    return v
  }, [people, id, source])
  const s = view.selected
  const ts = replay.t
  const state = !live
    ? 'Replay'
    : data.offline
      ? 'Offline'
      : !data.ready
        ? 'Reading'
        : !Object.values(data.sources).some(Boolean)
          ? 'No logs'
          : 'Live'
  const stateColor = !live
    ? 'amber'
    : connected && state === 'Live'
      ? 'mint'
      : data.offline
        ? 'red'
        : 'amber'
  const [targetGroup, setGroup] = useState('all')
  const floorMemory = useRef(null)
  const officeFor = (id) =>
    level === 5 && id
      ? [...document.querySelectorAll('.unitWindow')].find((x) => x.dataset.agent === id)
      : null
  const wheel = useRef({ at: 0, total: 0, exit: 0 }),
    touch = useRef()
  const open = (p) => {
    setPanel(p)
    setTour(false)
    hudTo(true)
  }
  const choose = (value, nextId = null, provider = null, room = null, anchor = null) => {
    const roomButton = value === 6 ? officeFor(nextId || s?.id) : null
    const pin = roomButton || document.activeElement?.closest('.unitWindow,.pin')
    const sourcePlanet =
      level === 2 &&
      value === 3 &&
      (pin?.classList.contains('target') ? pin : document.querySelector('.level2 .target.lit'))
    const origin = anchor || (sourcePlanet?.querySelector?.('.tracking') || pin)?.getBoundingClientRect()
    if (origin && sourcePlanet) origin.radius = parseFloat(sourcePlanet.style.getPropertyValue('--ball'))
    if (roomButton) room = { profile: roomButton.dataset.room, flip: roomButton.dataset.flip === 'yes' }
    if (level === 6 && value === 6 && (!nextId || nextId === s?.id)) room = where.room
    if (value === 5) {
      const back = level === 6 && where.room && floorMemory.current?.ids.includes(s?.id)
      setGroup(
        back
          ? floorMemory.current.group
          : level === 4
            ? 'session'
            : level === 6 && view.family.length > 1
              ? 'session'
              : 'all'
      )
      if (!back) floorMemory.current = null
    }
    setTour(false)
    setPanel('')
    hudTo(true)
    const next = nextId ?? (provider ? null : s?.id)
    const target =
      value === 0
        ? { level: 0, id: null, source: null, from: level }
        : {
            level: value,
            id: next,
            source: provider ?? replay.rows.find((a) => a.id === next)?.provider ?? source,
            from: level,
            room,
          }
    dive(level, value, () => setWhere(target), reduced || !!panel, origin)
  }
  const follow = (agent) => {
    setTour(false)
    setWhere((p) => ({ ...p, id: agent || null, source: null }))
  }
  const home = () => choose(0)
  const inspect = (target) => {
    const next = target || s?.id
    if (!next) return open('sessions')
    const roomButton = officeFor(next)
    const room = roomButton
      ? { profile: roomButton.dataset.room, flip: roomButton.dataset.flip === 'yes' }
      : next === where.id
        ? where.room
        : null
    setWhere({ level: 6, from: level, id: next, source: null, room })
    open('inspect')
  }
  const change = (k) => choose(Math.min(6, Math.max(0, level + k)))
  const toggleTour = () => {
    setPanel('')
    setTour((v) => !v)
    hudTo(true)
  }
  const closeReplay = () => {
    replay.goLive()
    setScrub(false)
  }
  const toggleAudio = () => {
    if (!sound) enableTone()
    setSound((v) => !v)
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen()
      else hudTo((h) => !h)
    } catch {
      hudTo((h) => !h)
    }
  }
  useEffect(() => {
    const onFull = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFull)
    return () => document.removeEventListener('fullscreenchange', onFull)
  }, [])
  useEffect(() => {
    if (!tour) return
    const timer = setTimeout(() => {
      const next = (level + 1) % 7
      if (next === 5) setGroup(view.family.length > 1 ? 'session' : 'all')
      dive(
        level,
        next,
        () =>
          setWhere({
            level: next,
            from: level,
            id: next ? s?.id : null,
            source: next ? view.provider : null,
          }),
        reduced
      )
    }, 8200)
    return () => clearTimeout(timer)
  }, [tour, level, reduced])
  useEffect(() => {
    if (!s) {
      last.current = 0
      return
    }
    if (
      last.current &&
      s.last > last.current &&
      s.last <= ts &&
      ts - s.last < (live ? 11500 : Math.max(12000, replay.speed * 520))
    ) {
      if (!document.hidden && connected && (live || replay.playing)) {
        if (sound) tone(s.provider, s.latest.kind)
        setSignal(s.last)
      }
    }
    last.current = s.last
  }, [s?.id, s?.last, connected, live])
  useEffect(() => {
    const key = (e) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.key !== 'Escape' && e.target.closest('input,textarea,select'))
      )
        return
      if (e.key === 'Escape') {
        if (panel) setPanel('')
        else if (!hud) hudTo(true)
        else if (scrub) closeReplay()
        else if (tour) setTour(false)
        else home()
        return
      }
      if (panel) return
      if (/^[0-6]$/.test(e.key)) choose(+e.key)
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') change(1)
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') change(-1)
      if (e.key.toLowerCase() === 'b') {
        choose(5)
        setGroup('all')
      }
      if (e.key.toLowerCase() === 's') open('sessions')
      if (e.key.toLowerCase() === 'f') fullscreen()
      if (e.key.toLowerCase() === 'h') hudTo((h) => !h)
      if (e.key.toLowerCase() === 't') toggleTour()
      if (e.key.toLowerCase() === 'r') scrub ? closeReplay() : setScrub(true)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  function scroll(e) {
    if (panel || e.ctrlKey || e.target.closest('button,input,select,.replayBox')) return
    const a = wheel.current,
      n = performance.now()
    if (n < a.exit) return
    if (n - a.at > 200) a.total = 0
    a.total += e.deltaY * (e.deltaMode === 1 ? 20 : 1)
    a.at = n
    if (Math.abs(a.total) < 52) return
    const dir = a.total < 0 ? 1 : -1
    a.total = 0
    a.exit = n + 950
    if (level + dir >= 0 && level + dir <= 6) change(dir)
  }
  const count = replay.rows.filter((x) => x.status === 'active').length
  return (
    <main
      className={
        'app ' +
        (panel ? 'withPanel ' : '') +
        (hud ? '' : 'hiddenHUD ') +
        (scrub ? 'scrubbing ' : '') +
        (reduced ? 'reduce' : '')
      }
      onWheel={scroll}
      onTouchStart={(e) => {
        if (!panel && !e.target.closest('button,input,select,.replayBox')) touch.current = e.touches[0]
      }}
      onTouchEnd={(e) => {
        const a = touch.current,
          b = e.changedTouches[0]
        touch.current = null
        if (a && Math.abs(a.clientX - b.clientX) > 74 && Math.abs(a.clientY - b.clientY) < 64)
          change(b.clientX < a.clientX ? 1 : -1)
      }}
    >
      <div
        className="stage"
        onDoubleClick={(e) => {
          if (!e.target.closest('button')) hudTo((h) => !h)
        }}
      >
        {level === 5 ? (
          <Crew
            {...{
              floorMemory,
              view,
              choose,
              inspect,
              open,
              ts,
              quality,
              reduced,
              scrub,
              targetGroup,
              setGroup,
              offline: live && !connected,
              onQuality: setMode,
            }}
          />
        ) : (
          <Scene
            follow={follow}
            pinned={!!id}
            orbit={orbits.current}
            room={where.room}
            key={[level, quality, where.room?.profile, where.room?.flip].join('/')}
            {...{
              level,
              view,
              choose,
              inspect,
              open,
              ts,
              quality,
              reduced,
              signal,
              onQuality: setMode,
              from,
              offline: live && !connected,
            }}
          />
        )}
      </div>
      <header className="chrome">
        <button
          className="brand"
          onClick={home}
          title="Overview · follow most recent"
          aria-label="Godmode overview"
        >
          <Mark />
          GODMODE
        </button>
        <div className="tools">
          <button
            className={'live ' + stateColor}
            onClick={() => (live ? open('settings') : closeReplay())}
            title={live ? 'Source status and settings' : 'Return to live'}
          >
            <i />
            {state}
            <span>{live ? '' : clock(ts)}</span>
          </button>
          <i className="sep" />
          <button
            className={'crewButton ' + (level === 5 ? 'selected' : '')}
            title="Robot floor (B)"
            aria-label="Robot floor"
            onClick={() => {
              choose(5)
              setGroup('all')
            }}
          >
            <Bot size={20} />
            <span>Robots</span>
          </button>
          <button
            className="sessionsButton"
            title="Browse sessions (S)"
            aria-label="Sessions"
            onClick={() => open('sessions')}
          >
            <Layers3 size={18} />
            <span>Sessions</span>
            <span className="count">{replay.rows.length}</span>
          </button>
          <i className="sep" />
          {ico(
            sound ? 'Mute events' : 'Enable event sounds',
            toggleAudio,
            sound ? <Volume2 /> : <VolumeX />,
            sound,
            'desktop'
          )}
          {ico('Settings', () => open('settings'), <Settings2 />)}
          {ico(
            full ? 'Exit fullscreen' : 'Fullscreen (F)',
            fullscreen,
            full ? <Minimize /> : <Maximize />,
            false,
            'desktop'
          )}
        </div>
      </header>
      <footer className="chrome">
        <button
          className={'tour ' + (tour ? 'selected' : '')}
          onClick={toggleTour}
          title="Automatic tour (T)"
        >
          <span>
            {tour ? <Pause size={15} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
          </span>
          <em>{tour ? 'Pause tour' : 'Auto tour'}</em>
        </button>
        <nav className="scales" aria-label="Zoom scale">
          {stages.map((k, i) => (
            <button
              key={k}
              className={(level === i ? 'current ' : '') + (i === 0 ? 'mapStep' : '')}
              onClick={() => (i === 0 ? home() : choose(i))}
              aria-label={k}
              title={k + ' (' + i + ')'}
              aria-current={level === i ? 'step' : undefined}
            >
              <span className="stepDot">{i === 0 && <MapIcon size={17} />}</span>
              <em>{k}</em>
            </button>
          ))}
        </nav>
        <button
          className={'history ' + (scrub ? 'selected' : '')}
          title="Replay activity (R)"
          aria-label="Replay activity"
          onClick={() => {
            if (scrub) closeReplay()
            else setScrub(true)
            setPanel('')
            setTour(false)
          }}
        >
          <History size={19} />
          <em>Replay</em>
        </button>
      </footer>
      {!hud && (
        <button className="restore" onClick={() => hudTo(true)} aria-label="Show controls">
          <LocateFixed size={22} />
        </button>
      )}
      {scrub && <Replay {...{ replay, closeReplay }} />}
      {!!panel && (
        <Panel
          {...{
            panel,
            open,
            view,
            inspect,
            ts,
            data,
            quality,
            qualityTo,
            motion,
            motionTo,
            mode,
            choose,
            home,
            id,
            count,
            toggleAudio,
            sound,
            live,
          }}
          close={() => setPanel('')}
          hide={() => {
            setPanel('')
            hudTo(false)
          }}
        />
      )}
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)

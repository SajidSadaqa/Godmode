import { modelAt } from './identity.js'
import { useState, useEffect, useMemo, useRef } from 'react'

export const providers = { codex: 'Codex', claude: 'Claude Code' }
export const stages = ['Overview', 'Galaxy', 'System', 'Planet', 'City', 'Crew', 'Agent']
export const colors = { codex: '#75d6ff', claude: '#ffa86c' }
export const flags = { active: 'Recent', quiet: 'Quiet', done: 'Finished', error: 'Last event failed' }
export const pad = (n) => String(n).padStart(2, '0')
export const hour = 3600000
export const statusAt = (e, t) =>
  e.kind === 'error' ? 'error' : e.kind === 'end' ? 'done' : t - e.t < 120000 ? 'active' : 'quiet'
export function clock(t, short = false) {
  const d = new Date(t)
  return pad(d.getHours()) + ':' + pad(d.getMinutes()) + (short ? '' : ':' + pad(d.getSeconds()))
}
export function age(dt) {
  const n = Math.max(0, Math.floor(dt / 1000))
  return n < 3
    ? 'now'
    : n < 60
      ? n + 's ago'
      : n < 3600
        ? Math.floor(n / 60) + 'm ago'
        : Math.floor(n / 3600) + 'h ' + Math.floor((n % 3600) / 60) + 'm ago'
}
export const clip = (v, k = 22) => (v?.length > k ? v.slice(0, k - 1) + '…' : v)
export const actionLabel = (e) =>
  e?.action === 'Tool returned' && e.origin
    ? e.origin + ' · returned'
    : e?.action === 'Tool failed' && e.origin
      ? e.origin + ' · failed'
      : e?.action
const systemLabel =
  /^(?:Claude|Codex(?: exec)?|Shell|Tool|Browser|read_file|write_file|edit|apply_patch|exec_command|view_image|spawn_agent|send_message|followup_task|request_user_input_async|wait_agent|web_search|websearch|web_fetch|Search|Bash)$/i
export const detail = (e) => {
  const target = e?.peerId
    ? (e.incoming ? 'From ' : 'To ') + toLabel(e.peerId)
    : e?.detail && !systemLabel.test(e.detail)
      ? e.detail
      : ''
  return [actionLabel(e), target].filter(Boolean).join(' · ')
}
export const toLabel = (id) => id.slice(-4).toUpperCase()
export function step(rows, t) {
  return rows
    .flatMap((s) => {
      const i = s.events.findLastIndex((e) => e.t <= t)
      if (i < 0) return []
      const e = s.events[i]
      const models = s.models?.filter((m) => m.t <= t) || []
      const events = s.events.slice(0, i + 1)
      const started = events.findLast((x) => x.kind === 'start' || x.action === 'User message')
      return [
        {
          ...s,
          models,
          identity: modelAt({ models }, t),
          events,
          started: started?.t,
          last: e.t,
          latest: e,
          status: statusAt(e, t),
        },
      ]
    })
    .sort((a, b) => b.last - a.last)
}
export function projectName(s) {
  const n = s.project
  if (n === 'Local' || n === 'in' || /^\d{4}-\d{2}-\d{2}$/.test(n))
    return 'Workspace ' + s.space.slice(-3).toUpperCase()
  return n
}
export function branchId(s, sessions) {
  let root = s
  for (let i = 0; i < 10 && root?.parentId; i++) {
    const parent = sessions.find((c) => c.id === root.parentId)
    if (!parent) break
    root = parent
  }
  return root.id
}
export function selection(rows, id, source) {
  const selected = rows.find((s) => s.id === id) || rows.find((s) => !source || s.provider === source)
  const provider = selected?.provider || source || 'codex'
  const inside = rows.filter((s) => s.provider === provider)
  const spaces = [...new Set(inside.map((s) => s.space))].map((key) => {
    const agents = inside.filter((s) => s.space === key)
    return { key, agents, name: projectName(agents[0]), id: agents[0].id }
  })
  const space = spaces.find((s) => s.key === selected?.space)
  const list = space?.agents || []
  const root = selected && branchId(selected, list)
  const roots = [...new Set(list.map((s) => branchId(s, list)))].map((key) =>
    list.find((s) => s.id === key)
  )
  const family = list.filter((s) => branchId(s, list) === root)
  return { rows, selected, provider, inside, spaces, space, roots, root, family }
}
export function getEvents(rows) {
  return rows
    .flatMap((s) =>
      s.events.map((e, i) => ({ ...e, i, id: s.id, provider: s.provider, label: s.label }))
    )
    .sort((a, b) => b.t - a.t || b.i - a.i)
}
const empty = { ready: false, offline: false, sessions: [], sources: {}, now: Date.now() }
export const apiHeaders = { 'X-Nightglass': '1' }
export function useFeed() {
  const [data, update] = useState(empty)
  useEffect(() => {
    let closed = false,
      timer,
      tag = '',
      pending
    async function poll() {
      clearTimeout(timer)
      if (closed || pending) return
      pending = new AbortController()
      const timeout = setTimeout(() => pending?.abort(), 8500)
      try {
        const res = await fetch('/api/state', {
          signal: pending.signal,
          headers: { ...apiHeaders, ...(tag ? { 'If-None-Match': tag } : {}) },
          cache: 'no-store',
        })
        const now = Number(res.headers.get('X-Nightglass-Time')) || Date.now()
        if (res.status === 304) update((p) => ({ ...p, offline: false, now }))
        else {
          if (!res.ok) throw Error()
          const obj = await res.json()
          tag = res.headers.get('ETag')
          if (!closed) update({ ...obj, now, offline: false })
        }
      } catch {
        if (!closed) update((p) => ({ ...p, offline: true }))
      } finally {
        clearTimeout(timeout)
        pending = null
        if (!closed) timer = setTimeout(poll, document.hidden ? 10000 : 1600)
      }
    }
    poll()
    const resume = () => {
      if (!document.hidden) poll()
    }
    document.addEventListener('visibilitychange', resume)
    return () => {
      closed = true
      pending?.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [])
  return data
}
export function useReplay(data) {
  const [range, rangeTo] = useState(hour)
  const [cursor, set] = useState(null)
  const events = useMemo(() => getEvents(data.sessions), [data.sessions])
  const live = !cursor,
    playing = !!cursor?.playing
  const end = cursor?.end ?? data.now,
    start = end - range,
    t = cursor?.t ?? data.now
  const seq = cursor?.events ?? events
  const visible = useMemo(() => seq.filter((e) => e.t >= start && e.t <= end), [seq, end, start])
  const rows = useMemo(() => step(cursor?.rows ?? data.sessions, t), [data.sessions, t, cursor?.rows])
  const speed = cursor?.rate || Math.max(1, Math.round(range / 75000))
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    const tm = setInterval(() => {
      const now = performance.now(),
        delta = Math.min(now - last, 650)
      last = now
      if (document.hidden) return
      set((c) => {
        if (!c?.playing) return c
        let next = c.t + delta * c.rate
        if (c.skip) {
          const nearest = c.events.findLast((e) => e.t > c.t)
          if (nearest && nearest.t - next > 3500 * c.rate) next = nearest.t - 800 * c.rate
        }
        return next >= c.end ? { ...c, playing: false, t: c.end } : { ...c, t: next }
      })
    }, 140)
    return () => clearInterval(tm)
  }, [playing])
  function move(patch) {
    set((p) => ({
      ...{ end, events, rows: data.sessions, t, playing: false, rate: speed, skip: true },
      ...p,
      ...patch,
    }))
  }
  function play() {
    if (!visible.length) return
    const a = visible.at(-1).t
    move({ playing: !playing, t: t >= end - 100 || t < a ? Math.max(start, a - 500) : t })
  }
  return {
    t,
    start,
    end,
    range,
    live,
    playing,
    speed,
    rows,
    events: visible,
    play,
    move,
    skip: cursor?.skip ?? true,
    rangeTo: (v) => {
      rangeTo(v)
      if (cursor)
        move({ playing: false, t: Math.max(t, end - v), rate: Math.max(1, Math.round(v / 75000)) })
    },
    seek: (v) => move({ t: Math.max(start, Math.min(end, v)), playing: false }),
    goLive: () => set(null),
  }
}
let audio
export function enableTone() {
  if (!audio) audio = new AudioContext()
  audio.resume().catch(() => {})
  tone('codex', 'start')
}
export function tone(p, k) {
  if (audio?.state !== 'running') return
  const hz =
    (p === 'codex' ? 440 : 329.63) *
    ({ start: 1.5, spawn: 2, error: 0.5, result: 1.25, end: 0.75 }[k] || 1)
  for (const f of [1, 2.003]) {
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime
    o.frequency.value = hz * f
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(f === 1 ? 0.04 : 0.009, t + 0.018)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.54)
    o.connect(g).connect(audio.destination)
    o.start(t)
    o.stop(t + 1.6)
  }
}

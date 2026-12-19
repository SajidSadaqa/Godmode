import poses from './poses.json' with { type: 'json' }
import steps from './trajectory.json' with { type: 'json' }
import { clips, frameOf, lengthOf, smooth, travel } from './tracks.js'
export { clips, frameNames, frameOf } from './tracks.js'

export function motionFor(e) {
  if (!e) return 'sleep'
  if (e.kind === 'error') return 'failed'
  if (e.action === 'User message') return 'receive'
  if (e.action === 'Agent update received' || e.incoming) return 'receive'
  if (e.kind === 'start') return 'arriving'
  if (e.kind === 'end') return e.action === 'Turn stopped' ? 'stop' : 'finish'
  if (e.kind === 'spawn') return e.action === 'Follow-up requested' ? 'followup' : 'handoff'
  if (e.action === 'Input requested') return 'prompt'
  if (e.kind === 'message') return e.action === 'Message to agent' ? 'followup' : 'message'
  if (e.kind === 'result')
    return e.action === 'Agent finished'
      ? 'finish'
      : e.action === 'Ran command' && e.code === 0
        ? 'passed'
        : 'returned'
  if (e.action === 'Check command') return 'wait'
  if (e.action === 'Run JavaScript') return 'run'
  if (/read file/i.test(e.action)) return 'read'
  if (/write/i.test(e.action)) return 'write'
  if (/edit/i.test(e.action)) return 'edit'
  if (/image|render|scene|blender|sculta/i.test(e.action + ' ' + e.detail))
    return /view|inspect/i.test(e.action) ? 'review' : 'render'
  if (/page|web|browse/i.test(e.action)) return 'internet'
  if (/search/i.test(e.action)) return 'search'
  if (/wait/i.test(e.action)) return 'wait'
  if (/command/i.test(e.action)) return 'run'
  return 'tool'
}

export const accents = {
  edit: '#65ebba',
  write: '#65ebba',
  read: '#86eaff',
  run: '#ffcb7a',
  failed: '#ff7066',
  finish: '#8df0b5',
  handoff: '#ffd071',
  followup: '#ffbb6e',
  prompt: '#ffcb65',
  message: '#b1a3ff',
  render: '#d6a9ff',
  review: '#d6a9ff',
  stop: '#fd8469',
}
export const stamp = (e) =>
  e ? [e.t, e.kind, e.action, e.detail, e.code, e.call, e.peerId].join('/') : ''
const finalMode = (status, e) =>
  status === 'quiet' || e?.action === 'Turn stopped' ? 'sleep' : status === 'done' ? 'rest' : 'watching'
const sourceAction = {
  'Ran command': 'Run command',
  'Edited file': 'Edit file',
  'Viewed image': 'View image',
  'Command failed': 'Run command',
  'Edit failed': 'Edit file',
  'Image read failed': 'View image',
}
const isReply = (e) => e.kind === 'error' || e.kind === 'result'
const operation = (e) => e.kind === 'tool' || e.kind === 'spawn' || e.kind === 'message'
function pair(e, r) {
  if (!operation(e) || !isReply(r)) return false
  if (e.call && r.call) return e.call === r.call
  return e.action === (r.origin || sourceAction[r.action])
}
// One batch can contain request, work and response. Preserve the most recent
// meaningful operation and its actual result, never infer keystrokes from time.
function beats(events, previous) {
  const last = events.at(-1)
  const terminal = last.kind === 'end' ? last : undefined
  const base = terminal ? events.slice(0, -1) : events
  const result = base.at(-1)
  if (!result) return [last]
  const list = []
  if (isReply(result)) {
    const start = base.findLast((e) => pair(e, result))
    if (start) list.push(start)
    // Some desktop clients only record the specific operation on completion.
    // A logged duration is evidence of the operation. Never replay an already
    // observed start, even if the return arrives a poll later.
    else if (
      sourceAction[result.action] &&
      !previous.some((e) => pair(e, result)) &&
      (!result.ms || result.ms < 4000)
    ) {
      list.push({
        ...result,
        kind: 'tool',
        action: sourceAction[result.action],
        fromResult: true,
        t: result.t - (result.ms || 0),
        ms: undefined,
        code: undefined,
      })
    }
  }
  list.push(result)
  if (terminal) list.push(terminal)
  return list
}
function sample(mode, age, reduced, event, active, moving) {
  const clip = clips[mode],
    { keys, times, duration } = clip
  let i = times.findLastIndex((x) => x <= age)
  if (i < 0) i = 0
  const j = Math.min(i + 1, keys.length - 1)
  const part = i === j ? 0 : Math.max(0, (age - times[i]) / (times[j] - times[i]))
  const from = keys[i],
    to = keys[j],
    at = part < 0.5 ? from : to
  const path = steps[from + '>' + to],
    index = frameOf.get(at)
  const cell = path ? path[Math.min(path.length - 1, Math.round(part * (path.length - 1)))] : index
  const contact =
    /^(key[LRTU]|strike|tab)$/.test(at) &&
    Math.min(Math.abs(age - times[i]), Math.abs(age - times[j])) < 67
  return {
    a: poses[from],
    b: poses[to],
    u: smooth(part),
    part,
    from,
    to,
    index,
    cell,
    mode,
    age,
    event,
    active,
    moving: !!moving && !reduced,
    reduced,
    key: at,
    contact,
    progress: duration ? Math.min(1, age / duration) : 1,
    accent: accents[mode],
  }
}
// Exactly one actor per session. Its motion survives zooming, floor changes and
// opening a panel. The absolute start time makes skipped browser frames harmless.
export class Actor {
  constructor(id) {
    this.id = id
    this.last = ''
    this.mode = 'sleep'
    this.begin = 0
    this.until = 0
    this.queue = []
    this.reduced = false
    this.status = 'quiet'
    this.e = null
    this.version = 0
  }
  start(mode, now, event = this.e, ms = lengthOf(mode)) {
    this.mode = mode
    this.begin = now
    this.event = event
    this.until = now + ms
    this.version++
  }
  sync(s, t, now, reduced = false, offline = false, transport = {}) {
    const key = stamp(s?.latest)
    const status = !s || offline ? 'quiet' : s.status
    const seeking = this.time != null && t < this.time
    const replay = transport.live === false
    const paused = replay && !transport.playing
    const swapped = this.replay !== replay || seeking || this.paused !== paused
    const reset = swapped || this.reduced !== reduced || this.offline !== offline
    this.replay = replay
    this.paused = paused
    this.time = t
    if (!reset && key === this.last && this.status === status && (!paused || this.seek === t)) return
    this.seek = t
    this.offline = offline
    this.reduced = reduced
    const old = this.status,
      previous = this.last
    this.status = status
    this.last = key
    this.e = s?.latest
    if (reset || offline || (key !== previous && !this.cued?.manual)) this.cued = null
    this.stillAt = paused ? now : null
    this.queue = []
    if (!s || offline || status === 'quiet') {
      const unwind = old === 'active' && s && t - s.last < 124000 && !reset && !reduced && !offline
      this.start(unwind ? 'quiet' : 'sleep', now)
      return
    }
    const settled = finalMode(status, this.e)
    const before = !swapped && previous ? s.events.findLastIndex((e) => stamp(e) === previous) : -1
    const gap = Math.max(0, t - s.last)
    const horizon = replay && transport.playing ? Math.max(3400, (transport.speed || 1) * 240) : 3400
    if (reduced || gap >= horizon || (before === s.events.length - 1 && previous && !reset)) {
      this.start(settled, now)
      return
    }
    const sequence = s.events.slice(before + 1).filter((e) => s.last - e.t <= 3200)
    if (sequence.length === 0) {
      this.start(settled, now)
      return
    }
    const list = beats(
      sequence,
      s.events.slice(
        Math.max(0, s.events.length - sequence.length - 20),
        s.events.length - sequence.length
      )
    )
    const total = list.reduce((ms, e) => ms + lengthOf(motionFor(e)), 0)
    const scale = Math.min(1, (status === 'error' ? 1680 : 2100) / Math.max(total, 1))
    const instructions = list.map((event) => {
      const mode = motionFor(event)
      return {
        mode,
        event,
        ms: Math.min(list.length > 1 ? 1220 : Infinity, Math.round(lengthOf(mode) * scale)),
      }
    })
    const head = instructions.shift()
    // A freshly observed event gets a readable performance despite polling.
    // A seek, first load or resume starts at the observed offset instead.
    const offset = (before < 0 || paused || seeking) && !transport.playing ? gap : 0
    this.queue = instructions
    this.start(head.mode, now - offset, head.event, head.ms)
    this.advance(now)
  }
  cue(mode, now, event, manual = false) {
    if (!['pass', 'catch'].includes(mode) || this.reduced || this.offline) return
    this.cued = { mode, begin: now, until: now + lengthOf(mode), event, manual }
    this.version++
  }
  advance(now) {
    if (this.cued && now >= this.cued.until) {
      this.cued = null
      this.version++
    }
    while (now >= this.until && this.queue.length) {
      const next = this.queue.shift()
      this.start(next.mode, this.until, next.event, next.ms)
    }
    if (now >= this.until && lengthOf(this.mode) > 0)
      this.start(finalMode(this.status, this.e), this.until)
  }
  frame(now) {
    if (this.cued && now >= this.cued.until) {
      this.cued = null
      this.version++
    }
    if (this.paused && this.stillAt != null && !this.cued) now = this.stillAt
    this.advance(now)
    const { mode, begin, until, event } = this.cued || this
    const duration = lengthOf(mode)
    const age = duration
      ? Math.min(duration, (Math.max(0, now - begin) * duration) / Math.max(1, until - begin))
      : 0
    const active = !this.offline && this.status === 'active'
    const pose = sample(
      mode,
      age,
      this.reduced,
      event || this.e,
      active,
      now < until && (!this.paused || this.cued)
    )
    pose.relay = !!this.cued
    return pose
  }
}
// A packet replay never changes the recorded activity in the recipient's log.
export function performing(s, q) {
  const e = q?.event
  if (!s || !e || q.relay || stamp(e) === stamp(s.latest)) return s
  const i = s.events.findLastIndex((item) => stamp(item) === stamp(e))
  const events = i < 0 ? [...s.events.filter((r) => r.t < e.t), e] : s.events.slice(0, i + 1)
  const identity = s.models ? s.models.findLast((m) => m.t <= e.t) || {} : s.identity
  return {
    ...s,
    identity,
    last: e.t,
    events,
    latest: e,
    status: e.kind === 'error' ? 'error' : e.kind === 'end' ? 'done' : 'active',
  }
}
export const joints = (f) => travel(f.a, f.b, f.part ?? f.u)
export class Cast {
  constructor() {
    this.actors = new Map()
  }
  update(rows, t, now, reduced, offline, transport) {
    for (const id of this.actors.keys()) if (!rows.some((s) => s.id === id)) this.actors.delete(id)
    return rows.map((s) => {
      if (!this.actors.has(s.id)) this.actors.set(s.id, new Actor(s.id))
      const actor = this.actors.get(s.id)
      actor.sync(s, t, now, reduced, offline, transport)
      return { ...s, actor }
    })
  }
}

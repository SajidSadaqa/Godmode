import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Actor, clips, frameNames, motionFor, joints, performing, Cast } from '../src/space/motions.js'
import { step, selection, detail } from '../src/model.js'
import { channels } from '../src/space/links.js'
const event = (kind, action, t, detail = '') => ({ kind, action, t, detail })
const row = (id, events, extra = {}) => ({
  id,
  events,
  space: 'a',
  provider: 'codex',
  label: id,
  project: 'Orbit',
  ...extra,
})

test('All action tracks have valid pose references and bounded joint data', () => {
  assert.equal(frameNames.length, 40)
  for (const [name, clip] of Object.entries(clips)) {
    const p = new Actor('co-abcfe')
    p.start(name, 1000)
    for (const key of clip.keys) assert.ok(frameNames.includes(key), key)
    for (let t = 0; t < clip.ms * clip.keys.length; t += 37) {
      const f = p.frame(1000 + t)
      assert.ok(f.index >= 0 && f.index < 40)
      assert.ok(joints(f).every(Number.isFinite))
    }
  }
})
test('Actions use distinct tracks and an error takes priority over tool class', () => {
  const actions = [
    'Read file',
    'Search files',
    'Edit file',
    'Write file',
    'Wait started',
    'Run command',
    'Generate image',
    'View image',
    'Browse web',
  ]
  assert.equal(new Set(actions.map((a) => motionFor(event('tool', a, 1)))).size, actions.length)
  assert.equal(motionFor(event('error', 'Command failed', 1)), 'failed')
  assert.equal(motionFor(event('spawn', 'Agent requested', 1)), 'handoff')
})
test('Fast commands retain the action before the result. Interactions settle and replay resets.', () => {
  const a = new Actor('co-e7e8')
  const work = row('co-e7e8', [
    event('tool', 'Run command', 1000),
    { ...event('result', 'Ran command', 1100), code: 0 },
  ])
  a.sync(step([work], 1150)[0], 1150, 4000)
  assert.equal(a.frame(4040).mode, 'run')
  assert.equal(a.frame(5390).mode, 'passed')
  a.cue('catch', 5555)
  assert.equal(a.frame(6090).mode, 'catch')
  assert.equal(a.frame(8400).mode, 'watching')
  a.sync(step([work], 200000)[0], 200000, 9400)
  assert.equal(a.frame(9600).mode, 'sleep')
  a.sync(step([work], 1050)[0], 1050, 10000)
  assert.equal(a.frame(10001).mode, 'run')
})
test('Scrubbing cannot disclose future actions or messages. Parent edges are not inferred messages.', () => {
  const a = row('one', [
    event('start', 'Turn started', 100),
    { ...event('message', 'Message to agent', 800), peerId: 'two' },
  ])
  const b = row(
    'two',
    [event('tool', 'Read file', 320, 'first_pass.js'), event('end', 'Turn complete', 1000)],
    { parentId: 'one' }
  )
  const c = row('other', [event('start', 'User message', 390)], { provider: 'claude', space: 'b' })
  assert.equal(step([a, b, c], 50).length, 0)
  const rows = step([a, b, c], 540)
  const selected = selection(rows, 'two')
  assert.equal(selected.family.length, 2)
  assert.equal(selected.root, 'one')
  assert.equal(detail(selected.selected.latest), 'Read file · first_pass.js')
  const first = channels(rows, ['one', 'two'], 540)
  assert.equal(first.links.length, 1)
  assert.equal(first.traffic.length, 0)
  const later = step([a, b, c], 1150)
  assert.equal(channels(later, ['one', 'two'], 1150).traffic[0].recipient, 'two')
  assert.equal(selection(later, 'two').selected.status, 'done')
  assert.equal(selection(rows, null, 'claude').selected.id, 'other')
  assert.equal(selection([a], null, 'claude').selected, undefined)
})

test('Quiet sessions never type on navigation or pointer movement, even after a result', () => {
  const cast = new Cast()
  const edit = { ...event('tool', 'Edit file', 9000, 'lamp.ts'), call: '1' }
  const result = { ...event('result', 'Tool returned', 9068, 'lamp.ts'), origin: 'Edit file', call: '1' }
  const r = row('one', [edit, result])
  const first = cast.update(step([r], 9100), 9100, 1000, false, false, { live: true })[0]
  const actor = first.actor
  const q = actor.frame(1190)
  assert.equal(q.mode, 'edit')
  assert.equal(performing(first, q).latest.action, 'Edit file')
  assert.ok(new Set(Array.from({ length: 25 }, (_, i) => actor.frame(1191 + i * 35).cell)).size > 7)
  const rest = actor.frame(3700)
  assert.equal(rest.mode, 'watching')
  assert.equal(rest.moving, false)
  const revisit = cast.update(step([r], 13000), 13000, 5200, false, false, { live: true })[0]
  assert.equal(revisit.actor, actor)
  assert.equal(actor.frame(5900).cell, rest.cell)
  assert.equal(actor.frame(7900).contact, false)
  assert.equal(motionFor(event('result', 'Ran command', 11)), 'returned')
})

test('Results pair by call ID. Recorded handoffs never rewrite a different agent’s monitor.', () => {
  const e1 = { ...event('tool', 'Run command', 1200, 'npm test'), call: '1' }
  const e2 = { ...event('tool', 'Read file', 1210, 'test.js'), call: '2' }
  const reply = { ...event('result', 'Tool returned', 1250, 'test.js'), call: '2', origin: 'Read file' }
  const s = step([row('x', [e1, e2, reply])], 1270)[0]
  const a = new Actor('x')
  a.sync(s, 1270, 2000)
  assert.equal(a.frame(2100).event.call, '2')
  a.cue('catch', 2400, event('message', 'Message to agent', 950), true)
  assert.equal(a.frame(2600).mode, 'catch')
  assert.equal(performing(s, a.frame(2680)).latest, reply)
  a.sync(s, 1270, 5000, false, false, { live: false, playing: false })
  const q = a.frame(5100)
  assert.equal(q.cell, a.frame(10800).cell)
  assert.equal(q.moving, false)
  a.sync(s, 1270, 11000, true, false)
  assert.equal(a.frame(11001).moving, false)
  a.sync(s, 1270, 12000, false, true)
  assert.equal(a.frame(12200).mode, 'sleep')
})

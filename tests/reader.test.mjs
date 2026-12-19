import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { mkdtemp, mkdir, writeFile, appendFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { createReader } from '../server/reader.mjs'
import { selection, step } from '../src/model.js'
import { channels } from '../src/space/links.js'

const now = Date.now()
const at = (delta) => new Date(now + delta).toISOString()
const body = (rows) => rows.map((x) => JSON.stringify(x)).join('\n') + '\n'
const meta = (id, more = {}) => ({
  type: 'session_meta',
  payload: { id, cwd: '/fixtures/nobody/Example', timestamp: at(-360000), ...more },
})
const cx = (t, payload, type = 'response_item') => ({ type, timestamp: at(t), payload })
const item = (t, content) => cx(t, content, 'event_msg')
const assistant = (t, text) =>
  cx(t, {
    type: 'message',
    role: 'assistant',
    phase: 'commentary',
    content: [{ type: 'output_text', text }],
  })
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'gm-reader-'))
  const roots = { codex: join(dir, 'sessions'), claude: join(dir, 'projects') }
  await Promise.all(Object.values(roots).map((x) => mkdir(x)))
  const reader = createReader({ roots, pollMs: 32 })
  t.after(async () => {
    reader.close()
    await pause(90)
    await rm(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  const until = async (f) => {
    for (let i = 0; i < 180; i++) {
      const s = reader.snapshot()
      if (s.ready && f(s.sessions)) return s.sessions
      await pause(38)
    }
    assert.fail('Reader did not reach the expected state')
  }
  return { roots, reader, until }
}

test('Codex observes visible content on demand and keeps raw inputs off the map', async (t) => {
  const { reader, roots, until } = await fixture(t)
  const file = join(roots.codex, 'x.jsonl')
  await writeFile(
    file,
    body([
      meta('main'),
      cx(-6300, {
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text: '# AGENTS.md instructions\nINTERNAL_PROMPT' }],
      }),
      cx(-5900, {
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text: 'check my scene' }],
      }),
      item(-5700, { type: 'task_started' }),
      cx(-4500, { type: 'reasoning', summary: 'INTERNAL_REASONING' }),
      assistant(-4200, 'Starting. api_key=abc999_shouldnotshow'),
      cx(-4000, {
        type: 'function_call',
        name: 'exec_command',
        arguments: JSON.stringify({ cmd: 'npm test never-send-this' }),
        call_id: 'a',
      }),
      cx(-3400, { type: 'function_call_output', call_id: 'a', output: 'NEVER_RETURN_THIS' }),
      item(-2700, {
        type: 'item_completed',
        item: {
          type: 'CommandExecution',
          command: ['npm', 'test', 'private'],
          duration: { secs: 1, nanos: 350000000 },
          exit_code: 2,
        },
      }),
    ])
  )
  const [r] = await until((a) => a.length === 1)
  assert.equal(r.project, 'Example')
  assert.equal(r.status, 'error')
  assert.equal(r.events.at(-1).code, 2)
  assert.equal(r.events.at(-1).ms, 1350)
  assert.equal(r.events.at(-2).ms, 600)
  assert.equal(r.events.at(-2).origin, 'Run command')
  assert.equal(r.events.at(-1).detail, 'npm test')
  assert.doesNotMatch(
    JSON.stringify(r),
    /nobody|abc999|private|INTERNAL|never-send|NEVER_RETURN|my scene|Starting/
  )
  const visible = await reader.conversation(r.id)
  assert.deepEqual(
    visible.messages.map((m) => m.role),
    ['user', 'assistant']
  )
  assert.match(JSON.stringify(visible), /check my scene/)
  assert.doesNotMatch(JSON.stringify(visible), /INTERNAL|never-send|NEVER_RETURN|abc999/)
  assert.equal(await reader.conversation('co-0000000000000000'), null)
})
test('Partial JSONL appends, prior data replacement, duration and completion', async (t) => {
  const { roots, until } = await fixture(t)
  const f = join(roots.codex, 'tail.jsonl'),
    partial = JSON.stringify(item(-800, { type: 'turn_complete' }))
  await writeFile(f, body([meta('idA'), item(-2300, { type: 'turn_started' })]) + partial.slice(0, 27))
  const [initial] = await until((a) => a.length === 1)
  assert.equal(initial.status, 'active')
  assert.equal(initial.events.length, 1)
  await appendFile(f, partial.slice(27) + '\n')
  const [ended] = await until((a) => a[0]?.status === 'done')
  assert.equal(ended.events.length, 2)
  await writeFile(f, body([meta('idB'), assistant(-700, 'x'.repeat(750))]))
  const [changed] = await until((a) => a.length === 1 && a[0].id !== initial.id)
  assert.equal(changed.events.length, 1)
  await writeFile(f, body([meta('idC'), item(-220, { type: 'turn_aborted' })]))
  const [stopped] = await until((a) => a[0]?.events[0]?.action === 'Turn stopped')
  assert.equal(stopped.status, 'done')
})
test('Parent and child addressing is isolated between Codex conversations', async (t) => {
  const { roots, until } = await fixture(t)
  for (const pair of ['a', 'b']) {
    await writeFile(
      join(roots.codex, pair + '.jsonl'),
      body([
        meta(pair, { agent_path: '/root' }),
        cx(-5400, {
          type: 'function_call',
          name: 'send_message',
          arguments: JSON.stringify({ target: '/root/worker', message: 'private-peer-content' }),
        }),
        item(-5000, {
          type: 'item_completed',
          item: { type: 'SubAgentActivity', kind: 'started', agent_thread_id: pair + 'child' },
        }),
        item(-3400, {
          type: 'item_completed',
          item: { type: 'SubAgentActivity', kind: 'completed', agent_thread_id: pair + 'child' },
        }),
      ])
    )
    await writeFile(
      join(roots.codex, pair + '-child.jsonl'),
      body([
        meta(pair + 'child', {
          agent_path: '/root/worker',
          parent_thread_id: pair,
          cwd: '/child/Other',
        }),
        item(-4700, { type: 'turn_started' }),
        assistant(-4500, 'Working'),
      ])
    )
  }
  const records = await until((a) => a.length === 4 && !a.some((r) => r.reportedOnly))
  assert.doesNotMatch(JSON.stringify(records), /private-peer-content|root\/worker|Other/)
  const rows = step(records, Date.now())
  for (const p of rows.filter((x) => !x.parentId)) {
    const view = selection(rows, p.id)
    assert.equal(view.family.length, 2)
    const child = rows.find((x) => x.parentId === p.id)
    assert.equal(child.name, 'worker')
    assert.ok(p.events.every((e) => e.peerId === child.id))
    const channel = channels(rows, [p.id, child.id], now)
    assert.equal(channel.links.length, 1)
    assert.equal(channel.traffic.length, 3)
    assert.equal(channel.traffic[0].sender, child.id)
    assert.equal(channel.traffic.at(-1).recipient, child.id)
  }
})
test('Claude Code tool call, result, parent-only report and independent child transcript', async (t) => {
  const { reader, roots, until } = await fixture(t)
  const dir = join(roots.claude, 'project', 'abc', 'subagents')
  await mkdir(dir, { recursive: true })
  const row = (d, role, content, m = {}, extra = {}) => ({
    type: role,
    sessionId: 'abc',
    cwd: '/fixtures/Oak',
    timestamp: at(d),
    message: { role, content, ...m },
    ...extra,
  })
  await writeFile(
    join(roots.claude, 'project', 'abc.jsonl'),
    body([
      row(-6000, 'user', 'A visible prompt'),
      row(-5500, 'assistant', [
        { type: 'tool_use', id: 'k', name: 'Agent', input: { description: 'private work' } },
      ]),
      row(
        -5000,
        'user',
        [{ type: 'tool_result', tool_use_id: 'k', content: 'hidden_result' }],
        {},
        { toolUseResult: { agentId: 'a2', status: 'async_launched' } }
      ),
      row(-4000, 'assistant', [
        {
          type: 'tool_use',
          name: 'SendMessage',
          id: 's2',
          input: { to: 'a2', message: 'hidden_content' },
        },
      ]),
      row(
        -3000,
        'assistant',
        [
          { type: 'text', text: 'The visible reply.' },
          { type: 'thinking', thinking: 'hidden_reasoning' },
        ],
        { stop_reason: 'end_turn' }
      ),
    ])
  )
  const rows = await until((a) => a.length === 2)
  const child = rows.find((x) => x.reportedOnly),
    parent = rows.find((x) => !x.parentId)
  assert.equal(child.parentId, parent.id)
  assert.equal(parent.status, 'done')
  assert.equal(parent.events.find((e) => e.action === 'Message to agent')?.peerId, child.id)
  assert.doesNotMatch(JSON.stringify(rows), /hidden_|private work|visible prompt/)
  assert.equal(await reader.conversation(child.id), null)
  const conv = await reader.conversation(parent.id)
  assert.equal(conv.messages.length, 2)
  assert.doesNotMatch(JSON.stringify(conv), /hidden_|private work/)
  await writeFile(
    join(dir, 'agent-a2.jsonl'),
    body([
      row(
        -4900,
        'assistant',
        [{ type: 'tool_use', name: 'Read', id: 'x', input: { file_path: '/private/scene.js' } }],
        {},
        { agentId: 'a2', isSidechain: true }
      ),
      row(
        -4045,
        'user',
        [{ type: 'tool_result', tool_use_id: 'x', is_error: true }],
        {},
        { agentId: 'a2', isSidechain: true }
      ),
    ])
  )
  const actual = (await until((a) => a.some((r) => r.id === child.id && !r.reportedOnly))).find(
    (r) => r.id === child.id
  )
  assert.equal(actual.status, 'error')
  assert.equal(actual.events[0].detail, 'scene.js')
  assert.equal(actual.events[1].ms, 855)
  assert.equal(actual.events[1].origin, 'Read file')
})
test('Missing logs do not simulate activity. Old entries are excluded and history is bounded.', async (t) => {
  const { roots, until, reader } = await fixture(t)
  assert.deepEqual(await until((a) => !a.length), [])
  await writeFile(
    join(roots.codex, 'many.jsonl'),
    body([
      meta('M', { timestamp: at(-90000000) }),
      item(-89000000, { type: 'turn_started' }),
      ...Array.from({ length: 805 }, (_, i) => assistant(-150000 + i, 'hello')),
    ])
  )
  const [s] = await until((a) => a.length === 1)
  assert.equal(s.status, 'quiet')
  assert.equal(s.events.length, 800)
  assert.equal(s.events[0].t, now - 150000 + 5)
  assert.ok(reader.snapshot().limited)
})

test('Model history, client versions, tool outcome and edit size stay bound to the right session and time', async (t) => {
  const { roots, until } = await fixture(t)
  const secret = 'BEGIN_NEVER_EXPOSE'
  const cxFile = join(roots.codex, 'observer.jsonl')
  const patch =
    '*** Begin Patch\n*** Update File: /safe/scene.ts\n@@\n-old\n+' + secret + '\n+new\n*** End Patch'
  await writeFile(
    cxFile,
    body([
      meta('observer', { cli_version: '0.178.1-alpha.9' }),
      item(-12000, { type: 'task_started', turn_id: 'a' }),
      cx(-11800, { model: 'gpt-6.3-astra', effort: 'high', turn_id: 'a' }, 'turn_context'),
      cx(-11700, { type: 'custom_tool_call', input: patch, name: 'apply_patch', call_id: 'fake-id' }),
      item(-10800, {
        type: 'item_completed',
        item: {
          type: 'FileChange',
          changes: { '/safe/scene.ts': { type: 'update', unified_diff: '@@\n-old\n+one\n+two' } },
        },
      }),
      item(-10000, { type: 'task_started', turn_id: 'b' }),
      cx(-9900, { model: 'gpt-6.2-sol', turn_id: 'b', effort: 'medium' }, 'turn_context'),
      cx(-9820, { type: 'function_call', name: 'js', arguments: '{}', namespace: 'mcp__node_repl' }),
      cx(-9800, { type: 'function_call', name: 'js', arguments: '{}', namespace: 'mcp__cua_repl' }),
      item(-9750, {
        type: 'item_completed',
        item: { type: 'CommandExecution', status: 'in_progress', command: ['npm', 'test'] },
      }),
    ]) + '{"broken\n'
  )
  await writeFile(
    join(roots.codex, 'child.jsonl'),
    body([
      meta('child', { parent_thread_id: 'observer' }),
      item(-9100, { type: 'task_started' }),
      cx(-8990, { model: 'gpt-6.3-secret', effort: secret }, 'turn_context'),
      assistant(-8900, secret),
    ])
  )
  const dir = join(roots.claude, 'workspace')
  await mkdir(dir)
  const use = {
    type: 'tool_use',
    name: 'Edit',
    id: 'untrusted',
    input: { file_path: '/safe/data.ts', old_string: secret, new_string: 'a\nb' },
  }
  await writeFile(
    join(dir, 'peer.jsonl'),
    body([
      {
        type: 'assistant',
        version: '2.1.17',
        message: { role: 'assistant', model: 'claude-opus-5-5', content: [use] },
        sessionId: 'cla',
        cwd: '/p/Examples',
        timestamp: at(-8600),
      },
      {
        type: 'user',
        version: '2.1.17',
        message: {
          role: 'user',
          content: [{ type: 'tool_result', tool_use_id: 'untrusted', content: secret }],
        },
        sessionId: 'cla',
        timestamp: at(-8550),
      },
    ])
  )
  const rows = await until((rows) => rows.length === 3)
  const one = step(rows, now - 11000)[0]
  assert.equal(one.identity.client, '0.178.1-alpha.9')
  assert.equal(one.identity.model, 'gpt-6.3-astra')
  assert.equal(one.identity.effort, 'high')
  assert.ok(one.models.every((m) => m.t <= now - 11000))
  assert.deepEqual(one.latest.change, { plus: 2, minus: 1 })
  assert.equal(step(rows, now - 9999)[0].identity.model, undefined)
  const all = step(rows, now)
  const parent = all.find((s) => s.provider === 'codex' && !s.parentId)
  assert.equal(parent.identity.model, 'gpt-6.2-sol')
  assert.equal(parent.latest.action, 'Run command')
  assert.ok(parent.events.some((e) => e.action === 'Run JavaScript'))
  assert.ok(parent.events.some((e) => e.action === 'Use browser'))
  assert.deepEqual(parent.events.find((e) => e.action === 'Edited file').change, { plus: 2, minus: 1 })
  assert.equal(all.find((s) => s.parentId).identity.model, undefined)
  const claude = all.find((s) => s.provider === 'claude')
  assert.equal(claude.identity.model, 'claude-opus-5-5')
  assert.equal(claude.identity.client, '2.1.17')
  assert.equal(claude.events[0].call, claude.events[1].call)
  assert.deepEqual(claude.latest.change, { plus: 2, minus: 1 })
  assert.doesNotMatch(
    JSON.stringify(rows),
    /BEGIN_NEVER_EXPOSE|untrusted|fake-id|gpt-6.3-secret|\/safe\//
  )
})

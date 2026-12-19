import { createHash } from 'node:crypto'
import { open, readdir, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { requested, changed } from './changes.mjs'
import { observe, compactModels } from './identity.mjs'
import { readConversation } from './conversation.mjs'

const DAY = 86_400_000
const ACTIVE_MS = 120_000
const TAIL = 12 * 1024 * 1024
const HEAD = 640 * 1024
const MAX_LINE = 3 * 1024 * 1024
const MAX_FILES = 64
const MAX_EVENTS = 800
const providers = ['codex', 'claude']
export const paths = {
  codex: path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions'),
  claude: path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects'),
}

function shortId(provider, raw) {
  return (
    provider[0] +
    provider[1] +
    '-' +
    createHash('sha256')
      .update(provider + ':' + raw)
      .digest('hex')
      .slice(0, 16)
  )
}

// Only return a single file/folder component. Never fall back to a raw path,
// command, prompt, result, agent-supplied title or arbitrary argument value.
function leaf(raw, fallback = '') {
  if (typeof raw !== 'string' || raw.length > 2048 || /[\r\n\0]|:\/\//.test(raw)) return fallback
  const base = path.win32.basename(raw).trim()
  if (
    !base ||
    base === '.' ||
    base === '..' ||
    base.toLowerCase() === path.basename(os.homedir()).toLowerCase() ||
    !/^[\p{L}\p{N} ._+()#-]{1,64}$/u.test(base) ||
    /[\da-z_-]{28,}|^\.env|credential|secret|password|private.?key|\.pem$|^auth\.json/i.test(base)
  )
    return fallback
  return base
}

// Public short agent names only. A full route, prompt or working directory is
// never a fallback for a missing name.
function agentName(...names) {
  for (const name of names) {
    const word = leaf(name)
    if (
      /^[\p{L}][\p{L}\d_-]{0,23}$/u.test(word) &&
      !/^(root|default|unknown|assistant|user)$/i.test(word)
    )
      return word
  }
}
function toolLabel(raw) {
  if (typeof raw !== 'string') return 'Tool'
  const tool = raw.split('__').at(-1)
  return /^[a-z][a-z0-9_-]{0,38}$/i.test(tool) && !/secret|passw|token|key_|[\da-f]{18}/i.test(tool)
    ? tool
    : 'Tool'
}

// A strictly limited vocabulary, even if a command contains a multiline script.
function shellLabel(raw) {
  if (typeof raw !== 'string') return 'Shell'
  const match =
    /^\s*(?:&\s*)?(git|npm|pnpm|yarn|cargo|dotnet|go|pytest|python3?|node|rg|ffmpeg|ffprobe|Get-ChildItem|Get-Content|Select-String|Test-Path|Get-Item|Get-Process|Set-Content|New-Item|Copy-Item)(?:\.exe)?(?:\s+(\S+)|\s*$)/i.exec(
      raw
    )
  if (!match) return 'Shell'
  const [, name, arg] = match
  return (
    name +
    (arg &&
    /^(status|log|diff|branch|show|add|commit|checkout|test|run|start|build|install|check|list|ls|ci|lint|format|fmt|version|restore|push|pull|fetch)$/i.test(
      arg
    )
      ? ' ' + arg
      : '')
  )
}

function commandLabel(command) {
  if (!Array.isArray(command)) return shellLabel(command)
  const arg = command.findIndex((s) => /^(?:-command|-c|-lc|\/c)$/i.test(s))
  if (arg >= 0) return shellLabel(command[arg + 1])
  return shellLabel(command.slice(0, 2).join(' '))
}

function toolInfo(name, input) {
  const tool = toolLabel(name)
  const file = leaf(input?.file_path ?? input?.path ?? input?.filename)
  switch (tool.toLowerCase()) {
    case 'read':
    case 'read_file':
    case 'readfile':
      return ['tool', 'Read file', file || tool]
    case 'write':
    case 'write_file':
      return ['tool', 'Write file', file || tool]
    case 'edit':
    case 'multiedit':
    case 'apply_patch':
      return ['tool', 'Edit file', file || tool]
    case 'bash':
    case 'powershell':
    case 'exec_command':
      return ['tool', 'Run command', shellLabel(input?.command ?? input?.cmd)]
    case 'find':
    case 'glob':
    case 'grep':
    case 'list_dir':
      return ['tool', 'Search files', tool]
    case 'search':
    case 'web':
    case 'websearch':
    case 'web__run':
    case 'web_search':
      return ['tool', 'Search web', tool]
    case 'webfetch':
      return ['tool', 'Fetch page', tool]
    case 'agent':
    case 'task':
    case 'spawn_agent':
      return ['spawn', 'Agent requested', tool]
    case 'followup_task':
      return ['spawn', 'Follow-up requested', tool]
    case 'sendmessage':
    case 'send_message':
      return ['message', 'Message to agent', tool]
    case 'wait':
    case 'wait_agent':
    case 'sleep':
      return ['tool', 'Wait started', tool]
    case 'send_message_to_user_async':
      return ['message', 'Agent update', 'Codex']
    case 'askuserquestion':
    case 'request_user_input_async':
      return ['message', 'Input requested', tool]
    case 'imagegen':
    case 'image_gen':
      return ['tool', 'Generate image', 'Image generation']
    case 'write_stdin':
      return ['tool', 'Check command', 'Shell']
    case 'execute_blender_code':
      return ['tool', 'Update scene', 'Blender']
    case 'render_frame':
    case 'render':
      return ['tool', 'Render scene', tool]
    case 'exec':
      return ['tool', 'Run tools', 'Codex exec']
    case 'js':
      return /cua_repl|browser/i.test(name) ||
        /\b(?:cua\.|tab\.(?:playwright|cua|goto|dom_cua)|browser\.tabs)/.test(
          typeof input?.code === 'string' ? input.code : ''
        )
        ? ['tool', 'Use browser', 'Browser']
        : ['tool', 'Run JavaScript', 'JavaScript']
    case 'browser':
    case 'browser_action':
      return ['tool', 'Use browser', tool]
    case 'view_image':
      return ['tool', 'View image', file || tool]
    default:
      return ['tool', 'Call tool', tool]
  }
}

function fresh(file) {
  const provider = file.provider
  const child = provider === 'claude' && path.basename(path.dirname(file.file)) === 'subagents'
  return {
    provider,
    child,
    id: shortId(provider, file.file),
    parentId: null,
    project: 'Local',
    size: 0,
    offset: 0,
    mtime: 0,
    ino: file.ino,
    events: [],
    calls: new Map(),
    skipLine: false,
    hasMeta: false,
    headTime: 0,
    models: [],
    modelTurn: null,
  }
}

function metadata(s, r) {
  if (s.provider === 'codex') {
    if (r.type !== 'session_meta' || s.hasMeta) return
    const p = r.payload
    if (!p?.id) return
    s.id = shortId(s.provider, p.id)
    const route = p.agent_path || p.source?.subagent?.thread_spawn?.agent_path
    if (typeof route === 'string' && /^\/root(?:\/[\w-]+)*$/.test(route)) s.route = route
    const parent = p.parent_thread_id || p.source?.subagent?.thread_spawn?.parent_thread_id
    if (parent) {
      s.parentId = shortId(s.provider, parent)
      s.name = agentName(
        p.agent_nickname,
        p.source?.subagent?.thread_spawn?.agent_nickname,
        s.route?.split('/').at(-1),
        p.agent_role
      )
    }
    s.project = leaf(p.cwd, 'Local')
    s.space = shortId(s.provider, p.cwd || 'Local')
    if (/^[\da-f-]{36}$/i.test(p.id)) s.thread = p.id
    s.headTime = Date.parse(p.timestamp) || 0
    s.hasMeta = true
  } else {
    if (s.project === 'Local' && r.cwd) {
      s.project = leaf(r.cwd, 'Local')
      s.space = shortId(s.provider, r.cwd)
    }
    if (s.hasMeta || !r.sessionId) return
    s.agentSession = r.sessionId
    if (s.child || (r.isSidechain && r.agentId)) {
      if (!r.agentId) return
      s.parentId = shortId(s.provider, r.sessionId)
      s.name = agentName(r.agentName, r.agentType, r.subagentType)
      s.id = shortId(s.provider, r.sessionId + '/' + r.agentId)
    } else s.id = shortId(s.provider, r.sessionId)
    if (/^[\da-f-]{36}$/i.test(r.sessionId)) s.thread = r.sessionId
    s.hasMeta = true
  }
}

// Only retain opaque identifiers for event edges. Assistant text, addresses and
// task payloads must never be needed to draw the building.
const routeSymbol = Symbol('route')
function peer(e, provider, id, incoming = false) {
  if (typeof id !== 'string' || !id || id.length > 256) return
  e.peerId = shortId(provider, id)
  if (incoming) e.incoming = true
}
function direct(s, e, target) {
  if (typeof target !== 'string' || !target || target.length > 192) return
  if (s.provider === 'claude') {
    if (s.agentSession) peer(e, s.provider, s.agentSession + '/' + target)
  } else if (/^[\da-f-]{36}$/i.test(target)) {
    peer(e, s.provider, target)
  } else {
    const key = target.startsWith('/') ? target : (s.route || '/root') + '/' + target
    if (/^\/root(?:\/[\w-]+)*$/.test(key)) e[routeSymbol] = shortId(s.provider, key)
  }
}
function remember(s, id, detail, t, action, change) {
  if (!id) return
  if (s.calls.size >= 128) s.calls.delete(s.calls.keys().next().value)
  const call = shortId(s.provider, s.id + '|' + id)
  s.calls.set(id, { detail, t, action, call, change })
  return call
}

function emit(s, t, kind, action, detail = '', duration, code, origin, call, change) {
  const event = { t, kind, action, detail }
  if (change) event.change = change
  if (origin) event.origin = origin
  if (call) event.call = call
  if (Number.isFinite(duration) && duration >= 0) event.ms = Math.round(duration)
  if (Number.isInteger(code)) event.code = code
  s.events.push(event)
  if (s.events.length >= MAX_EVENTS * 2) s.events = s.events.slice(-MAX_EVENTS)
}

function codex(s, r, t) {
  const p = r.payload
  if (!p || t < s.headTime) return
  if (r.type === 'event_msg') {
    switch (p.type) {
      case 'task_started':
      case 'turn_started':
        return emit(s, t, 'start', 'Turn started', 'Codex')
      case 'turn_aborted':
        return emit(s, t, 'end', 'Turn stopped', 'Interrupted')
      case 'task_complete':
      case 'turn_complete': {
        const ms = p.duration_ms
        return emit(
          s,
          t,
          'end',
          'Turn complete',
          Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 1000) + ' s' : 'Codex'
        )
      }
      case 'error':
        return emit(s, t, 'error', 'Agent error', 'Codex')
      case 'item_completed': {
        const i = p.item
        if (!i) return
        const fail = i.status === 'failed' || (Number.isInteger(i.exit_code) && i.exit_code !== 0)
        const kind = fail ? 'error' : 'result'
        const ms = i.duration?.secs * 1000 + (i.duration?.nanos || 0) / 1e6
        if (i.type === 'CommandExecution') {
          const name = commandLabel(i.command)
          if (['running', 'in_progress', 'inProgress'].includes(i.status))
            return emit(s, t, 'tool', 'Run command', name)
          if (['cancelled', 'canceled', 'declined', 'interrupted', 'aborted'].includes(i.status))
            return emit(s, t, 'error', 'Command stopped', name, ms)
          return emit(s, t, kind, fail ? 'Command failed' : 'Ran command', name, ms, i.exit_code)
        }
        if (i.type === 'ImageView')
          return emit(s, t, kind, fail ? 'Image read failed' : 'Viewed image', leaf(i.path, 'Image'))
        if (i.type === 'FileChange') {
          const changes = i.changes || {}
          const files = Array.isArray(changes) ? changes.map((c) => c?.path) : Object.keys(changes)
          const detail = files.length > 1 ? files.length + ' files' : leaf(files[0], 'File')
          if (['running', 'in_progress', 'inProgress', 'pending'].includes(i.status))
            return emit(s, t, 'tool', 'Edit file', detail)
          if (['cancelled', 'canceled', 'declined', 'interrupted', 'aborted'].includes(i.status))
            return emit(s, t, 'error', 'Edit stopped', detail)
          return emit(
            s,
            t,
            kind,
            fail ? 'Edit failed' : 'Edited file',
            detail,
            ms,
            undefined,
            undefined,
            undefined,
            fail ? undefined : changed(changes)
          )
        }
        if (i.type === 'McpToolCall')
          return emit(s, t, kind, fail ? 'Tool failed' : 'Tool returned', toolLabel(i.tool), ms)
        if (i.type === 'SubAgentActivity') {
          if (i.kind === 'started' || i.kind === 'completed') {
            const ended = i.kind === 'completed'
            emit(s, t, ended ? 'result' : 'spawn', ended ? 'Agent finished' : 'Agent spawned', 'Codex')
            peer(s.events.at(-1), 'codex', i.agent_thread_id, ended)
          } else if (i.kind === 'interacted') {
            const prev = s.events.findLast(
              (e) => e.action === 'Message to agent' || e.action === 'Follow-up requested'
            )
            if (prev && !prev.peerId && t - prev.t >= 0 && t - prev.t < 7000) {
              const copy = { ...prev }
              peer(copy, 'codex', i.agent_thread_id)
              s.events[s.events.indexOf(prev)] = copy
            }
          }
        }
        return
      }
    }
    return
  }
  if (r.type !== 'response_item') return
  if (p.type === 'function_call' || p.type === 'custom_tool_call') {
    let info, input
    if (p.name === 'exec' && typeof p.input === 'string') {
      // The desktop wrapper records multiple tools per call. Recognize only
      // predefined API method tokens. Its raw JavaScript never enters events.
      const match =
        /\btools\.(exec_command|apply_patch|view_image|web__run|write_stdin|image_gen__imagegen|mcp__blender__execute_blender_code|mcp__sculta__\w+)\s*\(/.exec(
          p.input
        )
      if (match?.[1] === 'web__run') info = ['tool', 'Browse web', 'Web']
      else if (match?.[1] === 'image_gen__imagegen')
        info = ['tool', 'Generate image', 'Image generation']
      else if (match?.[1]?.startsWith('mcp__sculta__')) info = ['tool', 'Model scene', 'Sculta']
      else if (match) info = toolInfo(match[1])
    }
    if (!info) {
      if (typeof p.arguments === 'string' && p.arguments.length < 131072) {
        try {
          input = JSON.parse(p.arguments)
        } catch {}
      }
      if (p.name === 'apply_patch' && typeof p.input === 'string') {
        const file = /^\*\*\* (?:Update|Delete|Add) File: (.+)$/m.exec(p.input)?.[1]
        input = { path: file }
      }
      info = toolInfo(
        p.name === 'js' && /cua_repl/.test(p.namespace || '') ? 'cua_repl__js' : p.name,
        input
      )
    }
    const change = requested(info[1], input, p.name === 'apply_patch' ? p.input : undefined)
    const call = remember(s, p.call_id, info[2], t, info[1], change)
    emit(s, t, ...info, undefined, undefined, undefined, call, change)
    if (info[0] === 'message' || info[0] === 'spawn')
      direct(s, s.events.at(-1), input?.target || input?.id || input?.task_name)
    return
  }
  if (p.type === 'function_call_output' || p.type === 'custom_tool_call_output') {
    const call = s.calls.get(p.call_id)
    s.calls.delete(p.call_id)
    const prev = s.events.at(-1)
    // Desktop logs often include the individual command result immediately
    // before the wrapper returns. Preserve its more specific status.
    if (
      prev &&
      (prev.kind === 'result' || prev.kind === 'error') &&
      prev.action !== 'Tool returned' &&
      Math.abs(t - prev.t) < 1500
    )
      return
    return emit(
      s,
      t,
      'result',
      'Tool returned',
      call?.detail || 'Codex',
      t - call?.t,
      undefined,
      call?.action,
      call?.call,
      call?.change
    )
  }
  if (p.type === 'message' && p.role === 'user' && Array.isArray(p.content)) {
    for (const item of p.content) {
      const text = item?.text
      if (typeof text !== 'string' || !text.trimStart().startsWith('<subagent_notification>')) continue
      const id = /"agent_id"\s*:\s*"([a-f0-9-]{36})"/i.exec(text)?.[1]
      if (id) {
        emit(s, t, 'message', 'Agent update received', 'Codex')
        peer(s.events.at(-1), 'codex', id, true)
        return
      }
    }
  }
  if (p.type === 'message' && p.role === 'assistant') {
    if (p.phase === 'final_answer') return emit(s, t, 'end', 'Reply sent', 'Codex')
    return emit(s, t, 'message', 'Agent update', 'Codex')
  }
  if (
    p.type === 'message' &&
    p.role === 'user' &&
    !s.parentId &&
    Array.isArray(p.content) &&
    p.content.some(
      (b) =>
        b?.type === 'input_text' &&
        !/^\s*(?:# AGENTS\.md instructions|<environment_context>|<INSTRUCTIONS>|<turn_aborted>|<permissions instructions>)/i.test(
          b.text
        )
    )
  )
    return emit(s, t, 'message', 'User message', 'Codex')
}

function claude(s, r, t) {
  const m = r.message
  if (!m || !['user', 'assistant'].includes(r.type)) return
  if (r.isApiErrorMessage || r.interruptedByShutdown || r.interruptedByCancel)
    return emit(s, t, 'error', 'Turn interrupted', 'Claude')
  const content = Array.isArray(m.content) ? m.content : []
  let toolEvent = false
  for (const block of content) {
    if (block?.type === 'tool_use') {
      const info = toolInfo(block.name, block.input)
      const change = requested(info[1], block.input)
      const call = remember(s, block.id, info[2], t, info[1], change)
      emit(s, t, ...info, undefined, undefined, undefined, call, change)
      if (info[0] === 'message') direct(s, s.events.at(-1), block.input?.to || block.input?.recipient)
      toolEvent = true
    } else if (block?.type === 'tool_result') {
      const call = s.calls.get(block.tool_use_id)
      s.calls.delete(block.tool_use_id)
      emit(
        s,
        t,
        block.is_error ? 'error' : 'result',
        block.is_error ? 'Tool failed' : 'Tool returned',
        call?.detail || 'Claude',
        t - call?.t,
        undefined,
        call?.action,
        call?.call,
        call?.change
      )
      toolEvent = true
    }
  }
  const report = r.toolUseResult
  if (s.agentSession && typeof report?.agentId === 'string' && /^[\w.-]{1,128}$/.test(report.agentId)) {
    const result = String(report.status || '').toLowerCase()
    const action = ['completed', 'complete', 'done'].includes(result)
      ? 'Agent finished'
      : ['async_launched', 'launched', 'started', 'running'].includes(result)
        ? 'Agent spawned'
        : ['failed', 'error'].includes(result)
          ? 'Agent failed'
          : null
    if (action) {
      const incoming = action !== 'Agent spawned'
      emit(s, t, action === 'Agent failed' ? 'error' : incoming ? 'result' : 'spawn', action, 'Claude')
      peer(s.events.at(-1), 'claude', s.agentSession + '/' + report.agentId, incoming)
      toolEvent = true
    }
  }
  if (['end_turn', 'stop_sequence', 'refusal', 'max_tokens'].includes(m.stop_reason)) {
    return emit(s, t, 'end', m.stop_reason === 'end_turn' ? 'Turn complete' : 'Turn stopped', 'Claude')
  }
  if (toolEvent || r.isMeta || r.isCompactSummary) return
  if (typeof m.content === 'string' || content.some((b) => b?.type === 'text')) {
    if (r.type === 'user') emit(s, t, 'start', 'User message', 'Claude')
    else emit(s, t, 'message', 'Agent update', 'Claude')
  }
}

function line(s, raw, cutoff, onlyMeta = false) {
  let r
  try {
    r = JSON.parse(raw)
  } catch {
    return false
  }
  if (r && typeof r === 'object') {
    metadata(s, r)
    const t = Date.parse(r.timestamp)
    if (Number.isFinite(t) && t <= Date.now() + 5000) observe(s, r, t)
    else if (r.type === 'session_meta') observe(s, r, s.headTime)
    if (!onlyMeta) {
      if (Number.isFinite(t) && t >= cutoff && t <= Date.now() + 5000) {
        if (s.provider === 'codex') codex(s, r, t)
        else claude(s, r, t)
      }
    }
  }
  return true
}

async function bytes(fh, start, end) {
  const data = Buffer.allocUnsafe(end - start)
  let n = 0
  while (n < data.length) {
    const { bytesRead } = await fh.read(data, n, data.length - n, start + n)
    if (!bytesRead) break
    n += bytesRead
  }
  return data.subarray(0, n)
}

async function update(file, prior, cutoff) {
  if (prior && file.ino === prior.ino && file.size === prior.size && file.mtime === prior.mtime)
    return prior
  const s =
    prior && file.ino === prior.ino && file.size > prior.size
      ? {
          ...prior,
          calls: new Map(prior.calls),
          events: prior.events.slice(),
          models: prior.models.slice(),
        }
      : fresh(file)
  const fh = await open(file.file, 'r')
  try {
    // In-place rewrites can grow a log just like an append. Check the previous
    // boundary before tailing so stale agents or events cannot survive a rewrite.
    if (s.boundary && s.size > 0) {
      const priorEnd = await bytes(fh, Math.max(0, s.size - 96), s.size)
      if (createHash('sha256').update(priorEnd).digest('hex') !== s.boundary) {
        Object.assign(s, fresh(file))
        delete s.space
        delete s.thread
        delete s.limited
        delete s.route
        delete s.name
        delete s.agentSession
      }
    }
    const start = Math.max(s.offset, file.size - TAIL)
    if (!s.hasMeta && start > 0) {
      const head = await bytes(fh, 0, Math.min(file.size, HEAD))
      for (const row of head.toString('utf8').split('\n')) {
        line(s, row, cutoff, true)
        if (s.hasMeta && s.project !== 'Local') break
      }
    }
    const data = await bytes(fh, start, file.size)
    let pos = 0
    if (start > s.offset || s.skipLine) {
      const newline = data.indexOf(10)
      s.skipLine = newline === -1
      pos = s.skipLine ? data.length : newline + 1
    }
    while (pos < data.length) {
      const end = data.indexOf(10, pos)
      if (end < 0) {
        // Re-read an incomplete final line after the writer appends more.
        if (data.length - pos > MAX_LINE) {
          s.skipLine = true
          pos = data.length
        } else if (line(s, data.toString('utf8', pos), cutoff)) pos = data.length
        break
      }
      if (end - pos <= MAX_LINE) line(s, data.toString('utf8', pos, end), cutoff)
      pos = end + 1
    }
    s.offset = start + pos
    s.size = start + data.length
    s.mtime = file.mtime
    const endBytes =
      data.length >= 96 ? data.subarray(-96) : await bytes(fh, Math.max(0, s.size - 96), s.size)
    s.boundary = createHash('sha256').update(endBytes).digest('hex')
    s.events = s.events
      .filter((e) => e.t >= cutoff)
      .sort((a, b) => a.t - b.t)
      .slice(-MAX_EVENTS)
    return s
  } finally {
    await fh.close()
  }
}

async function findFiles(root, provider, files, depth = 0) {
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return false
  }
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue
    const file = path.join(root, entry.name)
    if (entry.isDirectory()) {
      if (depth < 5) await findFiles(file, provider, files, depth + 1)
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
      try {
        const st = await stat(file)
        files.push({ provider, file, size: st.size, mtime: st.mtimeMs, ino: st.ino })
      } catch {
        /* Rotated during discovery. */
      }
    }
  }
  return true
}

function summarize(cache, now) {
  const merged = new Map(),
    routes = new Map()
  for (const s of cache.values()) {
    if (!s.events.length) continue
    let group = merged.get(s.id)
    if (!group) {
      const { id, provider, parentId, project } = s
      const label = (provider === 'codex' ? 'Codex ' : 'Claude ') + id.slice(-4).toUpperCase()
      group = {
        id,
        name: s.name,
        provider,
        parentId,
        project,
        space: s.space || shortId(provider, project),
        label,
        events: [],
        models: [],
      }
      merged.set(id, group)
    }
    if (s.route) routes.set(s.id, shortId(s.provider, s.route))
    if (group.project === 'Local') group.project = s.project
    group.models.push(...s.models)
    group.events.push(...s.events.filter((e) => e.t >= now - DAY))
  }
  function owner(g) {
    for (let i = 0; i < 10 && merged.has(g.parentId); i++) g = merged.get(g.parentId)
    return g.id
  }
  const byRoute = new Map()
  for (const g of merged.values()) {
    const route = routes.get(g.id) || (!g.parentId ? shortId(g.provider, '/root') : null)
    if (!route) continue
    const key = owner(g) + route
    byRoute.set(key, byRoute.has(key) ? null : g.id)
  }
  const reports = new Map()
  for (const g of merged.values()) {
    g.events = g.events.map((e) => {
      const id = e.peerId || (e[routeSymbol] && byRoute.get(owner(g) + e[routeSymbol]))
      if (!id || id === g.id) return e
      if (!merged.has(id) && ['Agent spawned', 'Agent finished', 'Agent failed'].includes(e.action)) {
        const r = reports.get(id) || {
          id,
          parentId: g.id,
          space: g.space,
          provider: g.provider,
          project: g.project,
          reportedOnly: true,
          label: (g.provider === 'codex' ? 'Codex ' : 'Claude ') + id.slice(-4).toUpperCase(),
          events: [],
        }
        r.events.push({
          t: e.t,
          kind: e.action === 'Agent spawned' ? 'start' : e.action === 'Agent failed' ? 'error' : 'end',
          action: e.action,
          detail: 'Parent log',
        })
        reports.set(id, r)
      }
      return { ...e, peerId: id }
    })
  }
  for (const [id, r] of reports) merged.set(id, r)
  const sessions = []
  for (const g of merged.values()) {
    if (!g.events.length) continue
    g.events = g.events
      .sort((a, b) => a.t - b.t)
      .filter(
        (e, i, a) =>
          !i ||
          e.t !== a[i - 1].t ||
          e.kind !== a[i - 1].kind ||
          e.action !== a[i - 1].action ||
          e.detail !== a[i - 1].detail ||
          e.call !== a[i - 1].call ||
          e.peerId !== a[i - 1].peerId
      )
      .slice(-MAX_EVENTS)
    g.models = compactModels(g.models || [], g.events[0].t)
    const last = g.events.at(-1)
    g.last = last.t
    g.status =
      last.kind === 'end'
        ? 'done'
        : last.kind === 'error'
          ? 'error'
          : now - last.t < ACTIVE_MS
            ? 'active'
            : 'quiet'
    sessions.push(g)
  }
  const ordered = sessions.sort((a, b) => b.last - a.last)
  for (const s of ordered) {
    let parent = merged.get(s.parentId)
    for (let depth = 0; parent && depth < 10; depth++) {
      s.space = parent.space
      s.project = parent.project
      parent = merged.get(parent.parentId)
    }
  }
  return ordered
}

// Poll sizes as well as mtimes. Windows can defer LastWriteTime updates until
// the originating program closes a file. No hooks or changes to either client.
export function createReader({ roots = paths, pollMs = 1500 } = {}) {
  let state = { now: Date.now(), ready: false, sources: { codex: false, claude: false }, sessions: [] }
  let cache = new Map(),
    sizes = new Map(),
    timer,
    closed = false,
    refreshAt = 0
  async function loop() {
    try {
      const now = Date.now(),
        files = [],
        sources = {}
      await Promise.all(
        providers.map(async (provider) => {
          sources[provider] = !!roots[provider] && (await findFiles(roots[provider], provider, files))
        })
      )
      if (closed) return
      const cutoff = now - DAY
      const next = new Map()
      for (const f of files) {
        f.freshness =
          sizes.has(f.file) && sizes.get(f.file) !== f.size
            ? now
            : Math.max(f.mtime, cache.get(f.file)?.events.at(-1)?.t || 0)
      }
      sizes = new Map(files.map((f) => [f.file, f.size]))
      const recent = files
        .filter((f) => f.size && f.freshness >= cutoff)
        .sort((a, b) => b.freshness - a.freshness)
      const candidates = [
        ...new Set([
          ...providers.flatMap((p) => recent.filter((f) => f.provider === p).slice(0, 10)),
          ...recent,
        ]),
      ].slice(0, MAX_FILES)
      let limited = recent.length > candidates.length
      for (const file of candidates) {
        if (closed) return
        const prior = cache.get(file.file)
        try {
          const entry = await update(file, prior, cutoff)
          entry.file = file.file
          if ((!prior && file.size > TAIL) || entry.events.length >= MAX_EVENTS) entry.limited = true
          next.set(file.file, entry)
        } catch {
          if (prior) next.set(file.file, prior)
        }
      }
      if (closed) return
      const finished = Date.now()
      const changed =
        finished >= refreshAt ||
        cache.size !== next.size ||
        [...next].some(([path, row]) => cache.get(path) !== row)
      cache = next
      limited = limited || [...cache.values()].some((s) => s.limited)
      if (
        changed ||
        !state.ready ||
        state.limited !== limited ||
        providers.some((k) => sources[k] !== state.sources[k])
      ) {
        const sessions = summarize(cache, finished)
        // A quiet directory needs no reconstruction until an event ages out
        // or its two-minute activity window closes.
        refreshAt = Infinity
        for (const row of sessions) {
          refreshAt = Math.min(refreshAt, row.events[0].t + DAY + 1)
          if (row.status === 'active') refreshAt = Math.min(refreshAt, row.last + ACTIVE_MS)
        }
        state = { now: finished, ready: true, sources, limited, sessions }
      }
    } catch {
      state = { ...state, now: Date.now(), ready: false }
    } finally {
      if (!closed) {
        timer = setTimeout(loop, pollMs)
        timer.unref()
      }
    }
  }
  void loop()
  return {
    snapshot() {
      return { ...state, now: Date.now() }
    },
    async conversation(id) {
      const chosen = [...cache.values()]
        .filter((s) => s.id === id)
        .sort((a, b) => (b.events.at(-1)?.t || 0) - (a.events.at(-1)?.t || 0))[0]
      if (!chosen) return null
      return readConversation(chosen)
    },
    close() {
      closed = true
      clearTimeout(timer)
    },
  }
}

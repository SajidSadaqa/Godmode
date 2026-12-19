import { clip, clock, age, projectName, toLabel, actionLabel } from '../model.js'
import { motionFor } from './motions.js'

const phrases = {
  'Run JavaScript': 'Running JavaScript',
  'Run command': 'Running a command',
  'Check command': 'Checking command output',
  'Run tools': 'Running Codex tools',
  'Use browser': 'Using the browser',
  'Read file': 'Reading a file',
  'Edit file': 'Editing a file',
  'Write file': 'Writing a file',
  'Search files': 'Searching files',
  'Wait started': 'Waiting for a response',
  'Turn started': 'Starting a task',
  'User message': 'Reading your message',
  'Input requested': 'Waiting for your answer',
  'Agent update': 'Shared a progress update',
  'Agent update received': 'Received an update',
  'Agent requested': 'Requesting an agent',
  'Follow-up requested': 'Sending a follow-up',
  'Agent spawned': 'Started an agent',
  'Message to agent': 'Sending an update',
  'Model scene': 'Modeling in Sculta',
  'Update scene': 'Updating the Blender scene',
  'Render scene': 'Rendering a scene',
  'View image': 'Inspecting an image',
  'Generate image': 'Generating an image',
  'Search web': 'Searching the web',
  'Fetch page': 'Opening a page',
  'Browse web': 'Browsing the web',
  'Tool returned': 'Tool response received',
  'Call tool': 'Using a tool',
  'Ran command': 'Command finished',
  'Turn stopped': 'Task stopped',
  'Turn complete': 'Task complete',
  'Agent finished': 'Agent finished',
  'Edited file': 'File edited',
  'Viewed image': 'Image inspected',
}
const outcomes = {
  'Run JavaScript': 'JavaScript returned',
  'Read file': 'File read returned',
  'Edit file': 'Edit returned',
  'Write file': 'Write returned',
  'Run command': 'Command returned',
  'Check command': 'Output received',
  'View image': 'Image returned',
  'Generate image': 'Image request returned',
  'Send message': 'Message returned',
  'Search files': 'File search returned',
  'Browse web': 'Browser response',
  'Use browser': 'Browser response',
  'Search web': 'Web search returned',
  'Call tool': 'Tool response received',
  'Run tools': 'Tool response received',
  'Wait started': 'Wait ended',
  'Agent requested': 'Agent request returned',
  'Follow-up requested': 'Follow-up returned',
  'Message to agent': 'Message request returned',
}
const failures = {
  'Run command': 'Command failed',
  'Read file': 'Read failed',
  'Write file': 'Write failed',
  'Edit file': 'Edit failed',
  'Generate image': 'Image generation failed',
}
const files = {
  'Read file': 'Reading',
  'Edit file': 'Editing',
  'Write file': 'Writing',
  'Viewed image': 'Inspected',
  'View image': 'Inspecting',
  'Edited file': 'Edited',
}
const hidden =
  /^(?:Codex(?: exec)?|Claude|Shell|Tool|Read|Write|Edit|File|Image|read_file|write_file|apply_patch|view_image|Image generation|request_user_input_async|web_search|webfetch|Web|Bash|exec_command|wait|wait_agent|spawn_agent|send_message|followup_task|sleep|js)$/i
export function changeLabel(change) {
  if (!change) return ''
  if (change.lines != null) return change.lines + (change.lines === 1 ? ' line' : ' lines')
  return '+' + change.plus + '  −' + change.minus
}
export function focusOf(s, ts, offline = false) {
  const e = s?.latest
  if (!e || offline)
    return {
      heading: offline ? 'Disconnected' : 'Standby',
      title: offline ? 'Local feed offline' : 'Waiting for activity',
      sub: '',
      brief: '',
      mode: 'sleep',
    }
  const mode = motionFor(e),
    a = e.action
  const file = e.detail && !hidden.test(e.detail) ? e.detail : ''
  const target = e.peerId ? (e.incoming ? 'From ' : 'To ') + toLabel(e.peerId) : file
  const old = ts - e.t > 18000 || s.status === 'quiet'
  const elapsed = e.ms != null ? (e.ms < 1000 ? e.ms + ' ms' : (e.ms / 1000).toFixed(1) + ' s') : ''
  const result = !!(e.kind === 'result' || e.kind === 'error' || e.kind === 'end')
  let title = phrases[a] || a,
    sub = target
  if (a === 'Tool returned' && e.origin) title = outcomes[e.origin] || actionLabel(e)
  if (a === 'Tool failed' && e.origin) title = failures[e.origin] || actionLabel(e)
  if (files[a] && file && file.length <= 22) {
    title = files[a] + ' ' + file
    sub = ''
  }
  if (a === 'Run command' && file) {
    title = 'Running ' + file
    sub = ''
  }
  if (a === 'Call tool' && file) {
    title = 'Using ' + file.replaceAll('_', ' ')
    sub = ''
  }
  if (a === 'Ran command' && file) {
    title = file + (e.code === 0 && /test|pytest|check|lint/i.test(file) ? ' passed' : ' finished')
    sub = ''
  }
  if (a === 'Command failed' && file) {
    title = file + ' failed'
    sub = ''
  }
  if (a === 'Tool returned' && ['Read file', 'Edit file', 'Write file'].includes(e.origin) && file) {
    title = { 'Read file': 'Read', 'Edit file': 'Edit', 'Write file': 'Write' }[e.origin] + ' returned'
  }
  if (a === 'Turn complete' && e.detail?.endsWith(' s')) sub = 'Completed in ' + e.detail
  if (old && !result && e.kind !== 'message' && a !== 'Agent spawned') {
    const short = !!files[a] && file && file.length <= 21
    title = short ? actionLabel(e) + ' · ' + file : actionLabel(e)
    sub = short ? '' : target
  }
  const heading =
    e.kind === 'error'
      ? 'Issue reported'
      : s.status === 'quiet'
        ? 'Last event'
        : e.kind === 'end'
          ? 'Finished'
          : e.kind === 'result'
            ? 'Result'
            : old
              ? 'Last event'
              : e.kind === 'message' && a === 'Agent update'
                ? 'Update'
                : 'Current focus'
  const meta = [changeLabel(e.change), e.code != null ? 'Exit ' + e.code : null, elapsed]
    .filter(Boolean)
    .join(' · ')
  const brief = clip(
    title + ((old || result) && sub && !sub.startsWith('Completed') ? ' · ' + sub : ''),
    31
  )
  return {
    heading,
    title,
    brief,
    sub: [sub, meta].filter(Boolean).join(' · ') || projectName(s),
    mode,
    meta,
    at: clock(e.t),
    when: age(ts - e.t),
  }
}

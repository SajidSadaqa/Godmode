// On demand only. The map, cache, and replay index never contain message bodies.
// Do not accept a filename, URL, file offset or command from the client.
import { open, lstat } from 'node:fs/promises'
const M = 1024 * 1024
const MAX_TEXT = 2200
const omit =
  /^\s*(?:# AGENTS\.md instructions|<environment_context>|<INSTRUCTIONS>|<turn_aborted>|<permissions instructions>|<system-reminder>|<local-command-|<command-name>|<task-notification>|<ide_opened_file>|<collaboration_mode>|<subagent_notification>)/i
function scrub(str) {
  if (typeof str !== 'string' || omit.test(str)) return ''
  return str
    .replace(
      /<(?:system-reminder|ide_opened_file|environment_context|ide_selection)>[\s\S]*?<\/(?:system-reminder|ide_opened_file|environment_context|ide_selection)>/gi,
      ''
    )
    .replace(/-----BEGIN [^-]{0,80}PRIVATE KEY-----[\s\S]*/g, '[private key hidden]')
    .replace(
      /(?:\b(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|AKIA)[\w-]{8,}|\bBearer\s+[a-z0-9.+_\/-]{6,}={0,2})/gi,
      '[key hidden]'
    )
    .replace(
      /(["']?(?:[\w.-]*_)?(?:api[-_]?key|password|secret|access[-_]?token|auth(?:orization)?|token|cookie)["']?\s*[:=]\s*)[^\n]*/gi,
      '$1[hidden]'
    )
    .replace(/[A-Za-z0-9+/=_-]{100,}/g, '[long value hidden]')
    .trim()
}
export function visible(row, source) {
  const t = Date.parse(row.timestamp)
  if (
    !Number.isFinite(t) ||
    t < source.headTime ||
    row.isMeta ||
    row.isCompactSummary ||
    row.isApiErrorMessage ||
    (row.isSidechain && row.type === 'user')
  )
    return
  const codex = source.provider === 'codex'
  const p = codex ? row.payload : row.message
  if (!p) return
  if (codex ? row.type !== 'response_item' || p.type !== 'message' : row.type !== p.role) return
  const role = p.role
  if (!['assistant', 'user'].includes(role) || (role === 'user' && source.parentId)) return
  if (role === 'assistant' && codex && p.phase && !['commentary', 'final_answer'].includes(p.phase))
    return
  const parts = Array.isArray(p.content) ? p.content : [{ type: 'text', text: p.content }]
  const clean = parts
    .filter((b) => b && ['input_text', 'output_text', 'text'].includes(b.type))
    .map((b) => scrub(b.text))
    .filter(Boolean)
    .join('\n')
  if (clean) return { role, t, text: clean.length > MAX_TEXT ? clean.slice(0, MAX_TEXT) + '…' : clean }
}
export async function readConversation(source) {
  const st = await lstat(source.file)
  if (!st.isFile() || st.isSymbolicLink() || st.ino !== source.ino) return null
  const fh = await open(source.file, 'r')
  try {
    const size = (await fh.stat()).size
    const tail = Math.max(0, size - 12 * M)
    const ranges =
      tail > 0
        ? [
            [0, Math.min(tail, 2 * M)],
            [tail, size],
          ]
        : [[0, size]]
    let messages = []
    for (const [start, end] of ranges) {
      const buf = Buffer.alloc(end - start)
      let n = 0
      while (n < buf.length) {
        const { bytesRead } = await fh.read(buf, n, buf.length - n, start + n)
        if (bytesRead === 0) break
        n += bytesRead
      }
      for (const line of buf.subarray(0, n).toString().split('\n')) {
        if (!line || line.length > 1.5 * M) continue
        try {
          const row = JSON.parse(line)
          const entry = visible(row, source)
          if (entry) messages.push(entry)
        } catch {}
      }
    }
    const first = messages.find((m) => m.role === 'user')
    const clipped = messages.length > 60 || tail > 0
    messages = messages.slice(-60)
    if (first && !messages.includes(first)) messages.unshift(first)
    return { messages, clipped, thread: source.thread || null }
  } finally {
    await fh.close()
  }
}

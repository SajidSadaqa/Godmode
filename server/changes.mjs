// Only numbers leave this module. No source lines or patch bodies are retained.
function lines(s) {
  if (typeof s !== 'string' || !s.length) return 0
  let count = s.endsWith('\n') ? 0 : 1
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) === 10) count++
  return count
}
function diff(s) {
  if (typeof s !== 'string' || s.length > 3 * 1024 * 1024) return
  let plus = 0,
    minus = 0,
    edit = false
  for (const raw of s.split('\n')) {
    if (raw.startsWith('@@') || raw.startsWith('*** Add File:') || raw.startsWith('*** Update File:')) {
      edit = true
      continue
    }
    if (raw.startsWith('diff --git ')) {
      edit = false
      continue
    }
    if (!edit && (raw.startsWith('+++ ') || raw.startsWith('--- '))) continue
    if (raw.startsWith('+')) plus++
    if (raw.startsWith('-')) minus++
  }
  if (plus || minus) return { plus, minus }
}
function total(list) {
  if (!list.length || list.some((x) => !x)) return
  return list.reduce((v, x) => ({ plus: v.plus + x.plus, minus: v.minus + x.minus }), {
    plus: 0,
    minus: 0,
  })
}
export function requested(action, input, patch) {
  if (action === 'Write file' && typeof input?.content === 'string')
    return { lines: lines(input.content) }
  if (action !== 'Edit file') return
  if (typeof patch === 'string') return diff(patch)
  const edits = Array.isArray(input?.edits) ? input.edits : [input]
  return total(
    edits.map((e) => {
      if (typeof e?.old_string === 'string' && typeof e?.new_string === 'string' && !e.replace_all)
        return { plus: lines(e.new_string), minus: lines(e.old_string) }
    })
  )
}
export function changed(changes) {
  const entries = Array.isArray(changes) ? changes : Object.values(changes || {})
  return total(
    entries.map((item) => {
      if (!item || typeof item !== 'object') return
      const change = typeof item.kind === 'object' && item.kind ? item.kind : item
      const op = String(change.type || item.kind || '').toLowerCase()
      if (typeof change.content === 'string' && ['add', 'delete'].includes(op))
        return {
          plus: op === 'add' ? lines(change.content) : 0,
          minus: op === 'delete' ? lines(change.content) : 0,
        }
      return diff(item.unified_diff || item.diff || change.unified_diff || change.diff)
    })
  )
}

// Identity comes only from the client's typed model and version fields.
// A history of changes is sufficient for accurate seeking in a day of events.
const buildVersion = /^\d{1,4}\.\d{1,4}\.\d{1,5}(?:-(?:alpha|beta|rc|dev)(?:\.\d{1,6}){0,4})?$/i
const knownModel =
  /^(?:gpt-\d{1,2}(?:\.\d{1,2})?o?|o\d{1,2}|codex|claude(?:-\d(?:\.\d)?)?|opus|sonnet|haiku|astra|sol)(?:-(?:[a-z]{1,12}|[0-9]{1,8}(?:\.\d{1,2})?)){0,6}$/i
const efforts = new Set(['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'])
const acceptable = (v, re) => (typeof v === 'string' && v.length <= 58 && re.test(v) ? v : undefined)
function safeId(model) {
  const m = acceptable(model, knownModel)
  return m && !/private|secret|token|password|credentials|\bkey\b|auth|api-?key|sk-/i.test(m)
    ? m
    : undefined
}
export function observe(s, r, t) {
  const codex = s.provider === 'codex'
  const p = r.payload
  const current = s.models.at(-1) || {}
  let { model, effort, client } = current
  let raw, setting
  if (codex) {
    if (!p || t < s.headTime) return
    if (r.type === 'session_meta') {
      client = acceptable(p.cli_version, buildVersion) || client
    } else if (r.type === 'event_msg' && ['task_started', 'turn_started'].includes(p.type)) {
      // A log can report the context immediately before OR after task_started.
      if (!p.turn_id || p.turn_id !== s.modelTurn) {
        model = undefined
        effort = undefined
      }
      s.modelTurn = p.turn_id
    } else if (r.type === 'turn_context') {
      const config = p.collaboration_mode?.settings
      raw = p.model ?? config?.model
      setting = p.effort ?? config?.reasoning_effort
      if (!p.turn_id || p.turn_id !== s.modelTurn) {
        model = undefined
        effort = undefined
      }
      s.modelTurn = p.turn_id
    } else if (r.type === 'token_usage_record') {
      raw = p.model
    } else return
  } else {
    if (!['user', 'assistant'].includes(r.type) || r.isMeta || r.isCompactSummary) return
    client = acceptable(r.version, buildVersion) || client
    if (
      r.type === 'user' &&
      (typeof r.message?.content === 'string' ||
        (Array.isArray(r.message?.content) && r.message.content.some((b) => b?.type === 'text')))
    ) {
      model = undefined
      effort = undefined
    }
    if (r.type === 'assistant' && !r.isApiErrorMessage && r.message?.model !== '<synthetic>')
      raw = r.message?.model
    setting = r.perTurnEffort ?? r.effort
  }
  if (raw !== undefined) model = safeId(raw)
  if (efforts.has(setting)) effort = setting
  if (model === current.model && client === current.client && effort === current.effort) return
  s.models.push({ t, model, effort, client })
  if (s.models.length > 2000) s.models = s.models.slice(-1000)
}
export function compactModels(records, start) {
  const sorted = records.sort((a, b) => a.t - b.t)
  return sorted.slice(
    Math.max(
      0,
      sorted.findLastIndex((r) => r.t <= start)
    )
  )
}

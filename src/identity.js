const caps = (s) => s.slice(0, 1).toUpperCase() + s.slice(1)
const gptNames = new Map([
  ['astra', 'Astra'],
  ['sol', 'Sol'],
  ['codex', 'Codex'],
  ['pro', 'Pro'],
  ['mini', 'Mini'],
  ['nano', 'Nano'],
  ['max', 'Max'],
])
export function modelName(id, compact = false) {
  if (!id) return compact ? 'Model unknown' : 'Model not reported'
  const gpt = /^gpt-(\d+(?:\.\d+)?o?)(?:-([a-z]+(?:-[a-z]+)*))?(?:-\d{4}-\d{2}-\d{2})?$/i.exec(id)
  if (gpt) {
    const label = 'GPT-' + gpt[1]
    if (!gpt[2]) return label
    const suffix = gpt[2]
      .split('-')
      .map((x) => gptNames.get(x) || caps(x))
      .join(' ')
    if (['Astra', 'Sol'].includes(suffix)) return suffix + ' · ' + label
    return label + ' ' + suffix
  }
  const cc =
    /^(?:claude-)?(?:(\d)(?:-(\d))?-)?(opus|haiku|sonnet)(?:-(\d)(?:-(\d))?)?(?:-\d{8}|-latest)?$/i.exec(
      id
    )
  if (cc) {
    const version = [cc[4] || cc[1], cc[5] || cc[2]].filter(Boolean).join('.')
    return [compact ? '' : 'Claude', caps(cc[3]), version].filter(Boolean).join(' ')
  }
  return id
}
export function modelAt(s, t = Infinity) {
  return s?.models?.findLast((m) => m.t <= t) || {}
}
export const engine = (s, compact = false) => modelName(s?.identity?.model, compact)
export const engineInfo = (s) =>
  [
    engine(s),
    s?.identity?.model,
    s?.identity?.effort && s.identity.effort + ' effort',
    s?.identity?.client && (s.provider === 'codex' ? 'Codex ' : 'Claude Code ') + s.identity.client,
  ]
    .filter(Boolean)
    .join(' · ')
export const clientBuild = (s) =>
  [
    s.provider === 'codex' ? 'Codex CLI' : 'Claude Code',
    s?.identity?.client || 'Version not reported',
  ].join(' ')

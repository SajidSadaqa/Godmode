import { useState, useEffect } from 'react'
import { performing } from './motions.js'
// Keep the bubble, display and action caption on the event the robot is actually
// performing, even when a whole call and return are received in a single poll.
export function useBeat(s) {
  const [, tick] = useState(0)
  const actor = s?.actor
  const q = actor?.frame(performance.now())
  const next = actor?.cued?.until ?? actor?.until
  useEffect(() => {
    if (!q?.moving || !next) return
    const id = setTimeout(() => tick((n) => n + 1), Math.max(12, next - performance.now() + 6))
    return () => clearTimeout(id)
  }, [actor, next, q?.moving, actor?.version])
  return { s: performing(s, q), q }
}

// A branch records membership only. A moving, directed signal additionally needs
// an event with both end points identified by the local source.
export function channels(rows, ids, ts) {
  const links = [],
    traffic = []
  for (const r of rows) {
    const i = ids.indexOf(r.id)
    const j = ids.indexOf(r.parentId)
    if (i >= 0 && j >= 0 && i !== j) links.push({ from: j, to: i, key: r.id })
    for (const e of r.events) {
      if (!e.peerId || e.peerId === r.id || e.t > ts) continue
      const [sender, recipient] = e.incoming ? [e.peerId, r.id] : [r.id, e.peerId]
      const from = ids.indexOf(sender),
        to = ids.indexOf(recipient)
      if (from === -1 && to === -1) continue
      traffic.push({
        from,
        to,
        event: e,
        sender,
        recipient,
        t: e.t,
        action: e.action,
        key: [sender, recipient, e.t, e.action].join('/'),
      })
    }
  }
  return { links, traffic: traffic.sort((a, b) => b.t - a.t) }
}

// The temporary trail follows the presenting arm. The permanent lines on the
// building describe relationships, independently of these timestamped actions.
export function handPath(from, to, g) {
  const aim = (i) => {
    const col = i % g.cols,
      row = Math.floor(i / g.cols),
      flip = col < Math.floor(g.cols / 2)
    const inside = g.height - g.beam - 4
    return {
      x: (col + (flip ? 0.422 : 0.578)) * g.width,
      y: row * g.height + 4 + inside * 0.527,
      rail: row * g.height + inside * 0.3,
      col,
      row,
    }
  }
  const a = aim(from),
    b = aim(to)
  const dir = Math.sign(b.x - a.x) || (a.col === 0 && g.cols > 1 ? 1 : -1)
  const reach = Math.min(113, g.width * 0.226)
  if (a.row === b.row) {
    const middle = (a.x + b.x) * 0.5,
      sky = a.rail
    return (
      'M' +
      a.x +
      ' ' +
      a.y +
      ' C' +
      a.x +
      ' ' +
      sky +
      ' ' +
      (a.x + dir * reach) +
      ' ' +
      sky +
      ' ' +
      middle +
      ' ' +
      sky +
      ' S' +
      b.x +
      ' ' +
      sky +
      ' ' +
      b.x +
      ' ' +
      b.y
    )
  }
  const via = (a.col + (dir > 0 ? 1 : 0)) * g.width - dir * 8
  const lift = Math.sign(b.y - a.y),
    bend = Math.min(g.height * 0.15, 42)
  const start = lift > 0 ? a.y : a.rail,
    end = lift > 0 ? b.rail : b.y
  return (
    'M' +
    a.x +
    ' ' +
    a.y +
    ' C' +
    (a.x + dir * reach * 0.55) +
    ' ' +
    (a.y - bend * 1.67) +
    ' ' +
    (via - dir * bend) +
    ' ' +
    start +
    ' ' +
    via +
    ' ' +
    (start + lift * bend) +
    ' L' +
    via +
    ' ' +
    (end - lift * bend) +
    ' C' +
    via +
    ' ' +
    (end + lift * bend * 0.56) +
    ' ' +
    (b.x - dir * reach) +
    ' ' +
    (b.y - bend * 2) +
    ' ' +
    b.x +
    ' ' +
    b.y
  )
}

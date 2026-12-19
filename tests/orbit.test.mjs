import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ephemeris } from '../src/space/orbital.js'
import { profile, stellarData } from '../src/space/galactic.js'

const points = [
  [0.279, 0.415],
  [0.746, 0.589],
  [0.38, 0.69],
  [0.657, 0.273],
  [0.125, 0.645],
]
const phone = [
  [0.285, 0.311],
  [0.765, 0.39],
  [0.226, 0.618],
  [0.69, 0.711],
]
const cam = { pitch: -0.242, x: 0.035, y: -0.25, angle: 1.85 }
const error = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, [a, b].join(' vs '))
const view = (w, h) => ({
  w,
  h,
  portrait: w / h < 0.91,
  level: 2,
  arr: (w / h < 1.18 ? phone : points).map((point, i) => ({ point, picked: i === 0 })),
})

test('Each planet faces the star and preserves its lit hemisphere when opened', () => {
  for (const [w, h] of [
    [390, 844],
    [1024, 1024],
    [1366, 768],
    [3440, 1440],
  ]) {
    const s = view(w, h)
    for (const t of [0, 2.3, 14.43, 276.01]) {
      const { sun, bodies } = ephemeris(s, t, cam, 0)
      for (const [i, b] of bodies.entries()) {
        const n = Math.hypot(sun.x - b.x, b.y - sun.y, b.z)
        error(Math.hypot(...b.light), 1)
        error(b.light[0], (sun.x - b.x) / n)
        error(b.light[1], (b.y - sun.y) / n)
        error(b.light[2], -b.z / n)
        const open = ephemeris({ ...s, level: 3, originPoint: b.point, material: i }, t, cam, 0)
          .bodies[0]
        assert.equal(open.name, b.name)
        for (let k = 0; k < 3; k++) error(open.light[k], b.light[k])
        error(open.lon, b.lon)
        error(open.tip, b.tip)
        error(open.roll, b.roll)
      }
    }
  }
})
test('Solar approach moves the project orbits outside the central disc', () => {
  for (const s of [view(1440, 800), view(390, 844)]) {
    const a = ephemeris(s, 13, cam, 0)
    const b = ephemeris(s, 13, cam, 1)
    assert.ok(b.sun.r > 2 * a.sun.r)
    for (const item of b.bodies)
      assert.ok(Math.hypot(item.x - b.sun.x, item.y - b.sun.y) > b.sun.r * 1.4 + item.r)
  }
})
test('Opposite galactic orbits travel continuously with differential velocities', () => {
  const s = view(1440, 800)
  for (const warm of [true, false]) {
    const a = stellarData(warm, 2000)
    assert.deepEqual(a, stellarData(warm, 2000))
    let fast = 0,
      slow = 0,
      nFast = 0,
      nSlow = 0
    for (let i = 0; i < a.length; i += 8) {
      assert.ok((warm ? -1 : 1) * a[i + 3] > 0)
      if (a[i] < 0.2) {
        fast += Math.abs(a[i + 3])
        nFast++
      }
      if (a[i] > 0.7) {
        slow += Math.abs(a[i + 3])
        nSlow++
      }
    }
    assert.ok(fast / nFast > (slow / nSlow) * 1.8)
    const start = profile(s, 0, cam, warm),
      end = profile(s, 6, cam, warm)
    assert.ok((warm ? -1 : 1) * (end.orbit - start.orbit) > 0.42)
    assert.notEqual(end.inc, start.inc)
    assert.ok(Math.abs(end.orbit - profile(s, 6 + 1 / 60, cam, warm).orbit) < 0.003)
  }
})

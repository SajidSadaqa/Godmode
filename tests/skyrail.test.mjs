import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  track,
  passage,
  panorama,
  vertical,
  downtown,
  spacing,
  cityFraming,
} from '../src/space/skyrail.js'

for (const [name, spec] of Object.entries({ panorama, vertical, downtown })) {
  test(name + ' runs from the far side of the city to the opposite edge without reversing', () => {
    const path = track(spec)
    assert.ok(path.at(0)[0] > spec.width)
    assert.ok(path.at(path.total)[0] < 0)
    let last = -1,
      prior = -1,
      arrivals = 0,
      departures = 0,
      seen = -1,
      colors = new Set(),
      span = 0
    for (let i = 0; i < 5000; i++) {
      const q = passage(spec, i / 30 - spec.first)
      const { k, d, coaches, service } = q
      if (k !== prior) {
        if (prior !== -1) assert.equal(seen, 0, 'A train reset while visible')
        last = -1
        prior = k
        arrivals++
        colors.add(service.light)
      }
      assert.ok(d >= last)
      if (last > 0) assert.ok(d - last < 10, 'No jumps in metres between frames')
      const all = coaches.slice().sort((a, b) => a.j - b.j)
      if (all.length) {
        assert.ok(all.every((v) => Number.isFinite(v.x + v.y + v.s) && v.s > 0))
        for (let j = 1; j < all.length; j++)
          assert.ok(Math.abs(all[j - 1].pos - all[j].pos - spacing) < 0.01)
      }
      if (coaches.length && coaches.some((v) => v.x > 0 && v.x < spec.width)) span++
      if (seen > 0 && coaches.length === 0) departures++
      seen = coaches.length
      last = d
    }
    assert.ok(arrivals >= 4 && departures >= 4)
    assert.ok(colors.size >= 3)
    assert.ok(span > 3500)
  })
}

test('Rotation or a change of camera keeps the same train and same schedule', () => {
  const specs = [vertical, downtown, cityFraming(0.46)]
  for (let i = 0; i < 280; i++) {
    const ref = passage(panorama, i * 0.67)
    const progress = (spec, q) => q.d / (track(spec).total + spacing * q.service.cars)
    for (const spec of specs) {
      const q = passage(spec, i * 0.67)
      assert.equal(q.service, ref.service)
      assert.ok(Math.abs(progress(spec, q) - progress(panorama, ref)) < 0.00001)
    }
  }
})

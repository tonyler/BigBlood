import test from 'node:test'
import assert from 'node:assert/strict'
import { GROWS, LEAVES, puffs } from '../src/graphics/models.js'
import { CROWNED, TURNS, WANES } from '../src/graphics/valley.js'
import { QUALITY } from '../src/graphics/quality.js'

// Trees must not flicker while one walks towards them: when a crown takes on its next, plainer shape,
// both look the same at that moment. See LEAVES.
const read = g => {
  const p = g.attributes.position, s = g.attributes.seat, core = [], cards = []
  for (let k = 0; k < p.count; k++) if (s.getW(k) === 0) core.push([[p.getX(k), p.getY(k), p.getZ(k)], [s.getX(k), s.getY(k), s.getZ(k)]])
  else if ((k - core.length) % 4 === 0) cards.push({ seat: [s.getX(k), s.getY(k), s.getZ(k)], size: s.getW(k), turn: p.getZ(k) % 1, goes: p.getZ(k) >= 1 })
  return { core, cards }
}
const all = puffs().map(read)

test('the leaves of a plainer crown are among those of the finer one, in the same places and as big', () => {
  all.forEach(({ cards }, k) => {
    assert.equal(cards.length, LEAVES[k][0])
    const next = all[k + 1]?.cards, stay = cards.filter(c => !c.goes)
    if (!next) { assert.equal(stay.length, cards.length); return }
    assert.equal(stay.length, next.length)
    stay.forEach((c, j) => {
      assert.ok(Math.hypot(...c.seat.map((v, i) => v - next[j].seat[i])) < 1e-6); assert.ok(Math.abs(c.turn - next[j].turn) < 1e-6)
      assert.ok(Math.abs(c.size + GROWS - next[j].size) < 1e-6, 'it has grown to the size it has there')
    })
  })
})

test('the core has become the plainer one by then', () => {
  all.forEach(({ core }, k) => {
    if (!all[k + 1]) return
    for (const [, [x, y, z]] of core) { const r = Math.hypot(x, y, z); assert.ok(r > 0.45 && r < 1.0001, 'it lies on a flat side of it') }
    // Every corner of the plainer one is where it was: its sides are not further out than its corners.
    for (const [p, q] of core) assert.ok(Math.hypot(...p) >= Math.hypot(...q) - 1e-5)
  })
})

test('few leaves are spread all around, too: no bald side', () => {
  for (const [k, most] of [[0, 25], [1, 38], [2, 55], [3, 58]]) {
    let gap = 0
    for (let t = 0; t < 1500; t++) {
      const y = 1 - 2 * (t + 0.5) / 1500, r = Math.sqrt(1 - y * y), a = t * 2.39996, way = [r * Math.sin(a), y, r * Math.cos(a)]
      gap = Math.max(gap, Math.acos(Math.max(...all[k].cards.map(({ seat }) => seat[0] * way[0] + seat[1] * way[1] + seat[2] * way[2]))) * 180 / Math.PI)
    }
    assert.ok(gap < most, `${all[k].cards.length} leaves leave ${gap.toFixed(0)} degrees free`)
  }
})

test('it all happens slowly, and the change of outline far off, on every kind of device', () => {
  assert.equal(TURNS.length, LEAVES.length - 1)
  TURNS.forEach(([from, to], k) => { assert.ok(to - from >= 10); assert.ok(!k || from > TURNS[k - 1][1], 'one after the other') })
  for (const [name, { plants }] of Object.entries(QUALITY)) {
    const end = CROWNED(plants), start = end * (1 - WANES)
    assert.ok(start >= 36 && end - start >= 28, `${name}: from ${start.toFixed(0)} to ${end.toFixed(0)} m`)
    assert.ok(end < plants, 'before it is only a card')
  }
})

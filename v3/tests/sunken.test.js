import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { PAINTS } from '../src/world/kit.js'
import { SUNKEN } from '../src/world/sunken.js'
import { BELLS, DOMES, VENTS, level, vented } from '../src/world/air.js'
import { SUNK } from '../src/world/lands.js'
import { ground, pool, shore } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { Rides } from '../src/game/rides.js'
import { fights } from './sheets.js'

const town = village(), walls = new Float32Array(0)
walls.blocks = new Blocks(town.solids)
const [BIG, SMALL] = SUNK, TX = BIG[0] - 44, TZ = BIG[1] + 22
const put = (x, z, foot = -0.6) => { const w = new Walker(walls); w.helps = true; w.x = x; w.z = z; w.foot = foot; w.least = 1; return w }
const tick = (w, forward) => { w.update(1 / 60, 0, forward); w.least = Math.min(w.least, w.air) }
// Swims or walks from place to place, x, height of the feet and z, as a player would: looks there and goes.
function go(w, places, seconds = 30) {
  for (const [x, y, z] of places) {
    let n = 0
    for (; n < seconds * 60; n++) {
      const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), dy = y - w.foot, close = d < 0.4
      if (close && (Math.abs(dy) < 0.5 || w.grounded)) break
      assert.ok(!w.gasp, `out of breath at ${w.x.toFixed(1)} ${w.foot.toFixed(1)} ${w.z.toFixed(1)}`)
      w.yaw = Math.atan2(dx, -dz); w.pitch = w.swimming ? Math.atan2(dy, d) : 0
      w.up = w.swimming && close && dy > 0; w.crouch = w.swimming && close && dy < 0
      tick(w, close ? 0 : 1)
    }
    w.up = w.crouch = false; w.pitch = 0
    if (n >= seconds * 60) return `stuck at ${w.x.toFixed(1)} ${w.foot.toFixed(1)} ${w.z.toFixed(1)} on the way to ${x} ${y} ${z}`
  }
  return ''
}
const rest = (w, seconds) => { for (let n = 0; n < seconds * 60; n++) tick(w, 0) }

test('both cities stand on flat ground, deep under water', () => {
  for (const [a, b, r, high] of SUNK) for (let i = 0; i < 200; i++) {
    const t = i * 2.4, d = r * Math.sqrt(i / 200)
    assert.ok(Math.abs(ground(a + d * Math.sin(t), b + d * Math.cos(t)) - high) < 0.06, `${a} ${i}`)
  }
  assert.equal(pool(BIG[0], BIG[1]), 0)
})

test('from the waves into the tower, on to the temple in the bubble, and up again', () => {
  const [ax, , az] = [BIG[0] - 44, 0, BIG[1] + 22], w = put(ax, az - 12)
  rest(w, 1); assert.ok(w.swimming && w.air === 1)
  // Down and in by the window, up to the boards where the air is.
  assert.equal(go(w, [[ax + 6.5, -10.6, az], [ax, -10.4, az], [ax + 1.5, -8.2, az + 1.8], [ax - 2.75, -7.9, az + 2.6], [ax - 2.75, -7.3, az - 1.2]]), '')
  assert.ok(w.grounded && !w.swimming, `it stands on dry boards: ${w.foot}`); assert.ok(w.least > 0.35, `with breath to spare: ${w.least}`)
  rest(w, 3); assert.equal(w.air, 1); w.least = 1
  // Out again and along the avenue to the great bubble.
  assert.equal(go(w, [[ax - 2.75, -8.2, az + 2.6], [ax, -10.4, az + 1], [ax + 6.5, -10.6, az], [VENTS[0][0], -11, VENTS[0][1]], [VENTS[1][0], -11, VENTS[1][1]], [BIG[0] - 3, -14, BIG[1] + 0.5]]), '')
  assert.ok(w.least > 0.3, `${w.least}`)
  assert.equal(go(w, [[BIG[0] + 2, -15, BIG[1]], [BIG[0] + 12.5, -13.5, BIG[1]]]), '')
  assert.ok(w.grounded && !w.swimming && w.air === 1, 'it walks up the steps of the temple'); assert.ok(Math.abs(w.foot + 13.5) < 0.1, `${w.foot}`)
  w.least = 1
  assert.equal(go(w, [[BIG[0] + 2, -15, BIG[1]], [BIG[0] - 4, -14, BIG[1] + 0.5], [BIG[0] - 4, -1, BIG[1] + 0.5]]), '')
  rest(w, 4); assert.ok(w.foot > -0.8); assert.ok(w.least > 0.3 && w.air === 1, `${w.least}`)
})

test('from the waves into the house of the harbour master, on to the market, and up again', () => {
  const [a, b] = [SMALL[0] - 17, SMALL[1] - 13], w = put(a + 14, b + 1.7)
  assert.equal(go(w, [[a + 6, -10, b + 1.7], [a + 2, -10, b + 1.7], [a + 1.5, -8, b + 3.2], [a - 2.9, -7.9, b + 3.2], [a - 2.9, -7.3, b - 1]]), '')
  assert.ok(w.grounded && !w.swimming, `${w.foot}`); assert.ok(w.least > 0.3, `${w.least}`)
  rest(w, 3); w.least = 1
  assert.equal(go(w, [[a - 2.9, -8, b + 3.2], [a + 2, -10, b + 1.7], [a + 6, -10, b + 1.7], [SMALL[0] + 2, -10, SMALL[1] + 2], [SMALL[0] + 6, -11, SMALL[1] + 5]]), '')
  assert.ok(w.grounded && !w.swimming && w.least > 0.3, `${w.least}`)
  rest(w, 2)
  assert.equal(go(w, [[SMALL[0] + 8, -11, SMALL[1] + 18], [SMALL[0] + 8, -1, SMALL[1] + 19]]), ''); assert.ok(w.least > 0.3)
})

test('bubbles give breath back, a room under the sea never runs out', () => {
  for (const [x, z] of VENTS) {
    const w = put(x, z, ground(x, z) + 2); w.air = 0.4; w.crouch = true
    rest(w, 2.5)
    assert.ok(w.swimming && w.air === 1, `${x} ${z}: ${w.air}`); assert.ok(vented(w.x, w.z))
    const up = put(x, z, ground(x, z) + 1); up.up = true; rest(up, 10); assert.ok(up.foot > -0.9, `nothing stands over it: ${up.foot}`)
  }
  // Nowhere in the cities is the next breath, straight up included, far away.
  const w = put(...DOMES[0].filter((_, i) => i !== 1), -13)
  rest(w, 60); assert.equal(w.air, 1)
})

test('who drops in through the top of the great bubble comes down softly', () => {
  const [x, y, z, r] = DOMES[0], w = put(x + 9, z, -2)
  w.crouch = true; let fast = 0
  for (let n = 0; n < 60 * 14; n++) { tick(w, 0); if (n > 300) w.crouch = false; fast = Math.min(fast, w.rise) }
  assert.ok(!w.swimming && w.grounded && w.foot < -11, `${w.foot}`); assert.ok(fast > -4, `${fast}`); assert.ok(!w.tumble)
})

test('nobody gets caught: from anywhere in the cities one comes up again', () => {
  for (const [a, b, r, high] of SUNK) for (let i = 0; i < 160; i++) {
    const t = i * 2.4, d = r * Math.sqrt((i + 0.5) / 160), w = put(a + d * Math.sin(t), b + d * Math.cos(t), high + 0.2)
    if (level(w.x, w.z, w.foot + 0.5) < -50) continue
    // It swims up; if something is overhead it tries every side.
    for (let n = 0; n < 60 * 60 && w.foot < -0.9; n++) { w.up = true; w.yaw = i + Math.floor(n / 240) * 2.2; w.pitch = 0; tick(w, 1); if (level(w.x, w.z, w.foot + 0.5) < -5) break }
    assert.ok(w.foot > -0.95 || level(w.x, w.z, w.foot + 0.5) < -5, `${w.x.toFixed(1)} ${w.foot.toFixed(1)} ${w.z.toFixed(1)} from ${i}`)
  }
})

test('the tower stops a boat, everything else lies deep enough', () => {
  const reach = town.solids.filter(s => { const x = (s[0] + s[2]) / 2, z = (s[1] + s[3]) / 2; return SUNK.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 10) && s[5] > -2.2 })
  for (const s of reach) assert.ok(Math.hypot((s[0] + s[2]) / 2 - TX, (s[1] + s[3]) / 2 - TZ) < 11 || s[2] - s[0] < 0.7, `nothing hides below the waves: ${s.slice(0, 6).map(v => v.toFixed(1))}`)
  for (const kind of ['jet', 'boat']) {
    const w = new Walker(walls), rides = new Rides(walls), r = rides.list.find(r => r.kind === kind)
    let least = 99, crash = 0
    const go = (seconds, ask = {}) => { for (let n = 0; n < seconds * 60; n++) { rides.update(1 / 60, w, ask); least = Math.min(least, Math.hypot(r.x - TX, r.z - TZ)); crash += r.events.splice(0).filter(e => e[0] === 'crash').length } }
    assert.ok(rides.board(w, r, 0)); go(3)
    r.home = [BIG[0], TZ, -Math.PI / 2]; r.reset(); w.yaw = -Math.PI / 2; w.pitch = 0
    go(8, { gas: 1 })
    assert.ok(crash && least > 4, `${kind} bumps into the tower: ${least}`)
    crash = 0; r.home = [BIG[0] + 40, BIG[1], -Math.PI / 2]; r.reset(); go(8, { gas: 1 })
    assert.ok(r.x < BIG[0] - 20 && !crash, `${kind} passes over the temple: ${r.x}`)
  }
})

test('air is where the drawings are, and what one finds down there is reachable', () => {
  assert.equal(level(BELLS[0][0] + 1, BELLS[0][1] + 1, -6), BELLS[0][4]); assert.equal(level(BELLS[0][0] + 1, BELLS[0][1] + 1, -2), 0)
  assert.equal(level(DOMES[0][0], DOMES[0][2], -12), -99); assert.equal(level(DOMES[0][0], DOMES[0][2], 0.5), 0)
  assert.ok(shore(BIG[0], BIG[1]) < 1)
  assert.equal(new Set(SUNKEN.map(p => p.name)).size, SUNKEN.length)
})

test('no two sheets fight for the same place', () => {
  for (const p of SUNKEN) {
    // Fish never lie still.
    const found = fights(k => p.build(k, k, k)).filter(f => !f[2].endsWith('/' + PAINTS.indexOf('fish')))
    assert.deepEqual(found.slice(0, 4), [], `${p.name}: ${found.length}`)
  }
})

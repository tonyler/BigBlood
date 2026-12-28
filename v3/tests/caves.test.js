import test from 'node:test'
import assert from 'node:assert/strict'
import { Kit } from '../src/world/kit.js'
import { ruins, vault } from '../src/world/ruins.js'
import { CAVES, PLANS } from '../src/world/caves.js'
import { Rock } from '../src/world/rock.js'
import { ground } from '../src/world/terrain.js'
import { Blocks, topAt } from '../src/world/blocks.js'
import { Spots } from '../src/game/spots.js'
import { Walker } from '../src/game/walker.js'

const shared = { solids: [], seats: [], folk: [], wares: [], vines: [], signs: [], uses: [], songs: [], smokes: [] }
ruins(() => new Kit(shared))
const spots = new Spots(shared), walls = new Float32Array(0), plans = Object.values(PLANS), rocks = plans.map(p => new Rock(p))
walls.blocks = new Blocks(shared.solids)
// Everything here is told in the hill's own square.
const [WOODS, SHRINE, ICE] = CAVES.map(c => c.site)
const put = ([a, b, , high], x, z, foot) => { const w = new Walker(walls); w.helps = true; w.site = [a, b, high]; w.x = a + x; w.z = b + z; w.foot = foot === undefined ? ground(w.x, w.z) : high + foot; return w }
const at = w => [w.x - w.site[0], w.z - w.site[1], w.foot - w.site[2]].map(v => +v.toFixed(1)), high = w => at(w)[2]
const wait = (w, seconds) => { for (let n = 0; n < seconds * 60; n++) w.update(1 / 60, 0, 0) }
function go(w, way, seconds = 14) {
  for (const [x, z] of way) {
    let n = 0
    for (; n < seconds * 60; n++) {
      const dx = x + w.site[0] - w.x, dz = z + w.site[1] - w.z
      if (Math.hypot(dx, dz) < 0.45 && w.grounded) break
      w.yaw = Math.atan2(dx, -dz); w.update(1 / 60, 0, 1)
    }
    if (n >= seconds * 60) return `stuck at ${at(w)} on the way to ${x} ${z}`
  }
  return ''
}

test('the mushroom cave: in at the north, all the way round and out', () => {
  const w = put(WOODS, 1, -40)
  assert.equal(go(w, [[1, -30], [0.5, -20], [0, -10]]), ''); assert.ok(vault(w.x, w.z, w.foot), 'it is dark in there')
  assert.equal(go(w, [[-4, -7], [-8.5, -0.5], [-10, 1], [-8.8, 6.6], [-1, 10.6], [3, 10], [7, 7.6], [11, 1.4], [12, -2], [9, -4], [4, -7.5], [0, -10], [0.5, -20], [1, -40]]), '')
})
test('through the pond, and up the springy caps to the way out in the south', () => {
  const w = put(WOODS, -12, 0, 1.2)
  assert.equal(go(w, [[-14, 5], [-12, 8], [-8.5, 7.5], [-1, 11.5], [1.4, 12.6]]), '')
  // Onto the small one, from it to the large one, and from there on: only the way it looks is steered.
  let out = false
  for (let n = 0; n < 60 * 40 && !out; n++) {
    const [x, z, y] = at(w), t = y > 4.2 ? [6, 18.5] : y > 2.2 ? [3.9, 15.2] : [1.7, 14.7], d = [t[0] - x, t[1] - z]
    w.yaw = Math.atan2(d[0], -d[1]); w.update(1 / 60, 0, Math.hypot(...d) > 0.3 ? 1 : 0); out = z > 18 && y > 4
  }
  assert.ok(out, `it came to ${at(w)}`)
  assert.equal(go(w, [[8.5, 25], [12, 33], [14, 37]]), ''); assert.ok(Math.abs(w.foot - ground(w.x, w.z)) < 0.2)
  // And in again that way: one only has to let oneself drop.
  assert.equal(go(w, [[12, 33], [8.5, 25], [5.8, 18.5], [4, 12]]), ''); assert.ok(high(w) < 1.6)
})
test('the paths lead up to the tops', () => {
  for (const [i, site, top] of [[0, WOODS, 13], [1, SHRINE, 11.5], [2, ICE, 14.5]]) {
    const { path } = plans[i], w = put(site, path[0][0] * 1.15, path[0][1] * 1.15)
    assert.equal(go(w, path), ''); assert.ok(high(w) > top, `${high(w)}`)
    assert.equal(go(w, [...path].reverse()), '')
  }
})
test('the shrine: past the crystals to the old dog, and round through the roots', () => {
  const w = put(SHRINE, 42, 1)
  assert.equal(go(w, [[30, 1], [20, 0.5], [12, -1], [7.5, -8], [3, -13], [0, -10.8], [-4.6, -4.4], [-9, 1]]), ''); assert.ok(vault(w.x, w.z, w.foot))
  assert.equal(go(w, [[-4, 3], [-1.6, 7.4], [3, 11], [5, 12.5], [7.6, 9], [10, 3], [20, 0.5], [42, 1]]), '')
})
test('the rope goes up through the hole in the roof', () => {
  const [a, b, , h] = SHRINE, v = spots.vines.find(v => Math.hypot(v.at[0] - a, v.at[1] - b) < 30), w = put(SHRINE, -5.6, -1.5, 0.9)
  w.yaw = Math.atan2(v.at[0] - w.x, w.z - v.at[1])
  const spot = spots.look(w); assert.equal(spot?.word, 'Climb'); spots.grab(w, spot.vine)
  for (let n = 0; n < 60 * 20 && w.climb; n++) w.update(1 / 60, 0, 1)
  wait(w, 0.5); assert.ok(high(w) > 11.5, `${at(w)}`)
  assert.equal(go(w, [...plans[1].path].reverse()), ''); assert.ok(h > 0)
})
test('the ice: up to the hermit, and down his slide', () => {
  const w = put(ICE, 40, 15)
  assert.equal(go(w, [[32, 12], [22, 8], [9, 3], [2, -2], [-6, -8], [-10.4, -6.4], [-12.4, 1], [-11.2, 4.4]]), ''); assert.ok(high(w) > 4.8, `${at(w)}`)
  let fast = 0
  assert.equal(go(w, [[-11.6, 8.5]]), '')
  for (let n = 0; n < 60 * 3; n++) { w.yaw = Math.PI; w.update(1 / 60, 0, n < 30 ? 1 : 0); fast = Math.max(fast, Math.hypot(...w.go) * 60) }
  assert.ok(w.sliding, 'it lies on its belly')
  for (let n = 0; n < 60 * 12; n++) { w.update(1 / 60, 0, 0); fast = Math.max(fast, Math.hypot(...w.go) * 60) }
  const [, z] = at(w)
  assert.ok(z > 26 && Math.abs(w.foot - ground(w.x, w.z)) < 0.5 && !w.sliding, `it came to ${at(w)}`); assert.ok(fast > 4, `${fast}`)
  assert.equal(go(w, [[8, 40]]), '')
})
test('over blocks of ice onto the shelf', () => {
  const w = put(ICE, 5.6, 1.4, 0.8)
  let n = 0
  for (const [x, z, y] of [[8, 0.2, 1.4], [9.4, -1.9, 2.2], [11.4, -0.6, 3.1], [12.8, -4, 3.4]]) {
    for (n = 0; n < 60 * 12; n++) { const [p, q, h] = at(w), d = [x - p, z - q], far = Math.hypot(...d); if (far < 0.4 && w.grounded && h > y - 0.1) break; w.yaw = Math.atan2(d[0], -d[1]); if (w.grounded && far < 1.9 && h < y - 0.2) w.jump = true; w.update(1 / 60, 0, far > 0.2 ? 1 : 0) }
    assert.ok(n < 60 * 12, `at ${at(w)}, not at ${[x, z, y]}`)
  }
})
test('nobody gets stuck: from every place in the caves one can walk off in some direction', () => {
  CAVES.forEach(({ site }, i) => {
    const rock = rocks[i]; let tried = 0
    for (let x = -36; x <= 36; x += 1.7) for (let z = -36; z <= 36; z += 1.7) {
      const c = rock.ceiling(x, z, 0.75), f = rock.floor(x, z)
      if (c === null || f < 0 || c < f + 1.3) continue
      const w = put(site, x, z, f + 0.05); wait(w, 0.4)
      const from = [w.x, w.z]; let far = 0
      for (let k = 0; k < 8 && far < 1.2; k++) { w.yaw = k * Math.PI / 4 * 3; for (let n = 0; n < 120 && far < 1.2; n++) { w.update(1 / 60, 0, 1); far = Math.max(far, Math.hypot(w.x - from[0], w.z - from[1])) } }
      assert.ok(far >= 1.2, `${CAVES[i].name}: ${[x, z, f]}`); tried++
    }
    assert.ok(tried > 150, `${tried}`)
  })
})
test('the stone is thick enough, the chambers are high enough, and what is seen is what one stands on', () => {
  CAVES.forEach(({ name, site: [a, b0, , high] }, i) => {
    const rock = rocks[i], { rooms, ways } = plans[i]
    for (let x = -36; x <= 36; x += 0.5) for (let z = -36; z <= 36; z += 0.5) {
      const c = rock.ceiling(x, z); if (c === null || c === Infinity || rock.top(x, z) < 4) continue
      // The lip of a mouth runs out thin; everywhere else there is real stone overhead.
      const lip = [0, 1, 2, 3, 4, 5, 6, 7].some(k => [1, 2].some(d => rock.ceiling(x + d * Math.sin(k * Math.PI / 4), z + d * Math.cos(k * Math.PI / 4)) === Infinity))
      assert.ok(rock.top(x, z) - c > (lip ? 0.1 : 0.8), `${name}: only ${(rock.top(x, z) - c).toFixed(2)} over ${x} ${z}`)
    }
    for (const o of rooms) assert.ok(rock.ceiling(...o.at) - rock.floor(...o.at) > 3.2, `${name} ${o.at}`)
    for (const { from, to } of ways) for (let t = 0; t <= 1; t += 0.1) { const x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t, c = rock.ceiling(x, z); if (rock.top(x, z) > 0) assert.ok(c && c - rock.floor(x, z) > 2.8, `${name}: ${c} at ${x} ${z}`) }
    let most = 0
    const solids = shared.solids.filter(b => b[8]?.at && Math.hypot(b[0] - a, b[1] - b0) < 56)
    for (const s of solids) { const x = (s[0] + s[2]) / 2, z = (s[1] + s[3]) / 2, y = topAt(s, x, z) - high; most = Math.max(most, Math.min(Math.abs(y - rock.top(x - a, z - b0)), Math.abs(y - rock.floor(x - a, z - b0)), Math.abs(y - ground(x, z) + high + 0.03))) }
    assert.ok(most < 0.01)
  })
})
test('no hole in the stone: the cave meets the sky only at its mouths and where the roof is open', () => {
  rocks.forEach((rock, i) => {
    const { ways, holes = [] } = plans[i], N = 81
    const mouths = ways.filter(o => o.open).map(({ from, to, open }) => [from[0] + (to[0] - from[0]) * open, from[1] + (to[1] - from[1]) * open, 9]).concat(holes.map(([x, z, r]) => [x, z, r + 4]))
    const kind = (a, b, k) => { const c = a * N + b, y = k - 4, l = rock.open.get(c); return rock.high[c] <= y ? 'sky' : l && Math.max(-l[k], rock.low[c] - y) <= 0 ? 'cave' : 'stone' }
    for (let a = 1; a < N - 1; a++) for (let b = 1; b < N - 1; b++) for (let k = 1; k < rock.tall - 1; k++) for (const [p, q, r] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
      const pair = kind(a, b, k) + kind(a + p, b + q, k + r)
      if (pair === 'cavesky' || pair === 'skycave') assert.ok(mouths.some(([x, z, r]) => Math.hypot(a - 40 - x, b - 40 - z) < r), `${CAVES[i].name}: a hole at ${[a - 40, k - 4, b - 40]}`)
    }
  })
})
test('the things worth finding are within reach, and every dog has room', () => {
  for (const { name, site: [a, b, , high] } of CAVES) {
    const rock = rocks[CAVES.findIndex(c => c.name === name)], folk = shared.folk.filter(d => Math.hypot(d.at[0] - a, d.at[2] - b) < 40), wares = shared.wares.filter(d => Math.hypot(d[1] - a, d[3] - b) < 40)
    assert.equal(folk.length, 1); assert.ok(wares.length >= 2)
    for (const d of folk) { assert.ok(Math.abs(d.at[1] - high - rock.floor(d.at[0] - a, d.at[2] - b)) < 0.02); assert.ok(d.lines.every(l => l.length < 120)); assert.ok(walls.blocks) }
    for (const [, x, y, z] of wares) { const f = rock.floor(x - a, z - b), t = rock.top(x - a, z - b); assert.ok(Math.min(Math.abs(y - high - f), Math.abs(y - high - t)) < 0.1, `${name} ${[x - a, y - high, z - b]}`) }
  }
})

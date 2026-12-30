import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { SITES, cleared, way } from '../src/world/lands.js'
import { TILE, ground, slope } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { KIND } from '../src/world/plants.js'
import { SPARE, Thicket, brush, flora } from '../src/world/flora.js'
import { BRUSH, TRAIL, thick, track } from '../src/world/thickets.js'
import { Walker } from '../src/game/walker.js'

const walls = new Float32Array(SPARE * 7)
walls.blocks = new Blocks(village().solids)
const thicket = new Thicket(walls)
const put = (x, z) => { const w = new Walker(walls); w.helps = true; w.x = x; w.z = z; w.foot = ground(x, z); thicket.update(x, z); return w }
const run = (w, yaw, seconds) => { w.yaw = yaw; for (let n = 0; n < seconds * 60; n++) { thicket.update(w.x, w.z); w.update(1 / 60, 0, 1) } }
const squares = (x, z, far) => { const all = []; for (let i = Math.floor((x - far) / TILE); i <= Math.floor((x + far) / TILE); i++) for (let j = Math.floor((z - far) / TILE); j <= Math.floor((z + far) / TILE); j++) all.push(flora(i, j)); return all }
const records = function* (v) { for (let a = 0; a < v.length; a += 8) yield v.subarray(a, a + 8) }
const WOODS = [[-262, 520], [-420, 560], [-150, 300], [300, -900], [450, -700], [200, 380]], JUNGLE = [[-700, -60], [-480, 60], [-820, -300], [-760, 260], [-1000, -100]]

test('many different trees make the woods, and others the jungle', () => {
  const met = places => {
    const kinds = new Map(), add = k => kinds.set(k, (kinds.get(k) || 0) + 1)
    for (const [x, z] of places) {
      for (const { v } of squares(x, z, 60)) { let last; for (const r of records(v)) { if (last === KIND.tree) add(r[6] === KIND.trunk ? r[7] < 0.15 ? 'fir' : r[7] < 1 ? 'oak or willow' : ['birch', 'pine', 'maple', 'giant'][(r[7] >> 1) - 2] : r[6]); last = r[6]; add(last) } }
      for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) for (const r of records(brush(Math.floor(x / BRUSH) + i, Math.floor(z / BRUSH) + j))) add(r[6])
    }
    return kinds
  }
  const woods = met(WOODS), jungle = met(JUNGLE)
  for (const k of ['fir', 'oak or willow', 'birch', 'pine', 'maple', KIND.willow, KIND.snag, KIND.log, KIND.rock, KIND.fern, KIND.bells, KIND.toads, KIND.berries]) assert.ok(woods.get(k) > 0, `no ${k} in the woods`)
  for (const k of ['giant', KIND.kapok, KIND.fig, KIND.fernTree, KIND.banana, KIND.bamboo, KIND.palm, KIND.taro, KIND.torch, KIND.vines, KIND.liana]) assert.ok(jungle.get(k) > 0, `no ${k} in the jungle`)
  assert.ok(jungle.get(KIND.taro) > 150)
})
test('the low green, too, always grows the same', () => {
  const once = brush(-28, -3).slice()
  assert.ok(once.length > 80)
  for (let k = 0; k < 150; k++) brush(-40, k)
  assert.deepEqual(brush(-28, -3), once)
})
test('nothing stands on the ways, the sites, the rope bridge or the trails', () => {
  let seen = 0
  for (const [x, z] of [...SITES, [-581, -20], [-350, 0], ...WOODS, ...JUNGLE]) for (const { walls: w } of squares(x, z, 60)) for (let a = 0; a < w.length; a += 7) {
    const u = w[a], v = w[a + 1], half = Math.hypot(w[a + 2], w[a + 3]) + w[a + 4]
    seen++
    assert.ok(way(u, v)[0] > 1.7, `on a way at ${u}, ${v}`)
    assert.ok(!cleared(u, v), `at the bridge ${u}, ${v}`)
    for (const [p, q, far] of SITES) assert.ok(Math.hypot(u - p, v - q) > far - 5.8, `in the site ${p}, ${q}: ${u}, ${v}`)
    if (Math.max(thick(u, v).woods, thick(u, v).jungle) > 0.4) assert.ok(track(u, v) > Math.min(half, 0.5) + 0.4, `on a trail at ${u}, ${v}`)
  }
  assert.ok(seen > 1000)
})
test('a trunk is solid', () => {
  let bumped = 0
  for (const [x, z] of [...WOODS, ...JUNGLE]) for (const { v } of squares(x, z, 10)) for (const r of records(v)) {
    if (r[6] !== KIND.trunk && r[6] !== KIND.kapok && r[6] !== KIND.fig && r[6] !== KIND.bamboo || r[4] < 1 || ++bumped % 9) continue
    const w = put(r[0] + 3.2, r[2]); run(w, -Math.PI / 2, 0.9)
    assert.ok(Math.hypot(w.x - r[0], w.z - r[2]) > 0.3 || w.foot > ground(w.x, w.z) + 1, `through the trunk at ${r[0]}, ${r[2]}`)
  }
  assert.ok(bumped > 90)
})
test('wherever one is set down in the thick of it, there is a way on', () => {
  for (const [n, [x, z]] of [...WOODS, ...JUNGLE].entries()) for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + n, u = x + 9 * Math.sqrt(k) * Math.sin(a), v = z + 9 * Math.sqrt(k) * Math.cos(a)
    let best = 0
    for (let d = 0; d < 8 && best < 4; d++) { const w = put(u, v); run(w, d * Math.PI / 4 + a, 1.5); best = Math.max(best, Math.hypot(w.x - u, w.z - v)) }
    assert.ok(best > 3, `only ${best.toFixed(1)} m from ${u.toFixed(1)}, ${v.toFixed(1)}`)
  }
})
test('one gets through off the trails, going round what is in the way', () => {
  for (const [x, z] of [...WOODS, ...JUNGLE]) for (const [dx, dz] of [[34, 0], [0, -34]]) {
    const w = put(x, z), gx = x + dx, gz = z + dz
    if (ground(gx, gz) < 0.5 || Math.hypot(...slope(gx, gz)) > 0.9) continue
    let time = 0, side = 1, long = 0.5
    while (Math.hypot(gx - w.x, gz - w.z) > 2 && time < 90) {
      const yaw = Math.atan2(gx - w.x, -(gz - w.z)), px = w.x, pz = w.z
      run(w, yaw, 0.4); time += 0.4
      // Along what is in the way, each time a little further, now to one side, now to the other.
      if (Math.hypot(w.x - px, w.z - pz) < 0.5) { run(w, yaw + side * 1.7, long); time += long; side = -side; long = long > 2 ? 0.5 : long * 1.4 }
    }
    assert.ok(time < 90, `from ${x}, ${z} towards ${gx}, ${gz} stuck at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`)
  }
})
test('the trails can be followed', () => {
  for (const [x, z] of [...WOODS, ...JUNGLE]) {
    let from, best = 0.3
    for (let u = x - 40; u < x + 40; u += 1) for (let v = z - 40; v < z + 40; v += 1) if (track(u, v) < best && ground(u, v) > 1) { best = track(u, v); from = [u, v] }
    if (!from) continue
    const w = put(...from)
    let yaw = 0, gone = 0
    // Always on to where the trail is nearest, but never back.
    for (let n = 0; n < 60; n++) {
      let next, least = 9
      for (let k = -8; k <= 8; k++) { const a = yaw + k * (n ? 0.15 : 0.39), d = track(w.x + 1.5 * Math.sin(a), w.z - 1.5 * Math.cos(a)) + 0.05 * Math.abs(k); if (d < least) { least = d; next = a } }
      if (ground(w.x + 2 * Math.sin(next), w.z - 2 * Math.cos(next)) < 0.6) break
      const px = w.x, pz = w.z
      yaw = next; run(w, yaw, 0.3); const step = Math.hypot(w.x - px, w.z - pz); gone += step
      assert.ok(step > 0.4, `stuck on the trail at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`)
    }
    assert.ok(gone > 5)
  }
})
test('into the hollow oak and out again', () => {
  let tried = 0
  for (let i = -18; i < 5 && tried < 4; i++) for (let j = 5; j < 20 && tried < 4; j++) for (const [x, , z, s, , , kind, t] of records(flora(i, j).v)) {
    if (kind !== KIND.snag) continue
    const a = t * 47 + x, dx = Math.cos(a), dz = -Math.sin(a), out = 2.6 * s, w = put(x + dx * out, z + dz * out), yaw = Math.atan2(-dx, dz)
    if (Math.abs(ground(x, z) - w.foot) > 0.6) continue
    tried++
    run(w, yaw, 1.2); const deep = Math.hypot(w.x - x, w.z - z); assert.ok(deep < 0.75 * s, `not inside at ${x}, ${z}: ${deep}`)
    run(w, yaw + Math.PI, 1.2); assert.ok(Math.hypot(w.x - x, w.z - z) > 1.5 * s, `not out again at ${x}, ${z}`)
  }
  assert.ok(tried > 1, `${tried} hollow oaks`)
})

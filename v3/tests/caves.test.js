import test from 'node:test'
import assert from 'node:assert/strict'
import { Kit } from '../src/world/kit.js'
import { ruins } from '../src/world/ruins.js'
import { KNOLLS } from '../src/world/knolls.js'
import { DEPTHS } from '../src/world/depths.js'
import { TALLEST } from '../src/world/mouths.js'
import { SIGNPOSTS } from '../src/world/posts.js'
import { HILLS } from '../src/world/lands.js'
import { plot } from '../src/world/flora.js'
import { TILE, ground, land, snow } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { CHUTE, DEN, GEMS, HILLWAYS, ICE, LANES, MOUTHS, PLACES, ROOTS, SHRINE, at, below, cave, hole, lips, roof, slick } from '../src/world/under.js'
import { Spots } from '../src/game/spots.js'
import { Walker } from '../src/game/walker.js'
import { Plane, Truck, near } from '../src/game/rides.js'

const { hypot, atan2, abs, sin, cos, PI } = Math
const shared = { solids: [], seats: [], folk: [], wares: [], vines: [], signs: [], uses: [], songs: [], smokes: [] }
ruins(() => new Kit(shared))
const spots = new Spots(shared), walls = new Float32Array(0)
walls.blocks = new Blocks(shared.solids)
const put = (x, z, foot) => { const w = new Walker(walls); w.helps = true; w.x = x; w.z = z; w.foot = ground(x, z, foot); return w }
const told = w => [w.x, w.z, w.foot].map(v => +v.toFixed(1))
function go(w, way, seconds = 30, close = 1) {
  for (const [x, z] of way) {
    let n = 0
    for (; n < seconds * 60; n++) { const dx = x - w.x, dz = z - w.z; if (hypot(dx, dz) < close) break; w.yaw = atan2(dx, -dz); w.update(1 / 60, 0, 1) }
    if (n >= seconds * 60) return `stuck at ${told(w)} on the way to ${x} ${z}`
  }
  return ''
}
// The two hills with something under them, and a way through each from outside to outside.
const HOLLOW = [[HILLS[1], LANES[0]], [HILLS[2], LANES[1]]]
const beyond = ([[ax, az], [bx, bz]], far) => { const l = hypot(ax - bx, az - bz); return [ax + (ax - bx) / l * far, az + (az - bz) / l * far] }
const through = lane => [beyond(lane, 16), ...lane, beyond([...lane].reverse(), 16)]

test('from outside they are hills like the others: smooth ground with trees on it, and nothing of stone sticks out', () => {
  for (const [x, z, r, high, more] of HILLS) {
    const grown = []; for (let i = Math.floor((x - 100) / TILE); i <= (x + 100) / TILE; i++) for (let j = Math.floor((z - 100) / TILE); j <= (z + 100) / TILE; j++) plot(i, j, grown)
    const trees = grown.map(t => ({ x: t[1], z: t[3] }))
    let top = 0
    for (let a = -90; a <= 90; a += 3) for (let b = -90; b <= 90; b += 3) if (hypot(a, b) < 70) { const h = land(x + a, z + b); top = Math.max(top, h); if (hole(x + a, z + b) < -4) assert.ok(hypot(land(x + a + 1, z + b) - h, land(x + a, z + b + 1) - h) < 1.5, `a cliff at ${x + a} ${z + b}`) }
    assert.ok(top > high + more * 0.8 && top < high + more * 1.6, `${top}`)
    assert.ok(trees.filter(t => hypot(t.x - x, t.z - z) < r).length > 12, `only ${trees.filter(t => hypot(t.x - x, t.z - z) < r).length} trees on the hill at ${x} ${z}`)
    for (const t of trees) if (hypot(t.x - x, t.z - z) < r + 20) assert.ok(hole(t.x, t.z) < 0, 'a tree over a hole')
    // One walks up one side and down the other.
    const w = put(x - 44, z + 88); assert.equal(go(w, [[x + 18, z + 14], [x + 40, z - 70]], 120, 3), ''); assert.ok(abs(w.foot - land(w.x, w.z)) < 0.6)
  }
  assert.ok(snow(HILLS[2][0], HILLS[2][1]) > 0.8)
})
test('one walks in on one side and out on the other, and back', () => {
  for (const [[x, z], lane] of HOLLOW) for (const way of [through(lane), through(lane).reverse()]) {
    const w = put(...way[0]); let deep = false
    for (const p of way.slice(1)) { assert.equal(go(w, [p]), ''); deep ||= below(w.x, w.z, w.foot) && roof(w.x, w.z, w.foot) < 1e8 }
    assert.ok(deep && abs(w.foot - land(w.x, w.z)) < 0.3, `${told(w)}`); assert.ok(hypot(w.x - x, w.z - z) > 60)
  }
})
test('a plane flies through both of them, both ways, without a scratch', () => {
  for (const [, lane] of HOLLOW) for (const way of [lane, [...lane].reverse()]) {
    const line = [...way.map(([x, z, f, , h]) => [x, f + h * 0.42, z]), (([x, z]) => [x, way.at(-1)[2] + 9, z])(beyond([...way].reverse(), 30))]
    const [x, z] = beyond(way, 45), p = new Plane(walls, [x, z, 0]); p.who[0] = 'me'
    Object.assign(p, { x, z, y: Math.max(land(x, z) + 5, line[0][1] + 2), yaw: atan2(line[0][0] - x, z - line[0][2]), s: 12, flying: true, power: 0.5 }); p.pose()
    let i = 0, deep = 0
    for (let n = 0; n < 60 * 60 && i < line.length; n++) {
      const [a, y, b] = line[i], d = hypot(a - p.x, b - p.z)
      p.update(1 / 60, { gas: -1, aim: { yaw: atan2(a - p.x, p.z - b), pitch: atan2(y - p.y, d) } }); deep += below(p.x, p.z, p.y) ? 1 : 0
      if (d < 6) i++
      assert.ok(!p.loose, `it hit something at ${[p.x, p.y, p.z].map(v => v.toFixed(1))}`)
    }
    assert.equal(i, line.length, `it came to ${p.x} ${p.y} ${p.z}`); assert.ok(p.dents === 0 && deep > 120)
  }
})
test('a plane lands in there, stands on the floor, and rolls out again', () => {
  for (const [, lane] of HOLLOW) {
    const [x, z] = [(lane[2][0] + lane[3][0]) / 2, (lane[2][1] + lane[3][1]) / 2], f = lane[2][2], p = new Plane(walls, [x, z, 0]); p.x = x; p.z = z; p.y = f + 0.9; p.yaw = atan2(lane[3][0] - lane[2][0], lane[2][1] - lane[3][1]); p.pose()
    for (let n = 0; n < 240; n++) p.update(1 / 60)
    assert.ok(abs(p.y - f) < 1.6, `it stands at ${p.y}, the floor is at ${f}`)
    p.who[0] = 'me'; let i = 4
    for (let n = 0; n < 60 * 60 && i < lane.length; n++) { const [a, b, y] = lane[i]; p.update(1 / 60, { gas: 1, aim: { yaw: atan2(a - p.x, p.z - b), pitch: atan2(y + 5 - p.y, hypot(a - p.x, b - p.z)) } }); if (hypot(a - p.x, b - p.z) < 7) i++ }
    assert.equal(i, lane.length, `it came to ${p.x} ${p.y} ${p.z}`); assert.ok(p.dents === 0)
  }
  // Wherever its nose has met the rock, it backs off at a walk, or swings round where it stands and rolls away.
  for (const [x, z, , , f] of [SHRINE, ICE]) for (let k = 0; k < 12; k++) {
    const yaw = k * PI / 6, p = new Plane(walls, [x, z, 0]); p.x = x; p.z = z; p.y = f + 0.9; p.yaw = yaw; p.pose(); p.who[0] = 'me'
    for (let n = 0; n < 60 * 9; n++) p.update(1 / 60, { gas: n < 60 ? 0 : 0.25, aim: { yaw, pitch: -0.4 } })
    if (p.flying || abs(p.s) > 1) continue             // out through a mouth
    leaves(p, yaw)
  }
  // The worst corners: in the pond of the shrine, and between a crystal and the wall.
  for (const [o, a, b, yaw] of [[SHRINE, -12.7, 11.1, -2.38], [SHRINE, -16.4, 9.2, -2.22], [SHRINE, 6.4, -11, 0.5], [SHRINE, 12.1, 11, 2.3], [ICE, -0.6, 13.9, 3], [ICE, 12.7, 3, 2.2]]) {
    const p = new Plane(walls, [o[0], o[1], 0]); Object.assign(p, { x: o[0] + a, z: o[1] + b, yaw }); p.y = ground(p.x, p.z, o[4]) + 0.9; p.pose(); p.who[0] = 'me'; leaves(p, yaw)
  }
})
// Backwards, or round and away: one of the two has to work.
function leaves(p, yaw) {
  const start = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, s: 0, power: 0, spin: 0, vy: 0, loose: false, flying: false }; let far = 0
  for (const back of [true, false]) {
    Object.assign(p, start); p.pose()
    for (let n = 0; n < 60 * 14 && hypot(p.x - start.x, p.z - start.z) < 5; n++) p.update(1 / 60, back ? { gas: -1, aim: { yaw, pitch: 0 } } : { gas: 0.5, aim: { yaw: yaw + PI, pitch: -0.4 } })
    far = Math.max(far, hypot(p.x - start.x, p.z - start.z))
  }
  assert.ok(far >= 3, `it stands stuck at ${start.x} ${start.z}: ${far}`)
}
test('a truck drives through', () => {
  for (const [, lane] of HOLLOW) {
    const way = through(lane), t = new Truck(walls, [...way[0], atan2(way[1][0] - way[0][0], way[0][1] - way[1][1])]); t.who[0] = 'me'
    let i = 1
    for (let n = 0; n < 60 * 90 && i < way.length; n++) { const [x, z] = way[i], want = atan2(x - t.x, t.z - z), off = abs(near(want - t.yaw)); t.update(1 / 60, { gas: hypot(t.vx, t.vz) < 10 * (off > 0.6 ? 0.4 : 1) ? 1 : 0, aim: { yaw: want, pitch: 0 } }); if (hypot(x - t.x, z - t.z) < 5) i++ }
    assert.equal(i, way.length, `it stands at ${t.x} ${t.z} ${t.y}`)
  }
})
test('the side halls: crystals, roots, and up to the hermit', () => {
  for (const [n, o] of [[2, GEMS], [3, ROOTS], [6, DEN]]) for (const way of [HILLWAYS[n], [...HILLWAYS[n]].reverse()]) {
    const w = put(way[0][0], way[0][1], way[0][2] + 1); assert.equal(go(w, way.slice(1)), ''); assert.ok(abs(w.foot - way.at(-1)[2]) < 1.2, `${told(w)}`); assert.ok(o)
  }
})
test('the rope goes up through the hole in the hill, onto the grass', () => {
  const [x, z] = SHRINE, v = spots.vines.find(v => hypot(v.at[0] - x, v.at[1] - z) < 30), w = put(v.at[0] - 1.3, v.at[1], SHRINE[4])
  w.yaw = atan2(v.at[0] - w.x, w.z - v.at[1])
  const spot = spots.look(w); assert.equal(spot?.word, 'Climb'); spots.grab(w, spot.vine)
  for (let n = 0; n < 60 * 30 && w.climb; n++) w.update(1 / 60, 0, 1)
  for (let n = 0; n < 40; n++) w.update(1 / 60, 0, 0)
  assert.ok(abs(w.foot - land(w.x, w.z)) < 0.3 && w.foot > SHRINE[4] + 15, `${told(w)}`)
})
test('down the slide of the hermit, and out into the snow', () => {
  const [x, z, f] = CHUTE[0], w = put(x - 1, z - 1.6, f + 1), end = CHUTE.at(-1)
  let fast = 0, lay = false
  for (let n = 0; n < 60 * 16; n++) { const [a, b] = CHUTE[1]; if (n < 260 && !w.sliding) w.yaw = atan2(a - w.x, w.z - b); w.update(1 / 60, 0, n < 260 && !w.sliding ? 1 : 0); fast = Math.max(fast, hypot(...w.go) * 60); lay ||= w.sliding }
  assert.ok(lay, 'it lies on its belly'); assert.ok(fast > 4, `${fast}`)
  assert.ok(w.z > end[1] - 9 && abs(w.foot - land(w.x, w.z)) < 0.5, `it came to ${told(w)}`)
  assert.ok(slick(CHUTE[2][0], CHUTE[2][1], CHUTE[2][2]) && !slick(CHUTE[2][0], CHUTE[2][1], land(CHUTE[2][0], CHUTE[2][1])))
  assert.equal(go(w, [[end[0] + 6, end[1] + 20]]), '')
})
test('over blocks of ice onto the shelf', () => {
  const [X, Z, , , Y] = ICE, w = put(X + 5.4, Z + 3.4, Y + 0.5)
  let n = 0
  for (const [x, z, y] of [[7.4, 1.6, 0.9], [9.2, 0, 1.75], [9.8, -2.3, 2.6], [11.6, -5, 3.4]]) {
    for (n = 0; n < 60 * 12; n++) { const h = w.foot - Y, d = [X + x - w.x, Z + z - w.z], far = hypot(...d); if (far < 0.9 && w.grounded && h > y - 0.1) break; w.yaw = atan2(d[0], -d[1]); if (w.grounded && far < 2.6 && h < y - 0.2) w.jump = true; w.update(1 / 60, 0, far > 0.2 ? 1 : 0) }
    assert.ok(n < 60 * 12, `at ${[w.x - X, w.z - Z, w.foot - Y]}, not at ${[x, z, y]}`)
  }
})
test('nobody gets stuck: from every place in the hills one can walk off in some direction', () => {
  for (const { x0, z0, x1, z1 } of PLACES.slice(1)) {
    let tried = 0
    for (let x = x0; x <= x1; x += 2.3) for (let z = z0; z <= z1; z += 2.3) {
      if (cave(x, z) < 1 || at.c - at.f < 1.5 || at.f > land(x, z) - 1) continue
      const w = put(x, z, at.f + 0.1); for (let n = 0; n < 24; n++) w.update(1 / 60, 0, 0)
      const a = w.x, b = w.z; let far = 0
      for (let k = 0; k < 8 && far < 1.2; k++) { w.yaw = k * PI / 4 * 3; for (let n = 0; n < 120 && far < 1.2; n++) { w.update(1 / 60, 0, 1); far = Math.max(far, hypot(w.x - a, w.z - b)) } }
      assert.ok(far >= 1.2, `${[x, z, at.f]}`); tried++
    }
    assert.ok(tried > 300, `${tried}`)
  }
})
test('nobody gets through the rock, and there is hill enough over it', () => {
  for (const o of [SHRINE, GEMS, ROOTS, ICE, DEN]) for (let k = 0; k < 8; k++) {
    const w = put(o[0] + 1, o[1] + 2, o[4] + 1); w.yaw = k * PI / 4; w.sprint = 1
    for (let n = 0; n < 60 * 12; n++) { if (n % 50 === 0) w.jump = true; w.update(1 / 60, 0, 1); cave(w.x, w.z); if (at.w <= -0.9) { assert.ok(!below(w.x, w.z, w.foot), `in the wall at ${told(w)}`); break } }
  }
  for (const { x0, z0, x1, z1 } of PLACES.slice(1)) for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) if (cave(x, z) > 0.5 && at.v < -1 && hole(x, z) < 0) {
    const { c, f } = at, h = land(x, z); if (f > h - 0.5) continue
    if (![[-3, 0], [3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2]].some(([a, b]) => hole(x + a, z + b) > -0.3)) assert.ok(h - c > 0.5, `only ${h - c} over ${x} ${z}`)
  }
})
test('the hills open only at their mouths, at the end of the slide and over the shrine', () => {
  const doors = [HILLWAYS[0][0], HILLWAYS[1].at(-1), HILLWAYS[4][0], HILLWAYS[5].at(-1)].map(([x, z]) => [x, z, 34]).concat([[...CHUTE.at(-1).slice(0, 2), 18], [SHRINE[0] - 2, SHRINE[1] - 9, 7]])
  for (const { x0, z0, x1, z1 } of PLACES.slice(1)) for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) if (hole(x, z) > 0) assert.ok(doors.some(([a, b, r]) => hypot(a - x, b - z) < r), `a hole at ${x} ${z}`)
})
test('the things worth finding are within reach, and every dog has room', () => {
  const halls = KNOLLS.filter(o => !o.open); assert.equal(halls.length, 5)
  for (const { name, site: [a, b, r, high] } of halls) {
    const inside = (x, y, z) => hypot(x - a, z - b) < r && below(x, z, y)
    const folk = shared.folk.filter(d => inside(d.at[0], d.at[1], d.at[2])), wares = shared.wares.filter(d => inside(d[1], d[2], d[3]))
    assert.equal(folk.length, { 'old shrine': 1, den: 1 }[name] ?? 0); assert.ok(wares.length >= 1, name)
    for (const d of folk) { cave(d.at[0], d.at[2]); assert.ok(at.w > 0.8 && abs(d.at[1] - at.f) < 0.06); assert.ok(d.lines.every(l => l.length < 120)) }
    for (const [, x, y, z] of wares) { cave(x, z); assert.ok(at.w > 0.3 && y > at.f - 0.05 && y < at.f + 3.8, `${name} ${[x, y - high, z]}`) }
  }
  for (const [, x, y, z] of shared.wares) if (HILLS.some(([a, b]) => hypot(x - a, z - b) < 100) && !below(x, z, y)) {
    // On the land, or on something that stands there: a stage, a desk, an organ pipe.
    const lies = shared.solids.some(b => x > b[0] - 0.1 && x < b[2] + 0.1 && z > b[1] - 0.1 && z < b[3] + 0.1 && y > b[5] - 0.1 && y < b[5] + 0.3)
    assert.ok(y > land(x, z) - 0.05 && (y < land(x, z) + 0.9 || lies), `${[x, y, z]}`)
  }
})
test('a mouth is a hole in the land: nothing marks it from afar, and one walks right in', () => {
  const rims = DEPTHS.filter(p => p.name.startsWith('mouth ')); assert.deepEqual(rims.flatMap(d => d.mouths), MOUTHS.map((_, n) => n), 'one at each')
  for (const d of rims) {
    const own = { solids: [], seats: [], folk: [], wares: [], vines: [], signs: [], uses: [], songs: [], smokes: [] }, k = new Kit(own), smokes = []; k.smoke = (...p) => smokes.push(p); d.build(k)
    // The owner's word: nothing too visible. No stone is taller than a dog, none glows and no sign tells of it.
    const p = k.position; assert.ok(p.length > 60); for (let i = 0; i < p.length; i += 3) assert.ok(p[i + 1] < land(p[i], p[i + 2]) + TALLEST, `${d.name}: ${p.slice(i, i + 3)}`)
    assert.equal(own.signs.length, 0); assert.equal(smokes.length, d.mouths.length, 'it breathes')
  }
  for (const { build } of SIGNPOSTS) { const own = { solids: [], signs: [] }; build(new Kit(own)); assert.ok(!/cave/i.test(JSON.stringify(own.signs, (key, v) => key === 'kit' ? null : v))) }
  for (const [n, { x, z, u, w, r }] of lips().entries()) {
    const from = [x + u * (r + 22), z + w * (r + 22)], to = [x - u * 6, z - w * 6]
    // Up the slide nobody walks: it is ice, and leads out.
    if (n === MOUTHS.length - 1) { const g = put(...to); g.foot = (cave(...to), at.f); assert.equal(go(g, [from]), ''); continue }
    const g = put(...from); assert.equal(go(g, [to]), '', `mouth ${n}`); assert.ok(g.foot < land(...to) - 1.5, `${n}: ${told(g)}`)
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { Blocks } from '../src/world/blocks.js'
import { Kit } from '../src/world/kit.js'
import { ruins } from '../src/world/ruins.js'
import { ground, land, pool, shore } from '../src/world/terrain.js'
import { CITY, HOARD, MERES, POSTS, ROOMS, SHAFTS, WAYS, at, below, cave, digging, hole, roof } from '../src/world/under.js'
import { Walker } from '../src/game/walker.js'
import { Plane, Truck, near } from '../src/game/rides.js'
import { blocked, fly } from '../src/game/items.js'

const { hypot, atan2, abs } = Math
const walls = new Float32Array(0)
// With everything that stands down there: nothing may be in the way.
const shared = { solids: [], seats: [], folk: [], wares: [], vines: [], signs: [], uses: [], songs: [], smokes: [] }
ruins(() => new Kit(shared))
walls.blocks = new Blocks(shared.solids)
const put = (x, z, foot) => { const w = new Walker(walls); w.helps = true; w.x = x; w.z = z; w.foot = ground(x, z, foot); return w }
// Straight from bend to bend, round whatever pillar is in between.
function go(w, way, seconds = 40) {
  for (const [x, z] of way) {
    let n = 0
    for (; n < seconds * 60; n++) {
      const dx = x - w.x, dz = z - w.z
      if (hypot(dx, dz) < 1.2) break
      let yaw = atan2(dx, -dz)
      for (const [a, b, r] of POSTS) if (hypot(a - w.x, b - w.z) < r + 1.5) yaw += near(yaw - atan2(a - w.x, w.z - b)) > 0 ? 0.9 : -0.9
      w.yaw = yaw; w.update(1 / 60, 0, 1)
    }
    if (n >= seconds * 60) return `stuck at ${[w.x, w.z, w.foot].map(v => v.toFixed(1))} on the way to ${x} ${z}`
  }
  return ''
}

test('digging it bit by bit gives the same, and it ends', () => {
  let n = 0
  while (digging(4)) assert.ok(n++ < 500)
})
test('every passage can be walked, both ways', () => {
  for (const [i, way] of WAYS.entries()) for (const w of [way, [...way].reverse()]) {
    const [x, z, floor] = w[0], dog = put(x, z, floor + 1)
    assert.equal(go(dog, w.slice(1)), '', `passage ${i}`)
    assert.ok(abs(dog.foot - w.at(-1)[2]) < 3.5, `passage ${i} ends at ${dog.foot}, not ${w.at(-1)[2]}`)
  }
})
test('under the hill one is below, on it one is not, and neither falls into the other', () => {
  for (const [x, z, wide, , floor, high] of ROOMS) {
    const h = land(x, z), e = Math.min(4, wide * 0.4)
    assert.ok(cave(x + e, z) > 0)
    assert.ok(below(x, z, floor + 1) && !below(x, z, h), `room at ${x} ${z}`)
    assert.ok(h - floor - high > 1.5, `only ${h - floor - high} m of hill over ${x} ${z}`)
    const up = put(x, z, h + 0.1), down = put(x + e, z, floor + 1)
    for (let n = 0; n < 200; n++) { up.jump = down.jump = n % 40 === 0; up.update(1 / 60, 0, 0.5); down.update(1 / 60, 0, 0.5) }
    if (!SHAFTS.some(([a, b, r]) => hypot(up.x - a, up.z - b) < r + 3)) assert.ok(up.foot > land(up.x, up.z) - 1.2 && (up.foot < land(up.x, up.z) + 1.2 || h > 60), `${[x, z, up.x, up.z, up.foot, land(up.x, up.z)]}`)
    assert.ok(down.foot < floor + 4, `${down.foot}`)
  }
})
test('there is hill enough over every passage that is not open, so nothing shows from above', () => {
  let thin = 9, where
  for (let x = -179; x < 288; x++) for (let z = 287; z < 571; z++) if (cave(x, z) > 0.5 && at.v < -1 && hole(x, z) < 0) { const { c, f } = at, h = land(x, z); if (f > h - 0.5) continue; const open = [[-3, 0], [3, 0], [0, 3], [0, -3]].some(([a, b]) => hole(x + a, z + b) > -0.3); if (!open && h - c < thin) { thin = h - c; where = [x, z, c, h] } }
  assert.ok(thin > 0.1, `${thin} at ${where}`)
})
test('nobody gets through the rock', () => {
  for (const [x, z, , , floor] of ROOMS) for (let k = 0; k < 8; k++) {
    const w = put(x + 3, z, floor + 1); w.yaw = k * Math.PI / 4; w.sprint = 1
    for (let n = 0; n < 60 * 14; n++) { if (n % 50 === 0) w.jump = true; w.update(1 / 60, 0, 1); cave(w.x, w.z); assert.ok(w.foot > land(w.x, w.z) - 0.4 || at.w > -0.9 && w.foot < roof(w.x, w.z, w.foot), `through the wall at ${w.x} ${w.z} ${w.foot}`) }
  }
})
test('the lakes hold water, and one can swim and climb out', () => {
  for (const [x, z, , , level] of MERES) {
    assert.ok(shore(x, z, level) < 1); assert.equal(pool(x, z, level), level)
    const w = put(x, z, level); w.foot = level - 0.5
    for (let n = 0; n < 200; n++) w.update(1 / 60, 0, 0)
    assert.ok(w.swimming && abs(w.foot + 0.6 - level) < 0.15)
    w.yaw = 1; for (let n = 0; n < 60 * 40; n++) w.update(1 / 60, 0, 1)
    assert.ok(!w.swimming)
  }
})
test('through the hole in the woods one falls into the lake', () => {
  const [x, z] = SHAFTS[0], w = put(x, z, land(x, z)); w.foot = land(x, z)
  for (let n = 0; n < 60 * 8; n++) w.update(1 / 60, 0, 0)
  assert.ok(w.foot < -18 && w.foot > -24, `${w.foot}`)
})
test('a truck drives down to the city and up again', () => {
  const t = new Truck(walls, [22, 374, -Math.PI / 2])
  t.who[0] = 'me'
  for (const [way, top] of [[[...WAYS[0].slice(1), [-104, 398]], 10], [[...WAYS[0]].reverse().slice(1).concat([[30, 372]]), 10]]) {
    let i = 0
    for (let n = 0; n < 60 * 90 && i < way.length; n++) {
      const [x, z] = way[i], want = atan2(x - t.x, t.z - z), off = abs(near(want - t.yaw))
      t.update(1 / 60, { gas: hypot(t.vx, t.vz) < top * (off > 0.6 ? 0.4 : 1) ? 1 : 0, aim: { yaw: want, pitch: 0 } })
      if (hypot(x - t.x, z - t.z) < 5) i++
    }
    assert.equal(i, way.length, `it stands at ${t.x} ${t.z} ${t.y}`)
    // Turn round on the square of the city.
    t.yaw += Math.PI; t.vx = t.vz = 0; t.w = [0, 0, 0]; t.pose()
  }
  assert.ok(abs(t.y - land(t.x, t.z)) < 1)
})
test('a plane flies in from the desert, through the great hollow, and lands in the city', () => {
  const p = new Plane(walls, [150, 590, 0]); p.who[0] = 'me'
  p.x = 146; p.z = 590; p.y = 14; p.yaw = atan2(118 - 146, 590 - 556); p.s = 12; p.flying = true; p.power = 0.5; p.pose()
  const way = [...WAYS[1].slice(0, -1).map(([x, z, f, , h]) => [x, f + h * 0.42, z]), [-8, -18, 446], [-34, -19, 446], [-56, -18, 432], [-82, -15, 411], [-100, -17, 398]]
  let i = 0
  for (let n = 0; n < 60 * 90 && i < way.length; n++) {
    const [x, y, z] = way[i], d = hypot(x - p.x, z - p.z)
    p.update(1 / 60, { gas: -1, aim: { yaw: atan2(x - p.x, p.z - z), pitch: atan2(y - p.y, d) } })
    if (d < 5) i++
    assert.ok(!p.loose, `it hit something at ${p.x} ${p.y} ${p.z}`)
  }
  assert.equal(i, way.length, `it came to ${p.x} ${p.y} ${p.z}`)
  assert.ok(p.dents === 0 && below(p.x, p.z, p.y))
})
test('a thrown stone stays in the cave', () => {
  assert.ok(!blocked(new Vector3(CITY[0] + 3, -19, CITY[1]), 0.1, walls)); assert.ok(blocked(new Vector3(CITY[0] + 3, -23, CITY[1]), 0.1, walls))
  for (let k = 0; k < 16; k++) {
    const o = { kind: 0, radius: 0.1, at: new Vector3(HOARD[0], -17, HOARD[1]), speed: new Vector3(9 * Math.cos(k), 9, 9 * Math.sin(k)), spin: 0, turn: new Quaternion() }
    for (let n = 0; n < 240 * 5; n++) fly(o, walls)
    cave(o.at.x, o.at.z)
    assert.ok(o.at.y < -10 && o.at.y > -25 && at.w > -0.8, `stone ${k} lies at ${o.at.toArray()}`)
  }
})

test('the dark boards at the ends of the ways stand down there, not in the middle of the meadow', async () => {
  const { Scene } = await import('three'), { Under } = await import('../src/graphics/under.js')
  const scene = new Scene(); scene.matrixWorldAutoUpdate = false
  const { dark } = new Under({ scene, lowly: [], uniforms: { caves: {}, cavelight: {}, dug: {}, eye: {} } }, null, [])
  assert.equal(dark.children.length, 3)
  for (const m of dark.children) assert.deepEqual(m.matrixWorld.elements.slice(12, 15).map(Math.round), m.position.toArray().map(Math.round))
})

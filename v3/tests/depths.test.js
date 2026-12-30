import test from 'node:test'
import assert from 'node:assert/strict'
import { Kit } from '../src/world/kit.js'
import { ruins } from '../src/world/ruins.js'
import { DEPTHS } from '../src/world/depths.js'
import { Blocks } from '../src/world/blocks.js'
import { ground } from '../src/world/terrain.js'
import { BONES, CITY, GROVE, HOARD, HOLLOW, MINE, REALM, TEMPLE, at as here, cave } from '../src/world/under.js'
import { Spots } from '../src/game/spots.js'
import { Walker } from '../src/game/walker.js'

const shared = { solids: [], seats: [], folk: [], wares: [], vines: [], signs: [], uses: [], songs: [], smokes: [] }
const all = ruins(() => new Kit(shared)), spots = new Spots(shared), walls = new Float32Array(0)
walls.blocks = new Blocks(shared.solids)
const { hypot, abs, atan2 } = Math
const down = ([x, y, z]) => y < 0 && x > REALM[0] && x < REALM[2] && z > REALM[1] && z < REALM[3] && y < ground(x, z) - 2
// Everything here is told in the square of a hall.
const put = (o, x, z, foot = 0.6) => { const w = new Walker(walls); w.helps = true; w.o = o; w.x = o[0] + x; w.z = o[1] + z; w.foot = o[4] + foot; for (let i = 0; i < 30; i++) w.update(1 / 60, 0, 0); return w }
const at = w => [w.x - w.o[0], w.z - w.o[1], w.foot - w.o[4]].map(v => +v.toFixed(1))
function go(w, way, seconds = 16) {
  for (const [x, z] of way) {
    let n = 0
    for (; n < seconds * 60; n++) {
      const dx = x + w.o[0] - w.x, dz = z + w.o[1] - w.z
      if (hypot(dx, dz) < 0.45 && w.grounded) break
      w.yaw = atan2(dx, -dz); w.update(1 / 60, 0, 1)
    }
    if (n >= seconds * 60) return `stuck at ${at(w)} on the way to ${x} ${z}`
  }
  return ''
}
// In through a door and out again.
const visit = (w, x, z, deep) => go(w, [[x, z], [x, z + deep], [x, z]])

test('every shop on the square can be entered', () => {
  const w = put(CITY, 10, -4)
  for (const [x, z, deep] of [[0.2, -12.4, -3.6], [-4.4, -12.4, -3.4], [-17.4, -12.4, -3.6], [-11.8, 12.4, 3], [-6.3, 12.4, 3], [5.6, 12.4, 3]]) { assert.equal(visit(w, x, z, deep), '', `${x} ${z}`); assert.ok(abs(at(w)[2]) < 0.4) }
  assert.equal(go(w, [[-9, 9.6], [-14, 3.6], [-24, 0], [-28, 0], [-33, 0]]), ''); assert.ok(at(w)[2] > 0.4, 'the hall stands on its step')
  assert.equal(go(w, [[-24, 0]]), '')
})
test('up the stairs at either end, along the roofs, into the upper houses and up the rope', () => {
  const w = put(CITY, 14, -17.5)
  assert.equal(go(w, [[11.5, -17.5], [4.6, -17.5]]), ''); assert.ok(abs(at(w)[2] - 3) < 0.1, `${at(w)}`)
  for (const x of [0.2, -7.5, -13.4]) assert.equal(go(w, [[x, -20.6], [x, -25], [x, -20.6]]), '', `${x}`)
  assert.equal(go(w, [[-18, -17.5], [-26, -17.5]]), ''); assert.ok(at(w)[2] < 0.3)
  assert.ok(shared.vines.some(({ at: [x, z] }) => hypot(x - CITY[0] + 4.4, z - CITY[1] + 22.5) < 0.6), 'the rope hangs before the lookout')
})
test('there is something behind the barrels', () => {
  const w = put(CITY, -22, -18)
  assert.equal(go(w, [[-24.6, -20.6], [-28, -25]]), ''); w.o = HOARD
  const [x, z] = [HOARD[0], HOARD[1]]
  assert.equal(go(w, [[-153 - x, 359 - z], [-158 - x, 354 - z], [0.4, 0.8]], 30), '')
})
test('the golden mushrooms throw one up onto the great blue one', () => {
  let best = 0
  for (let a = 0; a < 6; a++) {
    const w = put(GROVE, -1.4 + 3 * Math.sin(a), 5 + 3 * Math.cos(a)), caps = [[-1.4, 5, 0.7], [2.4, 1.6, 1.6], [8, -2, 5.6]]
    let on = 0
    for (let n = 0; n < 60 * 14; n++) {
      const [x, z, y] = at(w)
      if (on < 1 && y > 1.6) on = 1
      if (on < 2 && y > 3.2 && hypot(x - 2.4, z - 1.6) < 1.6) on = 2
      const [p, q] = caps[on], d = hypot(p - x, q - z)
      w.yaw = atan2(p - x, -(q - z))
      w.sprint = d > 1 ? 1 : 0; if (!on && w.grounded && d < 1.9) w.jump = true
      w.update(1 / 60, 0, d > 0.25 ? 1 : 0); if (w.grounded) best = Math.max(best, y)
    }
  }
  assert.ok(best > 5.4, `came to ${best}`)
})
test('whoever lives down there stands on the floor, in the open, and can be talked to', () => {
  const people = shared.folk.filter(f => down(f.at)); assert.ok(people.length >= 18, `${people.length}`)
  for (const { at: [x, y, z], name, lines } of people) {
    assert.ok(cave(x, z) > 0.4, `${name} is in the rock`); assert.ok(y > here.f - 0.25 && y < here.c - 0.9, `${name}: ${y} over ${here.f}`)
    const under = walls.blocks.floor?.(x, z, y + 0.3) ?? y; assert.ok(y - Math.max(under, here.f) < 0.3, `${name} floats`)
    assert.ok(lines.length > 1 && spots.folk.some(f => f.name === name))
  }
})
test('what lies about is in the open, and there are lighters at every mouth', () => {
  const goods = shared.wares.filter(([, x, y, z]) => down([x, y, z])); assert.ok(goods.length > 200)
  for (const [n, x, y, z] of goods) { assert.ok(cave(x, z) > 0, `${n} at ${[x, y, z]}`); assert.ok(y > here.f - 0.2 && y < here.c, `${n} at ${[x, y, z]} floor ${here.f}`) }
  for (const { name, middle } of DEPTHS.filter(d => d.open && !['tops', 'landing'].includes(d.name) && !d.name.startsWith('yawning'))) assert.ok(shared.wares.filter(([n, x, y, z]) => n === 4 && hypot(x - middle[0], z - middle[1]) < 20 && y > ground(x, z)).length >= 3, name)
})
test('lamps hang in the open; the city is light and the ways are not', () => {
  const lamps = all.flatMap(r => r.glows); assert.ok(lamps.length > 100)
  for (const [x, y, z] of lamps) assert.ok(cave(x, z) > -0.5 && y > here.f - 0.1 && y < here.c + 0.5, `${[x, y, z]}`)
  const near = o => lamps.filter(l => hypot(l[0] - o[0], l[2] - o[1]) < o[3] && abs(l[1] - o[4]) < 14).reduce((s, l) => s + l[3] ** 2, 0) / o[2] / o[3]
  for (const o of [HOLLOW, MINE, BONES, TEMPLE]) assert.ok(near(CITY) > 1.5 * near(o), `${near(CITY)} ${near(o)}`)
})

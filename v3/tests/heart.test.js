import test from 'node:test'
import assert from 'node:assert/strict'
import { Kit } from '../src/world/kit.js'
import { ruins } from '../src/world/ruins.js'
import { Blocks } from '../src/world/blocks.js'
import { ground } from '../src/world/terrain.js'
import { LANDING, NECK, ROAR, THRONE, VAULT, at, below, cave } from '../src/world/under.js'
import { DEEP, EXITS } from '../src/world/burrows.js'
import { DOOR, DRIFT, LAMPS, PLATES } from '../src/world/heart.js'
import { Heart, LIT, OPEN } from '../src/game/heart.js'
import { picture, read } from '../src/game/friends.js'
import { Spots } from '../src/game/spots.js'
import { Walker } from '../src/game/walker.js'
import { Truck, near } from '../src/game/rides.js'
import { Hand } from '../src/game/items.js'
import { Doing } from '../src/character/moves.js'

// The heart of the mountain: a door that takes two dogs, and a way out that is no way in.
const { hypot, atan2, abs, PI } = Math
const shared = { solids: [], seats: [], folk: [], wares: [], vines: [], signs: [], uses: [], songs: [], smokes: [] }
ruins(() => new Kit(shared))
const world = () => { const walls = new Float32Array(0); walls.blocks = new Blocks(shared.solids); return walls }
const [X, Z] = [LANDING[0], -900], told = w => [w.x - X, w.z - Z, w.foot].map(v => +v.toFixed(1)).join(' ')
const put = (walls, x, z, y) => { const w = Object.assign(new Walker(walls), { x, z, foot: ground(x, z, y) }); w.helps = true; return w }
// Some dogs, each with a heart of its own as on its own computer; `late` seconds pass before one hears of another.
function valley(many, late = 0.15) {
  const all = Array.from({ length: many }, (_, i) => { const walls = world(), w = put(walls, X - 3 + 2 * i, Z - 54, 36); return { w, heart: new Heart(walls), walls, said: [] } })
  let clock = 0
  return Object.assign(all, {
    step(seconds, go = []) {
      for (let n = 0; n < seconds * 60; n++) {
        clock += 1 / 60
        for (const o of all) o.said.push([clock, { x: o.w.x, z: o.w.z, foot: o.w.foot, touch: o.heart.touch }])
        all.forEach((o, i) => {
          const friends = all.filter(p => p !== o).map(p => { while (p.said.length > 1 && p.said[0][0] < clock - late - 0.1) p.said.shift(); return (p.said.findLast(s => s[0] <= clock - late) ?? p.said[0])[1] })
          o.heart.update(1 / 60, o.w, friends)
          const to = go[i]
          if (to && hypot(to[0] - o.w.x, to[1] - o.w.z) > 0.35) { o.w.yaw = atan2(to[0] - o.w.x, o.w.z - to[1]); o.w.update(1 / 60, 0, 1) } else o.w.update(1 / 60, 0, 0)
        })
      }
    },
    // All at once, each on its own way.
    together(ways) { const left = ways.map(w => [...w]); for (let n = 0; n < 700 && left.some(w => w.length); n++) { left.forEach((w, i) => { if (w.length && hypot(w[0][0] - all[i].w.x, w[0][1] - all[i].w.z) < 0.5) w.shift() }); this.step(0.1, left.map(w => w[0])) } return left.map((w, i) => w.length ? `${i} at ${told(all[i].w)}` : '').join('') },
    walk(i, way) { for (const to of way) { const go = []; go[i] = to; let n = 0; while (hypot(to[0] - all[i].w.x, to[1] - all[i].w.z) > 0.5) { this.step(0.25, go); if (++n > 100) return `stuck at ${told(all[i].w)} on the way to ${to[0] - X} ${to[1] - Z}` } } return '' }
  })
}
const ROADSIDE = [[X - 4, Z + 130], [X - 6, Z + 146]]
const toPlate = s => [[X + s * 7, Z - 47], [X + s * 16, Z - 40], [X + s * 15, Z - 31.5], [X + s * 8.1, Z - 30.5]]
const DOORSTEP = [[X, Z - 44], [X, Z - 38.6]], HALL = [[X, Z - 34], [X, Z - 26], [X, Z - 17]]

test('the hole at the top ends in there, and whoever is alone finds the way out again', () => {
  const [top, back] = DEEP; assert.equal(EXITS[top[2]][0], 'heart'); assert.equal(EXITS[back[2]][0], 'howlhorn')
  const [, x, z] = EXITS[top[2]]; assert.ok(cave(x, z) > 2 && at.f > 34)
  const w = put(world(), x, z, 36); let n = 0
  for (; n < 900 && !w.slip; n++) { w.yaw = atan2(back[0] - w.x, w.z - back[1]); w.update(1 / 60, 0, 1) }
  assert.ok(w.slip, told(w)); for (n = 0; n < 900 && w.slip; n++) w.update(1 / 60, 0, 0)
  assert.ok(!below(w.x, w.z, w.foot) && hypot(w.x - EXITS[back[2]][1], w.z - EXITS[back[2]][2]) < 7, told(w))
})
test('each plate has its own long way round, and is in reach of a paw', () => {
  const v = valley(2)
  for (const [i, s] of [[0, -1], [1, 1]]) {
    assert.equal(v.walk(i, toPlate(s)), ''); v[i].w.yaw = -s * PI / 2
    const near = new Spots(shared).look(v[i].w); assert.equal(near?.use?.does, `heart ${i + 1}`, told(v[i].w))
    assert.ok(v[i].heart.by(v[i].w, PLATES[i]) && !v[i].heart.by(v[i].w, PLATES[1 - i]))
  }
})
test('one dog alone never opens it, however fast it is', () => {
  const v = valley(1), way = toPlate(1), back = [...toPlate(-1)].reverse(); v[0].w.sprint = 1
  assert.equal(v.walk(0, toPlate(-1)), ''); v[0].heart.press(0)
  assert.equal(v.walk(0, [...back.slice(1), ...way]), ''); v[0].heart.press(1); v.step(0.5)
  assert.ok(v[0].heart.up === 0 && v[0].heart.touch === 2); v.step(LIT); assert.ok(v[0].heart.events.some(e => e[0] === 'miss'))
  // Nor by pressing both from one place, nor through the door, jumping and running.
  v[0].heart.press(0); v[0].heart.press(1); v.step(0.3); assert.equal(v[0].heart.up, 0)
  assert.equal(v.walk(0, [...[...way].reverse().slice(1), ...DOORSTEP]), ''); v[0].w.yaw = PI
  for (let n = 0; n < 600; n++) { if (n % 40 === 0) v[0].w.jump = true; v[0].w.update(1 / 60, n % 200 > 100 ? 1 : -0.6, 1) }
  assert.ok(v[0].w.z < DOOR.z, told(v[0].w))
})
test('two within a moment do, too late does not, and all four get through', () => {
  const v = valley(4)
  assert.equal(v.walk(0, toPlate(-1)), ''); assert.equal(v.walk(1, toPlate(1)), '')
  v[0].heart.press(0); v.step(LIT + 0.4); v[1].heart.press(1); v.step(2); assert.ok(v.every(o => o.heart.up === 0), 'a miss is a miss')
  v[0].heart.press(0); v.step(0.9); v[1].heart.press(1); v.step(2.5); assert.ok(v.every(o => o.heart.up === 1), v.map(o => o.heart.up).join(' '))
  const end = i => [[X, Z - 34], [X, Z - 26], [X - 3 + 2 * i, Z - 16 + (i % 2) * 2]]
  assert.equal(v.together([-1, 1, 0, 0].map((s, i) => [...s ? [...toPlate(s)].reverse().slice(1) : [], ...DOORSTEP, ...end(i)])), '')
  for (const o of v) assert.ok(cave(o.w.x, o.w.z) > 0 && o.w.z > Z - 20, told(o.w))
  v.step(OPEN); assert.ok(v.every(o => o.heart.up === 0), 'it closes behind them')
  v[2].heart.press(2); v.step(2.5); assert.ok(v.every(o => o.heart.up === 1), 'and opens from behind for one')
})
test('it never closes on anybody', () => {
  const v = valley(2); v[0].heart.opens(); v.step(2)
  assert.equal(v.walk(1, [...DOORSTEP, [X, DOOR.z]]), ''); v.step(OPEN + 5); assert.ok(v.every(o => o.heart.up === 1))
  assert.equal(v.walk(1, HALL), ''); v.step(6); assert.ok(v.every(o => o.heart.up === 0))
})
test('from the hall to the vault and out at the foot, but not in there', () => {
  const v = valley(1), { w, heart } = v[0]
  Object.assign(w, { x: X, z: Z - 17, foot: ground(X, Z - 17, 31) })
  const out = [...NECK, [VAULT[0], VAULT[1]], ...ROAR].map(p => [p[0], p[1]])
  assert.equal(v.walk(0, [[X, Z], ...out, ...ROADSIDE]), ''); assert.ok(!below(w.x, w.z, w.foot), told(w))
  v.step(20); assert.equal(heart.away, 0); assert.equal(v.walk(0, [ROADSIDE[0], [X - 8, Z + 116]]), '')
  for (let k = 0; k < 5; k++) { w.yaw = atan2(DRIFT.x - 4 + 2 * k - w.x, w.z - DRIFT.z + 6); for (let n = 0; n < 500; n++) { heart.update(1 / 60, w); if (n % 45 === 0) w.jump = true; w.update(1 / 60, 0, 1) } assert.ok(w.z > DRIFT.z, told(w)) }
})
test('a truck drives out of the vault', () => {
  const walls = world(), heart = new Heart(walls), t = new Truck(walls, [VAULT[0], VAULT[1], PI, ground(VAULT[0], VAULT[1], 27)]); t.who[0] = 'me'
  const me = { get x() { return t.x }, get z() { return t.z }, get foot() { return t.y } }, way = [...ROAR.slice(1).map(p => [p[0], p[1]]), ...ROADSIDE]
  let i = 0
  for (let n = 0; n < 60 * 90 && i < way.length; n++) {
    const [x, z] = way[i], want = atan2(x - t.x, t.z - z), off = abs(near(want - t.yaw)); heart.update(1 / 60, me, [], [t])
    t.update(1 / 60, { gas: hypot(t.vx, t.vz) < 10 * (off > 0.6 ? 0.4 : 1) ? 1 : 0, aim: { yaw: want, pitch: 0 } }); if (hypot(x - t.x, z - t.z) < 5) i++
    if (i < ROAR.length - 2) assert.ok(below(t.x, t.z, t.y), `out of the mountain through the rock at ${[t.x - X, t.z - Z, t.y]}`)
  }
  assert.equal(i, way.length, `it stands at ${[t.x - X, t.z - Z, t.y].map(v => v?.toFixed(1))}`)
})
test('it is dark in there but for the door, and no mushroom grows', () => {
  const lamps = ruins(() => new Kit({ ...shared, solids: [] })).flatMap?.(r => r.glows ?? []) ?? []
  for (const [x, , z] of lamps) if (abs(x - X) < 37 && z > Z - 78 && z < Z + 130) assert.ok(z < Z - 18, `${[x - X, z - Z]}`)
  assert.equal(LAMPS.length, 2); assert.ok(THRONE[4] > VAULT[4])
})
test('what a paw does is told to the others, and nothing that is not so', () => {
  const w = put(world(), X, Z - 50, 36), list = read(picture(0, w, { ...new Doing().read(w, new Hand([], w.walls), 1 / 60), touch: 2 }, { list: [] })); assert.equal(list.touch, 2)
})

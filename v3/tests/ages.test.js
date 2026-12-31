import test from 'node:test'
import assert from 'node:assert/strict'
import { Kit } from '../src/world/kit.js'
import { ruins } from '../src/world/ruins.js'
import { Blocks } from '../src/world/blocks.js'
import { ground } from '../src/world/terrain.js'
import { NECK, ROAR, THRONE, VAULT, below, cave } from '../src/world/under.js'
import { BASINS, GATE } from '../src/world/ages.js'
import { Ages, STAY, unseal } from '../src/game/ages.js'
import { HELD, LOOSE, REST, blocked, fly, placed } from '../src/game/items.js'
import { KINDS, kindOf } from '../src/game/kinds.js'
import { Rides } from '../src/game/rides.js'
import { Walker } from '../src/game/walker.js'
import { village } from '../src/world/village.js'
import { Spots } from '../src/game/spots.js'

// The five basins in the hall, and the gate they open. Which five things are right is told nowhere, not here either.
const { abs, atan2, hypot, PI, sin, cos } = Math, [X, Z] = [THRONE[0], -900]
const shared = { solids: [], seats: [], folk: [], wares: [], vines: [], signs: [], uses: [], songs: [], smokes: [] }
ruins(() => new Kit(shared))
const world = () => { const walls = new Float32Array(0); walls.blocks = new Blocks(shared.solids); return walls }
const HALLWARE = shared.wares.filter(w => abs(w[1] - X) < 20 && w[3] > Z - 22 && w[3] < Z + 10 && w[2] < 40 && w[2] > 29)
const thing = (name, x, y, z) => { const o = placed([kindOf(name), x, y, z, { turn: [0, 0, 0, 1] }]); return o }
const inside = (name, n) => thing(name, BASINS[n].x, BASINS[n].y + 0.1, BASINS[n].z)
// Lets promises of the key get through.
const soon = () => new Promise(r => setTimeout(r, 0))
const five = ['Apple', 'Loaf', 'Mug', 'Hat', 'Bone'], lay = () => { const all = five.map(inside); for (const o of all) o.state = REST; return all }
const run = async (a, seconds, items, all) => { for (let n = 0; n < seconds * 20; n++) { a.update(1 / 20, items, all); if (n % 5 === 0) await soon() } }
const me = { x: X, z: Z + 4, foot: 31 }

test('ten things lie in the hall, each in reach and none in a basin', () => {
  assert.equal(HALLWARE.length, 10); const walls = world()
  for (const w of HALLWARE) {
    const o = placed(w), name = KINDS[w[0]].name
    assert.ok(cave(o.at.x, o.at.z) > 0.6, `${name} is in the rock`)
    assert.ok(o.at.y - ground(o.at.x, o.at.z, 31) < 1.6 && !BASINS.some(b => hypot(b.x - o.at.x, b.z - o.at.z) < 1.2), name)
    assert.ok([0, 1, 2, 3, 4, 5, 6, 7].some(i => { const p = o.at.clone(); p.x += 0.9 * sin(i * PI / 4); p.z += 0.9 * cos(i * PI / 4); p.y = ground(p.x, p.z, 31) + 0.6; return cave(p.x, p.z) > 0.3 && !blocked(p, 0.3, walls) }), `${name}: nowhere to stand`)
  }
})
test('a thing thrown at a basin stays in it, also in the high one', () => {
  const walls = world()
  for (const b of BASINS) {
    const o = thing('Apple', b.x, b.y + 1, b.z); o.pose = null; o.state = LOOSE; o.speed.set(0.6, 0, 0.3)
    for (let n = 0; n < 1200; n++) fly(o, walls)
    const a = new Ages(null); o.speed.set(0, 0, 0); assert.ok(a.look([o])[b.stage], `${b.stage}: ${[o.at.x - b.x, o.at.y - b.y, o.at.z - b.z]}`)
  }
  // From where a dog stands before the high one, a good throw gets there: 9 m/s at most, see items.js.
  const high = BASINS.reduce((a, b) => b.y > a.y ? b : a); let hits = 0
  for (let pitch = 40; pitch < 75; pitch += 5) for (let v = 6; v <= 9; v += 0.5) {
    const c = cos(pitch * PI / 180), o = thing('Apple', high.x + 2.6 * sin(high.eyes[3] * PI / 180), ground(high.x, high.z, 31) + 0.9, high.z + 2.6 * cos(high.eyes[3] * PI / 180)); o.pose = null; o.state = LOOSE
    const d = hypot(o.at.x - high.x, o.at.z - high.z); o.speed.set((high.x - o.at.x) / d * v * c, v * sin(pitch * PI / 180), (high.z - o.at.z) / d * v * c)
    for (let n = 0; n < 1400; n++) fly(o, walls); o.speed.set(0, 0, 0); if (new Ages(null).look([o])[high.stage]) hits++
  }
  assert.ok(hits > 4, `${hits} throws land in it`)
})
test('five wrong things open nothing, and are tried once', async () => {
  let asked = 0; const a = new Ages(world(), async names => { asked++; assert.equal(names.join(), 'apple,loaf,mug,hat,bone'); return null })
  const items = lay(); await run(a, 5, items, [me])
  assert.deepEqual([asked, a.up, a.lit(0)], [1, 0, false]); assert.ok(a.events.some(e => e[0] === 'wrong')); await run(a, 6, items, [me]); assert.ok(a.lit(0) && asked === 1)
  assert.equal(await unseal(five.map(f => f.toLowerCase())), null)
})
test('the right five open it for as long as they lie there and a while longer, but never shut anybody in', async () => {
  const a = new Ages(world(), async () => 'a verse\n#somewhere'), items = lay(); a.verse = ''
  assert.match(a.read('verse')[1], /worn/); await run(a, 6, items, [me]); assert.equal(a.up, 1); assert.equal(a.read('verse')[1], 'a verse')
  assert.match(a.read('paw somewhere')[1], /found/); assert.match(a.read('paw elsewhere')[1], /cold/)
  items[2].state = HELD; await run(a, STAY - 5, items, [me]); assert.equal(a.up, 1)
  await run(a, 20, items, [{ x: X, z: GATE.z, foot: GATE.y }]); assert.equal(a.up, 1, 'somebody stands in it'); await run(a, 5, items, [me]); assert.equal(a.up, 0)
})
test('nobody looks at basins from outside the mountain, and four things are not five', async () => {
  let asked = 0; const a = new Ages(null, async () => { asked++; return 'x' }), items = lay()
  await run(a, 4, items, [{ x: 0, z: 100, foot: 0 }]); assert.equal(asked + a.held.filter(Boolean).length, 0)
  items[4].at.x += 3; await run(a, 4, items, [me]); assert.deepEqual([asked, a.held.filter(Boolean).length], [0, 4])
})
test('shut it lets nobody through, open it leads to the vault and the truck that waits there', () => {
  const walls = world(), a = new Ages(walls), w = new Walker(walls), way = [[X, Z + 8], [X, Z + 19], ...NECK.slice(1).map(p => [p[0], p[1]]), [VAULT[0], VAULT[1]]]
  const walk = () => { Object.assign(w, { x: X, z: Z + 4, foot: ground(X, Z + 4, 31) }); let i = 0; for (let n = 0; n < 1500 && i < way.length; n++) { const [x, z] = way[i]; w.yaw = atan2(x - w.x, w.z - z); if (n % 60 === 0) w.jump = true; w.update(1 / 60, 0, 1); if (hypot(x - w.x, z - w.z) < 0.6) i++ } return i }
  assert.ok(walk() < way.length && w.z < GATE.z, `${[w.x - X, w.z - Z]}`)
  for (const s of [-3, -1.8, 1.8, 3]) { Object.assign(w, { x: X, z: Z + 11, foot: ground(X, Z + 11, 31) }); for (let n = 0; n < 500; n++) { w.yaw = atan2(X + s - w.x, w.z - Z - 18); if (n % 50 === 0) w.jump = true; w.update(1 / 60, 0, 1) } assert.ok(w.z < GATE.z, `past it at ${s}`) }
  a.up = 1; a.until = 1e9; a.update(0.01, []); assert.equal(walk(), way.length, `${[w.x - X, w.z - Z]}`)
  const klin = new Rides(walls).list.filter(r => !r.spare).at(-1); assert.equal(klin.name, 'Klin'); assert.ok(below(klin.x, klin.z, klin.y) && hypot(klin.x - VAULT[0], klin.z - VAULT[1]) < 4 && ROAR.length > 3)
})
test('a paw in stone stands at four places far apart, and each can be read', () => {
  const town = village(), spots = new Spots(town), walls = new Float32Array(0), stones = town.uses.filter(u => u.does.startsWith('paw')); walls.blocks = new Blocks(town.solids)
  assert.equal(stones.length, 4); assert.equal(new Set(stones.map(u => u.does)).size, 4)
  for (const u of stones) {
    assert.ok(stones.every(o => o === u || hypot(o.at[0] - u.at[0], o.at[2] - u.at[2]) > 200), u.does)
    let read = 0
    for (let i = 0; i < 8; i++) {
      const w = new Walker(walls); w.x = u.at[0] + 0.9 * sin(i * PI / 4); w.z = u.at[2] + 0.9 * cos(i * PI / 4); w.foot = ground(w.x, w.z); w.yaw = atan2(u.at[0] - w.x, w.z - u.at[2])
      for (let n = 0; n < 60; n++) w.update(1 / 60, 0, 0)
      if (spots.look(w)?.use === u) read++
    }
    assert.ok(read >= 2, `${u.does}: read from ${read} sides`)
  }
})

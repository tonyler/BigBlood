import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { RULES } from '../server/judge.js'
import { pack, unpack, wish } from '../src/game/steps.js'
import { AT, thick, thin } from '../src/game/friends.js'
import { ground } from '../src/world/terrain.js'
import { DOOR, PLATES } from '../src/world/heart.js'

// The referee against cheats, and what it costs. Honest players on bad lines are in wire.test.js.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const setup = how => { const net = new Lines(how); clock = 1.8e12; net.turn = t => { clock = t * 1000 }; return net }
const gap = (a, b) => Math.hypot(a.x - b.x, a.foot - b.foot, a.z - b.z)
const ask = (net, page, m) => net.judge.hear(page.net.id, m instanceof Uint8Array ? m : JSON.stringify(m))
const thing = (net, page, i, k, more = {}) => ask(net, page, { t: 'say', k: 'thing', d: { ...net.judge.about(i), k, ...more } })
const loose = net => net.judge.world.items.findIndex(o => o.state === 0 && !o.slots)

test('who says it stands elsewhere is put back, and nobody else sees it there', () => {
  const net = setup(), a = net.page('A'), b = net.page('Bb')
  net.run(1); const was = { x: a.walker.x, foot: a.walker.foot, z: a.walker.z }
  Object.assign(a.walker, { x: was.x + 300, z: was.z - 200, foot: was.foot + 40 })
  let far = 0
  net.run(1.5, () => { const f = b.company.friends[0]; if (f) far = Math.max(far, gap(f, was)) })
  assert.ok(net.at(a).refused.place >= 1); assert.ok(gap(net.at(a).w, was) < 3); assert.ok(gap(a.walker, was) < 3, 'its own page is back as well')
  assert.ok(far < 3, `others saw it ${far.toFixed(1)} m away`)
})
test('nobody lives faster than time, and there is no wish for flying', () => {
  const net = setup(), a = net.page('A'), b = net.page('Bb'), c = net.page('Ccc'); net.run(1)
  net.put([a, 40, 150], [b, 44, 150], [c, 48, 150])
  const from = [a, b, c].map(p => net.at(p).walked); let top = 0
  net.run(8, (p, n) => {
    const { walker: w } = p
    w.yaw = n % 240 < 120 ? 0 : Math.PI; p.ahead = 1
    if (p === c) { w.sprint = 9; w.jump = w.up = w.helps = true; w.rise = 9; w.air = 0; w.go[0] = 1; const j = net.at(c).w; top = Math.max(top, j.foot - ground(j.x, j.z, j.foot)) } else { w.sprint = 1; w.jump = false }
    if (p === b) for (let k = 0; k < 4; k++) w.update(1 / 60, 0, 1)
  })
  const [honest, fast, wild] = [a, b, c].map((p, k) => net.at(p).walked - from[k])
  assert.equal(net.at(a).fixed, 0); assert.ok(net.at(b).refused['too fast'] >= 1)
  assert.ok(fast < honest * 1.2, `${fast.toFixed(1)} m against ${honest.toFixed(1)} m`)
  assert.ok(top < 2.3, `${top.toFixed(2)} m high`); assert.ok(wild < 8 * 5, `${wild.toFixed(1)} m`)
  assert.ok(net.at(c).fixed > 3)
})
test('a thing: only within reach, one owner, thrown no harder than a dog can, and never doubled', () => {
  const net = setup(), a = net.page('A'), b = net.page('Bb'); net.run(1)
  const { judge } = net, i = loose(net), { at } = judge.world.items[i]
  thing(net, a, i, 'away'); assert.equal(judge.item(i).by, null, 'too far away')
  net.put([a, at.x + 0.5, at.z], [b, at.x - 0.5, at.z])
  thing(net, a, i, 'away'); thing(net, b, i, 'away'); assert.equal(judge.item(i).by, a.net.id, 'who was first has it')
  const here = p => [net.at(p).place.x, net.at(p).place.foot + 0.6, net.at(p).place.z]
  thing(net, b, i, 'flies', { p: here(b), v: [0, 5, 0] }); assert.equal(judge.item(i).by, a.net.id)
  thing(net, a, i, 'flies', { p: here(a), v: [50, 0, 0] }); assert.equal(judge.item(i).by, a.net.id, 'too hard')
  thing(net, a, i, 'lies', { p: [at.x + 40, at.y, at.z] }); assert.equal(judge.item(i).by, a.net.id, 'not from afar')
  thing(net, a, i, 'flies', { p: here(a), v: [2, 3, 0] }); assert.equal(judge.item(i).by, null)
  for (const d of [{ i: 1e9 }, { i: '__proto__' }, { i, k: 'away', p: [0, NaN, 0] }, null]) ask(net, a, { t: 'say', k: 'thing', d })
  // Someone else's thing does not go into one's own backpack.
  const bag = judge.world.items.findIndex(o => o.slots), sack = judge.world.items[bag].at
  net.put([a, at.x + 0.5, at.z], [b, sack.x + 0.5, sack.z])
  net.run(3); thing(net, a, i, 'away'); thing(net, b, bag, 'away'); assert.equal(judge.item(bag).by, b.net.id)
  const c = judge.item(bag).c.map((_, k) => k ? -1 : i)
  thing(net, b, bag, 'away', { c }); assert.equal(judge.item(i).inn, null); assert.equal(judge.item(i).by, a.net.id)
})
test('a seat is for one and within reach, and where a ride is no page can say', () => {
  const net = setup(), a = net.page('A'), b = net.page('Bb'); net.run(1)
  const { judge } = net, i = judge.rides.findIndex(f => f.r.family === 'plane'), { r } = judge.rides[i], was = [r.x, r.y, r.z], stands = () => assert.deepEqual([r.x, r.y, r.z].map(v => Math.round(v * 100)), was.map(v => Math.round(v * 100)))
  a.rides.board(a.walker, a.rides.list[i], 0); net.run(0.5); assert.equal(net.at(a).ride, null, 'too far away'); assert.equal(a.walker.ride, null); assert.equal(net.at(a).refused['ride: too far'], 1)
  const [x, foot, z] = r.exit(0); net.put([a, x, z, foot], [b, x + 0.3, z, foot]); net.run(1); net.clean(a, b)
  for (const p of [a, b]) p.rides.board(p.walker, p.rides.list[i], 0)
  net.run(1); assert.equal(r.who[0], a.net.id); assert.equal(net.at(b).ride, null); assert.equal(b.walker.ride, null); assert.equal(net.at(b).refused['ride: taken'], 1); assert.ok(net.at(b).fixed < 3 && !net.at(b).refused['not its ride'], JSON.stringify(net.at(b).refused))
  // The way pages without a referee tell where a ride is, and that they sit, fall or were hit.
  const drive = (p, by) => { const q = p.rides.list[i], old = q.pack(); by(q); const list = new Float32Array([i, 1, 1, ...q.pack()]), m = new Uint8Array(4 + list.byteLength); q.unpack(old); m[0] = 3; m.set(new Uint8Array(list.buffer), 4); return ask(net, p, m) }
  for (const p of [a, b]) { net.at(p).refused = {}; drive(p, q => { q.x += 0.5 }); drive(p, q => { q.y += 500 }); assert.equal(net.at(p).refused.nonsense, 2) }
  for (const why of ['ride', 'fall', 'hit']) ask(net, b, { t: 'free', e: net.at(b).era, why, i, seat: 0, at: [r.x, r.y + 50, r.z] })
  assert.equal(net.at(b).free, null); assert.equal(r.who[0], a.net.id); stands()
})
test('the door with two plates does not open for one dog that says so', () => {
  const net = setup(), a = net.page('A'), b = net.page('Bb'); net.run(1)
  const { judge } = net, [p, q] = PLATES, at = (n, side) => [n.x + side, n.z, undefined]
  const claims = (page, touch) => { page.heart.press = () => {}; Object.defineProperty(page.heart, 'touch', { configurable: true, get: () => touch, set() {} }) }
  for (const n of [1, 2, 3]) { claims(a, n); net.run(1) }
  assert.ok(judge.heart.time >= judge.heart.until, 'from afar')
  const foot = p.foot ?? DOOR.y
  net.put([a, p.x, p.z + 0.6, foot]); for (const n of [1, 3, 2, 3]) { claims(a, n); net.run(0.4) }
  assert.ok(judge.heart.time >= judge.heart.until, 'alone')
  net.put([b, q.x, q.z + 0.6, foot]); claims(a, 1); claims(b, 2); net.run(1)
  assert.ok(judge.heart.time < judge.heart.until, 'two open it'); assert.ok(a.door > 0 && b.door > 0)
})
test('what is watched has its limits: no falling from nowhere, no rope without one, no endless flight', () => {
  const net = setup(), a = net.page('A'); net.run(1); net.put([a, 40, 150])
  const { place } = net.at(a), from = { ...place }, says = (why, at = [place.x, place.foot, place.z]) => ask(net, a, { t: 'free', e: net.at(a).era, why, at })
  for (const why of ['fall', 'hit', 'rope', 'sit', '__proto__', undefined]) { says(why); assert.equal(net.at(a).free, null, String(why)) }
  // Away in a mini game it comes back to where it was.
  says('away'); assert.equal(net.at(a).free.why, 'away')
  const s = { n: [from.x + 60, from.foot, from.z, 0, -100, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], f: [1, 0, 0, 0, 0, 0], go: [0, 0], drift: [0, 0], slip: null }
  ask(net, a, { t: 'walks', e: net.at(a).era, s }); assert.ok(gap(net.at(a).w, from) < 0.5)
  for (const bad of [null, { ...s, n: [1] }, { ...s, go: [9, 9] }, { ...s, n: s.n.map(() => NaN) }]) { says('away'); ask(net, a, { t: 'walks', e: net.at(a).era, s: bad }); assert.equal(net.at(a).free, null) }
})
test('a picture arrives as it was sent, in fewer bytes', () => {
  const all = new Float32Array(Object.keys(AT).length); all[0] = 1; all[9] = -2.5; all[all.length - 1] = 7
  const bytes = thin(all, 4)
  assert.deepEqual(thick(bytes.subarray(4)), all); assert.ok(bytes.length < 32)
  assert.ok(Number.isNaN(thick(bytes.subarray(4, -4)).at(-1)), 'cut short it is no picture')
})
test('nonsense is thrown away and its sender after a while', () => {
  const net = setup(), page = net.page('A'); net.run(0.5)
  const { judge } = net, good = new Uint8Array(pack(0, 0, [1, 2, 3], [wish(page.walker, 0, 1)]))
  assert.ok(unpack(good)); assert.equal(unpack(good.slice(0, -1)), null); assert.equal(unpack(new Uint8Array(4000)), null)
  const nan = good.slice(); new DataView(nan.buffer).setFloat32(9, NaN); assert.equal(unpack(nan), null)
  let stays = true, n = 0
  while (stays && n < 100) { stays = judge.hear(page.net.id, n % 2 ? new Uint8Array(n) : '{"t":' + n); n++ }
  assert.equal(n, RULES.strikes); assert.ok(Number.isFinite(net.at(page).w.x))
})
test('twenty fit, the next one does not, and who leaves lets go of everything', () => {
  const net = setup(), pages = Array.from({ length: 3 }, () => net.page()), { judge } = net; net.run(0.5)
  for (let n = 3; n < RULES.most; n++) assert.ok(judge.join('more'))
  assert.equal(judge.join('late'), null)
  const i = loose(net), { at } = judge.world.items[i]; net.put([pages[0], at.x + 0.4, at.z])
  thing(net, pages[0], i, 'away'); assert.equal(judge.item(i).by, pages[0].net.id)
  judge.leave(pages[0].net.id); assert.equal(judge.item(i).by, null)
  assert.ok(judge.join('late'))
})
test('it costs little: twenty dogs and one referee', () => {
  const net = setup(), { judge } = net, names = Array.from({ length: 20 }, (_, k) => 'dog' + k), pages = names.map(n => net.page(n)); net.run(0.4)
  let mine = 0; net.bytes = 0
  const time = () => process.cpuUsage().user / 1000
  for (const k of ['step', 'hear']) { const does = judge[k].bind(judge); judge[k] = (...a) => { const t = time(), r = does(...a); mine += time() - t; return r } }
  pages.forEach((p, k) => { p.walker.yaw += k * 0.3 })
  net.run(4, (p, n) => { const { walker: w } = p; w.yaw += 0.01 * Math.sin(n / 90); w.sprint = 1; w.jump = n % 130 < 4; p.ahead = 1 })
  const [ms, kilobits] = [mine / 4, net.bytes / 4 / 20 * 8 / 1000]
  console.log(`# ${ms.toFixed(0)} ms of processor time for a second with twenty players, ${kilobits.toFixed(0)} kbit/s to each; put right ${pages.reduce((n, p) => n + net.at(p).fixed, 0)} times`)
  assert.ok(ms < 500, `${ms.toFixed(0)} ms a second`); assert.ok(kilobits < 260)
})

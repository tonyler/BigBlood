// Gone Fishing: what lives where, what the referee believes, how a fish is pulled in, and the book.
import './quiet.js'
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { FISH } from '../src/game/fishes.js'
import { BITES, CAST, Fight, ROD, Waters, book, enters, picks, shortest, strong, waters } from '../src/game/fishing.js'
import { Fishing } from '../src/fishing.js'
import { modelled } from '../src/graphics/fish.js'
import { picture } from '../src/book.js'
import { REST } from '../src/game/items.js'
import { KINDS } from '../src/game/kinds.js'
import { ground } from '../src/world/terrain.js'

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
// A dry spot on the shore of the valley's lake, looking at water six metres off.
const SHORE = (() => {
  for (let x = -75; x < -20; x++) for (let z = 65; z < 120; z++) {
    if (waters(x, z, ground(x, z)) || ground(x, z) < -0.5) continue
    for (let yaw = 0; yaw < 6; yaw += 0.5) { const s = Math.sin(yaw), c = -Math.cos(yaw); if ([3, 4, 6, 8, 10, 12].every(d => waters(x + s * d, z + c * d, ground(x, z))) && !valley.walls.blocks.near(x, z).length) return { x, z, yaw } }
  }
})()
const setup = (...names) => {
  const net = new Lines(); let was = 0; clock = 1.8e12
  net.turn = t => { clock = t * 1000; const ms = Math.round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }
  const pages = names.map(n => net.page(n)); net.run(0.5)
  for (const p of pages) p.fish = p.company.fishing
  return [net, ...pages]
}
// The key as main.js gives it to the rod.
const keys = p => { const was = p.key; p.key = typeof p.want === 'function' ? p.want(p) : !!p.want; if (p.key && !was) p.press.use = true; p.fish.takes(p.press, p.key, 1 / 60) }
// Takes a rod where it lies, one for each, and brings it along.
function stands(net, ...pages) {
  const rods = pages[0].items.flatMap((o, i) => KINDS[o.kind].name === ROD && o.state === REST ? [i] : []), at = pages[0].items[rods[0]].at
  net.put(...pages.map(p => [p, at.x + 0.4, at.z, at.y]))
  pages.forEach((p, n) => assert.ok(p.hand.held || p.hold(rods[n]))); net.run(0.6, keys)
  net.put(...pages.map((p, i) => [p, SHORE.x, SHORE.z + i * 0.01])); pages.forEach(p => { p.walker.yaw = SHORE.yaw }); net.run(0.3, keys)
}
function throws(net, p, seconds = 0.5) { p.want = true; net.run(seconds, keys); p.want = false; net.run(0.4, keys) }
const until = (net, ok, most = 20, play = keys) => { for (let t = 0; t < most; t += 0.1) { if (ok()) return true; net.run(0.1, play) } return ok() }

test('twenty-four fish, each with a home, a joke and a body', () => {
  assert.equal(FISH.length, 24); assert.equal(new Set(FISH.map(f => f.name)).size, 24)
  for (const [n, f] of FISH.entries()) {
    assert.ok(f.cm[0] > 0 && f.cm[1] > f.cm[0]); assert.ok(f.line.length > 20 && f.line.length < 75, f.name); assert.ok(f.looks.some(o => o.is === 'eye' || o.glows) && f.looks.some(o => o.is === 'ball'), f.name)
    const g = modelled(n), { radius } = g.boundingSphere; assert.ok(radius > 0.3 && radius < 0.95, `${f.name} ${radius}`); assert.ok(g.index.count / 3 < 6500, `${f.name} has ${g.index.count / 3} triangles`)
    const p = g.attributes.position.array; assert.ok(p.every(Number.isFinite), f.name)
    const drawn = picture(n); assert.ok(!/NaN|undefined/.test(drawn), f.name); assert.match(picture(n, false), /fish dark/)
  }
  for (const where of ['lake', 'river', 'sea', 'cave']) { const all = FISH.filter(f => f.where === where); assert.ok(all.length >= 5); assert.equal(all.filter(f => f.rare === 'legend').length, 1, where); assert.ok(all.filter(f => f.rare === 'common').length > 1) }
})

test('every water gives its own fish, the seldom ones seldom', () => {
  let seed = 1; const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647, counts = {}
  for (const where of ['lake', 'river', 'sea', 'cave']) for (let i = 0; i < 4000; i++) { const { n, cm } = picks(where, chance), f = FISH[n]; assert.equal(f.where, where); assert.ok(cm >= f.cm[0] && cm <= f.cm[1]); counts[f.rare] = (counts[f.rare] ?? 0) + 1 }
  assert.ok(counts.common > counts.uncommon && counts.uncommon > counts.rare && counts.rare > counts.legend && counts.legend > 100)
  assert.equal(waters(0, 0, ground(0, 0)), null); assert.equal(waters(-50, 90, 0).where, 'lake')
})

test('who lets go while it pulls lands every fish, who only winds loses it, who does nothing too', () => {
  let seed = 7; const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const plays = (s, does, late = 0.35) => { const f = new Fight(s, 12, chance), seen = []; let t = 0; while (!f.done && t < 90) { seen.push(f.pulls); f.update(1 / 60, does(seen[Math.max(0, seen.length - 1 - Math.round(late * 60))], f)); t += 1 / 60 } return [f.done, t] }
  for (const s of [0.25, 0.45, 0.7, 1]) {
    let here = 0
    for (let i = 0; i < 40; i++) { const [done, t] = plays(s, (pulls, f) => !pulls && f.tight < 0.8); if (done === 'here') { here++; assert.ok(t >= shortest(s, 12) - 0.02 && t < 45, `${s}: ${t}`) } }
    assert.ok(here === 40, `${s}: ${here} of 40`)
    for (let i = 0; i < 10; i++) { assert.equal(plays(s, () => false)[0], 'away'); assert.equal(plays(s, () => true)[0], 'snap') }
  }
})

test('one catches a fish with the referee, others see it, and the book keeps it', () => {
  const [net, a, b] = setup('Rex', 'Ada'); stands(net, a, b)
  assert.ok(a.fish.may, 'it may fish'); assert.equal(a.fish.word, 'Cast')
  throws(net, a); assert.ok(a.fish.busy); assert.ok(b.fish.lines.has(a.net.id), 'others see the line')
  const at = net.judge.fishing.waters.lines.get(a.net.id); assert.ok(at, 'the referee knows it')
  assert.ok(until(net, () => a.fish.bites), 'something bites')
  a.want = true; net.run(0.15, keys); a.want = p => !!p.fish.fight && !p.fish.fight.pulls && p.fish.fight.tight < 0.8
  assert.ok(until(net, () => a.fish.fight, 2)); assert.ok(until(net, () => !a.fish.busy, 90))
  const got = a.fish.events.find(([what]) => what === 'catch'); assert.ok(got, JSON.stringify(a.fish.events.at(-1)))
  const { n, cm } = got[3]; assert.equal(FISH[n].where, 'lake'); assert.deepEqual(a.fish.book[n], [1, cm]); assert.ok(got[3].fresh && got[3].best)
  assert.deepEqual(net.at(a).fish, { [n]: [1, cm] }); assert.equal(b.fish.known, 0); assert.ok(b.fish.caught.has(a.net.id)); assert.equal(b.fish.best.n, n)
  const c = net.page('Cy'); net.run(0.6, p => p.fish && keys(p)); assert.equal(c.company.fishing.best.n, n, 'who comes later hears of the longest')
})

test('too early, too late, and walking off: the line comes in empty', () => {
  const [net, a] = setup('Rex'); stands(net, a)
  const why = () => a.fish.events.filter(([what]) => what === 'in').at(-1)?.[3]
  throws(net, a); assert.ok(a.fish.busy); net.run(0.8, keys); a.want = true; net.run(0.1, keys); a.want = false; net.run(0.5, keys); assert.ok(!a.fish.busy); assert.ok(['', 'early'].includes(why()))
  throws(net, a); assert.ok(until(net, () => a.fish.bites)); assert.ok(until(net, () => !a.fish.busy, 4)); assert.equal(why(), 'late')
  throws(net, a); assert.ok(a.fish.busy); a.press.interact = true; net.run(0.5, keys); assert.ok(!a.fish.busy, 'taken in by hand')
  throws(net, a); assert.ok(a.fish.busy); net.put([a, SHORE.x - 60, SHORE.z]); net.run(0.5, keys); assert.ok(!a.fish.busy); assert.equal(net.judge.fishing.waters.lines.size, 0)
  // The rod goes: so does the line.
  stands(net, a); throws(net, a); assert.ok(a.fish.busy); a.press.drop = true; net.run(0.8, keys); assert.ok(!a.fish.busy); assert.equal(net.judge.fishing.waters.lines.size, 0)
})

test('a page that lies catches nothing', () => {
  const [net, a] = setup('Rex'), send = m => a.net.raw(JSON.stringify({ t: 'fish', ...m })), w = net.judge.fishing.waters
  const { x, z, yaw } = SHORE, at = d => [x + Math.sin(yaw) * d, 0, z - Math.cos(yaw) * d]
  net.put([a, x, z]); send({ do: 'cast', at: at(6) }); net.run(0.4); assert.equal(w.lines.size, 0, 'no rod, no line')
  stands(net, a)
  for (const where of [at(30), [x, 0, z], [0, 0, 0], [-130, 0, 510]]) { send({ do: 'cast', at: where }); net.run(0.5); assert.equal(w.lines.size, 0, String(where)) }
  send({ do: 'landed' }); net.run(0.5); assert.equal(net.at(a).fish, undefined)
  send({ do: 'cast', at: at(10) }); net.run(0.5); assert.equal(w.lines.size, 1); send({ do: 'landed' }); net.run(0.5); assert.equal(net.at(a).fish, undefined, 'nothing has bitten')
  while (w.lines.get(a.net.id)?.k === 'wait') net.run(0.05)
  send({ do: 'hook' }); net.run(0.2); assert.equal(w.lines.get(a.net.id).k, 'fight'); send({ do: 'landed' }); net.run(0.5); assert.equal(net.at(a).fish, undefined, 'faster than one can wind'); assert.equal(w.lines.size, 0)
  for (const m of [{ do: 'toString' }, { do: 'cast' }, { do: 'cast', at: ['x', 1, 2] }, { do: 3 }]) { net.clean(a); send(m); net.run(0.6); assert.equal(w.lines.size, 0) }
})

test('without a referee the page plays it by itself', () => {
  const w = { ...SHORE, foot: ground(SHORE.x, SHORE.z) }, kind = KINDS.findIndex(k => k.name === ROD), company = { walker: w, hand: { held: { kind }, walls: valley.walls }, sniff: {}, pie: {}, boss: false, net: {} }, fish = new Fishing(company)
  const step = on => { clock += 1000 / 60; const press = on && !step.on ? { use: true } : {}; step.on = on; fish.takes(press, on, 1 / 60); fish.update(1 / 60); assert.ok(!press.use && !press.down) }
  for (let i = 0; i < 60; i++) step(true); assert.ok(fish.share > 0.8); step(false); assert.ok(fish.busy)
  for (let i = 0; i < 1200 && !fish.bites; i++) step(false); assert.ok(fish.bites)
  step(true); assert.ok(fish.fight); for (let i = 0; i < 6000 && fish.busy; i++) step(!fish.fight.pulls && fish.fight.tight < 0.8)
  assert.equal(fish.known, 1); const from = { x: w.x, y: w.foot + 1, z: w.z }; fish.lines.set('me', { at: [w.x + 5, 0, w.z], k: 'bite', since: 0 }); assert.ok(fish.floats('me', from).every(Number.isFinite))
})

test('the book believes only what can be', () => {
  const [least, most] = FISH[3].cm
  assert.deepEqual(book({ 3: [2, least], 99: [1, 5], 4: [0, 10], 5: [1, 1e9], 6: 'x', constructor: [1, 1] }), { 3: [2, least] }); assert.deepEqual(book(null), {}); assert.deepEqual(book([]), {})
  assert.deepEqual(enters({ 3: [1, most] }, { n: 3, cm: least }), { 3: [2, most] })
  const said = []; const w = new Waters(() => {}, m => said.push(m.k), () => 0.99); w.cast('a', [0, 0, 0], 'sea', 5, 0); for (let t = 0; t < 30; t += 0.1) w.step(t)
  assert.deepEqual(said, ['out', 'nibble', 'nibble', 'bite', 'in']); assert.ok(strong(0) < 1 && CAST.far < CAST.walks && BITES.open > 1)
})

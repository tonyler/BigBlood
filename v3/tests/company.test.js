import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import './quiet.js'
import { Company } from '../src/company.js'
import { Mic } from '../src/net.js'
import { Doing } from '../src/character/moves.js'
import { Arcade, COUNT, SOON } from '../src/game/arcade.js'
import { HELD, Hand, LOOSE, REST, STOWED, WORN, stock } from '../src/game/items.js'
import { Rides } from '../src/game/rides.js'
import { Spots } from '../src/game/spots.js'
import { Walker } from '../src/game/walker.js'
import { Wires } from './wires.js'

// Two, five and ten whole clients on wires that are slow, uneven and break: the same code as in the
// browser, only the net and the microphone are played. At the end everybody must agree.
mock.timers.enable({ apis: ['setTimeout'] })
const DT = 1 / 30, maps = [{ key: 'one', par: 10 }]
const toy = () => ({ name: 'Toy', maps, low: true, far: 0, time: 0, over: null, medal: () => 0, least: () => 1, enter(m) { this.map = m }, leave() { this.map = null }, ready() { this.over = null; this.far = this.time = 0 }, go(t) { this.went = t }, update(t) { this.time = this.went ? t - this.went : 0; return this.over } })
function client(id, wires) {
  const walls = new Float32Array(0), walker = new Walker(walls), items = stock(), hand = new Hand(items, walls), rides = new Rides(walls), acting = new Doing(), c = { id, walker, items, hand, rides, acting, pads: {}, wants: {} }
  c.company = new Company({ walker, hand, items, rides, spots: new Spots(), guests: { keep() {}, list: new Map() }, room: 'test', status() {}, floorAt: () => 'grass' })
  c.company.arcade = c.arcade = new Arcade({ walker: { ...walker, go: [0, 0], drift: [0, 0] }, games: { toy: toy() }, store: { read: () => ({}), write() {} }, now: () => 1.8e9 + wires.now, send: (m, to) => c.company.net.send('game', m, to), friends: () => c.company.friends, id: () => id })
  c.net = c.company.net; c.net.lib = wires.lib(id)
  c.hold = i => { const o = items[i]; if (hand.held || o.state !== REST && o.state !== LOOSE) return false; o.state = HELD; hand.held = o; return true }
  c.throw = () => { const o = hand.held; if (!o) return; o.at.set(walker.x, walker.foot + 1, walker.z); o.speed.set(2, 2, 1); o.state = LOOSE; hand.held = null }
  c.frame = () => {
    c.company.before(DT); rides.update(DT, walker, c.pads); walker.update(DT, 0, c.wants.ahead ?? 0, 0, 0); c.company.settle([], DT); hand.update(walker, 1, DT, {})
    c.arcade.update(DT); c.company.after(DT, acting.read(walker, hand, DT))
  }
  return c
}
const hush = () => new Promise(done => setImmediate(done))
async function valley(n, how) {
  const wires = new Wires(how), all = Array.from({ length: n }, (_, i) => client('dog' + i, wires))
  for (const c of all) await c.net.open({ name: 'Dog ' + c.id, look: {} })
  await hush()
  const run = async (seconds, each) => { for (let t = 0; t < seconds; t += DT) { wires.run(wires.now + DT); each?.(wires.now); for (const c of all) c.frame() } await hush() }
  return { wires, all, run }
}
const kind = (c, i) => c.company.shared.kind(c.items[i]).replace('me', 'away')
// Everybody tells the same about every thing: who answers for it, what it does, where it lies.
function agree(all, touched) {
  for (const i of touched) {
    const facts = all.map(c => { const f = c.company.shared.facts[i]; return `${f.by === 'me' ? c.id : f.by} ${f.count} ${kind(c, i)}` })
    assert.equal(new Set(facts).size, 1, `thing ${i}: ${facts.join(' | ')}`)
    assert.ok(all.filter(c => c.hand.held === c.items[i]).length <= 1, 'one has it')
    if (kind(all[0], i) === 'lies') for (const c of all) assert.ok(c.items[i].at.distanceTo(all[0].items[i].at) < 0.05, `thing ${i} lies elsewhere by ${c.items[i].at.distanceTo(all[0].items[i].at)}`)
    if (kind(all[0], i) === 'away') assert.equal(all.filter(c => c.hand.held === c.items[i]).length, 1, `thing ${i} is held by nobody`)
  }
}
// Everybody grabs at the same few things and throws them away again.
const romp = (wires, all, touched) => () => { for (const c of all) { if (wires.chance() > 0.12) continue; if (c.hand.held) c.throw(); else c.hold(touched[Math.floor(wires.chance() * touched.length)]) } }

for (const n of [2, 5, 10]) {
  const touched = [0, 1, 2, 3, 4, 5].slice(0, n === 2 ? 3 : 6)
  test(`${n} clients, a quarter of a second late: friends, names and things agree`, async () => {
    const { wires, all, run } = await valley(n, { delay: 0.25, uneven: 0.15 })
    await run(1)
    for (const c of all) { assert.equal(c.company.friends.length, n - 1); assert.ok(c.company.friends.every(f => f.name === 'Dog ' + f.id && f.here)) }
    await run(6, romp(wires, all, touched)); await run(6)
    agree(all, touched)
  })
  test(`${n} clients, wires that break and mend: everybody comes back to the same world`, async () => {
    const { wires, all, run } = await valley(n, { delay: 0.12, uneven: 0.1, seed: 11 })
    await run(1)
    for (let turn = 0; turn < 3; turn++) {
      const c = all[turn % n], other = all[(turn + 1) % n]
      await run(2, romp(wires, all, touched))
      if (turn === 1 && n > 2) wires.cut(c.id, other.id); else wires.lose(c.id)
      await run(2, romp(wires, all, touched))
      if (turn === 1 && n > 2) wires.mend(c.id, other.id); else wires.find(c.id)
      await run(1.5)
      for (const c of all) assert.equal(c.company.friends.length, n - 1)
    }
    await run(6)
    agree(all, touched)
  })
}

test('who keeps something in the hand while the wire is down still has it afterwards', async () => {
  const { wires, all: [a, b], run } = await valley(2)
  await run(0.5); assert.ok(a.hold(2)); await run(0.5)
  assert.equal(b.items[2].state, STOWED)
  wires.lose('dog0'); await run(3); assert.ok(b.items[2].state !== STOWED, 'it seems to lie there')
  wires.find('dog0'); await run(1.5)
  assert.equal(a.hand.held, a.items[2]); assert.equal(b.items[2].state, STOWED)
  agree([a, b], [2])
})

test('who leaves takes its last words along: the others agree all the same', async () => {
  const { wires, all: [a, b, c], run } = await valley(3)
  await run(0.5); assert.ok(c.hold(3)); await run(0.5)
  // It lays the thing down far away. One hears of it, the other does not any more.
  wires.cut('dog1', 'dog2'); c.items[3].at.set(30, 0.1, 40); c.items[3].state = REST; c.hand.held = null
  await run(0.5); await c.net.leave(); await run(4)
  agree([a, b], [3]); assert.ok(Math.abs(b.items[3].at.x - 30) < 0.1)
})

test('a backpack and what is in it stay on the back while the wire is down', async () => {
  const { wires, all: [a, b], run } = await valley(2), { items, hand } = a, n = items.findIndex(o => o.slots), pack = items[n]
  await run(0.5)
  pack.state = WORN; hand.pack = pack; items[1].state = STOWED; pack.slots = pack.slots.map((_, i) => i ? null : items[1]); await run(0.5)
  assert.equal(b.items[n].slots[0], b.items[1])
  wires.lose('dog0'); await run(3); wires.find('dog0'); await run(2)
  assert.equal(hand.pack, pack); assert.equal(pack.slots[0], items[1])
  assert.equal(b.items[n].state, STOWED); assert.equal(b.items[n].slots[0], b.items[1]); assert.equal(b.items[1].state, STOWED)
})

test('five clients: a truck goes on when the wire of its driver breaks, and nobody drives it twice', async () => {
  const { wires, all, run } = await valley(5, { delay: 0.12, uneven: 0.08 }), [a, b] = all, truck = c => c.rides.get('truck')
  await run(0.5)
  assert.ok(a.rides.board(a.walker, truck(a), 0)); await run(3)
  a.pads = { gas: 1 }; await run(3); a.pads = {}
  for (const c of all.slice(1)) { assert.equal(truck(c).who[0], 'dog0'); assert.ok(Math.hypot(truck(c).x - truck(a).x, truck(c).z - truck(a).z) < 12) }
  await run(6)
  const same = () => { for (const c of all) assert.ok(Math.hypot(truck(c).x - truck(a).x, truck(c).z - truck(a).z) < 0.1, c.id) }
  same()
  wires.lose('dog0'); await run(1)
  assert.equal(truck(b).who[0], null)
  assert.ok(b.rides.board(b.walker, truck(b), 0)); await run(3); b.pads = { gas: 1 }; await run(1.5); b.pads = {}
  wires.find('dog0'); await run(8)
  // Both sat in it: one of them has the wheel now, the same one for all.
  const drivers = all.map(c => truck(c).who[0] === 'me' ? c.id : truck(c).who[0])
  assert.equal(new Set(drivers).size, 1, drivers.join(' ')); assert.ok(drivers[0])
  same()
})

test('five clients race together: one list of results, also for who comes later, and who drops out is out', async () => {
  const { wires, all, run } = await valley(5, { delay: 0.12, uneven: 0.08 })
  await run(0.5)
  for (const c of all.slice(0, 4)) c.arcade.play('toy', maps[0], true)
  await run(SOON + 1 + COUNT + 1)
  for (const c of all.slice(0, 4)) assert.equal(c.arcade.phase, 'play')
  assert.equal(new Set(all.slice(0, 4).map(c => c.arcade.round)).size, 1)
  wires.lose('dog3')
  all[1].arcade.game.over = 5; await run(1); all[0].arcade.game.over = 6; all[2].arcade.game.over = 7; await run(1)
  for (const c of all.slice(0, 3)) assert.deepEqual(c.arcade.ranks().map(r => r.time), [5, 6, 7])
  wires.find('dog3'); await run(1)
  const table = c => c.arcade.table('toy', maps[0]).map(r => r[0])
  for (const c of all) assert.deepEqual(table(c), [5, 6, 7], c.id)
})

test('a voice goes only to friends in the valley, only after the player allowed it, and off is silence', async () => {
  const { wires, all: [a, b, c], run } = await valley(3)
  await run(0.5); assert.equal(wires.streams.length, 0)
  const track = { enabled: true }, stream = { getAudioTracks: () => [track] }, asked = []
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia: async what => { asked.push(what); return stream } } } })
  const { mic } = a.company
  assert.ok(mic instanceof Mic); assert.equal(asked.length, 0, 'nobody is asked before the button is pressed')
  assert.ok(await mic.start()); a.net.speak(mic.stream); await run(0.5)
  assert.deepEqual(wires.streams.map(s => s.from + '>' + s.to), ['dog0>dog1', 'dog0>dog2'])
  assert.ok(b.company.get('dog0').stream && c.company.get('dog0').stream)
  mic.toggle(false); assert.equal(track.enabled, false)
  // A friend comes back while it is off: the stream goes there, silent, and the button still rules.
  wires.lose('dog1'); await run(0.5); assert.equal(b.company.get('dog0'), undefined)
  wires.find('dog1'); await run(0.5); assert.equal(track.enabled, false); assert.equal(wires.streams.at(-1).to, 'dog1')
  let stopped = 0; b.company.get('dog0').voice = { stop() { stopped++ }, at() {} }
  await a.net.leave(); await run(0.5)
  assert.equal(stopped, 1); assert.equal(b.company.friends.length, 1)
  const before = wires.streams.length; mic.toggle(true); a.net.speak(mic.stream); await run(0.5)
  assert.equal(wires.streams.length, before, 'who left the valley is heard by nobody')
})

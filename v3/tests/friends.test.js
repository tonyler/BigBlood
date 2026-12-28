import test from 'node:test'
import assert from 'node:assert/strict'
import { KINDS } from '../src/game/kinds.js'
import { Fleet, Friend, OFTEN, Reel, Shared, attend, numbers, picture, plain, read } from '../src/game/friends.js'
import { HELD, Hand, LOOSE, REST, STOWED, stock } from '../src/game/items.js'
import { Doing } from '../src/character/moves.js'
import { Rides } from '../src/game/rides.js'
import { Walker } from '../src/game/walker.js'
import { KO } from '../src/game/ragdoll.js'

function player(id) {
  const walls = new Float32Array(0), walker = new Walker(walls), items = stock(), hand = new Hand(items, walls), rides = new Rides(walls), shared = new Shared(items, hand), fleet = new Fleet(rides), acting = new Doing()
  shared.id = fleet.id = id
  return { id, walker, items, hand, rides, shared, fleet, picture: t => picture(t, walker, acting.read(walker, hand, 1 / 60), rides) }
}
const hold = (p, i) => { p.items[i].state = HELD; p.hand.held = p.items[i] }
const tell = (from, ...to) => { for (const m of from.shared.changes()) for (const p of to) p.shared.told(from.id, JSON.parse(JSON.stringify(m))) }
const alike = (a, b) => a.items.forEach((o, i) => { assert.equal(o.bites, b.items[i].bites); if (o.state === REST) assert.ok(o.at.distanceTo(b.items[i].at) < 0.01) })

test('names are short plain text', () => {
  assert.equal(plain('  Joel\n\u202e  '), 'Joel')
  assert.equal(plain(''), 'Huahua'); assert.equal(plain(null), 'Huahua'); assert.equal(plain({}).length <= 16, true)
  assert.equal([...plain('🐕'.repeat(40))].length, 16)
})

test('a picture of a dog survives the journey, and nonsense does not', () => {
  const a = player('a')
  a.walker.yaw = 2.5
  const sent = a.picture(3), got = read(sent.buffer)
  assert.ok(Math.abs(got.x - a.walker.x) < 1e-5 && Math.abs(got.yaw - 2.5) < 1e-5)
  assert.deepEqual(read(new Uint8Array(sent.buffer)), got)
  for (const bad of [null, 'x', {}, new ArrayBuffer(3), new Float32Array(5), new Float32Array(sent.length).fill(NaN), new ArrayBuffer(1e6)]) assert.equal(read(bad), null)
  const wild = read(new Float32Array(sent.length).fill(1e30))
  assert.ok(Math.abs(wild.x) <= 2100 && wild.held < KINDS.length)
  assert.equal(numbers('abc'), null)
})

test('friends move evenly however unevenly the pictures arrive', () => {
  const reel = new Reel(), seen = [], waiting = []
  let next = 0
  for (let n = 0; n < 300; n++) {
    const t = n / 60
    if (t >= next) { waiting.push([t + 0.04 + (n * 7 % 5) * 0.012, { t, x: t * 5 }]); next = t + OFTEN }
    while (waiting[0]?.[0] <= t) reel.add(waiting.shift()[1])
    const now = reel.tick(1 / 60)
    if (now && t > 1) { const [a, b, k] = now; seen.push(a.x + (b.x - a.x) * k) }
  }
  const steps = seen.slice(1).map((x, i) => x - seen[i])
  assert.ok(Math.min(...steps) > 0.03 && Math.max(...steps) < 0.14, `${Math.min(...steps)} ${Math.max(...steps)}`)
})

test('a friend walks, falls asleep when nothing comes, and turns to who talks', () => {
  const a = player('a'), f = new Friend('a')
  for (let n = 0; n < 60; n++) { a.walker.update(1 / 60, 0, 1, 0, 0); if (n % 5 === 0) f.reel.add(read(a.picture(n / 60))); f.update(1 / 60, null) }
  assert.ok(f.here && f.wake && f.doing.pace > 1, 'pace ' + f.doing.pace)
  assert.ok(Math.hypot(f.x - a.walker.x, f.z - a.walker.z) < 1.5)
  for (let n = 0; n < 120; n++) f.update(1 / 60, null)
  assert.equal(f.wake, false); assert.equal(f.doing.pace, 0)
  const doing = { yaw: 0, pace: 0, talk: 0 }, who = { x: 0, z: 0, foot: 0 }
  assert.ok(attend(who, doing, [{ x: 2, z: -2, foot: 0, talk: 0.5 }]).hear[0] < -0.3, 'to the right')
  assert.equal(attend(who, doing, [{ x: 2, z: -2, foot: 0, talk: 0 }]), doing)
})

test('things are shared: taken, thrown, and only one can have them', () => {
  const [a, b, c] = ['a', 'b', 'c'].map(player)
  hold(a, 0); tell(a, b, c)
  assert.equal(b.items[0].state, STOWED); assert.equal(c.items[0].state, STOWED)
  a.items[0].state = LOOSE; a.hand.held = null; a.items[0].at.set(3, 1, 4); tell(a, b, c)
  assert.equal(b.items[0].state, LOOSE)
  a.items[0].state = REST; a.items[0].at.set(3.5, 0.1, 5); tell(a, b, c)
  alike(a, b); alike(a, c)
  // Two reach for the same thing at once: the smaller id has it, everywhere.
  hold(a, 0); hold(b, 0)
  const ma = a.shared.changes(), mb = b.shared.changes()
  for (const m of ma) { b.shared.told('a', m); c.shared.told('a', m) }
  for (const m of mb) { a.shared.told('b', m); c.shared.told('b', m) }
  assert.equal(a.hand.held, a.items[0]); assert.equal(b.hand.held, null); assert.equal(b.items[0].state, STOWED)
  // Who leaves lets go of it.
  for (const p of [b, c]) p.shared.left('a', { x: 1, foot: 0, z: 2 }, 'b')
  assert.equal(b.items[0].state, LOOSE); assert.equal(b.shared.all().length, 1); assert.equal(c.shared.all().length, 0)
  for (const bad of [null, {}, { i: 0 }, { i: 0, n: 5, k: 'x' }, { i: 0, n: 5, k: 'lies', p: [NaN, 0, 0], v: [0, 0, 0], s: [0, 0] }, { i: 999, n: 1 }]) assert.equal(!!b.shared.told('c', bad), false)
})

test('a friend drives and everybody sees the truck go', () => {
  const a = player('a'), b = player('b'), truck = b.rides.get('truck'), f = new Friend('a')
  assert.ok(a.rides.board(a.walker, a.rides.get('truck'), 0))
  for (let n = 0; n < 180; n++) a.rides.update(1 / 60, a.walker)
  let t = 0
  for (let n = 0; n < 240; n++, t += 1 / 60) {
    a.rides.update(1 / 60, a.walker, { gas: 1 }); a.walker.update(1 / 60, 0, 0, 0, 0)
    if (n % 5 === 0) f.reel.add(read(a.picture(t)))
    for (const m of a.fleet.tell(t)) assert.ok(b.fleet.told('a', m.buffer))
    f.update(1 / 60, b.rides); b.fleet.seats([f], b.walker, () => {}); b.rides.update(1 / 60, b.walker, {}); f.settle()
  }
  const real = a.rides.get('truck')
  assert.ok(Math.hypot(real.x - real.home[0], real.z - real.home[1]) > 15)
  assert.ok(Math.hypot(real.x - truck.x, real.z - truck.z) < 5, 'only a moment behind')
  assert.equal(truck.who[0], 'a'); assert.ok(truck.doors().every(d => d.seat === 1))
  assert.ok(Math.hypot(f.x - truck.x, f.z - truck.z) < 1.2, 'the driver sits in it')
  // The driver leaves the game: the truck stays, and somebody else may take it.
  b.fleet.left('a', 'b'); b.fleet.seats([], b.walker, () => {})
  assert.equal(truck.who[0], null); assert.equal(truck.remote, null)
  b.rides.update(1 / 60, b.walker, {}); assert.ok(b.rides.board(b.walker, truck, 0))
  assert.equal(b.fleet.told('a', new Float32Array(4)), false)
})

test('two in one seat: the smaller id stays', () => {
  const b = player('b'), truck = b.rides.get('truck'), f = new Friend('a'), moved = []
  b.rides.board(b.walker, truck, 0)
  Object.assign(f, { here: true, car: truck, at: 0 })
  b.fleet.seats([f], b.walker, (r, seat) => moved.push(seat))
  assert.deepEqual(moved, [0]); assert.equal(truck.who[0], 'a')
  const z = new Friend('z'); Object.assign(z, { here: true, car: truck, at: 1 })
  truck.who = [null, 'me', null, null]
  b.fleet.seats([z], b.walker, () => assert.fail()); assert.equal(truck.who[1], 'me')
})

test('friends see a dive, and it turns into a tumble', () => {
  const a = player('a'), b = new Friend('a')
  a.walker.foot += 60; a.walker.dives([12, 0, 0])
  let t = 1, dived = 0, limp = 0
  for (let n = 0; n < 60 * 20 && (a.walker.dive || a.walker.tumble || b.tumble); n++) {
    t += 1 / 60; a.walker.update(1 / 60, 0.5, 1)
    if (n % 5 === 0) b.reel.add(read(a.picture(t).buffer))
    b.update(1 / 60, a.rides)
    if (b.dive) { dived++; assert.ok(!limp && b.doing.sky === 1 && Math.abs(b.dive.turn.length() - 1) < 1e-6 && Math.hypot(b.x - a.walker.x, b.z - a.walker.z) < 6) }
    if (b.tumble) limp++
  }
  assert.ok(dived > 60 && limp > 30, dived + ' ' + limp)
  assert.equal(b.oof, KO.splat); assert.equal(b.dive, null)
})
test('friends see a tumble: how it lies, and what it says', () => {
  const a = player('a'), b = new Friend('a')
  a.walker.thrown([9, 3, 0], true)
  let t = 1, worst = 0, seen = 0
  for (let n = 0; n < 60 * 14 && (a.walker.tumble || n < 5 || b.tumble); n++) {
    t += 1 / 60; a.walker.update(1 / 60, 0, 0)
    if (n % 5 === 0) b.reel.add(read(a.picture(t).buffer))
    b.update(1 / 60, a.rides)
    if (b.tumble && a.walker.tumble) {
      seen++
      assert.ok(Math.abs(b.tumble.turn.length() - 1) < 1e-6 && b.tumble.limbs.every(Number.isFinite) && b.doing.down)
      worst = Math.max(worst, Math.hypot(b.x - a.walker.x, b.z - a.walker.z))
    }
  }
  assert.ok(seen > 60 && worst < 4, seen + ' ' + worst)
  assert.equal(a.walker.tumble, null); assert.equal(b.tumble, null)
  assert.equal(b.oofs, 1); assert.equal(b.oof, KO.swear)
})

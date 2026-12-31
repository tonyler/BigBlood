import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { PLOTS } from '../src/world/plots.js'
import { ground } from '../src/world/terrain.js'
import { HOLDS, KEEP, KEEPERS, KEPT, answer, plotAt } from '../src/game/keepers.js'
import { Rides } from '../src/game/rides.js'

// Rides stay where they are left, and three dogs bring out more of them.
let clock = 1.8e12
mock.method(Date, 'now', () => clock)
const setup = how => { const net = new Lines(how); clock = 1.8e12; net.turn = t => { clock = t * 1000 }; return net }
const dog = k => valley.town.folk.find(f => f.keeper === k), gone = [{ x: -900, z: -900 }], plane = r => r.family === 'plane'
const asks = (net, p, k) => { const { at } = dog(k); net.put([p, at[0] + 1, at[2] + 0.6, at[1]]); const heard = []; p.company.keeper = m => heard.push(m); p.net.raw(JSON.stringify({ t: 'ride', k })); net.run(1); return heard[0] }
const shows = r => !r.away

test('there is one dog for each kind, near where he brings them, and all of them look like one that was there before', () => {
  const rides = new Rides(valley.walls), own = rides.list.filter(r => !r.spare), look = r => [r.kind, r.coat ?? ''].join(' ')
  assert.ok(rides.list.length <= 127, 'their numbers fit into what pages tell')
  for (const r of rides.list) if (r.spare) { assert.ok(r.away); assert.ok(own.some(o => look(o) === look(r)), look(r)) }
  for (const [k, { pads }] of Object.entries(KEEPERS)) {
    const all = valley.town.folk.filter(f => f.keeper === k); assert.equal(all.length, 1)
    for (const [x, z] of pads) assert.ok(Math.hypot(x - all[0].at[0], z - all[0].at[2]) < 16, k)
    for (const no of ['none', 'blocked', 'soon', 'far', undefined]) assert.ok(!/%|undefined/.test(answer(k, { name: 'Red truck', no })))
    // Where he brings them they stand still, clear of everything.
    for (let i = 0; i < pads.length; i++) {
      const { r } = rides.brings(k, 'p' + i, 1e9, gone), at = [r.x, r.z]
      for (let n = 0; n < 240; n++) r.update(1 / 60, {})
      assert.ok(Math.hypot(r.x - at[0], r.z - at[1]) < 0.3 && Math.abs(r.pitch) + Math.abs(r.roll) < 0.3, `${r.name} at ${at}`); assert.ok(r.doors().length)
    }
    assert.equal(rides.brings(k, 'late', 1e9 + 1, gone).no, 'blocked')
  }
})

test('asked again before one gets in it is another one, and nobody loses the one he asked for', () => {
  const rides = new Rides(valley.walls), a = rides.brings('car', 'a', 1000, gone), b = rides.brings('car', 'b', 1001, gone)
  assert.ok(a.r !== b.r && shows(a.r) && shows(b.r))
  const c = rides.brings('car', 'a', 1002, gone); assert.equal(c.gone, a.r); assert.ok(a.r.away && shows(c.r) && shows(b.r)); assert.deepEqual([c.r.x, c.r.z], KEEPERS.car.pads[0].slice(0, 2))
  assert.equal(rides.brings('car', 'd', 1003, gone).no, 'blocked')
  const d = rides.brings('car', 'd', 1002 + HOLDS + 1, gone); assert.ok(d.r, 'who does not come for it has had his time')
})

test('when all of them are out it is the one empty for longest, never one on somebody\'s land or in sight', () => {
  const rides = new Rides(valley.walls), planes = rides.list.filter(plane), [p] = PLOTS, [x, z] = [(p.at[0] + p.at[2]) / 2, (p.at[1] + p.at[3]) / 2]
  rides.held = new Set([p.id])
  planes.forEach((r, i) => { r.reset([600 + 12 * i, -600, 0, 5]); r.since = 1000 + i })
  planes[0].reset([x, z, 0]); assert.equal(plotAt(x, z), p.id); planes[1].reset([-300, 300, 0])
  assert.equal(rides.brings('plane', 'a', 1100, gone).no, 'none', 'all of them were flown a moment ago')
  const { r } = rides.brings('plane', 'a', 9000, [{ x: -300, z: 300 }]); assert.equal(r, planes[2])
})

test('left on land that is everybody\'s it goes after two days, on somebody\'s land it stays, and a wreck goes soon', () => {
  const rides = new Rides(valley.walls), [p] = PLOTS, x = (p.at[0] + p.at[2]) / 2, z = (p.at[1] + p.at[3]) / 2, cars = rides.list.filter(r => r.family === 'car' && r.spare), on = (r, x, z) => { r.reset([x, z, 0]); r.since = 1000 }
  rides.held = new Set([p.id]); const truck = rides.list[0]
  on(cars[0], 300, 300); on(truck, 320, 300); for (let i = 1; i <= KEPT + 1; i++) on(cars[i], x + i, z)
  const looks = (now, near = gone) => rides.list.forEach(r => rides.homes(r, now, near))
  looks(1000 + KEEP - 9); assert.ok(shows(cars[0]) && Math.hypot(truck.x - 320, truck.z - 300) < 1)
  looks(1000 + KEEP + 9, [{ x: 310, z: 300 }]); assert.ok(shows(cars[0]), 'not while somebody looks')
  looks(1000 + KEEP + 9); assert.ok(cars[0].away, 'back in the shed'); assert.ok(Math.hypot(truck.x - truck.home[0], truck.z - truck.home[1]) < 1, 'at home')
  for (let day = 3; day < 40; day++) looks(1000 + day * 86400)
  assert.equal(cars.filter(shows).length, KEPT, 'so many stay, for as long as the land is somebody\'s')
  // Whose land it is may not be known yet: nothing goes.
  rides.held = null; looks(1000 + 60 * 86400); assert.equal(cars.filter(shows).length, KEPT)
  rides.held = new Set(); looks(1000 + 60 * 86400 + 1); looks(1000 + 63 * 86400); assert.equal(cars.filter(shows).length, 0)
  on(cars[0], 300, 300); cars[0].wreck = true; if (cars[0].wreck) { looks(1000 + cars[0].waits); assert.ok(cars[0].away) }
})

test('a referee: who asks gets one that everybody sees, only from the dog himself, and drives off with it', () => {
  const net = setup(), a = net.page('Rex'), b = net.page('Bobby'); net.run(1)
  const heard = []; a.company.keeper = m => heard.push(m); net.put([a, 0, 100]); a.net.raw('{"t":"ride","k":"car"}'); net.run(1); assert.equal(heard[0].no, 'far')
  const m = asks(net, a, 'car'); assert.equal(m.no, undefined); assert.equal(m.k, 'car')
  const [truth, mine, theirs] = [net.judge.rides[m.i].r, a.rides.list[m.i], b.rides.list[m.i]]
  for (const r of [truth, mine, theirs]) assert.ok(shows(r) && Math.hypot(r.x - KEEPERS.car.pads[0][0], r.z - KEEPERS.car.pads[0][1]) < 0.5, 'there it stands')
  net.run(4); assert.ok(net.judge.road.list[m.i].asleep, 'and costs nothing')
  // Another one instead: the first is gone, for all.
  const n = asks(net, a, 'car'); assert.ok(n.swap && n.i !== m.i); for (const r of [truth, mine, theirs]) assert.ok(r.away)
  const r = a.rides.list[n.i], [x, y, z] = r.exit(0); net.put([a, x, z, y]); net.run(0.2)
  assert.ok(a.rides.board(a.walker, r, 0)); net.run(3); assert.ok(net.at(a).ride); assert.equal(net.judge.rides[n.i].r.by, null)
  const from = r.x; net.run(2, p => { p.pads = p === a ? { gas: 1 } : {} }); assert.ok(Math.abs(b.rides.list[n.i].x - from) > 2, 'the others see it drive')
  // Who asks without end is told to wait, and nonsense is nonsense.
  net.put([b, dog('car').at[0] + 1, dog('car').at[2], dog('car').at[1]]); const said = []; b.company.keeper = m => said.push(m.no); for (let i = 0; i < 9; i++) b.net.raw('{"t":"ride","k":"car"}'); net.run(1); assert.ok(said.includes('soon'))
  const bad = net.at(b).strikes; b.net.raw('{"t":"ride","k":"constructor"}'); net.run(0.5); assert.equal(net.at(b).strikes, bad + 1)
  // Who comes later sees all of them where they are.
  const c = net.page('Cy'); net.run(1.5); net.judge.rides.forEach(({ r }, i) => { const q = c.rides.list[i]; assert.equal(q.away, r.away, r.name + i); if (!r.away) assert.ok(Math.hypot(q.x - r.x, q.z - r.z) < 6, r.name) })
})

test('what stands where outlives the referee, also for one that knows other rides, and nonsense does it no harm', () => {
  const net = setup(), a = net.page('Rex'); net.run(1)
  const { i } = asks(net, a, 'plane'), { road } = net.judge, f = road.list[i], put = (f, x, z) => { f.r.reset([x, z, 1]); f.r.since = clock / 1000 - 5000; road.moved(f) }
  put(f, 300, 300); put(road.list[0], 320, 300); net.run(4)
  const kept = JSON.parse(JSON.stringify(road.keeps())), next = setup().judge.road; next.loads(kept)
  for (const k of [i, 0]) { const [q, r] = [next.list[k].r, road.list[k].r]; assert.ok(shows(q) && Math.hypot(q.x - r.x, q.z - r.z) < 0.05 && Math.abs(q.y - r.y) < 0.05); assert.ok(Math.abs(q.since - r.since) <= 1, 'and the days go on') }
  assert.equal(next.list.filter(f => shows(f.r)).length, road.list.filter(f => shows(f.r)).length)
  const late = new Lines(), page = (late.judge.road.loads(kept), late.page('Bo')); late.run(1.5); assert.ok(shows(page.rides.list[i]) && Math.hypot(page.rides.list[0].x - 320, page.rides.list[0].z - 300) < 1, 'a page sees it so')
  for (const bad of [null, {}, { rides: 7 }, { rides: { [f.key]: { since: 1, at: [1, 2] } } }, { rides: { [f.key]: { since: 1, at: f.r.pack().map(() => 1e9) } } }, { rides: { [f.key]: { since: 'x' }, gone: { since: 1, at: [] } } }]) { const other = setup().judge.road; other.loads(JSON.parse(JSON.stringify(bad))); assert.ok(other.list[i].r.away && shows(other.list[0].r)) }
})

test('when a plot is given back the two days begin for what stands there', () => {
  const net = setup(), a = net.page('Rex'); net.run(1); const { i } = asks(net, a, 'car'), { road } = net.judge, f = road.list[i], [p] = PLOTS, x = (p.at[0] + p.at[2]) / 2, z = (p.at[1] + p.at[3]) / 2
  road.holds(new Set([p.id])); f.r.reset([x, z, 0]); road.moved(f); f.r.since = clock / 1000 - 9 * KEEP; net.put([a, -300, 150]); net.run(3); assert.ok(shows(f.r))
  road.holds(new Set()); net.run(3); assert.ok(shows(f.r), 'not at once'); f.r.since -= KEEP; net.run(3); assert.ok(f.r.away && a.rides.list[i].away, 'and then for all')
})

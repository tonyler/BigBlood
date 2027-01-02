import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, DT, valley } from './lines.js'
import { DOOR } from '../src/world/heart.js'
import { HELD, STOWED } from '../src/game/items.js'

// The clock on the wall is the test's as well.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const setup = how => { const net = new Lines(how); let was = 0; clock = 1.8e12; net.turn = t => { clock = t * 1000; const ms = Math.round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }; return net }
const near = (a, b, far, what = '') => assert.ok(Math.hypot(a.x - b.x, a.foot - b.foot, a.z - b.z) < far, `${what} ${[a.x, a.foot, a.z].map(v => v.toFixed(2))} and ${[b.x, b.foot, b.z].map(v => v.toFixed(2))}`)
const clean = (net, page) => assert.equal(net.at(page).fixed, 0, page.name + JSON.stringify([net.at(page).refused, net.at(page).off, net.judge.notes.slice(0, 5)]))
const roam = (page, n) => { const { walker: w } = page; w.yaw += 0.013 * Math.sin(n / 90 + page.name.length); w.sprint = n % 400 > 150 ? 1 : 0; w.jump = n % 130 < 4; w.crouch = n % 700 > 640; page.ahead = 1 }
const still = page => { page.ahead = page.side = 0; Object.assign(page.walker, { sprint: 0, jump: false, crouch: false }) }

test('two pages meet, see each other walk, and nobody is put right', () => {
  const net = setup({ late: () => 0.04 + Math.random() * 0.06 }), a = net.page('Rex'), b = net.page('Bobby')
  net.run(1); net.put([a, 40, 150], [b, 44, 150]); a.walker.yaw = -1; b.walker.yaw = 1
  assert.deepEqual([a.company.friends.map(f => f.name), b.company.friends.map(f => f.name)], [['Bobby'], ['Rex']])
  net.run(30, roam); net.run(1.5, still)
  for (const p of [a, b]) { clean(net, p); assert.ok(net.at(p).walked > 40, `it went ${net.at(p).walked}`); near(p.walker, net.at(p).w, 0.06) }
  near(b.company.friends[0], a.walker, 0.1, 'seen where it is')
  assert.ok(Math.abs(a.net.now() - 1.8e9 - net.now) < 0.08, 'the clocks agree')
})
test('things: one owner for all, thrown and lying in the same place', () => {
  const net = setup({ late: () => 0.05 + Math.random() * 0.05 }), pages = ['A', 'Bb', 'Ccc'].map(n => net.page(n)), [a, b, c] = pages
  net.run(0.5)
  const i = a.items.findIndex(o => o.state === 0 && !o.slots), at = a.items[i].at
  net.put(...pages.map((p, k) => [p, at.x + 0.5 * Math.cos(k * 2), at.z + 0.5 * Math.sin(k * 2)]))
  assert.ok(a.hold(i)); assert.ok(b.hold(i)); net.run(1)
  const has = pages.filter(p => p.hand.held === p.items[i])
  assert.equal(has.length, 1, 'both grabbed, one has it')
  const [h] = has
  assert.equal(net.judge.item(i).by, h.net.id)
  h.press = { drop: true }; net.run(4)
  for (const p of pages) assert.ok(p.items[i].at.distanceTo(h.items[i].at) < 0.05, 'it lies in one place')
  assert.deepEqual(pages.map(p => p.hand.held), [null, null, null])
  // From afar it stays where it is.
  const far = c.items.findIndex((o, k) => o.state === 0 && !o.slots && Math.hypot(o.at.x - c.walker.x, o.at.z - c.walker.z) > 12)
  assert.ok(c.hold(far)); net.run(1)
  assert.equal(c.hand.held, null); assert.equal(c.items[far].state, 0)
})
test('driving: in, away, out, and all see the car where it is', () => {
  const net = setup({ late: () => 0.05 + Math.random() * 0.04 }), a = net.page('A'), b = net.page('Bb'), truck = p => p.rides.get('truck')
  net.run(0.5)
  const [x, foot, z] = truck(a).exit(0); net.put([a, x, z, foot], [b, x + 6, z, foot])
  assert.ok(a.rides.board(a.walker, truck(a), 0)); net.run(2)
  a.pads = { gas: 1, steer: 0.1 }; net.run(5); a.pads = {}; net.run(4)
  assert.ok(Math.hypot(truck(a).x - x, truck(a).z - z) > 10, 'it drove')
  assert.equal(truck(b).who[0], a.net.id)
  assert.ok(Math.hypot(truck(a).x - truck(b).x, truck(a).z - truck(b).z) < 0.2)
  a.rides.leave(a.walker); net.run(2)
  clean(net, a); clean(net, b); near(a.walker, net.at(a).w, 0.1)
  a.ahead = 1; net.run(1.5); still(a); net.run(0.5); clean(net, a); near(a.walker, net.at(a).w, 0.1)
  assert.equal(truck(b).who[0], null); assert.equal(net.judge.rides.find(f => f.r.family === 'car' && f.last === a.net.id).r.who[0], null)
})
test('jumping out of a plane, falling, and up again', () => {
  const net = setup(), a = net.page('A'), plane = a.rides.list.find(r => r.family === 'plane')
  net.run(0.5)
  const [x, foot, z] = plane.exit(0); net.put([a, x, z, foot])
  assert.ok(a.rides.board(a.walker, plane, 0)); net.run(2)
  a.pads = { gas: 1, steer: 0 }; net.run(14)
  a.rides.leave(a.walker); net.run(25); a.pads = {}
  const p = net.at(a)
  near(a.walker, p.w, 0.3); assert.ok(p.fixed <= 1, JSON.stringify([p.fixed, p.refused]))
})
test('a chair: sits down, gets up', () => {
  const net = setup(), a = net.page('A'), b = net.page('Bb'); net.run(0.5)
  const seat = a.spots.seats[0]; net.put([a, seat.at[0] + 0.9, seat.at[2] + 0.4, seat.at[1]])
  a.spots.sit(a.walker, seat); net.run(2)
  assert.equal(net.at(a).seat?.i, 0); assert.deepEqual([net.at(a).place.x, net.at(a).place.foot, net.at(a).place.z], seat.at); assert.ok(b.company.friends[0].doing)
  a.spots.rise(a.walker); net.run(2)
  assert.equal(net.at(a).seat, null); near(a.walker, net.at(a).w, 0.1); clean(net, a)
})
test('the line breaks: one plays on alone and comes back to its place with what it carries', () => {
  const net = setup(), a = net.page('A'), b = net.page('Bb'); net.run(0.5)
  const i = a.items.findIndex(o => o.state === 0 && !o.slots), { at } = a.items[i]
  net.put([a, at.x + 0.5, at.z]); assert.ok(a.hold(i)); net.run(0.5)
  const id = a.net.id, was = { x: a.walker.x, foot: a.walker.foot, z: a.walker.z }
  net.shut = true; a.net.line.breaks(); net.run(3, p => { if (p === a) p.ahead = 1 })
  assert.equal(a.net.state, 'offline'); assert.equal(a.company.friends.length, 0); assert.equal(b.company.friends.length, 0)
  assert.ok(Math.hypot(a.walker.x - was.x, a.walker.z - was.z) > 1, 'it plays on')
  assert.equal(b.items[i].state, STOWED, 'nobody else gets it meanwhile')
  net.shut = false; still(a); net.run(6)
  assert.equal(a.net.id, id); assert.equal(a.net.state, 'together'); near(a.walker, was, 1.5)
  assert.equal(a.hand.held, a.items[i]); assert.equal(a.items[i].state, HELD); assert.equal(net.judge.item(i).by, id)
  // On purpose is for good.
  a.net.leave(); net.run(4); assert.equal(net.judge.item(i).by, null); assert.equal(net.judge.naps.size, 0)
  assert.equal(b.items[i].state, 0)
})
test('a page of another age is told to load again and does not try on', () => {
  const net = setup(); net.speaks = 99
  const a = net.page('A'); net.run(20)
  assert.equal(a.net.state, 'old'); assert.equal(a.states.filter(s => s === 'old').length, 1)
})
test('the valley is full: it waits and gets in when somebody goes', () => {
  const net = setup({ most: 2 }), a = net.page('A'), b = net.page('Bb'); net.run(0.5)
  const c = net.page('Ccc'); net.run(1); assert.equal(c.net.state, 'full')
  a.net.leave(); net.run(22); assert.equal(c.net.state, 'together')
})
test('one word is lost and pictures come unevenly: it is put right once, not again and again', () => {
  const net = setup({ late: () => 0.06 + Math.random() * 0.03 }), a = net.page('A'); net.run(1); net.put([a, 40, 150])
  net.run(3, (p, n) => { roam(p, n); if (n === 60) p.company.caller.next += 2; if (n % 41 === 7) p.walker.update(1 / 60, 0, 1) })
  net.run(2, roam)
  assert.ok(net.at(a).fixed >= 1 && net.at(a).fixed <= 2, JSON.stringify([net.at(a).fixed, net.at(a).refused]))
  still(a); net.run(1); near(a.walker, net.at(a).w, 0.06)
})
test('up the mountain, over the platforms of the village and through the water: still nobody is put right', () => {
  const net = setup({ late: () => 0.05 + Math.random() * 0.04 }), a = net.page('A'), b = net.page('Bb'), c = net.page('Ccc'), float = valley.course.floats[0].b, { x, z } = DOOR
  net.run(1); net.put([a, x, z + 60], [b, (float[0] + float[2]) / 2, (float[1] + float[3]) / 2, float[5] + 0.3], [c, -300, 300])
  net.run(12, (p, n) => { roam(p, n); if (p === b) p.ahead = n % 200 > 150 ? 1 : 0 }); net.run(1.5, still)
  clean(net, a); clean(net, c); assert.ok(net.at(b).fixed <= 1, JSON.stringify([net.at(b).fixed, net.at(b).off])); near(b.walker, net.at(b).w, 1.2)
})
test('a backpack: on the back, something in it, and out again, the same for all', () => {
  const net = setup(), a = net.page('A'), b = net.page('Bb'), n = a.items.findIndex(o => o.slots), pack = a.items[n]; net.run(0.5)
  const i = a.items.findIndex(o => o.state === 0 && !o.slots && o.kind === 0); net.put([a, a.items[i].at.x + 0.4, a.items[i].at.z]); assert.ok(a.hold(i)); net.run(0.5)
  net.put([a, pack.at.x + 0.5, pack.at.z]); a.hand.equip(pack, a.items[n].at.clone()); net.run(1)
  assert.equal(a.hand.pack, pack); assert.equal(net.judge.item(n).by, a.net.id)
  a.press = { slot: 1 }; net.run(1)
  assert.equal(b.items[n].state, STOWED); assert.ok(net.judge.item(i).inn === n || net.judge.item(i).by === a.net.id)
  assert.deepEqual(net.at(a).refused, {})
})
test('when a new version of the referee goes on, a page is back at once and nobody reads that it is offline', () => {
  const net = setup(), a = net.page('Rex'); net.run(1); assert.ok(net.at(a)); const was = a.net.id, said = a.states.length
  net.lines.get(was).breaks(1012); assert.equal(net.at(a), undefined)
  net.run(0.7); assert.ok(net.at(a), 'it plays again'); assert.notEqual(a.net.id, was)
  assert.ok(!a.states.slice(said).includes('offline'), a.states.slice(said).join())
})

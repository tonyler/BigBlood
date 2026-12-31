import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, rope as ropeAt, valley } from './lines.js'
import { Vector3 } from 'three'
import { ASK, pack } from '../src/game/steps.js'
import { KINDS } from '../src/game/kinds.js'
import { pool } from '../src/world/terrain.js'
import { REACH, nearest } from '../src/world/lands.js'
import { KEEP } from '../src/game/keepers.js'

// Driving with a referee: every tick of a ride is done by both, and what the referee has is the truth.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const dice = (seed = 7) => () => (seed = seed * 16807 % 2147483647) / 2147483647
const line = (lag, shake = 0, any = dice()) => ({ late: () => (lag + (any() * 2 - 1) * shake) / 2000 })
const setup = how => { const net = new Lines(how); let was = 0; clock = 1.8e12; net.turn = t => { clock = t * 1000; const ms = Math.round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }; return net }
const { sin, hypot, abs, PI, max } = Math, EAST = PI / 2
const TRUCK = 0, PLANE = 1, BUGGY = 2, BOAT = 5, ROAD = [-20, 158, EAST], LAKE = [480, 200, EAST]
const far = (a, b) => hypot(a.x - b.x, (a.foot ?? a.y) - (b.foot ?? b.y), a.z - b.z)
const count = net => { const all = []; const { fix } = net.judge; net.judge.fix = function (p, why, off, ...more) { all.push([p.id, why, off]); return fix.call(this, p, why, off, ...more) }; return all }
// Beside its door, and in. Then it sits, and what happened until then is forgotten.
const gets = (net, page, i, seat = 0) => {
  const r = page.rides.list[i], [x, y, z] = r.exit(seat)
  net.put([page, x, z, y]); assert.ok(page.rides.board(page.walker, r, seat), 'it gets in')
  net.run(3); assert.ok(page.walker.ride && !page.walker.ride.way, 'it sits')
  page.walker.yaw = r.yaw; net.clean(page)
  return r
}
const drives = (page, n) => { const t = n / 60; page.pads = { gas: t % 13 < 11 ? 1 : -1, steer: t % 7 > 5.5 ? (t % 14 > 7 ? 1 : -1) : 0, brake: t % 17 > 16.6 ? 1 : 0, boost: t % 20 > 15 ? 1 : 0, turned: sin(t) > 0 }; if (sin(t) > 0) page.walker.yaw += 0.012 * sin(t * 0.7) }
const flies = (page, r, n) => { const t = n / 60; page.pads = { gas: 1, boost: t % 20 > 15 ? 1 : 0 }; if (t < 12) page.walker.yaw = r.yaw; else page.walker.yaw += 0.004 * sin(t / 6); page.walker.pitch = t < 5 ? 0 : t < 15 ? 0.3 : 0.1 * sin(t * 0.4) }
const both = (net, page, i) => [net.judge.rides[i].r, page.rides.list[i]]

for (const [lag, shake] of [[80, 0], [150, 30]]) test(`truck, buggy, boat and plane for a minute, ${lag} ms: nobody is put right`, () => {
  const net = setup(line(lag, shake)), pages = ['Rex', 'Bobby', 'Lola', 'Pip'].map(n => net.page(n)), [a, b, c, d] = pages
  net.run(1); net.parks(TRUCK, ...ROAD); net.parks(BUGGY, 40, 30, 0); net.parks(BOAT, ...LAKE, { y: a.rides.list[BOAT].y }); net.run(1)
  const own = new Map([[a, TRUCK], [b, BUGGY], [c, BOAT], [d, PLANE]]), from = new Map()
  for (const [p, i] of own) { const r = gets(net, p, i); from.set(p, [r.x, r.z]) }
  const fixes = count(net); let high = 0; const went = new Map(pages.map(p => [p, 0]))
  net.run(60, (p, n) => {
    const i = own.get(p), r = p.rides.list[i]
    if (p === d) { flies(p, r, n); high = max(high, r.y) } else drives(p, n)
    went.set(p, max(went.get(p), hypot(r.x - from.get(p)[0], r.z - from.get(p)[1])))
  })
  for (const [p, i] of own) {
    const [r, mine] = both(net, p, i), at = net.at(p)
    assert.ok(r.who[0] === p.net.id && p.walker.ride, p.name + ' drives')
    assert.ok(went.get(p) > 40, `${p.name} went ${went.get(p)}`); assert.ok(at.off < 0.05, `${p.name} was ${at.off} off`)
    assert.deepEqual(at.refused, {}, p.name)
  }
  assert.ok(fixes.length <= 1, JSON.stringify(fixes)); assert.ok(high > 30, 'it flew ' + high)
  // All see the same rides, a moment later: on the ground they stand by then, the plane is still up there.
  net.run(4, p => { p.pads = p === d ? { gas: 1 } : { brake: 1 } })
  for (const [p, i] of own) for (const q of pages) if (q !== p) { const [r, seen] = both(net, q, i), v = hypot(r.vx, r.vy ?? 0, r.vz); assert.ok(far(r, seen) < 0.3 + v * 0.35, `${q.name} sees ${r.kind} ${far(r, seen)} off at ${v}`) }
})

test('a page that differs is put right, and its ride glides there', () => {
  const net = setup(line(80)), a = net.page('Rex'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK), { drive } = a.company
  net.run(2, p => { p.pads = { gas: 1 } })
  // As if something had pushed it on one side only.
  drive.true.at[0] += 0.5; let most = 0, last = null, v = 0
  net.run(1.5, (p, n) => { p.pads = { gas: 1 }; if (last && n > 3) most = max(most, hypot(r.x - last[0], r.z - last[1]) - v / 60); last = [r.x, r.z]; v = hypot(r.vx, r.vz) })
  assert.equal(net.at(a).fixed, 1)
  assert.ok(most < 0.12, `never a jump: ${most}`)
  drive.truly(); assert.ok(net.at(a).off > 0.4); net.at(a).off = 0; net.run(1, p => { p.pads = { gas: 1 } })
  assert.ok(net.at(a).off < 0.001, 'then both have the same again, ' + net.at(a).off); assert.equal(net.at(a).fixed, 1)
})

test('a passenger sees the ride where it is, and jumps out at speed', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK); gets(net, b, TRUCK, 1); net.clean(a, b)
  let most = 0, last = null
  net.run(4, p => { p.pads = p === a ? { gas: 1, steer: 0.1 } : {}; if (p !== b) return; const q = b.rides.list[TRUCK], at = [b.walker.x - q.x, b.walker.z - q.z]; assert.ok(hypot(...at) < 2.5, 'it sits in it'); if (last) most = max(most, hypot(q.x - last[0], q.z - last[1]) - hypot(q.vx, q.vz) / 60); last = [q.x, q.z] })
  assert.ok(most < 0.1, `smooth for the passenger ${most}`)
  assert.ok(net.judge.rides[TRUCK].r.speed > 6); assert.equal(net.judge.rides[TRUCK].r.who[1], b.net.id)
  b.rides.leave(b.walker); assert.equal(b.walker.ride, null); assert.ok(b.walker.tumble, 'it rolls over at once')
  net.run(0.3); const p = net.at(b); assert.equal(p.ride, null); assert.ok(p.w.tumble); assert.equal(p.free, null, 'nothing is merely believed'); assert.equal(r.who[1], null)
  net.run(5, p => { p.pads = p === a ? { brake: 1 } : {} })
  assert.ok(!b.walker.tumble && b.walker.grounded); assert.ok(far(p.w, b.walker) < 0.05, `both have it at the same place ${far(p.w, b.walker)}`); assert.deepEqual([p.fixed, p.refused], [0, {}])
  assert.ok(far(a.company.friends[0], b.walker) < 0.2, 'and its friend sees it there')
})

test('a driver jumps out at speed: its ride rolls on without it and comes to rest, the same for all', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK), { road } = net.judge, f = road.list[TRUCK]
  net.run(3, p => { p.pads = { gas: 1 } })
  const x = r.x; let most = 0, last = null
  a.rides.leave(a.walker); assert.ok(!a.walker.ride && a.walker.tumble)
  net.run(6, (p, n) => { p.pads = {}; if (p !== a) return; if (last) most = max(most, hypot(r.x - last[0], r.z - last[1]) - last[2] / 60); last = [r.x, r.z, max(last?.[3] ?? 0, hypot(r.vx, r.vz)), hypot(r.vx, r.vz)] })
  assert.ok(r.x > x + 4, 'it rolled on'); assert.ok(most < 0.15, `without a jump on the page of the one who left it: ${most}`)
  net.run(12)
  const [truth, mine] = both(net, a, TRUCK), theirs = b.rides.list[TRUCK]
  assert.ok(f.asleep, 'it stands, and costs nothing'); assert.ok(far(truth, mine) < 0.01 && far(truth, theirs) < 0.01, [far(truth, mine), far(truth, theirs)] + '')
  assert.deepEqual(net.judge.movers, net.judge.road.stands(), 'and stands in the way of all'); assert.ok(net.judge.movers.length)
  assert.ok(far(net.at(a).w, a.walker) < 0.05); assert.deepEqual([net.at(a).fixed, net.at(a).refused], [0, {}])
  // Nobody near: there it stays, and after two days it is at home again, for all.
  net.put([a, -300, 150], [b, -300, 152])
  net.run(r.waits + 3); assert.ok(far(truth, mine) < 0.01 && hypot(truth.x - r.home[0], truth.z - r.home[1]) > 6, 'it waits where it was left')
  truth.since -= KEEP; net.run(3)
  for (const q of [truth, mine, theirs]) assert.ok(hypot(q.x - r.home[0], q.z - r.home[1]) < 1, 'at home')
  assert.ok(f.asleep || (net.run(4), f.asleep))
})

test('climbing out of a ride that stands, changing seats, and no seat for two', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK), { r: truth } = net.judge.rides[TRUCK]
  a.rides.leave(a.walker); net.run(3); assert.ok(!a.walker.ride && !net.at(a).ride && truth.who[0] === null)
  assert.ok(far(net.at(a).w, a.walker) < 0.05)
  // Both at the same moment: one gets it, the other hears so and stands beside it again.
  const [x, y, z] = r.exit(0); net.put([a, x, z, y], [b, x - 0.4, z, y])
  assert.ok(a.rides.board(a.walker, r, 0) && b.rides.board(b.walker, b.rides.list[TRUCK], 0))
  net.run(3); const sit = [a, b].filter(p => p.walker.ride), at = [a, b].filter(p => net.at(p).ride)
  assert.equal(sit.length, 1); assert.deepEqual(sit, at); assert.equal(truth.who[0], sit[0].net.id)
  net.run(2); const [other] = [a, b].filter(p => p !== sit[0]); assert.ok(far(net.at(other).w, other.walker) < 0.05); assert.ok(!net.at(other).free)
})

test('out of the plane, with a parachute and without', () => {
  const net = setup(line(80)), a = net.page('Rex'); net.run(1)
  const r = gets(net, a, PLANE)
  net.run(28, (p, n) => flies(p, r, n))
  assert.ok(r.flying && r.y > 60, 'high enough ' + r.y)
  a.rides.leave(a.walker); assert.ok(!a.walker.ride && !a.walker.tumble)
  const p = net.at(a); net.run(1); assert.ok(p.w.dive && !p.ride && !p.free, 'the referee lets it fall as well')
  let off = 0; for (let n = 0; n < 60 && (a.walker.dive || a.walker.tumble || !a.walker.grounded && !a.walker.swimming); n++) { net.run(0.5); off = max(off, p.off) }
  net.run(6); assert.ok(!a.walker.tumble && !p.w.tumble && !p.w.dive, 'it gets up, or swims'); assert.ok(far(p.w, a.walker) < 0.05, 'in the same place ' + far(p.w, a.walker)); assert.equal(p.fixed, 0, JSON.stringify([p.refused, off]))
})
test('a parachute on the back opens over a flying plane, on both sides', () => {
  const net = setup(line(80)), a = net.page('Rex'); net.run(1)
  const o = a.items.find(o => KINDS[o.kind]?.worn === 'chute'), p = net.at(a)
  net.put([a, o.at.x + 0.5, o.at.z]); a.hand.equip(o, new Vector3(a.walker.x, a.walker.foot + 0.5, a.walker.z)); net.run(0.5); assert.ok(a.walker.chute && net.judge.wears(p, 'chute'))
  const r = gets(net, a, PLANE); net.run(24, (q, n) => flies(q, r, n)); assert.ok(r.flying)
  a.rides.leave(a.walker); net.run(1); a.walker.jump = true; net.run(0.2); a.walker.jump = false
  assert.equal(a.walker.dive.kind, 2); net.run(0.3); assert.equal(p.w.dive?.kind, 2, 'the referee has it open too')
  for (let n = 0; n < 60 && a.walker.dive; n++) net.run(0.5)
  net.run(1); assert.ok(!a.walker.dive && !p.w.dive && !a.walker.tumble); assert.ok(far(p.w, a.walker) < 0.05); assert.deepEqual([p.fixed, p.refused], [0, {}])
})

test('run over: the page says so at once, the referee looks, and all see it fly', () => {
  const net = setup(line(120, 20)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK), p = net.at(b); net.put([b, r.x + 24, r.z]); net.clean(a, b)
  let hit = null
  net.run(4, (q, n) => { q.pads = q === a && !hit ? { gas: 1 } : {}; if (q === b && b.walker.tumble) hit ??= n })
  assert.ok(hit, 'it was hit'); net.run(6)
  assert.ok(!b.walker.tumble && !p.w.tumble); assert.ok(far(p.w, b.walker) < 0.05, 'they agree where it lies ' + far(p.w, b.walker)); assert.deepEqual([p.fixed, p.refused, p.free], [0, {}, null])
  assert.ok(far(a.company.friends[0], b.walker) < 0.2)
})
test('run over and silent about it: it flies all the same', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK), p = net.at(b); net.put([b, r.x + 24, r.z]); b.company.drive.struck = () => {}
  let flew = false; net.run(5, q => { q.pads = q === a && !flew ? { gas: 1 } : {}; flew ||= !!p.w.tumble })
  assert.ok(flew); assert.equal(p.refused['run over in silence'], 1); net.run(5); assert.ok(far(p.w, b.walker) < 0.05)
})
test('dogs that jump about close to a car nobody is hit by are left alone', () => {
  const net = setup(line(150, 30)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK); net.put([b, r.x + 14, r.z + 3])
  net.run(30, (q, n) => {
    if (q === a) { q.pads = { gas: 0.7, steer: 0.75 }; return }
    // Always towards the car, and it runs into the dog now and then.
    const { walker: w } = q, s = q.rides.list[TRUCK]; w.yaw = Math.atan2(s.x - w.x, -(s.z - w.z)) + 0.9; w.sprint = n % 200 > 90 ? 1 : 0; w.jump = n % 90 < 4; q.ahead = 1
  })
  const p = net.at(b); assert.equal(p.refused['run over in silence'], undefined, JSON.stringify(p.refused)); assert.ok(p.fixed <= 1, `${p.fixed} ${JSON.stringify(p.refused)}`)
})

test('a cheat drives no faster, no farther, and nothing it does not sit in', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK), [truth] = both(net, a, TRUCK), { drive, caller } = a.company, p = net.at(a), q = net.at(b)
  // Another place: thrown out of the claim, not of the seat.
  const { at } = drive; drive.at = w => { const [x, y, z] = at.call(drive, w); return [x + 200, y + 40, z] }
  let x = truth.x; net.run(2, g => { g.pads = g === a ? { gas: 1 } : {} }); assert.ok(p.fixed > 0); assert.ok(abs(truth.x - x) < 25 && far(b.rides.list[TRUCK], truth) < 5, 'nobody sees it there'); drive.at = at
  net.run(4, g => { g.pads = { brake: 1 } }); net.clean(a)
  // Twice the ticks: time is only given once.
  const runs = drive.runs; drive.runs = function (...m) { runs.apply(this, m); runs.apply(this, m) }
  x = truth.x; let top = 0; net.run(5, g => { g.pads = g === a ? { gas: 1 } : {}; top = max(top, truth.speed) }); drive.runs = runs
  assert.ok(truth.x - x < 5 * 18, 'not farther than in five seconds ' + (truth.x - x)); assert.ok(p.fixed > 0 && p.refused['too fast'], JSON.stringify(p.refused))
  net.run(3, g => { g.pads = { brake: 1 } }); net.clean(a, b)
  assert.ok(truth.who[0] === a.net.id && far(truth, r) < 0.1 + truth.speed * 0.3 && caller.mode === null, 'and it still drives ' + JSON.stringify([truth.who[0] === a.net.id, far(truth, r), caller.mode, p.refused, !!a.walker.ride, truth.speed]))
  // Ticks for a ride it does not sit in, seats and rides there are not, a car that never came, from afar.
  const says = (page, does, side = 0, forward = 0, n = 1) => { const { caller: c } = page.company, s = { side: side / 127, forward: forward / 127, yaw: 1, pitch: 0, does }; c.flush(); page.net.raw(pack(c.next, c.era, [1, 2, 3], Array(n).fill(s), page.net.now())); net.run(0.5) }
  net.run(5, g => { g.pads = {} }); assert.ok(truth.speed < 0.01, 'it stands ' + truth.speed)
  x = truth.x
  says(b, ASK.rides | ASK.run, 0, 127, 3); assert.equal(q.refused['not its ride'], 1)
  says(b, ASK.board, 99, 0); says(b, ASK.board, -5, 0); says(b, ASK.board, TRUCK, 9); says(b, ASK.board, TRUCK, -3); assert.equal(q.refused['ride: nonsense'], 4, JSON.stringify(q.refused))
  net.put([b, -100, 100]); says(b, ASK.board, BUGGY, 0); assert.equal(q.refused['ride: too far'], 1); says(b, ASK.board, TRUCK, 0); assert.equal(q.refused['ride: taken'], 1)
  says(b, ASK.struck); assert.equal(q.refused['hit by nothing'], 1)
  says(b, ASK.leave); says(b, ASK.board | ASK.leave | ASK.struck | ASK.rides, 127, 127)
  assert.equal(q.ride, null); assert.ok(abs(truth.x - x) < 0.01, 'the truck did not hear any of it'); assert.equal(truth.who[0], a.net.id)
  assert.ok(b.net.id && net.at(b), 'it is still here, and walks where it did'); net.run(1); assert.ok(far(q.w, b.walker) < 0.05)
  // Bytes at random.
  const any = dice(11); for (let n = 0; n < 200; n++) { const m = new Uint8Array(30 + 8 * (n % 5)); for (let k = 0; k < m.length; k++) m[k] = any() * 256; m[0] = n % 3; if (net.at(b)) net.judge.hear(b.net.id, m) }
  net.run(0.5); for (const f of net.judge.rides) assert.ok([f.r.x, f.r.y, f.r.z, f.r.yaw].every(Number.isFinite))
})

test('two drivers run into each other: both go on, in the same world', () => {
  const net = setup(line(150, 30)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD); net.parks(BUGGY, 25, 158, -EAST); net.run(0.5)
  const r = gets(net, a, TRUCK), s = gets(net, b, BUGGY), fixes = count(net)
  let near = 99, most = 0; const last = new Map()
  net.run(20, (p, n) => {
    const t = n / 60, m = p === a ? r : s, o = p === a ? s : r; near = Math.min(near, hypot(net.judge.rides[TRUCK].r.x - net.judge.rides[BUGGY].r.x, net.judge.rides[TRUCK].r.z - net.judge.rides[BUGGY].r.z))
    // Straight at each other for as long as it lasts, then away.
    if (t < 14) { p.walker.yaw = Math.atan2(o.x - m.x, -(o.z - m.z)); p.pads = { gas: t % 4 < 2.8 ? 1 : -1 } } else { p.walker.yaw = p === a ? EAST : -EAST; p.pads = { gas: 1 } }
    const l = last.get(p); if (l) most = max(most, hypot(m.x - l[0], m.z - l[1])); last.set(p, [m.x, m.z])
  })
  assert.ok(near < 4.5, 'they met ' + near); assert.ok(most < 1, 'and nothing jumped ' + most)
  assert.ok(fixes.length < 45, `${fixes.length} corrections in 14 s of ramming`)
  net.run(4, p => { p.pads = { brake: 1 } })
  for (const i of [TRUCK, BUGGY]) for (const p of [a, b]) { const [truth, mine] = both(net, p, i); assert.ok(far(truth, mine) < 0.1 + hypot(truth.vx, truth.vz) * 0.4, `${p.name} ${far(truth, mine)} ${truth.speed}`) }
})

test('a driver whose line sticks for a while goes on, and comes back into the ride as it is', () => {
  const how = line(80); let stuck = false; const net = setup({ late: page => how.late() + (stuck && page === 'Rex' ? 0 : 0) }), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK), [truth] = both(net, a, TRUCK), { raw } = a.net, held = []
  net.run(2, p => { p.pads = p === a ? { gas: 1, steer: 0.2 } : {} })
  // Half a second in one burst: that much is saved for it.
  a.net.raw = m => { held.push(m) }; net.run(0.4, p => { p.pads = p === a ? { gas: 1, steer: 0.2 } : {} }); a.net.raw = raw; for (const m of held.splice(0)) a.net.raw(m)
  net.run(1, p => { p.pads = p === a ? { gas: 1, steer: 0.2 } : {} }); assert.equal(net.at(a).fixed, 0, JSON.stringify(net.at(a).refused)); assert.ok(net.at(a).off < 0.001)
  // Three seconds: its ride rolls on without it, for all to see.
  a.net.raw = m => { held.push(m) }; net.run(3, p => { p.pads = {} }); assert.ok(net.at(a).lost); a.net.raw = raw; for (const m of held.splice(0)) a.net.raw(m)
  net.run(1); assert.ok(net.at(a).fixed >= 1 && !net.at(a).lost); net.clean(a); net.run(2, p => { p.pads = p === a ? { gas: 1 } : {} })
  assert.ok(a.walker.ride && truth.who[0] === a.net.id && net.at(a).off < 0.001 && far(truth, r) < 2.5); assert.equal(net.at(a).fixed, 0)
})

test('once round the world in a ride, and nobody notices', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1)
  net.parks(BOAT, REACH - 30, -400, EAST, { y: pool(REACH - 30, -400) }); const r = gets(net, a, BOAT), [truth] = both(net, a, BOAT)
  const fixes = count(net); let most = 0, last = null
  net.run(8, (p, n) => { if (p !== a) return; p.walker.yaw = EAST; p.pads = { gas: 1 }; if (last) { const d = hypot(nearest(r.x, last[0]) - last[0], r.z - last[1]); most = max(most, d - max(last[2], hypot(r.vx, r.vz)) / 60) } last = [r.x, r.z, hypot(r.vx, r.vz)] })
  assert.ok(truth.x < 0, `it came round, ${truth.x}`); assert.ok(r.x < REACH + 5); assert.deepEqual(fixes, []); assert.ok(most < 0.1, 'smooth ' + most)
  assert.ok(net.at(a).off < 0.01)
})

test('a plane that crashes tumbles the same way for all, and a car in the lake gets no farther than here', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Bobby'); a.hz = 90; net.run(1); net.parks(BUGGY, LAKE[0] - 60, LAKE[1], EAST)
  const r = gets(net, a, PLANE), s = gets(net, b, BUGGY), [truth, theirs] = both(net, b, PLANE), [car] = both(net, b, BUGGY), fixes = count(net)
  let high = 0, loose = false
  net.run(24, (p, n) => {
    if (p === b) { p.pads = { gas: 1, steer: 0 }; p.walker.yaw = EAST; return }
    const t = n / 60; p.walker.yaw = r.yaw; p.walker.pitch = t < 5 ? 0 : t < 10 ? 0.3 : -0.9; p.pads = { gas: 1 }; high = max(high, r.y); loose ||= r.loose
  })
  assert.ok(high > 25 && loose && truth.dents > 0, JSON.stringify([high, loose, truth.dents])); assert.deepEqual(fixes, []); assert.ok(net.at(a).off < 0.001 && net.at(b).off < 0.001)
  net.run(6, p => { p.pads = {} }); assert.equal(r.dents, truth.dents); assert.equal(theirs.dents, truth.dents); assert.ok(far(r, truth) < 0.05 && far(theirs, truth) < 0.05, [far(r, truth), far(theirs, truth)] + '')
  assert.ok(far(s, car) < 0.05 && car.x > LAKE[0] - 55, `${car.x} ${far(s, car)}`)
})

test('a line that breaks at the wheel: it is out, the ride is left to all, and it can get in again', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Bobby'); net.run(1); net.parks(TRUCK, ...ROAD)
  const r = gets(net, a, TRUCK), [truth, theirs] = both(net, b, TRUCK), id = a.net.id
  net.run(3, p => { p.pads = p === a ? { gas: 1 } : {} }); net.lines.get(id).breaks()
  net.run(8, p => { p.pads = {} })
  assert.equal(a.net.id, id); assert.equal(truth.who[0], null); assert.equal(theirs.who[0], null); assert.equal(a.walker.ride, null); assert.equal(net.at(a).ride, null)
  assert.ok(far(net.at(a).w, a.walker) < 0.05 && far(truth, r) < 0.05 && far(truth, theirs) < 0.05, [far(net.at(a).w, a.walker), far(truth, r), far(truth, theirs)] + '')
  gets(net, a, TRUCK); net.run(2, p => { p.pads = p === a ? { gas: 1 } : {} }); assert.equal(truth.who[0], id); assert.equal(net.at(a).fixed, 0); assert.ok(net.at(a).off < 0.001)
  // Nobody answers for a while: whatever the page did meanwhile, afterwards all have the same again.
  net.shut = true; net.lines.get(id).breaks(); net.run(5, p => { p.pads = p === a ? { gas: 1 } : {} }); net.shut = false; net.run(20, p => { p.pads = {} })
  assert.ok(net.at(a) && !net.at(a).ride === !a.walker.ride, 'one knows what the other knows'); assert.ok(far(net.at(a).w, a.walker) < 0.05 && far(truth, r) < 0.05, [far(net.at(a).w, a.walker), far(truth, r)] + '')
})

test('whoever holds a rope may ride, a friend climbs it meanwhile, and driving off ends it', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Ada'), tree = [37.96, 175.55], rope = ropeAt(61.1, 101.9), { at } = a.items[rope]; net.run(1)
  net.put([a, at.x + 0.6, at.z + 0.6]); assert.ok(a.hold(rope)); net.run(0.8); net.put([a, tree[0] + 4, tree[1]], [b, tree[0], tree[1] + 1.2])
  a.walker.yaw = -EAST; a.walker.pitch = 0.18; a.press = { down: true }; net.run(0.6); a.press = { up: true }; net.run(2); assert.ok(net.at(a).cord?.known, 'caught')
  net.parks(TRUCK, tree[0] + 6, tree[1], EAST); net.clean(a, b)
  assert.ok(a.rides.board(a.walker, a.rides.list[TRUCK], 0)); net.run(2.5); assert.ok(net.at(a).ride && a.walker.ride)
  assert.ok(net.at(a).cord?.known && a.hand.held.line.out, 'still in its paw'); assert.equal(b.interact(), 'rope'); b.ahead = 1; net.run(1.2); b.ahead = 0; assert.ok(net.at(b).w.climb && net.at(b).w.foot > 1.4)
  a.walker.yaw = a.rides.list[TRUCK].yaw; net.run(4, p => { p.pads = p === a ? { gas: 1 } : {} })
  assert.ok(!b.walker.climb && !net.at(b).w.climb && (net.at(a).cord?.loose ?? true), 'it is gone for all'); assert.deepEqual([net.at(a).refused, net.at(b).refused], [{}, {}]); assert.equal(net.at(a).fixed + net.at(b).fixed, 0)
})

test('nobody gets in from within a mini game; from a chair one gets up first', () => {
  const net = setup(line(80)), a = net.page('Rex'), b = net.page('Bobby'), shop = valley.town.uses.find(u => u.does === 'parkour'); net.run(1)
  const board = page => { const { caller: c } = page.company; c.flush(); page.net.raw(pack(c.next, c.era, [1, 2, 3], [{ side: TRUCK / 127, forward: 0, yaw: 1, pitch: 0, does: ASK.board }], page.net.now())) }
  net.put([a, shop.at[0], shop.at[2] + 0.8, shop.at[1]]); a.arcade.play('parkour', a.parkour.maps[0]); net.run(3); assert.ok(net.at(a).game)
  // In a game those bits belong to the game: nobody even asks the truck.
  board(a); net.run(1); assert.ok(net.judge.rides[TRUCK].r.who.every(w => w === null), 'the truck stays empty'); assert.ok(net.at(a).game && !net.at(a).ride && a.arcade.game); net.run(1); assert.ok(far(net.at(a).w, a.walker) < 0.05)
  // Right beside the chair stands the truck, and only a page that cheats takes both.
  const i = a.spots.seats.findIndex(s => s.at[1] - valley.ground(s.at[0], s.at[2]) < 0.6), s = a.spots.seats[i]
  net.put([b, s.at[0] + 0.6, s.at[2] + 0.6]); assert.equal(b.interact(), 'chair'); net.run(1); assert.ok(net.at(b).seat)
  const { r } = net.judge.rides[TRUCK]; Object.assign(r, { x: s.at[0] + 2, z: s.at[2], y: s.at[1] }); r.pose()
  board(b); net.run(0.2); assert.ok(!(net.at(b).seat && net.at(b).ride), 'never on two seats')
})

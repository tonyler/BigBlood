import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Blocks } from '../src/world/blocks.js'
import { DT, Lines, rope, valley } from './lines.js'

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const setup = how => { const net = new Lines(how); let was = 0; clock = 1.8e12; net.turn = t => { clock = t * 1000; const ms = Math.round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }; return net }

// Ropes that dogs hold and seats, with a referee: whole pages on slow lines, and pages that cheat.
const { hypot, abs, PI } = Math
const TREE = [-37.37, 175.29], EDGE = [42.1, 144.8, 0], ROPES = [rope(61.1, 101.9), rope(47.6, 120.8)], BOULDER = [-8.9, 43.14]
const lag = (ms, shake = 0) => () => (ms / 2 + (Math.random() * 2 - 1) * shake / 2) / 1000
const two = (ms, shake, names = ['Rex', 'Ada']) => {
  const net = setup({ late: lag(ms, shake) }), pages = names.map(n => net.page(n))
  net.run(1); return [net, ...pages]
}
// Fetches a rope, standing beside it.
function fetch(net, page, i = ROPES[0]) {
  const { at } = page.items[i]
  net.put([page, at.x + 0.6, at.z + 0.6]); assert.ok(page.hold(i)); net.run(0.8)
  assert.equal(net.judge.item(i).by, page.net.id)
}
const looks = (page, x, z, pitch = 0) => { const { walker: w } = page; w.yaw = Math.atan2(x - w.x, w.z - z); w.pitch = pitch }
// Winds up for `t` seconds and throws.
function throws(net, page, t = 0.6) { page.press = { down: true }; net.run(t); page.press = { up: true }; net.run(DT) }
const until = (net, ok, most = 6) => { for (let t = 0; t < most; t += DT) { if (ok()) return t; net.run(DT) } return 1e9 }
const key = page => page.hand.held?.line
const apart = (net, page) => { const { w } = net.at(page), v = page.walker; return hypot(w.x - v.x, w.foot - v.foot, w.z - v.z) }
const calm = (net, ...pages) => { for (const p of pages) { assert.equal(net.at(p).fixed, 0, `${p.name} put right: ${JSON.stringify(net.at(p).refused)}`); assert.deepEqual(net.at(p).refused, {}) } }
// Standing before the tree, the rope round it.
function hooked(net, page, more = []) {
  fetch(net, page); net.put([page, TREE[0] + 4, TREE[1]], ...more)
  looks(page, ...TREE, 0.18); throws(net, page)
  assert.ok(until(net, () => net.at(page).cord?.known) < 3, 'the referee sees it caught')
  net.run(0.4)
}
function lowered(net, page, more = []) {
  fetch(net, page)
  const top = 4.9, w = page.walker
  w.yaw = EDGE[2]; net.put([page, EDGE[0], EDGE[1], top], ...more)
  w.yaw = EDGE[2]; w.pitch = 0; net.run(0.3)
  page.press = { use: true }; net.run(DT * 2)
  assert.ok(key(page).hang, 'at once on its own screen')
  net.run(0.4)
  assert.ok(net.at(page).cord?.line.hang, JSON.stringify(net.at(page).refused))
  return net.at(page).cord.line.hang
}
const below = h => [h.x + h.nx * 0.5, h.z + h.nz * 0.5]

for (const [ms, shake] of [[80, 0], [150, 30]]) {
  test(`${ms} ms: a rope thrown round a tree, climbed by who threw it`, () => {
    const [net, a, b] = two(ms, shake); hooked(net, a)
    const mine = key(a).hook, there = net.at(a).cord.line.hook
    assert.ok(mine && hypot(mine.x - there.x, mine.y - there.y, mine.z - there.z) < 0.01, 'both caught the same tree')
    net.put([a, TREE[0] + 1.2, TREE[1]]); assert.equal(a.interact(), 'own'); a.ahead = 1
    net.run(DT); assert.ok(a.walker.climb, 'climbs at once')
    net.run(1.5); assert.ok(net.at(a).w.climb && a.walker.foot > 1.6); assert.ok(b.company.friends[0].line.out)
    a.ahead = 0; assert.equal(a.interact(), 'own'); net.run(1.5)
    assert.equal(net.at(a).w.climb, null); assert.ok(net.at(a).w.grounded && apart(net, a) < 0.05); calm(net, a, b)
  })
  test(`${ms} ms: a friend climbs the rope another one holds, and falls when it is let go`, () => {
    const [net, a, b, c] = two(ms, shake, ['Rex', 'Ada', 'Bo']); hooked(net, a)
    net.put([b, TREE[0], TREE[1] + 1.2]); net.run(0.3)
    assert.equal(b.interact(), 'rope'); b.ahead = 1; net.run(1.2)
    assert.ok(b.walker.climb && net.at(b).w.climb && net.at(b).w.foot > 1.5)
    b.ahead = 0; net.run(0.5)
    a.press = { drop: true }; net.run(DT)
    const mine = until(net, () => !b.walker.climb), there = until(net, () => !net.at(b).w.climb)
    assert.ok(mine < 1 && there < 1, `${mine} ${there}`)
    net.run(1.5); assert.ok(apart(net, b) < 0.05 && net.at(b).w.grounded); calm(net, a, b, c)
  })
  test(`${ms} ms: let down over an edge, a friend climbs up`, () => {
    const [net, a, b] = two(ms, shake), h = lowered(net, a)
    net.put([b, ...below(h)]); net.run(0.3)
    assert.equal(b.interact(), 'rope'); b.ahead = 1
    assert.ok(until(net, () => !b.walker.climb, 9) < 9); b.ahead = 0; net.run(1)
    assert.ok(abs(b.walker.foot - h.top) < 0.4, `${b.walker.foot} ${h.top}`); assert.ok(apart(net, b) < 0.05); calm(net, a, b)
  })
  test(`${ms} ms: who holds it walks off, leaves or loses the line while a friend hangs on it`, () => {
    for (const how of ['walks', 'leaves', 'line']) {
      const [net, a, b, c] = two(ms, shake, ['Rex', 'Ada', 'Bo']), h = lowered(net, a)
      net.put([b, ...below(h)], [c, h.x + h.nx * 4, h.z + h.nz * 4]); net.run(0.3)
      assert.equal(b.interact(), 'rope'); b.ahead = 1; net.run(1); b.ahead = 0
      assert.ok(net.at(b).w.climb && b.walker.climb && net.at(b).w.foot > h.floor + 0.6)
      if (how === 'walks') a.ahead = -1; else if (how === 'leaves') a.net.leave(); else a.net.line.breaks()
      if (how !== 'walks') net.pages.splice(net.pages.indexOf(a), 1)
      const there = until(net, () => !net.at(b).w.climb); net.run(0.4)
      assert.ok(there < 4, how); assert.equal(b.walker.climb, null, how); a.ahead = 0
      net.run(1.5); assert.ok(b.walker.foot < h.floor + 0.6 && apart(net, b) < 0.05, how); calm(net, b, c)
      assert.equal(net.judge.cords.all().length, 0)
    }
  })
}

// ---- Pages that cheat ----
const says = (net, page, m) => page.net.raw(JSON.stringify(m))
test('climbing without a rope: nobody climbs what is not there', () => {
  const [net, a, b] = two(80)
  net.put([b, 40, 85]); const { x, z, foot } = b.walker
  b.walker.climb = { rope: { x, z, lean: { x: 0, z: 0 } }, x, z, floor: foot, top: foot + 7, ceiling: foot + 7, over: null, mount: 0 }
  b.ahead = 1; net.run(2)
  assert.ok(net.at(b).w.foot < foot + 0.6 && !net.at(b).w.climb); assert.ok(net.at(b).refused['no rope'] >= 1)
  assert.ok(b.walker.foot < foot + 1, 'put right')
  calm(net, a)
})
test('a rope from elsewhere, too hard, not its own, over no edge or of no such kind', () => {
  const [net, a, b] = two(80); fetch(net, a); net.put([a, 40, 85], [b, 42, 85])
  const p = net.at(a), eye = [p.w.x, p.w.foot + 0.8, p.w.z], i = ROPES[0], cast = (c, m) => ({ t: 'rope', does: 'cast', c, i, at: eye, v: [0, 3, -6], ...m })
  const no = [[cast(1e6, { at: [TREE[0], 3, TREE[1]] }), 'rope from elsewhere'], [cast(1e6 + 1, { v: [0, 20, -40] }), 'rope too hard'], [cast(1e6 + 2, { i: ROPES[1] }), 'rope not its own'], [cast(1e6 + 3, { i: 0 }), 'rope not its own'], [{ t: 'rope', does: 'lower', c: 1e6 + 4, i, yaw: 0 }, 'rope no edge']]
  for (const [m, why] of no) { says(net, a, m); net.run(0.5); assert.equal(p.refused[why] >= 1, true, why); assert.equal(p.cord, null) }
  assert.equal(b.company.friends[0].rope, null); assert.equal(p.strikes, 0)
  for (const m of [cast(-1), cast(5, { at: [1, 2] }), cast(5, { v: [null, 1, 1] }), { t: 'rope' }, { t: 'rope', does: 'lower', c: 9, i, yaw: 'x' }, cast('a')]) says(net, a, m)
  net.run(0.5); assert.equal(p.strikes, 6)
  // Twenty throws at once: only the first few are done.
  for (let c = 1; c <= 20; c++) says(net, a, cast(100 + c)); net.run(0.2)
  assert.ok(p.refused['rope too often'] >= 12, JSON.stringify(p.refused))
})
test('a claimed catch is not believed: the picture shows the rope where the referee has it', () => {
  const [net, a, b] = two(80); fetch(net, a); net.put([a, 40, 85], [b, 42, 85])
  // A line that says it caught something seven metres up in the air.
  const line = key(a); line.cast(a.hand.held.at, a.walker.true ? a.hand.held.at.clone().set(0, 1, -1) : null, 0)
  line.hook = { x: 40, z: 82, y: 9, tree: true, wide: 0.3, foot: 0.4, dx: 0, dz: 1, t: 1, from: line.end.at.clone() }
  net.run(1.5)
  assert.equal(net.at(a).cord?.known ?? false, false); assert.equal(b.company.friends[0].rope, null)
  assert.ok(b.company.friends[0].line.kind < 2, 'no hook in the picture')
})
test('holding on from far away: the rope ends all the same', () => {
  const [net, a, b] = two(80); hooked(net, a); net.put([b, TREE[0], TREE[1] + 1.2]); net.run(0.3)
  b.interact(); b.ahead = 1; net.run(1); b.ahead = 0; assert.ok(net.at(b).w.climb)
  // Its page never lets go: the words are kept back.
  const { raw } = a.net; a.net.raw = d => { if (typeof d !== 'string' || !d.includes('"rope"')) raw.call(a.net, d) }
  a.ahead = 1; a.walker.sprint = 1; looks(a, TREE[0] + 40, TREE[1]); net.run(4)
  assert.equal(net.at(a).cord, null); assert.equal(net.at(b).w.climb, null); assert.equal(b.walker.climb, null); calm(net, b)
})
test('climbing faster than a dog can', () => {
  const [net, a, b] = two(80); hooked(net, a); net.put([b, TREE[0], TREE[1] + 1.2]); net.run(0.3)
  b.interact(); b.ahead = 1; net.run(0.3)
  const from = net.at(b).w.foot, t = net.now; let best = 0
  for (let n = 0; n < 40; n++) { if (b.walker.climb) { b.walker.foot += 0.05; b.walker.climb.pace = 9 } net.run(DT); best = Math.max(best, (net.at(b).w.foot - from) / (net.now - t + 0.1)) }
  assert.ok(best < 1.6, `${best} m/s`); assert.ok(net.at(b).fixed > 0)
})
test('a rope does not catch through a wall, nor farther than it is long', () => {
  const [net, a] = two(80); fetch(net, a)
  net.put([a, TREE[0] - 11, TREE[1]]); looks(a, ...TREE, 0.3); throws(net, a, 1.2); net.run(4)
  assert.equal(net.at(a).cord?.known ?? false, false); assert.ok(!key(a).hook); calm(net, a)
  // The same throw that catches, with a rock in between. The page says there is none.
  a.press = { drop: true }; net.run(0.5); const o = a.items[ROPES[0]]; net.put([a, o.at.x + 0.5, o.at.z]); assert.ok(a.hold(ROPES[0])); net.run(0.5)
  net.at(a).w.walls.blocks = new Blocks([[TREE[0] - 1.9, TREE[1] - 4, TREE[0] - 1.6, TREE[1] + 4, 0, 12]])
  net.put([a, TREE[0] - 4, TREE[1]]); looks(a, ...TREE, 0.18); throws(net, a); assert.ok(until(net, () => key(a)?.hook) < 3); assert.ok(until(net, () => !key(a)?.hook) < 3, 'its own page is told')
  assert.equal(net.at(a).cord?.known ?? false, false)
})
test('a rope on a boulder', () => {
  const [net, a, b] = two(80); fetch(net, a)
  const [x, z] = BOULDER, at = [2.6, -2.6].flatMap(d => [[x + d, z], [x, z + d]]).find(([u, v]) => abs(valley.ground(u, v) - valley.ground(x, z)) < 0.3)
  net.put([a, ...at]); looks(a, x, z, 0.1)
  throws(net, a); assert.ok(until(net, () => net.at(a).cord?.known) < 3); net.run(0.3)
  assert.equal(net.at(a).cord.line.hook.tree, false); assert.equal(key(a).hook.y, net.at(a).cord.line.hook.y); assert.ok(b.company.friends[0].rope); calm(net, a, b)
})

// ---- Seats ----
const seat = valley.town.seats.findIndex(s => abs(s.at[1] - valley.ground(s.at[0], s.at[2])) < 1.2)
function beside(net, page, i = seat, far = 0.8) {
  const s = net.at(page).spots.seats[i], w = net.at(page).w, foot = w.footing.bind(w)
  for (let k = 0; k < 16; k++) {
    const x = s.at[0] + far * Math.cos(k * PI / 8), z = s.at[2] + far * Math.sin(k * PI / 8); w.foot = s.at[1] + 0.2; const f = foot(x, z)
    if (abs(f - s.at[1]) > 0.7) continue
    net.put([page, x, z, f]); if (hypot(page.walker.x - x, page.walker.z - z) < 0.1) return s
  }
  assert.fail('no place beside the seat')
}
for (const [ms, shake] of [[80, 0], [150, 30]]) test(`${ms} ms: sits down exactly on a seat, stays there, gets up`, () => {
  const [net, a, b] = two(ms, shake), s = beside(net, a); looks(a, s.at[0], s.at[2]); net.run(0.2)
  net.put([b, s.at[0] + 3, s.at[2] + 3]); assert.equal(a.interact(), 'chair'); net.run(DT); assert.ok(a.walker.ride?.chair, 'at once')
  net.run(1.5)
  const p = net.at(a), f = b.company.friends[0]
  assert.ok(p.seat); assert.deepEqual([p.place.x, p.place.foot, p.place.z], s.at)
  assert.ok(hypot(f.x - s.at[0], f.z - s.at[2]) < 0.06, `${f.x} ${s.at}`)
  assert.equal(a.interact(), 'up'); a.ahead = 1; net.run(1); a.ahead = 0; net.run(0.5)
  assert.equal(p.seat, null); assert.ok(apart(net, a) < 0.05); calm(net, a, b)
})
test('two dogs want the same seat: one has it, the other one stands', () => {
  const [net, a, b] = two(120), s = beside(net, a); beside(net, b, seat, 0.95)
  net.run(0.2); for (const p of [a, b]) p.spots.sit(p.walker, p.spots.seats[seat]); net.run(1)
  assert.equal([a, b].filter(p => net.at(p).seat).length, 1); assert.equal([a, b].filter(p => p.walker.ride).length, 1)
  assert.ok(s)
})
test('a seat far away, none at all, and walking about while it sits', () => {
  const [net, a] = two(80), s = beside(net, a), p = net.at(a)
  a.spots.sit(a.walker, a.spots.seats[(seat + 100) % a.spots.seats.length]); net.run(1)
  assert.equal(p.seat, null); assert.equal(a.walker.ride, null); assert.ok(p.refused['sit: too far'] >= 1)
  for (const i of [-1, 1e9, 'x', null, 0.5]) { says(net, a, { t: 'sit', e: p.era, i }); net.run(0.3) }
  assert.equal(p.seat, null); assert.ok(p.refused['sit: no seat'] >= 5)
  beside(net, a); a.spots.sit(a.walker, a.spots.seats[seat]); net.run(1); assert.ok(p.seat)
  // Its pictures say it is ten metres on: all still see it on the seat.
  const c = net.page('Cy'); net.run(1); net.put([c, s.at[0] + 4, s.at[2]])
  a.walker.x += 10; net.run(0.6); const f = c.company.friends[0]
  assert.ok(hypot(f.x - s.at[0], f.z - s.at[2]) < 0.06, `${f.x} ${s.at}`)
})

// The other end: a friend takes it between its teeth.
const far = (a, b) => hypot(a.walker.x - b.walker.x, a.walker.z - b.walker.z)
function tied(ms, shake, names) {
  const [net, a, b, ...more] = two(ms, shake, names)
  fetch(net, a); const { x, z } = a.walker
  a.walker.yaw = Math.PI; net.run(0.1); a.walker.pitch = 0.1; throws(net, a, 0.3); net.run(1.6)
  const { at } = key(a).end
  assert.ok(key(a).out && !key(a).hook, 'it lies there')
  net.put([b, at.x + 0.5, at.z + 0.4]); net.run(0.4)
  assert.ok(b.company.ropes.near === b.company.friends.find(f => f.id === a.net.id), 'its end is in reach')
  assert.ok(b.company.ropes.takes()); net.run(0.5)
  assert.equal(net.at(a).cord.to, b.net.id); assert.ok(key(a).to, 'its holder knows'); assert.ok(b.company.ropes.bitten)
  return [net, a, b, ...more]
}
for (const [ms, shake] of [[80, 0], [150, 30]]) {
  test(`${ms} ms: a friend has the other end: neither gets farther than it is long, and one pulls the other along`, () => {
    const [net, a, b] = tied(ms, shake)
    // Away from each other, both at once.
    a.walker.yaw = Math.atan2(a.walker.x - b.walker.x, b.walker.z - a.walker.z); b.walker.yaw = a.walker.yaw + PI
    a.ahead = b.ahead = 1
    net.run(5, () => assert.ok(far(a, b) < 9.4, `${far(a, b)} m`))
    assert.ok(net.at(a).cord.to, 'still in its teeth'); assert.ok(far(a, b) > 5.5, `${far(a, b)} m`)
    a.ahead = b.ahead = 0; net.run(0.6); const was = far(a, b), here = [a.walker.x, a.walker.z]
    for (let k = 0; k < 90; k++) { a.press = { using: true }; net.run(DT) }
    assert.ok(far(a, b) < was - 1.5, `${was} then ${far(a, b)}: drawn along`); assert.ok(hypot(a.walker.x - here[0], a.walker.z - here[1]) < 0.1)
    net.run(0.6); assert.ok(key(a).end.at.distanceTo(b.company.friends[0].line.end.at) < 0.4, 'both see the same end')
    b.company.ropes.frees(); net.run(0.5)
    assert.equal(net.at(a).cord.to, null); assert.equal(key(a).to, null); calm(net, a, b)
  })
}
test('it is taken back, or whoever has it leaves: then nobody is tied', () => {
  const [net, a, b] = tied(80, 0)
  const c = net.page('Ivy'); net.run(1)
  assert.equal(c.company.ropes.ties.get(a.net.id)?.to, b.net.id, 'whoever comes later knows, too')
  a.press = { interact: true }; net.run(0.5)
  assert.equal(key(a).out, false); assert.equal(b.company.ropes.bitten, null); assert.equal(c.company.ropes.ties.size, 0)
  calm(net, a, b)
  const [two2, d, e] = tied(80, 0); two2.judge.leave(e.net.id, false); two2.run(0.5)
  assert.equal(two2.at(d).cord.to, null); assert.equal(key(d).to, null)
})
test('the end of a rope is not taken from afar, and only once', () => {
  const [net, a, b] = two(80, 0); fetch(net, a); a.walker.pitch = 0.1; throws(net, a, 0.3); net.run(1.5)
  net.put([b, a.walker.x + 20, a.walker.z]); b.company.ropes.says({ does: 'take', by: a.net.id }); net.run(0.4)
  assert.equal(net.at(a).cord.to ?? null, null)
  for (const by of [null, 7, 'x', b.net.id]) b.company.ropes.says({ does: 'take', by }); b.company.ropes.says({ does: 'free', by: a.net.id, c: 1 }); net.run(0.4)
  const [n2, d] = tied(80, 0), f = n2.page('Ivy'); n2.run(0.5)
  const { at } = key(d).end; n2.put([f, at.x - 0.5, at.z + 0.5]); f.company.ropes.says({ does: 'take', by: d.net.id }); n2.run(0.4)
  assert.notEqual(n2.at(d).cord.to, f.net.id)
})

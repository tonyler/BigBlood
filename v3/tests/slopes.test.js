import test from 'node:test'
import assert from 'node:assert/strict'
import { GATE, SLOPES, THINGS, descend } from '../src/world/slopes.js'
import { MAPS, find, place } from '../src/world/race.js'
import { build } from '../src/world/snowfield.js'
import { finish, sheet } from '../src/world/kit.js'
import { dig } from '../src/world/terrain.js'
import { building } from '../src/world/village.js'
import { THEMES } from '../src/world/arenas.js'
import { driver } from '../src/game/kart.js'
import { CREW } from '../src/game/race.js'
import { CAUGHT, LOST, Slide, Sled, front, medal } from '../src/game/sled.js'
import { Walker } from '../src/game/walker.js'

// Avalanche Run without anybody else: the three mountains, the sleds, and the snow behind them. With a referee it is in sleds.test.js.
const { hypot, abs, floor, max, round } = Math, H = 1 / 60
const ground = { height: () => 0, slope: () => [0, 0] }
const race = map => { const rides = { guest: null, place(w) { if (w.ride) [w.x, w.foot, w.z] = w.ride.car.spot(0, 0.2, 0.3) } }, r = new Slide(rides), w = new Walker(ground); r.enter(map, w); r.ready(w); return { r, w, rides } }
// A sled on its own on the mountain, without the snow. `out`: what happened to it.
const alone = (map, way, { forks = false, lane = 0, skill = 1, from = -4 } = {}) => {
  const k = new Sled(), out = []; k.enter(way); k.sit(GATE + from, 0); k.pilot = driver({ way, lane, skill, forks }); way.t = 0
  let t = 0, stuck = 0, still = 0, air = 0, taken = 0, last = null
  while (k.s < way.goal && t < 200) { const s = k.s; k.update(H); out.push(...k.events.splice(0)); t += H; still = t > 3 && k.s - s < 0.02 ? still + H : 0; stuck = max(stuck, still); if (!k.ground) air += H; if (k.fork && k.fork !== last) taken++; last = k.fork }
  return { t, k, out, stuck, air, taken }
}
// The whole race with the dogs of the village. `drives` answers what the player wants.
const whole = (map, drives, seconds = 200) => {
  const { r, w } = race(map); let t = 50, over = null; r.turn('play'); r.go(t)
  const swept = []
  for (let n = 0; n < seconds * 60; n++) { t += H; r.kart.update(H, drives(r)); const o = r.update(t, w, H); for (const k of r.karts()) for (const e of k.events.splice(0)) if (e[0] === 'swept') swept.push([k, k.s]); if (o) over ??= o; if (over && r.racers.every(o => o.done)) break }
  return { r, w, t, over, swept }
}

test('three mountains, none with the name of a road, and each has all that it was promised', () => {
  assert.equal(SLOPES.length, 3); assert.deepEqual(SLOPES.map(m => m.stars), [1, 3, 5])
  assert.equal(new Set([...MAPS, ...SLOPES].map(m => m.key)).size, MAPS.length + 3)
  for (const m of SLOPES) {
    const way = descend(m)
    assert.ok(THEMES[m.theme], m.name); assert.ok(way.goal - GATE > 1300 && way.goal - GATE < 1700, `${m.name}: ${way.goal - GATE} m`)
    assert.ok(way.kicks.length > 2 && way.ices.length && way.forks.length && way.things.length > 4, m.name)
    assert.ok(way.list[round(GATE / way.step)].y - way.list[round(way.goal / way.step)].y > 150, m.name + ' is not a mountain')
  }
})

test('the run never breaks off, never climbs for long, and is found again from any place on it', () => {
  for (const m of SLOPES) {
    const way = descend(m), { list, step } = way
    for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i]; assert.ok(abs(hypot(b.x - a.x, b.z - a.z) - step) < step * 0.3 && abs(b.y - a.y) < step, `${m.name} has a break at ${i}`); if (i * step > GATE && i * step < way.goal) assert.ok(1 / max(1e-6, abs(b.bend)) > b.half + 6, `${m.name} is too tight at ${i}`) }
    for (let s = GATE; s < way.goal; s += 7.3) for (const q of [-3, 0, 3]) { const p = place(way, s, q), at = find(way, p.x, p.z, s - 1, {}); assert.ok(abs(at.s - s) < 0.8 && abs(at.q - q) < 0.4, `${m.name} at ${s}: ${at.s}, ${at.q}`) }
    // The same numbers whenever it is laid out: page and referee each do that for themselves.
    const again = descend(m); assert.deepEqual([again.list, again.things.map(c => [c.x, c.y, c.z])], [list, way.things.map(c => [c.x, c.y, c.z])])
  }
})

test('what stands on the run leaves room beside it, and never where a jump comes down', () => {
  for (const m of SLOPES) {
    const way = descend(m)
    for (const c of way.things) {
      const { half } = way.list[c.i]
      assert.ok(THINGS[c.what] && abs(c.at) + c.size < half + 0.5, `${m.name}: ${c.what} at ${c.s - GATE}`)
      assert.ok(half - abs(c.at) - c.size > 1.4 || half + abs(c.at) - c.size > 6, `${m.name}: no way past the ${c.what} at ${c.s - GATE}`)
      for (const k of way.kicks) if (k.s !== undefined) assert.ok(c.s < k.s - 6 || c.s > k.s + 22 || abs(c.at - (k.q ?? 0)) > c.size + 2, `${m.name}: the ${c.what} at ${c.s - GATE} is where one lands`)
    }
  }
})

for (const m of SLOPES) test(`${m.name}: a dog that knows the way wins gold, flies, and sticks to nothing`, () => {
  const way = descend(m)
  for (const [lane, skill, prize] of [[0, 1, 3], [2.6, 0.92, 2], [-2.6, 0.85, 1]]) {
    const { t, k, out, stuck, air } = alone(m, way, { lane, skill })
    assert.ok(medal(m, t) >= prize, `${m.name}: ${t} for ${m.par}`); assert.equal(k.falls, 0); assert.ok(stuck < 0.5, `${m.name}: stood for ${stuck} s`)
    assert.ok(air > 0.8 && out.filter(e => e[0] === 'land').length >= 2, `${m.name}: ${air} s in the air`)
  }
  assert.equal(medal(m, 0), 0); assert.equal(medal(m, m.par * 2), 0)
})

test('a short cut is shorter, and both ways come out at the same place', () => {
  for (const m of SLOPES) {
    const way = descend(m), road = alone(m, way), fork = alone(m, way, { forks: true })
    assert.deepEqual([road.taken, fork.taken], [0, way.forks.length], m.name)
    for (const f of way.forks) { const p = f.list[floor(f.long / 2 / way.step)]; assert.ok(way.list.every(s => hypot(s.x - p.x, s.z - p.z) > s.half + p.half + 1), m.name + ': no wood between the two') }
    assert.ok(fork.t < road.t - 0.3 * way.forks.length && fork.t > road.t - 8 * way.forks.length, `${m.name}: ${fork.t} by the short cut, ${road.t} by the run`)
  }
})

test('nobody sticks to a rock, however he leans on it', () => {
  for (const m of SLOPES) {
    const way = descend(m), k = new Sled(); k.enter(way)
    for (const c of way.things) for (const q of [-0.6, 0, 0.6]) for (const steer of [-1, 0, 1]) {
      k.reset(); k.sit(c.s - 4, c.at + q); let t = 0
      while (k.s < c.s + 3 && t < 9) { k.update(H, { gas: 1, steer: t < 0.4 ? steer : 0 }); t += H }
      k.events.length = 0; assert.ok(t < 9, `${m.name}: ${c.what} at ${c.s - GATE}, ${q} beside its middle, steering ${steer}`)
    }
  }
})

test('the hill drives a sled, deep snow and ice do what they do, and a brake stops it', () => {
  const m = SLOPES[0], way = descend(m), k = new Sled(); k.enter(way)
  const goes = (s, q, seconds, wants) => { k.reset(); k.sit(GATE + s, q); for (let i = 0; i < seconds * 60; i++) { k.update(H, wants(k)); k.events.length = 0 } return k }
  const { sin } = Math, straight = k => ({ gas: 0, steer: Math.max(-1, Math.min(1, 3 * sin(Math.atan2(k.at.fx, -k.at.fz) - k.yaw))) })
  assert.ok(goes(20, 0, 6, straight).u > 8, 'without a paw in the snow'); const firm = k.u
  assert.ok(goes(20, k.at.half + 2, 6, straight).u < firm - 1, 'deep snow is slower')
  goes(20, 0, 6, straight); for (let i = 0; i < 180; i++) k.update(H, { ...straight(k), gas: -1 }); assert.ok(k.u < 0.5, 'braked')
  // With its nose in the slope it is turned round on the spot, and off it goes.
  k.reset(); k.sit(GATE + 60, 0); k.yaw += Math.PI; k.update(H); let turned = 0
  while (sin(Math.atan2(k.at.fx, -k.at.fz) - k.yaw + Math.PI / 2) < 0.7 && turned < 8) { k.update(H, { gas: 0, steer: 1 }); turned += H }
  assert.ok(turned < 5, `${turned} s to turn round`)
  // On ice a sled keeps going the way it went.
  const slip = s => { goes(s, 0, 3, straight); for (let i = 0; i < 40; i++) k.update(H, { gas: 1, steer: 1 }); return k.drift }
  assert.ok(slip(340) > slip(20) * 1.15, 'ice is slippery')
})

test('the avalanche only comes nearer, is the same for everybody, and gets tired before the houses', () => {
  for (const m of SLOPES) {
    const a = descend(m), b = descend(m); let was = 0
    for (let t = -2; t < 140; t += 0.25) { const s = front(a, m, t); assert.ok(s >= was, `${m.name}: back at ${t}`); assert.ok(s - was < 12 || t < 1, `${m.name}: ${(s - was) * 4} m/s at ${t}`); assert.equal(s, front(b, m, t)); was = s }
    assert.ok(front(a, m, -1) < GATE - 40, 'it is far off at the start'); assert.ok(was < a.goal - 20 && was > a.goal - 60, `${m.name}: it ends at ${was} of ${a.goal}`)
  }
})

for (const m of SLOPES) test(`${m.name}: whoever is slow is buried, comes down all the same, and wins nothing by it`, () => {
  const slow = whole(m, r => (r.mine ??= driver({ way: r.stage.way, skill: 1, forks: false }), { ...r.mine(r.kart, H), gas: r.kart.u > 13 ? -1 : 1 }))
  const { r, over } = slow, mine = slow.swept.filter(([k]) => k === r.kart)
  assert.ok(over, 'it reaches the houses'); assert.ok(mine.length > 1 && mine.length === r.kart.falls, `buried ${mine.length} times`)
  assert.ok(over > slow.t - 50 - 30 && r.lost(r.kart) === LOST * mine.length); assert.ok(over > m.par * 1.12, `${over} for ${m.par}`)
  // The dogs of the village are down as well, most of them never touched by the snow, and before somebody who dawdles.
  assert.ok(r.racers.length === CREW.length && r.racers.every(o => o.done && o.time < over), r.racers.map(o => o.time).join())
  assert.ok(r.racers.filter(o => !o.kart.falls).length >= 3)
  // Whoever does nothing at all is carried down too, and gets no medal.
  const idle = whole(m, () => ({})); assert.ok(idle.over && medal(m, idle.over) === 0, `${idle.over}`)
  // Never in a rock, nor within reach of the snow right after.
  for (const [k, s] of slow.swept) assert.ok(s > GATE - 30 && Number.isFinite(k.x))
  assert.ok(CAUGHT < 5)
})

test('the dog in the Slippery Slope has the runs to give away, and stands where they begin', () => {
  dig()
  const { uses, folk } = finish(building()), use = uses.find(u => u.does === 'sled'), hosts = folk.filter(f => f.host)
  assert.ok(use && uses.filter(u => u.does === 'sled').length === 1)
  assert.equal(hosts.length, 1); assert.equal(hosts[0].host, 'sled'); assert.ok(hosts[0].lines.length > 2)
  assert.ok(hypot(hosts[0].at[0] - use.at[0], hosts[0].at[2] - use.at[2]) < 3, `${hosts[0].at} and ${use.at}`)
})

test('a page keeps one mountain, and shows who is where', () => {
  const { r, w } = race(SLOPES[0]), { built } = r
  assert.equal(built.size, 1); r.enter(SLOPES[1], w); assert.equal(built.size, 1); assert.ok(built.has(SLOPES[1]))
  assert.equal(r.rivals().length, CREW.length); assert.ok(r.rivals().every(o => o.far === 0)); assert.match(r.line('0:00', 0), /m to go/)
  assert.ok(w.ride.car === r.kart && r.kart.sled)
  // One that is painted already and waits for its player stays, the one somebody came down goes.
  const next = r.get(SLOPES[2]); next.drawn = {}; r.leave(w); assert.equal(w.ride, null); assert.equal(r.get(SLOPES[2]), next)
  r.enter(SLOPES[0], w); r.leave(w); assert.equal(built.size, 0)
})

test('what is built of a mountain can be drawn: no bad numbers, readable boards, not too much', () => {
  for (const m of SLOPES) {
    const kit = build(m), { position, index } = kit
    assert.ok(index.length / 3 < 285000, `${m.name}: ${index.length / 3}`); assert.ok(position.every(Number.isFinite), m.name)
    let most = 0; for (const i of index) if (i > most) most = i
    assert.ok(most < position.length / 3); assert.ok(sheet(kit.signs) <= 2048 && kit.signs.every(s => s.pw > 20 && !String(s.text ?? '').includes('\\n')), m.name + ' has unreadable signs')
  }
})

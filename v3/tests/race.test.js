import test from 'node:test'
import assert from 'node:assert/strict'
import { LAPS, MAPS as ALL, build, find, layOut, place } from '../src/world/race.js'
import { sheet } from '../src/world/kit.js'
import { THEMES } from '../src/world/arenas.js'
import { Kart, PUSH, TOP, driver } from '../src/game/kart.js'
import { CREW, Race, medal } from '../src/game/race.js'
import { Walker } from '../src/game/walker.js'

const { hypot, abs, min } = Math
const MAPS = ALL.filter(m => !m.wild)                       // those through open country are in wild.test.js
const ground = { height: () => 0, slope: () => [0, 0] }
const fresh = (map, way = layOut(map)) => { const k = new Kart(); k.enter(way, map.ice, THEMES[map.theme].g); return k }
const drive = (k, seconds, input) => { const out = []; for (let i = 0; i < seconds * 60; i++) { k.update(1 / 60, typeof input === 'function' ? input(k) : input); out.push(...k.events.splice(0)) } return out }
const race = map => {
  const rides = { guest: null, place(w) { if (w.ride) [w.x, w.foot, w.z] = w.ride.car.spot(0, 0.2, 0.3) } }, r = new Race(rides), w = new Walker(ground)
  r.enter(map, w)
  return { r, w, rides }
}

test('sixteen tracks: each closes, none is too tight, and no two roads run into each other', () => {
  assert.equal(MAPS.length, 16)
  assert.equal(new Set(MAPS.map(m => m.key)).size, 16)
  for (const m of MAPS) {
    const { list, long, step } = layOut(m), n = list.length
    assert.ok(long > 200 && long < 1000, m.name + ' is ' + long)
    for (const s of list) {
      const b = list[(s.i + 1) % n]
      assert.ok(hypot(b.x - s.x, b.z - s.z) < step * 1.3 && abs(b.y - s.y) < step * 0.6, `${m.name} has a break at ${s.i}`)
      assert.ok(1 / abs(s.bend) > s.half + 4, `${m.name} is too tight at ${s.i}`)
      for (let j = s.i + 1; j < n; j++) {
        const o = list[j], along = min(j - s.i, n - j + s.i) * step
        if (along > 24 && abs(o.y - s.y) < 3.2) assert.ok(hypot(o.x - s.x, o.z - s.z) > o.half + s.half, `${m.name}: ${s.i} runs into ${j}`)
      }
    }
    const kit = build(m), { position, index } = kit
    assert.ok(index.length / 3 < 260000 && Math.max(...index.slice(-3000)) < position.length / 3, m.name)
    assert.ok(sheet(kit.signs) <= 2048 && kit.signs.every(s => s.pw > 20), m.name + ' has unreadable signs')
  }
})

test('the road is found again from any place on it', () => {
  for (const m of MAPS) {
    const way = layOut(m)
    for (let s = 3; s < way.long; s += 7.3) for (const q of [-2, 0, 2]) {
      const p = place(way, s, q), at = find(way, p.x, p.z, s - 1, {})
      assert.ok(abs(at.s - s) < 0.6 && abs(at.q - q) < 0.3, `${m.name} at ${s}: ${at.s}, ${at.q}`)
    }
  }
})

for (let i = 0; i < 4; i++) test(`a dog that knows the way finishes tracks ${i + 1}, ${i + 5}, ${i + 9} and ${i + 13} for gold, without a fall`, () => {
  for (const m of [MAPS[i], MAPS[i + 4], MAPS[i + 8], MAPS[i + 12]]) {
    const way = layOut(m), k = fresh(m, way); k.sit(-4, 0); k.pilot = driver({ way, lane: 0, skill: 1 })
    let t = 0
    while (k.s < LAPS * way.long && t < 260) { k.update(1 / 60); k.events.length = 0; t += 1 / 60 }
    assert.equal(k.falls, 0, m.name); assert.equal(medal(m, t), 3, `${m.name}: ${t} for ${m.par}`)
  }
  assert.equal(medal(MAPS[i], 0), 0); assert.equal(medal(MAPS[i], MAPS[i].par * 3), 0)
})

test('every track has a fork: wide enough, clear of the road, and quicker for whoever takes it', () => {
  for (const m of MAPS) {
    const way = layOut(m), { list, step, forks } = way
    assert.ok(forks.length > 0, m.name + ' has no fork')
    for (const f of forks) {
      const l = f.list, at = {}
      assert.ok(f.from > 3 && f.to > f.from + 8 && f.to < l.length - 4, `${m.name}: ${f.from} to ${f.to} of ${l.length}`)
      for (const [i, s] of l.entries()) {
        if (i) assert.ok(hypot(s.x - l[i - 1].x, s.z - l[i - 1].z) < step * 1.3 && abs(s.y - l[i - 1].y) < step * 0.4, `${m.name}: the fork has a break at ${i}`)
        if (i < f.from || i > f.to) continue
        assert.ok(1 / abs(s.bend) > s.half + 3, `${m.name}: the fork is too tight at ${i}`)
        if (!s.open && i > f.from + 4 && i < f.to - 4) for (const o of list) assert.ok(abs(o.y - s.y) > 3.2 || hypot(o.x - s.x, o.z - s.z) > o.half + s.half + 1, `${m.name}: the fork runs into the road at ${i}`)
        for (const q of [-1.5, 0, 1.5]) {
          const p = place(way, f.s0, q, f, i * step + 0.3)
          let from = f.s0 + (f.s1 - f.s0) * i / l.length; for (let k = 0; k < 3; k++) from = find(way, p.x, p.z, from, at, 5, f).s
          assert.ok(abs(at.q - q) < 0.3 && at.s > f.s0 && at.s < f.s1, `${m.name}: lost on the fork at ${i}`)
        }
      }
    }
    // Nothing that swings, pushes over a gap or walks stands where a fork leaves or comes back.
    for (const x of [...way.cross, ...way.swings]) assert.ok(!list.some(s => s.open && hypot(s.x - x.at[0], s.z - x.at[2]) < s.half), m.name + ' has something in the way of a fork')
    const lap = forks => {
      const k = fresh(m, way); k.sit(-4, 0); k.pilot = driver({ way, lane: 0, skill: 1, forks })
      let t = 0, taken = 0, last = null
      while (k.s < way.long && t < 90) { k.update(1 / 60); k.events.length = 0; t += 1 / 60; if (k.fork && k.fork !== last) taken++; last = k.fork }
      assert.equal(k.falls, 0, m.name + ', by the fork: ' + forks)
      return [t, taken]
    }
    const [road, none] = lap(false), [fork, taken] = lap(true)
    assert.deepEqual([none, taken], [0, forks.length], m.name); assert.ok(fork < road + 0.4, `${m.name}: ${fork} by the fork, ${road} by the road`)
  }
})
test('who crosses the road never leaves it, always leaves room, and only spins who touches it', () => {
  for (const m of MAPS) {
    const way = layOut(m), stage = race(m).r.stage
    assert.equal(stage.cross.length, m.cross.length, m.name)
    for (const c of stage.cross) for (let t = 0; t < 40; t += 0.25) {
      const half = way.list[c.i].half, q = c.q(t)
      assert.ok(abs(q) + c.size <= half + 0.01, m.name + ': off the road')
      assert.ok(half - c.size + abs(q) > 2.1, m.name + ': no way past')
    }
  }
  const { r } = race(MAPS[0]), [c] = r.stage.cross, k = r.kart, t = 3, s = c.i * r.stage.way.step
  const p = place(r.stage.way, s, c.q(t))
  k.sit(s, 0); k.x = p.x; k.z = p.z; k.y = p.y; k.vx = 0; k.vz = 0; k.events.length = 0
  r.swing(t, [k]); assert.ok(k.events.some(e => e[0] === 'crash') || hypot(k.vx, k.vz) > 1, 'nothing happened')
  k.sit(s - 30, 0); k.events.length = 0; r.swing(t, [k]); assert.equal(k.events.length, 0)
})
test('those who watch sit beside the road', () => {
  for (const m of MAPS) {
    const way = layOut(m)
    assert.ok(way.stands.length > 0, m.name + ' has nobody watching')
    for (const s of way.stands) for (const o of way.roads) assert.ok(abs(o.y - s.y) > 6 || hypot(o.x - s.x, o.z - s.z) > o.half + 1.4, m.name + ': on the road')
  }
})

test('a kart pulls away, brakes, backs up, and stays between the rails', () => {
  const m = MAPS[0], k = fresh(m)
  drive(k, 1.5, { gas: 1 }); assert.ok(k.u > 12 && k.u < TOP + 1, 'speed ' + k.u)
  drive(k, 1, { gas: -1 }); assert.ok(k.u < 0.5)
  drive(k, 1, { gas: -1 }); assert.ok(k.u < -2 && k.u >= -7.1)
  const at = fresh(m), seen = drive(at, 12, { gas: 1 })                 // never steered: along the rails
  assert.ok(seen.some(e => /crash|scrape/.test(e[0])) && at.falls === 0 && at.s > 60 && abs(at.at.q) <= at.at.half)
})

test('a slide charges a push, and a push is faster than the engine alone', () => {
  const m = MAPS[0], k = fresh(m)
  drive(k, 2, { gas: 1 })
  const seen = drive(k, 1.4, { gas: 1, steer: 1, brake: 1 }); assert.ok(seen.some(e => e[0] === 'slide'))
  k.slide = 1; k.charge = 2
  assert.ok(drive(k, 1 / 60, { gas: 1 }).some(e => e[0] === 'push') && k.push > 1)
  const straight = fresh(m); straight.pilot = driver({ way: straight.way, lane: 0, skill: 1 }); drive(straight, 2); straight.boost(1.2); let top = 0; drive(straight, 1.1, k => { top = Math.max(top, k.u); return {} }); assert.ok(top > TOP * 1.1 && top < TOP * PUSH + 2, 'top ' + top)
})

test('whoever falls off is back on the road, past the gap', () => {
  for (const m of MAPS) {
    const way = layOut(m)
    for (const { edge } of way.jumps) {
      const k = fresh(m, way); k.sit(edge * way.step - 3, 0)
      drive(k, 6, k => ({ gas: k.s < edge * way.step ? 0.25 : 0 }))
      assert.ok(k.ground && !k.at.gap, m.name + ' leaves one in the air')
      if (k.falls) assert.ok(k.s > edge * way.step, m.name + ' puts one back before the gap')
    }
  }
})

test('the start: too early smokes, just in time gives a push', () => {
  const start = warm => { const { r, w } = race(MAPS[0]); r.ready(w); r.turn('count'); for (let i = 0; i < warm * 60; i++) r.kart.update(1 / 60, { gas: 1 }); assert.ok(r.kart.u === 0); r.turn('play'); r.go(0); return r.kart }
  assert.ok(start(0.6).push > 0.5); assert.ok(start(2).stun > 0); assert.ok(!start(0).push)
})

test('a race against five dogs runs to the end, and everybody arrives', () => {
  const { r, w, rides } = race(MAPS[1]); r.ready(w); assert.equal(r.racers.length, CREW.length); assert.equal(rides.guest, r.kart)
  const all = [...r.karts()]; for (const a of all) for (const b of all) if (a !== b) assert.ok(hypot(a.x - b.x, a.z - b.z) > 1.6, 'karts stand in each other')
  r.turn('play'); r.go(0); r.kart.pilot = driver({ way: r.stage.way, lane: 0, skill: 1 })
  let t = 0, time = 0; const seen = []
  while (t < 260 && !(time && r.racers.every(x => x.done))) { t += 1 / 30; r.kart.update(1 / 30, {}); const got = r.update(t, w, 1 / 30); time ||= got ?? 0; seen.push(...r.events.splice(0).map(e => e[0])) }
  assert.ok(time > r.least(r.map) && r.racers.every(x => x.done && x.time > r.least(r.map)))
  assert.deepEqual(seen.filter(e => /lap|last|finish/.test(e)), ['lap', 'last', 'finish'])
  assert.ok(r.rivals().every(x => x.far === 1 && x.time > 0))
  const times = r.racers.map(x => x.time); assert.ok(Math.max(...times) - Math.min(...times) < 25, times.join())
  r.leave(w); assert.ok(!rides.guest && !w.ride && !r.racers.length)
})

test('a friend shows up as a kart, and nonsense from one is not believed', () => {
  const a = race(MAPS[2]), b = race(MAPS[2])
  for (const { r, w } of [a, b]) { r.together = true; r.ready(w, 0); assert.equal(r.racers.length, 0); r.turn('play'); r.go(0) }
  for (let t = 0; t < 2; t += 1 / 30) { a.r.kart.update(1 / 30, { gas: 1 }); const say = a.r.says(t); if (say) b.r.heard('ann', JSON.parse(JSON.stringify(say))); b.r.update(t, b.w, 1 / 30) }
  const [, k] = [...b.r.karts()]; assert.ok(k && hypot(k.x - a.r.kart.x, k.z - a.r.kart.z) < 12)
  for (const bad of [null, [], 'kart', Array(13).fill(0), Array(13).fill('1'), Array(13).fill(NaN)]) b.r.heard('eve', bad)
  assert.equal(b.r.guests.size, 1); b.r.gone('ann'); assert.equal(b.r.guests.size, 0)
})

test('a drift: a press hops, steering while it is held locks the way, it charges in steps, and let go it pushes', () => {
  const k = fresh(MAPS[0]); drive(k, 1.6, { gas: 1 })
  let seen = drive(k, 0.1, { gas: 1, brake: 1 }); assert.ok(seen.some(e => e[0] === 'hop') && k.lifts > 0.1 && !k.slide && k.ground)
  drive(k, 0.15, { gas: 1, brake: 1, steer: 1 }); assert.equal(k.slide, 1)
  assert.ok(!drive(k, 0.1, { gas: 1, brake: 1, steer: -1 }).some(e => e[0] === 'hop'), 'held on it hops once'); assert.equal(k.slide, 1, 'the way of a drift is locked')
  // With the thumb right over it holds every long bend of every track, and a mild one with hardly any thumb at all.
  let d, seen2 = 0
  const into = (m, way, b, much) => { const side = Math.sign(way.list[b].bend); d = fresh(m, way); d.sit(b * way.step, 0); d.vx = Math.sin(d.yaw) * 20; d.vz = -Math.cos(d.yaw) * 20; d.wish = side; seen2++; const e = drive(d, 0.85, { gas: 1, brake: 1, steer: side * much }); assert.ok(d.slide === side && !e.some(e => e[0] === 'crash'), `${m.name}: into the rail at ${b}`) }
  for (const m of MAPS) { const way = layOut(m), l = way.list; for (let b = 0; b < l.length; b += 4) if ([0, 6, 12, 18].every(n => { const p = l[(b + n) % l.length]; return !p.gap && p.bend * Math.sign(l[b].bend) > 0.03 })) into(m, way, b, 1) }
  assert.ok(seen2 > 20)
  const nap = MAPS.find(m => m.key === 'nap'); into(nap, layOut(nap), 140, 0.05)
  d.charge = 0.7; seen = drive(d, 0.2, { gas: 1, brake: 1, steer: 0.05 }); assert.ok(seen.some(e => e[0] === 'spark'))
  assert.ok(drive(d, 1 / 60, { gas: 1 }).some(e => e[0] === 'push') && !d.slide)
})

test('a press just after the edge is a trick, and pushes on landing', () => {
  const m = MAPS.find(m => layOut(m).jumps.length), way = layOut(m), at = way.jumps[0].edge * way.step
  const jump = trick => { const k = fresh(m, way); k.sit(at - 14, 0); k.push = 1.3; const seen = drive(k, 3, k => ({ gas: 1, brake: trick && !k.ground && k.up > 0.05 && k.up < 0.2 ? 1 : 0 })); return [k, seen.filter(e => ['trick', 'push'].includes(e[0])).map(e => e[0])] }
  assert.deepEqual(jump(true)[1], ['trick', 'push']); assert.deepEqual(jump(false)[1], []); assert.ok(abs(jump(true)[0].twirl) < 0.1)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { MAPS, build, find, layOut, place } from '../src/world/race.js'
import { COURSES } from '../src/world/courses.js'
import { PLOTS } from '../src/world/plots.js'
import { flora } from '../src/world/flora.js'
import { barriers } from '../src/world/plants.js'
import { land, shore } from '../src/world/terrain.js'
import { village } from '../src/world/village.js'
import { HIGH } from '../src/world/arenas.js'
import { Kart, driver } from '../src/game/kart.js'
import { Race, medal } from '../src/game/race.js'
import { Walker } from '../src/game/walker.js'

// The races that run through the lands themselves, see world/courses.js and world/wild.js.
const { abs, floor, hypot, max, min } = Math
const WILD = MAPS.filter(m => m.wild), DT = 1 / 60
const fresh = (map, way = layOut(map)) => { const k = new Kart(); k.enter(way, map.ice, 12); return k }
const drive = (k, seconds, input) => { const out = []; for (let i = 0; i < seconds * 60; i++) { k.update(DT, typeof input === 'function' ? input(k) : input); out.push(...k.events.splice(0)) } return out }
const race = map => {
  const rides = { guest: null, place(w) { if (w.ride) [w.x, w.foot, w.z] = w.ride.car.spot(0, 0.2, 0.3) } }, r = new Race(rides), w = new Walker({ height: () => 0, slope: () => [0, 0] })
  r.enter(map, w)
  return { r, w, rides }
}
const every = (map, step, does) => { const { list } = layOut(map); for (let i = 0; i < list.length; i += step) does(list[i], i) }

test('four roads into the country: each closes, lies on the land, and breaks off only at its edges', () => {
  assert.equal(WILD.length, 4); assert.deepEqual(WILD.map(m => m.key), COURSES.map(c => c.key))
  for (const m of WILD) {
    const { list, long, step, edges, middle } = layOut(m), n = list.length, { cliffs } = COURSES.find(c => c.key === m.key)
    assert.ok(long > 800 && long < 1600, m.name + ' is ' + long)
    for (const [i, s] of list.entries()) {
      const b = list[(i + 1) % n], edge = cliffs.some(c => hypot(c.x - s.x, c.z - s.z) < 20) || edges.some(e => min(abs(e - i), n - abs(e - i)) < 9)
      assert.ok(hypot(b.x - s.x, b.z - s.z) < step * 1.3, `${m.name} has a break at ${i}`)
      assert.ok(1 / abs(s.bend) > s.half + 4, `${m.name} is too tight at ${i}`)
      const under = edges.some(e => (i - e + n) % n < 46)   // the slope a cart comes down on after a leap may be steep
      if (!edge && !under) assert.ok(abs(b.y - s.y) < step * 0.75, `${m.name} has a step at ${i}`)
      if (!edge) assert.ok(abs(land(s.x, s.z) + HIGH - s.y) < 0.6, `${m.name} lies ${s.y - HIGH - land(s.x, s.z)} over the land at ${i}`)
      assert.ok(shore(s.x, s.z) > 1.5, `${m.name} is wet at ${i}`)
    }
    assert.ok(middle.every(Number.isFinite))
  }
})
test('nothing solid stands in their way: no house, no ruin, no tree, and nobody\'s plot of land', () => {
  const solids = village().solids, trees = new Map()
  const grown = (i, j) => { const key = i + ':' + j; if (!trees.has(key)) trees.set(key, barriers(flora(i, j).v, 0)); return trees.get(key) }
  for (const m of WILD) {
    const { verge } = layOut(m)
    every(m, 2, (s, i) => {
      const y = s.y - HIGH, room = s.half + verge * 0.6, off = (a, b, c, d) => hypot(max(a - s.x, 0, s.x - c), max(b - s.z, 0, s.z - d))
      for (const b of solids) if (b[4] < y + 2 && b[5] > y + 0.4) assert.ok(off(b[0], b[1], b[2], b[3]) > room, `${m.name}: something solid at ${i}, ${b.map(v => Math.round(v))}`)
      for (const { at: [a, b, c, d] } of PLOTS) assert.ok(off(a, b, c, d) > s.half, `${m.name}: a plot at ${i}`)
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
        const v = grown(floor(s.x / 50) + a, floor(s.z / 50) + b)
        for (let k = 0; k < v.length; k += 7) assert.ok(hypot(v[k] - s.x, v[k + 2] - s.z) > s.half + 1, `${m.name}: a trunk at ${i}`)
      }
    })
  }
})
test('gate, boards, heaps and benches stand beside the road and on the ground', () => {
  for (const m of WILD) {
    const k = build(m), way = layOut(m), { list, half, verge } = way, at = {}, { position } = k.take?.() ?? k
    assert.ok(position.length / 3 < 30000, `${m.name}: ${position.length / 3} corners`)
    for (let v = 0; v < position.length; v += 3) {
      const [x, y, z] = position.slice(v, v + 3)
      let i = 0, best = 1e9
      for (let n = 0; n < list.length; n++) { const d = (list[n].x - x) ** 2 + (list[n].z - z) ** 2; if (d < best) { best = d; i = n } }
      const over = y - land(x, z)
      if (Math.sqrt(best) < list[i].half + verge) assert.ok(over < 0.2 || over > 2.6, `${m.name}: something ${over.toFixed(1)} high in the road at ${i}`)
      assert.ok(over < 14, `${m.name}: something floats at ${i}`)
    }
  }
})
for (const m of WILD) test(`${m.name}: a dog that knows the way wins gold, flies off every edge and never falls`, () => {
  const way = layOut(m), k = fresh(m, way), out = [], air = []
  k.sit(-4); k.pilot = driver({ way, lane: 0, skill: 1 })
  let t = 0, up = 0, beside = 0
  while (k.s < m.laps * way.long && t < 300) {
    k.update(DT); t += DT; out.push(...k.events.splice(0))
    if (k.grassy > 0.5) beside += DT
    if (k.ground) { if (up > 0.35) air.push(k.s); up = 0 } else up += DT
    assert.ok(k.y > land(k.x, k.z) + HIGH - 0.9, `under the ground at ${k.s}`)
  }
  assert.equal(medal(m, t), 3, `${t} for ${m.par}`); assert.ok(t > m.par * 0.9)
  assert.equal(k.falls, 0); assert.ok(beside < 1); assert.ok(!out.some(e => e[0] === 'crash'))
  for (const e of way.edges) assert.ok(air.filter(s => { const d = ((s % way.long - e * way.step) % way.long + way.long) % way.long; return d > 5 && d < 90 }).length >= m.laps - 1, `no flight at ${e}`)
})
test('beside the road it goes slower, and at the end of the verge no further', () => {
  for (const m of WILD) {
    const way = layOut(m), on = fresh(m, way), off = fresh(m, way), at = 4 * way.step, wide = way.list[4].half + way.verge
    for (const k of [on, off]) k.sit(at)
    drive(on, 3, { gas: 1 }); let far = 0
    drive(off, 6, k => { far = max(far, abs(k.at.q)); return { gas: 1, side: 1 } })
    assert.ok(far < wide + 0.6, `${m.name}: ${far} from the middle, where ${wide} is the end`)
    const grass = fresh(m, way), p = place(way, at, way.list[4].half + way.verge * 0.7); grass.sit(at, way.list[4].half + way.verge * 0.7)
    assert.ok(grass.grassy > 0.9 && on.grassy < 0.5 && Number.isFinite(p.y))
    drive(grass, 1.2, { gas: 1 }); assert.ok(grass.u < on.u * 0.95, `${m.name}: ${grass.u} beside it, ${on.u} on it`)
  }
})
test('the same place again gives the same run', () => {
  const m = WILD[3], way = layOut(m), a = fresh(m, way), b = fresh(m, way), go = k => ({ gas: 1, side: k.at.q > 0 ? -0.4 : 0.4 })
  a.sit(20); drive(a, 1.5, go); b.put(JSON.parse(JSON.stringify(a.keep()))); drive(a, 6, go); drive(b, 6, go)
  assert.deepEqual([b.x, b.y, b.z, b.s, b.u], [a.x, a.y, a.z, a.s, a.u])
  assert.equal(find(way, a.x, a.z, a.s, {}).y, a.at.y)
})
test('for the eye everybody is let down to the land, and after that is exactly where they were', () => {
  const { r, w } = race(WILD[1]); r.ready(w); w.eye = w.foot + 0.6
  const friend = { foot: 1012.3456789, x: 0, z: 0 }, all = () => [w.foot, w.eye, friend.foot, ...r.racers.map(f => f.foot), ...[...r.karts()].map(k => k.y)], were = all()
  assert.ok(were.every(v => v > 900))
  assert.equal(r.lowly(w, [friend], () => { assert.deepEqual(all(), were.map(v => v - HIGH)); return 7 }), 7)
  assert.deepEqual(all(), were)
  assert.throws(() => r.lowly(w, [friend], () => { throw Error('x') })); assert.deepEqual(all(), were)
  r.leave?.(w)
})

import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { FAST, SPARE, STAMP, Mail, Mailplane, falls, medal, pilot } from '../src/game/mail.js'
import { TICK } from '../src/game/steps.js'
import { raced } from '../server/races.js'
import { DISC, MOST, ROOM, RUNS, build, lowest, rest, room, route, side, worth } from '../src/world/mailruns.js'
import { HIGH } from '../src/world/arenas.js'
import { PLOTS } from '../src/world/plots.js'
import { land } from '../src/world/terrain.js'

// Air Mail: the rounds as they lie over the land, a plane by itself, and a round between a page and its referee.
const { abs, hypot, max, round } = Math
const alone = map => {
  const game = raced({}, Mail), w = { yaw: 0, go: [0, 0], drift: [0, 0] }
  game.enter(map, w); game.ready(w, 0); game.go(0)
  return { game, w, kart: game.kart, run(seconds, wish = {}) { let over; for (let i = 0; i < seconds * 60 && over == null; i++) { this.t = (this.t ?? 0) + 1 / 60; game.wish = typeof wish === 'function' ? wish() : wish; over = game.update(this.t, w, 1 / 60) } return over } }
}

test('three rounds: each comes back to its strip, and everybody who waits can be reached and has room', () => {
  assert.equal(RUNS.length, 3); assert.equal(new Set(RUNS.map(m => m.key)).size, 3)
  for (const m of RUNS) {
    const way = route(m), { list, long, step } = way
    assert.ok(long > 700 && long < 1300, `${m.name} is ${long}`); assert.ok(way.spots.length >= 6 && way.spots.length <= MOST)
    list.forEach((s, i) => { const b = list[(i + 1) % list.length]; assert.ok(hypot(b.x - s.x, b.z - s.z) < step * 1.5, `${m.name} breaks off at ${i}`); assert.ok(1 / abs(s.bend) > m.half, `${m.name} is too tight at ${i}`) })
    for (const p of way.spots) {
      assert.ok(abs(p.q) < m.half - 1, `${m.name}: ${p.who} is ${p.q} m aside`); assert.ok(p.s > 60 && p.s < long - 20, `${m.name}: ${p.who} at ${p.s}`)
      assert.ok(room(way, p.s) > 4, `${m.name}: no room over ${p.who}`); assert.ok(HIGH + lowest(way, p.s, p.q) > p.y, `${m.name}: the plane goes through ${p.who}`)
      assert.ok(abs(rest(way, p.x, p.z) - p.y) < 0.3, `${m.name}: a parcel for ${p.who} stops at ${rest(way, p.x, p.z)}, he waits at ${p.y}`)
      for (const o of way.spots) assert.ok(o === p || hypot(o.x - p.x, o.z - p.z) > 2 * DISC, `${m.name}: ${p.who} and ${o.who}`)
      if (p.kind !== 'roof') for (const { at: [a, b, c, d] } of PLOTS) assert.ok(hypot(max(a - p.x, 0, p.x - c), max(b - p.z, 0, p.z - d)) > 2, `${m.name}: ${p.who} on somebody's land`)
    }
    for (const st of way.stamps) assert.ok(st.h > 1 && st.h < room(way, st.s), `${m.name}: a stamp at ${st.h}`)
    assert.ok(way.stamps.length < 31 && way.spots.length < 31, 'each is one bit')
  }
})
test('a plane goes round by itself, never under the ground or off its way, whatever one asks of it', () => {
  for (const m of RUNS) for (const wish of [{}, { gas: 1, steer: 1 }, { gas: -1, steer: -1 }, { gas: 1, steer: -1 }, { gas: -1, steer: 1 }]) {
    const a = alone(m), { kart } = a; let t = 0, over = null
    while (over == null && t < 120) { over = a.run(0.5, wish) ?? null; t += 0.5; assert.ok(abs(kart.q) < side(kart.way, kart.s) + 3, `${m.name}: ${kart.q} m aside at ${kart.s}`); assert.ok(kart.y - HIGH > land(kart.x, kart.z) - 0.35, `${m.name}: under the ground at ${kart.s}`); assert.ok(kart.h <= ROOM + 0.01) }
    assert.ok(over != null, m.name + ' is never over'); assert.ok(t > kart.way.long / FAST * 0.85 && t < 100, `${m.name} takes ${t} s`)
  }
})
test('a parcel falls as it should: points for how near, one for each who waits, and no more than there are', () => {
  const a = alone(RUNS[0]), { kart } = a, spot = kart.way.spots[0]
  const [x, y] = falls([0, 30, 0, 10, 0, 0], [0, 0], 1); assert.ok(abs(x - 10) < 1e-9 && y < 30 && y > 20)
  assert.equal(worth(0), 100); assert.equal(worth(DISC * 2.5), 0); for (let d = 0.5; d < DISC * 2.5; d += 0.5) assert.ok(worth(d) <= worth(d - 0.5), 'nearer is never less')
  kart.lands(spot.x, spot.y, spot.z); const { got } = kart; assert.equal(got, worth(0)); assert.equal(kart.hits, 1)
  kart.lands(spot.x, spot.y, spot.z); assert.equal(kart.got, got, 'the second one for the same is for nobody')
  const b = alone(RUNS[0]); let on = 0; b.run(100, () => ({ brake: ++on % 20 < 10 ? 1 : 0 }))
  assert.equal(b.kart.load, 0); assert.ok(b.kart.laid.length <= b.kart.way.spots.length + SPARE); assert.ok(b.kart.air.length === 0)
  // The key held down lets go of one, not of all.
  const c = alone(RUNS[0]); c.run(20, { brake: 1 }); assert.ok(c.kart.load >= c.kart.way.spots.length + SPARE - 1)
})
test('a plane can be written down in the middle of its round and goes on the same', () => {
  const m = RUNS[2], { kart } = alone(m), fly = k => pilot({ way: k.way, skill: 1 }), one = fly(kart); let air = 0
  for (let i = 0; i < 20 * 60; i++) kart.update(1 / 60, one(kart))
  const s = JSON.parse(JSON.stringify(kart.keep())), fresh = new Mailplane(); fresh.way = kart.way; fresh.held = false; fresh.put(s)
  const two = fly(fresh); two.slides = one.slides
  for (let i = 0; i < 20 * 60; i++) { kart.update(1 / 60, one(kart)); fresh.update(1 / 60, two(fresh)); air += fresh.air.length }
  for (const key of ['s', 'q', 'h', 'got', 'hits', 'served', 'took', 'load']) assert.ok(abs(fresh[key] - kart[key]) < 1e-9, `${key}: ${fresh[key]} and ${kart[key]}`)
  assert.ok(air > 0 && fresh.got > 0)
})
test('the rounds can be won: a good pilot gets a medal, one who does not care gets nothing', () => {
  for (const m of RUNS) {
    const a = alone(m), go = pilot({ way: a.kart.way, skill: 1 }), points = a.run(120, () => go(a.kart, TICK)), b = alone(m)
    assert.ok(medal(m, points) >= 1, `${m.name}: ${points}`); assert.equal(medal(m, b.run(120)), 0)
    assert.ok(points <= a.kart.way.spots.length * worth(0) + a.kart.way.stamps.length * STAMP); assert.ok(m.marks[2] < a.kart.way.spots.length * worth(0) + a.kart.way.stamps.length * STAMP)
  }
})
test('nobody flies into the picture: whoever is right behind makes way upwards, for the eye alone', () => {
  const { game, w, kart } = alone(RUNS[0]), { kart: k } = (game.crew(5), game.racers[0]), r = game.racers[0], heights = []
  const at = (back, aside, up = 0) => { const fx = Math.sin(w.yaw), fz = -Math.cos(w.yaw); k.x = kart.x - fx * back - fz * aside; k.z = kart.z - fz * back + fx * aside; k.y = kart.y + up; r.foot = k.y; game.lowly(w, [], () => heights.push(round((k.y - kart.y) * 10) / 10, round((r.foot - k.y) * 10) / 10)); assert.ok(k.y === kart.y + up && r.foot === k.y); return heights.splice(0)[0] }
  w.yaw = 0.7; w.foot = w.eye = kart.y; k.vx = k.vz = 0; assert.equal(at(4, 0), 0, 'who stands stays there'); k.vx = FAST
  assert.equal(at(-6, 0), 0, 'in front he stays'); assert.equal(at(0, 5), 0, 'beside as well'); assert.equal(at(6, 8), 0); assert.equal(at(20, 0), 0)
  assert.equal(at(4, 0), 6); assert.equal(at(8, 1, 2), 6); assert.equal(at(5, 0, -9), -9, 'far below he hides nothing')
  let was = at(0, 0); for (let b = 0.1; b < 16; b += 0.1) { const y = at(b, 0); assert.ok(abs(y - was) < 0.5, `he jumps at ${b}`); was = y }
})

test('what one sees of a round is light, and everybody has a sign', () => {
  for (const m of RUNS) { const signs = build(m).signs.map(s => Object.values(s).filter(v => typeof v === 'string').join()).join(); for (const p of route(m).spots) assert.ok(signs.includes(p.who), p.who) }
})

// ---- Between a page and its referee ---------------------------------------------------
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const shop = valley.town.uses.find(u => u.does === 'mail')
const dice = seed => () => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296 }
const line = (ms, shake, lost = 0, chance = dice(ms + shake)) => () => (ms + (chance() * 2 - 1) * shake) / 2000 + (chance() < lost ? 0.2 + ms / 1000 : 0)
const setup = (late, ...names) => {
  const net = new Lines({ late })
  let was = 0; clock = 1.8e12; net.turn = t => { clock = t * 1000; const ms = round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }
  const pages = names.map(n => net.page(n)); net.run(1)
  net.put(...pages.map((p, i) => [p, shop.at[0] + i * 0.6, shop.at[2] + 1.1, shop.at[1]]))
  return [net, ...pages]
}
const flies = (page, skill = 1, lane = 0) => { const go = pilot({ way: page.mail.stage.way, lane, skill }); return () => { page.pads = page.mail.kart.held ? {} : go(page.mail.kart, TICK) } }
const until = (net, seconds, over, play) => { for (let n = 0; n < seconds && !over(); n++) net.run(1, play) }
const same = (net, page) => {
  const { game } = net.at(page), { kart } = game.plays
  assert.equal(game.phase, 'done', page.name); assert.equal(page.arcade.phase, 'done', page.name); assert.equal(page.arcade.result.time, game.time, page.name)
  for (const key of ['got', 'hits', 'served', 'took', 'load']) assert.equal(page.mail.kart[key], kart[key], page.name + ' ' + key)
}
for (const [name, late, runs] of [['80 ms', line(80, 10), [0, 1]], ['150 ms, uneven, one packet in twenty lost', line(150, 30, 0.05), [2]]]) test(`a round of post goes the same way on both sides, ${name} away`, () => {
  for (const n of runs) {
    const m = RUNS[n], [net, a] = setup(late, 'Rex')
    a.arcade.play('mail', m); net.run(1); const go = flies(a), p = net.at(a)
    assert.ok(p.game, m.name + net.judge.notes)
    until(net, 120, () => a.arcade.phase === 'done', go); net.run(1, go)
    assert.equal(p.fixed, 0, JSON.stringify([p.refused, p.off, net.judge.notes.slice(-5)])); same(net, a)
    const { plays } = p.game; assert.ok(p.game.time >= m.marks[0], `${m.name}: ${p.game.time} points`)
    assert.equal(a.arcade.result.place, 1 + plays.rivals().filter(r => r.time > plays.over).length)
    a.arcade.leave(); net.run(1); assert.equal(p.fixed, 0); assert.ok(!p.game && !p.w.ride); assert.ok(hypot(a.walker.x - shop.at[0], a.walker.z - shop.at[2]) < 2.5, 'back at the post office')
  }
})
test('several carry post: one start, each his own parcels, and the most points win', () => {
  const [net, a, b, c] = setup(line(100, 20), 'Rex', 'Bobby', 'Zed'), m = RUNS[0], all = [a, b, c]
  for (const p of all) { p.arcade.play('mail', m, true); net.run(0.3) }
  net.run(1); b.arcade.start(); net.run(1)
  assert.equal(new Set(all.map(p => p.arcade.until)).size, 1); for (const p of all) assert.equal(p.mail.guests.size, 2)
  const go = new Map(all.map((p, i) => [p, flies(p, [0.97, 1, 0.4][i], i)])), play = p => go.get(p)?.(); let seen = 0
  until(net, 120, () => all.every(p => p.arcade.phase === 'done'), p => { play(p); if (p === a) for (const g of a.mail.guests.values()) seen = max(seen, g.air.length) }); net.run(2, play)
  assert.ok(seen > 0, 'one sees the parcels of the others fall')
  const order = [...all].sort((p, q) => net.at(q).game.time - net.at(p).game.time)
  order.forEach(p => { same(net, p); assert.equal(p.arcade.result.place, 1 + all.filter(q => net.at(q).game.time > net.at(p).game.time).length, p.name) })
  assert.ok(all.every(p => net.at(p).fixed < 16), 'corrections ' + all.map(p => net.at(p).fixed))
  assert.deepEqual(a.arcade.ranks().map(r => r.time), [...a.arcade.ranks().map(r => r.time)].sort((x, y) => y - x))
})
test('a page that cheats with the post gets nothing for it', () => {
  const [net, a, b] = setup(line(60, 0), 'Rex', 'Bobby'), m = RUNS[1]
  a.net.send('game', ['top', 'mail', [[m.key, 999, 0]]]); net.run(1); assert.equal(Object.keys(b.arcade.tops).length, 0)
  a.arcade.play('mail', m); net.run(1); const p = net.at(a), g = p.game.plays, go = flies(a), { kart } = a.mail
  until(net, 10, () => p.game.phase === 'play', go); net.run(5, go); const { got } = g.kart
  Object.assign(kart, { got: 900, hits: 9 }); net.run(2, go); assert.ok(g.kart.got <= got + 200)
  net.clean(a); const { s } = g.kart; kart.s += 300; net.run(1, go); assert.ok(p.fixed > 0); assert.ok(g.kart.s < s + 25); assert.ok(kart.got < 300, 'the page has the true points again')
  net.clean(a); kart.pace = 3; net.run(2, go); assert.ok(g.kart.s - s < 4 * (FAST + 2)); kart.pace = 1
  a.mail.over = 999; net.run(1, go); assert.equal(p.game.phase, 'play')
})

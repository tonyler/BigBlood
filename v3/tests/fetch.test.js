import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { footballer } from './footballer.js'
import { MAPS } from '../src/game/stages.js'
import { PITCHES } from '../src/world/pitches.js'
import { layOut } from '../src/world/fields.js'
import { CHEER, EXTRA, LONG, Match, TEAMS } from '../src/game/match.js'
import { Blocks } from '../src/world/blocks.js'
import { ROOF, TICK, fresh, hems, rolls, scored } from '../src/game/tennis.js'

// The Fetch Cup: football with one tennis ball. First the ball and the match by themselves, then with a referee and
// whole pages, where the one thing that counts is that everybody sees the same ball.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const { abs, floor, hypot } = Math
const dice = (seed = 11) => () => (seed = seed * 16807 % 2147483647) / 2147483647
const line = (lag, shake = 0, any = dice()) => ({ late: () => (lag + (any() * 2 - 1) * shake) / 2000 })
const setup = how => { const net = new Lines(how); let was = 0; clock = 1.8e12; net.turn = t => { clock = t * 1000; const ms = Math.round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }; return net }
const pitch = key => PITCHES.find(m => m.key === key)
const grounds = map => { const walls = new Float32Array(0); walls.blocks = new Blocks([]); for (const b of layOut(map).kit.solids) walls.blocks.add(b); return walls }
// So many dogs at the door of the club, in, and until the ball is there.
const begins = (net, key, n, together = n > 1) => {
  const shop = valley.town.uses.find(u => u.does === 'fetch'), all = Array.from({ length: n }, (_, i) => net.page('P' + i))
  net.run(1); net.put(...all.map((p, i) => [p, shop.at[0] + i * 0.6, shop.at[2] + 0.8, shop.at[1]]))
  for (const p of all) p.arcade.play('fetch', pitch(key), together)
  net.run(1); if (together) all[0].arcade.start()
  for (let s = 0; s < 12 && !all.every(p => net.at(p).game?.phase === 'play' && p.arcade.phase === 'play'); s++) net.run(1)
  for (const p of all) assert.deepEqual([net.at(p).game?.phase, p.arcade.phase, p.fetch.match.phase], ['play', 'play', 'play'], `${p.name}: it has begun on both sides`)
  net.clean(...all)
  return all
}
const his = (net, p) => net.at(p).game.plays, match = (net, p) => his(net, p).round.match
// A goal may just be on its way.
const same = (net, all) => { for (let i = 0; i < 20 && all.some(p => { const a = p.fetch.match, b = match(net, p); return a.phase !== b.phase || String(a.score) !== String(b.score) }); i++) net.run(0.05); for (const p of all) { const a = p.fetch.match, b = match(net, p); assert.deepEqual([a.score, a.phase, a.fighters.map(o => [o.id, o.team, o.n, o.goals]).sort()], [b.score, b.phase, b.fighters.map(o => [o.id, o.team, o.n, o.goals]).sort()], p.name); assert.ok(abs(a.left - b.left) < 0.5, `the same clock: ${a.left} and ${b.left}`) } }

test('a pitch has a place of its own, room to start for everybody, and medals that get harder', () => {
  for (const map of PITCHES) {
    for (const other of MAPS) if (other !== map && other.at) assert.ok(hypot(other.at[0] - map.at[0], other.at[2] - map.at[2]) > 60, `${map.key} and ${other.key}`)
    assert.ok(map.goals.length === 3 && map.goals.every((g, i) => g > (map.goals[i - 1] ?? 0)), map.key); assert.ok(layOut(map).starts.length >= 8, map.key)
  }
})

test('the ball stays on the pitch however hard it is hit, comes to rest in the open, and only a goal is a goal', () => {
  const any = dice(5)
  for (const map of PITCHES) {
    const p = map.pitch
    for (let round = 0; round < 40; round++) {
      const b = Object.assign(fresh(1 + any() * 6), { x: (any() - 0.5) * p.long, z: (any() - 0.5) * p.wide, vx: (any() - 0.5) * 70, vy: any() * 25, vz: (any() - 0.5) * 70 })
      for (let i = 0; i < 1500; i++) {
        rolls(b, p, [])
        assert.ok(abs(b.x) < p.long + p.goal[2] && abs(b.z) < p.wide && b.y > p.r * 0.9 && b.y < ROOF, `${map.key} ${round}: ${b.x} ${b.y} ${b.z}`)
        if (scored(b, p) >= 0) { assert.ok(abs(b.z) < p.goal[0] && b.y < p.goal[1]); assert.equal(scored(b, p), b.x > 0 ? 0 : 1); break }
      }
      if (scored(b, p) < 0) assert.equal(hems({ ...b }, p, p.r), 0, `${map.key}: it does not stick in anything`)
    }
  }
})

test('the same ticks make the same ball, and nobody is asked for the time or for luck', () => {
  const { random } = Math, map = pitch('rink'), runs = []
  Math.random = () => assert.fail('luck')
  try { for (let k = 0; k < 2; k++) { const b = Object.assign(fresh(), { vx: 9, vz: 4 }), a = { x: 2, y: 0, z: 1, vx: -1, vy: 0, vz: 0, yaw: 1, pitch: 0.2, swing: 1, power: 0.7, age: 0, kart: false, o: { used: 0 } }; for (let i = 0; i < 900; i++) { rolls(b, map.pitch, [a]); a.x += a.vx * TICK } runs.push(b) } } finally { Math.random = random }
  assert.deepEqual(runs[0], runs[1])
})

test('dogs of the village play a whole match by themselves on every pitch: goals, a clock, an end', () => {
  for (const map of PITCHES) {
    // They play by chance, so a match may well end without a goal. Three in a row do not.
    let goals = 0
    for (let n = 0; n < 3 && !goals; n++) {
      const m = new Match(map, grounds(map)), news = []
      m.lineup([]); m.go()
      for (let i = 0; i < 20 * (LONG + EXTRA + 60) && !m.over; i++) { m.step(0.05); news.push(...m.news.splice(0)) }
      goals = m.score[0] + m.score[1]; assert.ok(m.over, map.key)
      assert.equal(news.filter(n => n[0] === 'goal').length, goals); assert.ok(m.fighters.reduce((n, o) => n + o.goals, 0) <= goals)
      assert.equal(m.fighters.length, map.team * 2); assert.deepEqual(news.at(-1), ['over'])
    }
    assert.ok(goals > 0, map.key)
  }
})

test('after the kick-off the dogs of the village play out to a wing, so that nobody is behind before having moved', () => {
  for (const map of PITCHES) {
    // By chance one in some hundred matches has a goal at once; two in twelve are no chance.
    let early = 0
    for (let n = 0; n < 12; n++) {
      const m = new Match(map, grounds(map)); m.lineup([{ id: 'me', name: 'Me', mine: true, row: () => ({ x: -map.pitch.long * 0.24, y: 0, z: map.pitch.wide * 0.1, yaw: Math.PI / 2 }) }]); m.go()
      for (let i = 0; i < 20 * 3.5; i++) m.step(0.05)
      if (m.score[0] + m.score[1]) early++
    }
    assert.ok(early < 2, `${map.key}: ${early} of 12 with a goal within seconds`)
  }
})
test('a goal counts for the right team, an own goal too; a draw is played on until somebody scores, or the time is up again', () => {
  const map = pitch('park'), { long, r } = map.pitch, m = new Match(map, grounds(map))
  const shoots = (side, by) => { m.last = { o: m.fighters.find(o => o.team === by), t: m.t }; m.before = null; Object.assign(m.ball, { x: side * (long + r + 0.2), y: r, z: 0, vx: 0, vy: 0, vz: 0 }); m.step(TICK * 1.5); return m.news.splice(0).find(n => n[0] === 'goal') }
  m.lineup([{ id: 'a', name: 'A', body: null, row: () => null }]); m.go()
  assert.deepEqual(shoots(1, 0).slice(0, 2), ['goal', 0]); assert.deepEqual(m.score, [1, 0]); assert.equal(m.phase, 'cheer')
  for (let t = 0; t < CHEER + 0.2; t += 0.05) m.step(0.05)
  assert.equal(m.phase, 'play'); assert.ok(hypot(m.ball.x, m.ball.z) < 2, 'it comes back to the middle')
  const own = shoots(-1, 0); assert.ok(own[1] === 1 && own[3], 'an own goal'); assert.deepEqual(m.score, [1, 1])
  for (let t = 0; t < CHEER + 0.2; t += 0.05) m.step(0.05)
  m.left = 0.01; m.step(0.05); assert.ok(m.golden && !m.over && m.left > EXTRA - 1); shoots(1, 0); assert.ok(m.over && m.glad === 0, 'the golden goal ends it')
  const q = new Match(map, grounds(map)); q.lineup([]); q.go(); q.golden = true; q.left = 0.01; q.step(0.05); assert.ok(q.over && q.glad === -1, 'a draw')
})

test('somebody who goes home leaves a dog of the village in the same place, with the goals made so far', () => {
  for (const key of ['park', 'toybox']) {
    const map = pitch(key), m = new Match(map, grounds(map)); m.lineup([{ id: 'a', name: 'A', row: () => null }, { id: 'b', name: 'B', row: () => null }]); m.go()
    const a = m.fighters.find(o => o.id === 'a'); assert.notEqual(a.team, m.fighters.find(o => o.id === 'b').team); a.goals = 2; Object.assign(a.now, { x: 3, z: 4 })
    m.without('a'); const o = m.fighters.find(o => o.team === a.team && o.n === a.n); assert.ok(o.bot && o.goals === 2 && m.fighters.length === map.team * 2)
    m.step(0.05); assert.ok(hypot(o.now.x - 3, o.now.z - 4) < 1, `${key}: ${o.now.x} ${o.now.z}`)
  }
})

for (const [key, lag, shake, n] of [['park', 80, 16, 2], ['rink', 150, 40, 3], ['toybox', 80, 16, 2], ['moon', 150, 40, 3]]) test(`${key}: at ${lag} ms everybody has the same ball, and nobody is put right`, () => {
  const net = setup(line(lag, shake)), all = begins(net, key, n), go = new Map(all.map(p => [p, footballer(p)])), mine = new Map(all.map(p => [p, new Map()])), off = []
  let swung = 0
  net.run(20, p => {
    go.get(p)(); const { match: m } = p.fetch; mine.get(p).set(p.company.caller.next - 1, [m.ball.x, m.ball.y, m.ball.z, m.phase])
    // What the page had at a tick, and what the referee had when he had got that far.
    const part = his(net, p), a = mine.get(p).get(part.n); if (a && part.n !== a.seen && a[3] === 'play' && match(net, p).phase === 'play') { const b = match(net, p).ball; a.seen = part.n; off.push(hypot(a[0] - b.x, a[1] - b.y, a[2] - b.z)) }
    swung = Math.max(swung, match(net, p).kicks)
  })
  off.sort((a, b) => a - b)
  const at = q => off[floor(off.length * q)]
  assert.ok(off.length > 250 * n, `${off.length} ticks compared`); assert.ok(at(0.5) < 0.02 && at(0.9) < 0.6, `off by ${at(0.5)} at half of them, ${at(0.9)} at nine of ten`)
  if (!pitch(key).buggies) assert.ok(swung > 0, 'somebody kicked')
  for (const p of all) assert.ok(net.at(p).fixed <= 2, `${p.name} was put right ${net.at(p).fixed} times`)
  net.run(1, p => { p.fire = false; p.ahead = 0; p.pads = {} }); same(net, all)
  for (const p of all) p.arcade.leave()
  net.run(1); assert.equal(net.judge.games.fights.size, 0, 'nothing is left of it'); for (const p of all) assert.ok(!net.at(p).game && !p.walker.ride, 'on its own paws in the village')
})

for (const key of ['beach', 'garage']) test(`${key}: one leaves, the others play on to the end, and the result is that of the referee`, () => {
  const net = setup(line(90, 20)), all = begins(net, key, 3), [a, b, c] = all, go = new Map(all.map(p => [p, footballer(p)])), play = p => p.arcade.game && go.get(p)()
  assert.deepEqual([...new Set(all.map(p => p.fetch.team))].sort(), [0, 1], 'not all in one team')
  net.run(4, play); c.arcade.leave(); net.run(2, play); same(net, [a, b]); assert.ok(!match(net, a).fighters.some(o => o.id === c.net.id)); assert.equal(match(net, a).fighters.length, pitch(key).team * 2)
  const m = match(net, a); m.score[0] = m.score[1] + 2; m.left = 1; his(net, a).round.fresh(); net.run(2.5, play)
  for (let i = 0; i < 20 && [a, b].some(p => p.arcade.phase !== 'done'); i++) net.run(0.5, play) // The clock stands still while a goal is cheered.
  for (const p of [a, b]) { assert.equal(p.arcade.phase, 'done'); assert.ok(p.fetch.match.over); assert.equal(p.arcade.result.time, his(net, p).time, 'the result'); assert.deepEqual(p.fetch.score, [m.score[p.fetch.team], m.score[1 - p.fetch.team]]) }
  for (const p of [a, b]) p.arcade.leave()
  net.run(2); assert.equal(net.judge.games.fights.size, 0)
})

for (const key of ['park', 'toybox']) test(`${key}: alone against the dogs of the village, also when the line goes down in the middle`, () => {
  const net = setup(line(80, 10)), [a] = begins(net, key, 1), go = footballer(a), m = a.fetch.match
  assert.equal(m.fighters.filter(o => o.bot).length, pitch(key).team * 2 - 1); assert.equal(a.fetch.racers.length, m.fighters.length - 1)
  net.run(6, go); same(net, [a]); const score = [...m.score]
  net.shut = true; net.lines.get(a.net.id).breaks(); net.run(6, go)
  assert.ok(!a.fetch.heeds && a.fetch.match.fighters.length === pitch(key).team * 2, 'it goes on here'); assert.ok(a.fetch.match.score.every((s, i) => s >= score[i])); // The clock stands still while a goal is cheered.
  const cheered = CHEER * (a.fetch.match.score[0] + a.fetch.match.score[1]); assert.ok(a.fetch.match.left < LONG - 11 + cheered, `${a.fetch.match.left} s left after 12 s with ${cheered} s of cheering`)
  a.fetch.match.score[a.fetch.team] += 30; a.fetch.match.left = 0.5; net.run(CHEER + 1.5, p => p.arcade.game && go(p)); assert.equal(a.arcade.phase, 'done'); assert.ok(a.arcade.result.time > 20)
  a.arcade.leave(); net.run(1); assert.ok(!a.fetch.match && !a.walker.ride && a.fetch.events.length < 41)
})

test('what the picture needs: a ball that turns as it rolls, rings in the colours of the teams, and everybody where they are', () => {
  const net = setup(line(60)), [a, b] = begins(net, 'park', 2)
  for (const map of PITCHES) { const stage = a.fetch.get(map); assert.ok(stage.map === map && a.fetch.get(map) === stage && MAPS.includes(map), 'drawn ahead while one still picks') }
  const go = [footballer(a), footballer(b)], turn = a.fetch.ball.turn.clone()
  net.run(4, p => go[p === a ? 0 : 1]()); const f = a.fetch, { at } = f.map
  assert.ok(f.ball.turn.angleTo(turn) > 0.01); assert.ok(hypot(f.ball.x - at[0], f.ball.z - at[2]) < 20 && f.ball.y >= at[1] + 0.3)
  assert.ok(f.match.fighters.every(o => TEAMS[o.team].coat === o.coat)); assert.equal(f.racers.length, 4)
  const friend = a.company.friends.find(x => x.id === b.net.id) ?? a.company.friends[0]; assert.ok(friend, 'and the other player is seen')
  for (const p of [a, b]) p.arcade.leave()
  net.run(1)
})

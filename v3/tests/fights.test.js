import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { fighter } from './fighter.js'
import { FULL, PACE, RELOAD } from '../src/game/paintball.js'

// Paintball and dodgeball with a referee: every ball, hit and point is worked out there, and a page is only told.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const dice = (seed = 11) => () => (seed = seed * 16807 % 2147483647) / 2147483647
const line = (lag, shake = 0, any = dice()) => ({ late: () => (lag + (any() * 2 - 1) * shake) / 2000 })
const setup = how => { const net = new Lines(how); let was = 0; clock = 1.8e12; net.turn = t => { clock = t * 1000; const ms = Math.round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }; return net }
// So many dogs at the door of that game, in, and until it has begun.
const begins = (net, kind, n, of = 0) => {
  const shop = valley.town.uses.find(u => u.does === kind), all = Array.from({ length: n }, (_, i) => net.page('P' + i))
  net.run(1); net.put(...all.map((p, i) => [p, shop.at[0] + i * 0.6, shop.at[2] + 0.8, shop.at[1]]))
  for (const p of all) p.arcade.play(kind, p[kind].maps[of], n > 1)
  net.run(1); if (n > 1) all[0].arcade.start()
  for (let s = 0; s < 12 && !all.every(p => net.at(p).game?.phase === 'play'); s++) net.run(1)
  net.run(1)
  for (const p of all) { assert.equal(net.at(p).game?.phase, 'play', 'it has begun at the referee'); assert.equal(p.arcade.phase, 'play', 'and on the page') }
  net.clean(...all)
  return all
}
const his = (net, p) => net.at(p).game.plays.o, round = (net, p) => net.at(p).game.plays.round
const agree = (net, all) => { for (const p of all) { const { me } = p.arcade.game, o = his(net, p); assert.deepEqual([me.outs, me.falls], [o.outs, o.falls], `${p.name}: the same points on both sides`) } }

for (const kind of ['paint', 'dodge']) for (const [lag, shake] of [[80, 16], [150, 30]]) test(`${kind}: two honest players at ${lag} ms are left alone, and the points are the same`, () => {
  const net = setup(line(lag, shake)), all = begins(net, kind, 2), go = new Map(all.map(p => [p, fighter(p)]))
  // They walk about by chance: a match in which they do not meet for a while is no fault.
  const struck = () => all.some(p => his(net, p).falls + his(net, p).outs + his(net, p).hurt > 0)
  net.run(40, p => go.get(p)()); for (let more = 0; more < 40 && !struck(); more++) net.run(10, p => go.get(p)()); net.run(2)
  agree(net, all)
  for (const p of all) { const { fixed, refused } = net.at(p); assert.ok(fixed <= 2, `${p.name} put right ${fixed} times ${JSON.stringify(refused)}`) }
  assert.ok(struck(), 'somebody was hit')
  for (const p of all) p.arcade.leave()
  net.run(1); assert.equal(net.judge.games.fights.size, 0, 'nothing is left of it')
})

for (const [lag, shake] of [[80, 16], [150, 30]]) test(`paint: at ${lag} ms the referee sees whom one shoots at where the shooter saw it`, () => {
  const off = []
  for (let match = 0; match < 12 && off.length < 25; match++) {
    const net = setup(line(lag, shake)), all = begins(net, 'paint', 2), go = new Map(all.map(p => [p, fighter(p)])), r = round(net, all[0]), saw = new Map(), { shoots } = r
    for (const p of all) {
      const g = p.arcade.game, foe = g.fighters.find(f => !f.mine), { shoots: own } = g
      g.shoots = function (o) { const did = own.call(this, o), at = foe.body; if (did && !this.replays && !foe.down && at) saw.set(p.net.id + o.shot, [at.x, at.z]); return did }
    }
    r.shoots = function (o) {
      const did = shoots.call(this, o), foe = this.fighters.find(f => f !== o), at = saw.get(o.id + o.shot)
      if (!foe) return did      // that shot was the last of the match
      const [a, b] = [foe.past.at(-6), foe.past.at(-1)]
      if (did && at && a && foe.body && !foe.down && !foe.body.tumble && Math.hypot(a.x - b.x, a.z - b.z) > 0.6) { const f = this.seen(foe, o); off.push(Math.hypot(f.x - at[0], f.z - at[1])) }
      return did
    }
    // The first seconds measure the line.
    net.run(3); saw.clear(); net.run(25, p => go.get(p)())
    for (const p of all) p.arcade.leave()
    net.run(1)
  }
  off.sort((a, b) => a - b)
  assert.ok(off.length >= 25, `${off.length} shots at somebody who runs`)
  assert.ok(off[off.length >> 1] < 0.08, `half of the shots are more than ${off[off.length >> 1].toFixed(2)} m off, a dog is 0.23 wide to each side`)
})

test('paint: balls, speed and points that a page gives itself do not count', () => {
  const net = setup(line(80)), [a, b] = begins(net, 'paint', 2), o = his(net, a), { me } = a.arcade.game
  let shot = 0; const { shoots } = round(net, a)
  round(net, a).shoots = function (who) { const did = shoots.call(this, who); if (did && who === o) shot++; return did }
  // Every tick it fills its own gun, forgets the pause between two shots and gives itself points.
  net.run(6, p => { if (p !== a) return; p.fire = true; me.ammo = 30; me.next = 0; me.load = 0; me.rapid = me.three = 1e9; me.outs = 50; me.hurt = 0 })
  a.fire = false; net.run(3)
  // All an honest gun can do in that time: empty, loaded once, and on. Without a pause it would be twice as many.
  const most = FULL + Math.ceil((6.5 - FULL * PACE - RELOAD) / PACE)
  assert.ok(shot > 10 && shot <= most, `${shot} shots, an honest gun has ${most}`); assert.equal(o.outs, his(net, b).falls, 'points are only what somebody lost')
  assert.ok(o.outs < 50); assert.equal(me.outs, o.outs, 'and its own screen is put right')
})

test('dodge: a page that took a rolling ball it could not reach is put right once, and has the ball where it is', () => {
  const net = setup(line(150)), [a] = begins(net, 'dodge', 2), g = a.arcade.game, r = round(net, a), w = a.walker, d = net.at(a), was = d.fixed
  for (const o of r.fighters) o.safe = 1e12
  const [mine, his_] = [g.balls[0], r.balls[0]]
  net.run(1)
  // There it rolls by, a little too far away; on the page it is in the paws.
  Object.assign(his_, { x: w.x + 1.35, y: w.foot + 0.13, z: w.z, vx: 0, vy: 0, vz: 0.3, by: null, hot: false, still: false, idle: 0, past: [] }); g.takesBall(g.me, mine)
  net.run(3, () => { if (!his_.by) Object.assign(his_, { still: false, vx: 0, vz: 0.3 * Math.sign(d.w.z - his_.z || 1) }) })
  assert.equal(d.fixed - was, 1, 'put right once'); assert.equal(g.me.ball, null)
  assert.ok(Math.hypot(mine.x - his_.x, mine.z - his_.z) < 0.5, `the ball lies ${Math.hypot(mine.x - his_.x, mine.z - his_.z).toFixed(2)} m from where it is`)
})

test('dodge: a ball that is far away cannot be called into the paws', () => {
  const net = setup(line(80)), [a] = begins(net, 'dodge', 2), o = his(net, a), r = round(net, a), g = a.arcade.game
  const far = r.balls.filter(b => !b.by && Math.hypot(b.x - a.walker.x, b.z - a.walker.z) > 5)
  assert.ok(far.length, 'there is one far away')
  net.run(3, p => { if (p !== a) return; const b = g.balls[far[0].n]; g.me.ball = b; b.by = g.me })
  assert.notEqual(far[0].by, o, 'the referee does not give it')
  net.run(2); assert.equal(g.me.ball?.n, o.ball?.n, 'and the page has what the referee has')
})

for (const kind of ['paint', 'dodge']) test(`${kind}: nobody jumps about in it, ends it or takes the result along`, () => {
  const net = setup(line(80)), [a, b] = begins(net, kind, 2), d = net.at(a), at = [d.w.x, d.w.z]
  a.walker.x += 9; a.walker.foot += 4; net.run(2)
  assert.ok(Math.hypot(d.w.x - at[0], d.w.z - at[1]) < 2.5, 'it is where it was'); assert.ok(Math.hypot(a.walker.x - d.w.x, a.walker.foot - d.w.foot, a.walker.z - d.w.z) < 0.1, 'and its page too')
  // Words only the referee may say, and ones that make no sense.
  const { game } = d, q = d.asked
  for (const m of [{ t: 'over', q, time: 99 }, { t: 'fight', q, l: [['o', b.net.id, a.net.id, 1, 99]] }, { t: 'game', k: 'over', time: 99 }]) a.net.raw(JSON.stringify(m))
  net.run(1)
  assert.ok(!d.game || d.game === game && d.game.phase === 'play', 'it goes on'); assert.equal(his(net, b).falls, 0); assert.equal(net.at(b).game.phase, 'play', 'also for the other')
})

test('a player whose line breaks in a fight goes on alone, and nothing of it stays at the referee', () => {
  const net = setup(line(80)), [a, b] = begins(net, 'paint', 2), go = fighter(b), id = a.net.id
  net.lines.get(id).breaks(); net.at(b).game && net.run(5, p => p === b && go())
  assert.equal(net.at(b).game.phase, 'play', 'the other one plays on')
  assert.ok(Number.isFinite(a.walker.x) && a.arcade.game, 'its own page plays on')
  for (const p of [a, b]) p.arcade.leave()
  net.run(3); assert.equal(net.judge.games.fights.size, 0)
})

test('alone with the dogs of the village: the referee keeps the time and says how many it were', () => {
  const net = setup(line(80)), [a] = begins(net, 'paint', 1), go = fighter(a), r = round(net, a)
  assert.ok(r.fighters.length > 1, 'dogs are there')
  net.run(20, () => go()); r.since -= r.long; a.arcade.game.me.outs = 77; net.run(3)
  assert.equal(net.at(a).game.phase, 'done'); assert.equal(a.arcade.phase, 'done'); assert.equal(net.at(a).game.time, his(net, a).outs)
  assert.equal(a.arcade.result.time, his(net, a).outs, 'the result is that of the referee')
})

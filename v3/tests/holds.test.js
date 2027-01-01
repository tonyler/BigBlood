// Small things the referee has to get right where two of its rules meet.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { AT, read, thick } from '../src/game/friends.js'
import { HIDE } from '../src/game/hideaway.js'
import { address } from '../src/game/chain.js'
import { Book, HELD } from '../src/game/land.js'
import { ROUND } from '../src/world/lands.js'
import { PITCHES } from '../src/world/pitches.js'
import { PLOTS } from '../src/world/plots.js'

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const setup = (...names) => {
  const net = new Lines(); let was = 0; clock = 1.8e12
  net.turn = t => { clock = t * 1000; const ms = Math.round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }
  const pages = names.map(n => net.page(n)); net.run(0.5)
  return [net, ...pages]
}

test('a picture with a place that is none shows the dog where it is', () => {
  const [net, a, b] = setup('Rex', 'Ada'); net.put([a, 20, 128], [b, 22, 128])
  const p = net.at(a), to = net.at(b), { judge } = net, { tell } = judge
  // Numbers that are at the very spot once the world is taken off them as it is, and nowhere once they went over the line.
  const odd = [1e5, 1e12, 1e20, 3e38].flatMap(n => [n, -n]), view = new DataView(new ArrayBuffer(4))
  for (let e = 191; e <= 197; e++) for (let m = 0; m < 1 << 23; m += 512) {
    view.setUint32(0, e << 23 | m); const v = view.getFloat32(0), on = Math.fround(v + ROUND * Math.round((128 - v) / ROUND))
    if (Math.abs(on) > 2100 && Math.abs(on + ROUND * Math.round((128 - on) / ROUND) - 128) < 0.05) { odd.push(v); break }
  }
  assert.ok(odd.length > 8, 'there are such numbers')
  for (const z of [128, 128 + ROUND, 128 - 2 * ROUND, ...odd]) {
    let seen = null; judge.tell = (who, m) => { if (who === to.id && m instanceof Uint8Array && m[0] === 2) seen = m; tell.call(judge, who, m) }
    const all = new Float32Array(Object.keys(AT).length); all[AT.t] = 10; all[AT.x] = p.place.x; all[AT.foot] = p.place.foot; all[AT.z] = z
    const m = new Uint8Array(4 + all.byteLength); m[0] = 2; m.set(new Uint8Array(all.buffer), 4); p.seen = -10
    judge.hear(p.id, m); judge.tell = tell
    assert.ok(seen, `told of ${z}`); const at = read(thick(seen.subarray(4)))
    assert.ok(Math.hypot(at.x - p.place.x, at.z - p.place.z) < 0.1, `${z} is seen at ${at.z}`)
  }
})

test('one more round beside the one on that map needs room', () => {
  const [net, a, b, c] = setup('Rex', 'Ada', 'Bobby'), { judge } = net, { games } = judge, { at } = valley.town.uses.find(u => u.does === 'fetch')
  net.put(...[a, b, c].map((p, i) => [p, at[0] + i * 0.6, at[2] + 0.8, at[1]]))
  // Whoever waits has a place to play on as well, but nothing runs there.
  const on = () => [...games.fights].filter(r => r.running).length, plays = p => { p.arcade.play('fetch', PITCHES[0], true); net.run(0.3) }
  plays(a); plays(b); a.arcade.start(); net.run(4)
  assert.equal(net.at(a).game.phase, 'play'); assert.equal(on(), 1)
  const { tight } = judge; judge.tight = () => true
  plays(c); assert.equal(net.at(c).game.phase, 'wait', 'waiting there is fine')
  c.arcade.start(); net.run(40)
  assert.equal(net.at(c).game.phase, 'wait'); assert.ok(net.at(c).refused['start: no room']); assert.equal(on(), 1, 'nor by itself, after a while')
  judge.tight = tight; c.arcade.start(); net.run(4)
  assert.equal(net.at(c).game.phase, 'play'); assert.equal(on(), 2)
})

test('who rides along is where the ride is, also while its page sleeps', () => {
  const [net, a, b] = setup('Rex', 'Ada'), { judge } = net, i = judge.rides.findIndex(f => f.r.kind === 'truck' && f.r.seats.length > 1), { r } = judge.rides[i]
  for (const [p, seat] of [[a, 0], [b, 1]]) { const [x, y, z] = r.exit(seat); net.put([p, x, z, y]); assert.ok(p.rides.board(p.walker, p.rides.list[i], seat)); net.run(2.2); assert.equal(net.at(p).ride?.seat, seat) }
  const from = { x: r.x, z: r.z }, far = o => Math.hypot(o.place.x - r.x, o.place.z - r.z)
  net.pages.splice(net.pages.indexOf(b), 1); a.pads = { gas: 1 }
  for (let n = 0; n < 50 && Math.hypot(r.x - from.x, r.z - from.z) < 8; n++) net.run(0.1)
  assert.ok(Math.hypot(r.x - from.x, r.z - from.z) >= 8, 'it drives')
  for (const p of [a, b]) assert.ok(far(net.at(p)) < 3, `${p.name} is ${far(net.at(p))} m away from it`)
})

test('who hides is not in the hall either', () => {
  const [net, a, b] = setup('Rex', 'Ada'), { judge } = net; let seed = 19
  judge.hide.some = () => (seed = seed * 16807 % 2147483647) / 2147483647
  net.put([a, 24, 84], [b, 26, 84]); for (const p of [a, b]) p.company.sniff.asks()
  net.run(0.4); a.company.sniff.key(); net.run(HIDE.soon + 0.5)
  const [hider, seeker] = judge.hide.veils(net.at(a)) ? [a, b] : [b, a]; assert.ok(judge.hide.veils(net.at(hider)))
  const at = net.at(hider).spots.seats.find(s => s.panel !== undefined).from, asks = p => judge.hear(net.at(p).id, JSON.stringify({ t: 'quiz', do: 'open', title: 'Trees', time: 20, of: 2 }))
  net.put([hider, at[0], at[2], at[1]]); assert.equal(judge.stage.inside(net.at(hider)), false)
  asks(hider); assert.equal(judge.quiz.phase, '', 'no quiz gives it away')
})

test('one browser keeps one plot at a time, with whatever wallet', () => {
  const book = new Book(), T = 1.8e9, wallets = [1, 2, 3].map(n => address(new Uint8Array(20).fill(n))), held = now => new Set(Object.values(book.orders).filter(o => o.until > now).map(o => o.plot)).size
  const order = (n, plot, now, you) => book.order(wallets[n], 'Rex', { do: 'buy', plot: PLOTS[plot].id, price: PLOTS[plot].buy }, now, `${n}-${plot}-${now}`, you)
  for (const n of [0, 1, 2]) assert.equal(order(n, n, T + n, 'here'), null)
  assert.equal(held(T + 3), 1, 'the last one'); assert.equal(Object.keys(book.orders).length, 3, 'a payment on its way still counts')
  assert.equal(order(1, 5, T + 4, 'there'), null); assert.equal(held(T + 5), 2, 'another browser has its own')
  assert.equal(held(T + 5 + HELD), 0)
})

import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { wallet } from './wallets.js'
import { Lines, valley } from './lines.js'
import { RULES } from '../server/judge.js'
import { LIMITS } from '../server/rooms.js'
import { Office } from '../server/land.js'
import { MOST, weigh } from '../src/game/works.js'
import { village } from './village.js'
import { PLOTS } from '../src/world/plots.js'
import { KINDS } from '../src/game/kinds.js'
import { slot } from '../src/game/items.js'
import { pack, state } from '../src/game/steps.js'

// What somebody can try who writes to the referee without a page, one test for each way that once did something.
// And what an honest page must not lose when its line stands still.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const setup = how => { const net = new Lines(how); clock = 1.8e12; net.turn = t => { clock = t * 1000 }; return net }
const ask = (net, page, m) => net.judge.hear(page.net.id, m instanceof Uint8Array ? m : JSON.stringify(m))
const gap = (a, b) => Math.hypot(a.x - b.x, a.foot - b.foot, a.z - b.z)
const still = { side: 0, forward: 0, yaw: 0, pitch: 0, does: 0 }
const ticks = (p, n, s = still, now = 0) => new Uint8Array(pack(p.expect, p.era, [0, 0, 0], Array(n).fill(s), now))
// One page that says only what the test says for it.
const alone = more => { const net = setup(more), a = net.page('A'), b = net.page('Bb'); net.run(1); net.pages.splice(0, 1); return [net, a, net.at(a), b] }
const thing = (net, a, i, k, more = {}) => ask(net, a, { t: 'say', k: 'thing', d: { ...net.judge.about(i), k, ...more } })

test('no word puts a dog somewhere else', () => {
  const [net, a, p] = alone(), was = { ...p.place }, s = { ...state(p.w), slip: null, climb: null, dive: null }; s.n = [...s.n]; s.n[0] += 2.9
  for (let k = 0; k < 6; k++) for (const m of [{ t: 'free', why: 'away', at: [0, 0, 0] }, { t: 'walks', s }]) ask(net, a, { ...m, e: p.era })
  assert.ok(gap(p.place, was) < 0.01 && gap(p.w, was) < 0.01); assert.equal(p.strikes, 12)
})
test('who asks and asks for mini games gets a few and is then shown out', () => {
  const [net, a, p] = alone(), { maps } = a.race; let asked = 0, fine = true
  const { asks } = net.judge.games; net.judge.games.asks = (...all) => { asked++; asks.apply(net.judge.games, all) }
  for (let q = 1; q <= 150 && fine; q++) fine = ask(net, a, { t: 'game', do: 'play', q, kind: 'race', key: maps[q % maps.length].key, together: false, e: p.era })
  assert.ok(!fine, 'shown out'); assert.ok(asked <= RULES.words.game[0], `${asked} done`)
})
test('what waits is never more than a page can send', () => {
  const [net, a, p] = alone()
  for (let k = 0; k < 30; k++) ask(net, a, ticks(p, 10))
  for (let k = 0; k < 3000; k++) ask(net, a, { t: k % 2 ? 'up' : 'rope', do: 'x' })
  assert.ok(p.queue.length <= RULES.waiting + 1, `${p.queue.length}`)
})
test('ticks that wait make no arm longer', () => {
  const [net, a, p] = alone(), items = net.judge.world.items; p.credit = 0
  for (let k = 0; k < 29; k++) ask(net, a, ticks(p, 10))
  assert.ok(p.queue.length > 100); let far = 0
  for (const [i, o] of items.entries()) if (o.state === 0) { const d = Math.hypot(o.at.x - p.place.x, o.at.y - p.place.foot - 0.5, o.at.z - p.place.z); p.words = {}; thing(net, a, i, 'away'); if (net.judge.item(i).by === p.id) far = Math.max(far, d) }
  assert.ok(far <= RULES.arm + RULES.ahead * 0.12, `${far.toFixed(1)} m`)
})
test('short visits keep nobody out for long', () => {
  const { judge } = setup(), now = judge.clock
  for (let k = 0; k < 100; k++) { const p = judge.join('x' + k); if (p) judge.leave(p.id, true) }
  judge.clock = () => now() + RULES.short + 0.1
  assert.ok(judge.join('Ada')); assert.equal(judge.naps.size, 0)
})
test('who has been here for a while finds its place again', () => {
  const { judge } = setup(), now = judge.clock, p = judge.join('Ada')
  judge.clock = () => now() + 100; judge.leave(p.id, true); judge.clock = () => now() + 100 + RULES.nap - 1
  assert.equal(judge.join('Ada', p.key), p)
})
test('to come again gives no second helping of time', () => {
  const [net, a, p] = alone(); for (let k = 0; k < 7; k++) ask(net, a, ticks(p, 10, { ...still, forward: 1 })); const { credit } = p; assert.ok(credit < 5)
  net.judge.leave(p.id, true); assert.equal(net.judge.join('A', p.key).credit, credit)
})
test('game words of one page reach no other page', () => {
  const [net, a, p, b] = alone(), heard = []; const { tell } = net.judge; net.judge.tell = (id, m) => { if (id === b.net.id) heard.push(m); tell(id, m) }
  for (const d of [['out'], ['top', '__proto__', [['a', 1, 0]]], ['say', 'x'.repeat(3000)], [null]]) ask(net, a, { t: 'say', k: 'game', d })
  assert.equal(heard.filter(m => m.k === 'game').length, 0)
  assert.ok(p)
})
test('names of no kind are nonsense, not trouble', () => {
  const [net, a, p] = alone(), odd = [{ toString: 1 }, ['race'], 5, null, 'constructor', '__proto__', { valueOf: null }]
  for (const name of odd) { ask(net, a, { t: 'say', k: 'card', d: { name } }); assert.ok(typeof p.name === 'string' && p.name) }
  for (const kind of odd) { p.strikes = 0; assert.doesNotThrow(() => { ask(net, a, { t: 'game', do: 'play', q: 1, kind, key: 'x', e: p.era }); ask(net, a, { t: 'ride', k: kind }); ask(net, a, { t: 'say', k: kind, d: {} }) }) }
  assert.equal(p.game ?? null, null)
})
test('a race begins with the light, whatever the clock of a page says', () => {
  const [net, a, p, b] = alone(), u = valley.town.uses.find(u => u.does === 'race'); let began = null
  for (const [q, side] of [[p, 0], [net.at(b), 0.5]]) { Object.assign(q.w, { x: u.at[0] + side, foot: u.at[1], z: u.at[2] }); Object.assign(q.place, { x: u.at[0] + side, foot: u.at[1], z: u.at[2] }) }
  for (const q of [a, b]) ask(net, q, { t: 'game', do: 'play', q: 1, kind: 'race', key: a.race.maps[0].key, together: true, e: net.at(q).era })
  net.run(0.2); ask(net, a, { t: 'game', do: 'start', q: 2, e: p.era }); const { until } = p.game
  for (let k = 0; k < 360 && began === null; k++) { net.run(1 / 60); const now = net.judge.clock(); ask(net, a, ticks(p, 1, { ...still, forward: 1 }, now + 1.45)); if (p.game?.phase === 'play') began = now - until }
  assert.ok(began !== null && began > -RULES.early - 0.05, `${began}`)
})
test('into the basket goes what belongs there, where the basket is', () => {
  const net = setup(), a = net.page('A'), { judge } = net; net.run(1)
  const i = judge.world.items.findIndex(o => o.state === 0 && KINDS[o.kind].stores === 0), { at } = judge.world.items[i], hold = () => { if (judge.item(i).by !== a.net.id) thing(net, a, i, 'away'); assert.equal(judge.item(i).by, a.net.id) }
  assert.ok(i >= 0); net.put([a, at.x + 0.5, at.z]); net.run(0.3); hold()
  const puts = (s, p) => { thing(net, a, i, 'put', { s, p: p.toArray() }); return judge.item(i).k === 'put' }
  const here = slot(0, 0); if (Math.hypot(at.x - here.x, at.z - here.z) > 8) assert.ok(!puts([0, 0], at), 'far from the basket')
  net.put([a, here.x + 0.8, here.z]); net.run(0.3); hold()
  for (const s of [[-7, 0], [0, 3], [0, 0.5], [1, 0]]) { assert.ok(!puts(s, here), JSON.stringify(s)); hold() }
  assert.ok(puts([0, 2], here))
})
test('a line that stands still for a while costs neither the place nor the time after it', () => {
  for (const stall of [1, 2, 5, 12]) {
    let until = 0; const net = setup({ late: () => 0.06 + Math.max(0, until - net.now) }), a = net.page('A'); net.run(1); net.put([a, 40, 150]); const p = net.at(a)
    const play = page => { page.ahead = 1; page.walker.yaw = Math.floor(net.now) % 4 < 2 ? 0 : Math.PI }
    let sent = 0; const { hear } = net.judge; net.judge.hear = (...m) => { sent++; return hear.apply(net.judge, m) }
    net.run(1, play); const { fixed } = p; until = net.now + stall; net.run(stall, play); const before = sent; net.run(0.3, play)
    assert.ok(sent - before < LIMITS.burst, `${sent - before} at once`); net.run(3, play)
    assert.equal(net.at(a), p, 'still here'); assert.ok(p.queue.length <= RULES.late, `${p.queue.length} behind after ${stall} s`); assert.ok(p.fixed - fixed <= 3)
    net.run(1, page => { page.ahead = 0 })
    assert.ok(gap(a.walker, p.w) < 0.3, `${gap(a.walker, p.w).toFixed(2)} m apart`)
  }
})

// ---- The land office ----
const KEY = n => String(n).padStart(32, '0'), one = PLOTS[0]
test('a short list that asks for millions is put down at once', () => {
  const line = Array.from({ length: 32 }, (_, i) => [1 + i % 2 * 0.5, i * 0.1]), lathe = { do: 'lathe', at: [0, 0, 0], line, sides: 32, paint: 'ffffff' }
  const { wrong, triangles } = weigh([{ do: 'group', n: 200, step: [0, 0, 0], of: Array(7).fill(lathe) }], [40, 30, 40], 5000, 5000)
  assert.match(wrong.at(-1)[1], /more than 5000 triangles/); assert.ok(triangles < 5100)
  assert.match(weigh(Array(MOST.pieces + 1).fill({}), [40, 30, 40]).wrong[0][1], /more than \d+ pieces/)
})
test('only whoever may build on a plot gets a list read', async () => {
  // A list nobody can read: whoever may not build there hears that first, for reading is work.
  const v = await village(), home = PLOTS[0]; assert.equal(await v.trades('ANN', { do: 'buy', plot: home.id, price: home.buy * 1e6 }), 'done')
  const ask = { title: 'Hut', size: [3, 3, 3], price: 1e7, data: 'nothing anybody could read' }
  assert.equal((await v.orders('BEN', ask)).no, 'not yours'); assert.equal((await v.orders('ANN', ask)).no, 'faulty'); assert.equal((await v.orders('NONE', ask)).no, 'no wallet')
})
test('from one address come only so many new wallets a day, and whoever is known changes as it likes', () => {
  let now = 1.8e9; const o = new Office({ clock: () => now }), signs = (n, w, home = 'here') => o.hears({ key: KEY(n), do: 'sign', ...w(o.hears({ key: KEY(n), do: 'once' }, 'P', home).once, now) }, 'P', home), all = Array.from({ length: 13 }, (_, n) => wallet(n + 1))
  for (let n = 0; n < 10; n++) assert.equal(signs(1, all[n]).done, 'sign')
  assert.equal(signs(1, all[10]).no, 'crowd'); assert.equal(signs(2, all[10]).no, 'crowd')
  // Those that are known, signed in again or from another browser, are none.
  for (let k = 0; k < 12; k++) assert.equal(signs(1 + k % 3, all[k % 10]).done, 'sign')
  assert.equal(signs(4, all[11], 'there').done, 'sign')
  now += 86401; o.tidies(); assert.equal(signs(5, all[10]).done, 'sign'); assert.ok(!o.text().includes('here'))
})
test('one line has one key to the land', () => {
  const [net, a, p] = alone(); let asked = 0; net.judge.office = () => { asked++ }
  ask(net, a, { t: 'land', key: KEY(1), do: 'look' }); ask(net, a, { t: 'land', key: KEY(2), do: 'look' }); assert.equal(asked, 1); assert.equal(p.strikes, 1)
})

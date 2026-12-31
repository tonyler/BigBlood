import test from 'node:test'
import assert from 'node:assert/strict'
import { request } from 'node:http'
import { WebSocket } from 'ws'
import { world } from '../server/world.js'
import { serve, door } from '../server/serve.js'
import { crews } from '../server/crews.js'
import { Office } from '../server/land.js'
import { plot } from '../src/game/land.js'
import { Estate, plans } from '../src/game/estate.js'
import { beds, press, triangles, weigh } from '../src/game/works.js'
import { Lines } from './lines.js'
import { Neighbours } from '../src/neighbours.js'
import { Blocks } from '../src/world/blocks.js'
import { lays, whole } from '../src/world/masonry.js'
import { SAMPLES } from '../src/world/samples.js'
import { topAt } from '../src/world/blocks.js'

const sleep = ms => new Promise(r => setTimeout(r, ms))
const until = async (is, what) => { for (let n = 0; n < 1200; n++) { if (is()) return; await sleep(25) } assert.fail(what) }
const asks = (url, method = 'GET', headers = {}) => new Promise((yes, no) => request(url, { method, headers }, r => { r.resume(); yes(r.statusCode) }).on('error', no).end())
const A = 'a'.repeat(32), HOME = 'sunvale-r-006', SIZE = [6, 4, 6]
const HUT = [{ do: 'box', at: [0, -1, 0], size: [6, 1.1, 6], paint: 'blocks b8a98a' }, { do: 'box', at: [0, 0.1, -2.8], size: [6, 3, 0.3], paint: 'plaster fff6e0' }, { do: 'box', at: [0, 0.1, 1], size: [1.6, 0.4, 0.5], paint: 'planks 9a6a42' }, { do: 'seat', at: [0, 0.5, 1] }]
const built = async (o, list = HUT, more = {}) => {
  const ask = m => o.hears({ key: A, ...m }, 'Ada'), data = await press(list), of = Math.ceil(data.length / 3500)
  if (!o.book.plots[HOME]) await ask({ do: 'buy', plot: HOME, price: plot(HOME).buy })
  for (let i = 0; i < of; i++) await ask({ do: 'part', i, of, text: data.slice(i * 3500, i * 3500 + 3500) })
  const a = await ask({ do: 'build', pieces: true, plot: HOME, at: [0, 0], turn: 0, size: SIZE, title: 'Hut', ...more })
  return a
}
const { builds } = await import('../src/game/works.js'), price = builds(weigh(HUT, SIZE).parts)

test('walls that go leave the valley as it was', async () => {
  const { walls: { blocks } } = world(), seen = () => JSON.stringify([...blocks.cells].filter(([, l]) => l.length).map(([k, l]) => [k, l.length]).sort((a, b) => a[0] - b[0])), was = seen(), e = new Estate(blocks), o = new Office()
  clearInterval(o.looks); assert.equal((await built(o, HUT, { price })).no, undefined)
  const k = await plans(HOME, o.book.standing(HOME)); e.puts(HOME, 'x', k); assert.notEqual(seen(), was); assert.equal(e.seats.size, 1)
  e.puts(HOME, 'y', k); e.clears(HOME); assert.equal(seen(), was); assert.equal(e.seats.size, 0); assert.equal(e.of(HOME), undefined)
})
test('what is built stands for everybody at once, one may sit on it, and it can go again', async () => {
  const valley = world(), office = new Office(), s = await serve({ valley, office, port: 0 }), heard = []
  const l = new WebSocket(`ws://127.0.0.1:${s.port}/valley/any?name=X`); l.on('message', (m, binary) => { if (!binary) heard.push(JSON.parse(m)) })
  try {
    await until(() => heard.some(m => m.t === 'you'), 'in'); assert.deepEqual(heard.find(m => m.t === 'you').built, {})
    assert.equal((await built(office, HUT, { price })).no, undefined)
    await until(() => heard.some(m => m.t === 'built'), 'told'); const { of } = heard.findLast(m => m.t === 'built'); assert.deepEqual(of, office.book.built())
    const [[key, seat]] = [...valley.estate.seats], [work] = Object.keys(office.book.works); assert.equal(key, work + ':0')
    const near = valley.walls.blocks.near(seat.at[0], seat.at[2]); assert.ok(near.some(b => Math.abs(topAt(b, seat.at[0], seat.at[2]) - seat.at[1]) < 0.02), 'the bench stands there')
    const late = new WebSocket(`ws://127.0.0.1:${s.port}/valley/any?name=Y`); let you = null; late.on('message', (m, binary) => { if (!binary) { m = JSON.parse(m); if (m.t === 'you') you = m } }); await until(() => you, 'in too'); assert.deepEqual(you.built, of); late.terminate()
    // Only whoever looks after the computer takes it away.
    const url = `http://127.0.0.1:${s.port}/land/away/${work}`
    assert.equal(await asks(url, 'POST', { 'x-real-ip': '1.2.3.4' }), 404); assert.equal(await asks(url, 'POST', { origin: 'https://example.com' }), 404); assert.equal(await asks(url), 404)
    assert.equal(await asks(url, 'POST'), 200); await until(() => heard.filter(m => m.t === 'built').length > 1, 'told again'); assert.equal(valley.estate.seats.size, 0)
  } finally { l.terminate(); await s.close(); clearInterval(office.looks) }
})
test('with several processes it stands in every valley, also after one has broken', async () => {
  const office = new Office(), two = await crews(2, { most: 2, log: () => {}, office }), s = await door({ port: 0, most: 2, crews: two, office }), all = []; office.stands = () => { for (const c of two) c.stands() }
  const comes = async () => { const l = new WebSocket(`ws://127.0.0.1:${s.port}/valley/any?name=X`); all.push(l); l.heard = []; l.on('error', () => {}); l.on('message', (m, binary) => { if (!binary) l.heard.push(JSON.parse(m)) }); await until(() => l.heard.some(m => m.t === 'you'), 'in'); return l }
  const knows = l => JSON.stringify(l.heard.findLast(m => m.t === 'built')?.of ?? l.heard.find(m => m.t === 'you').built) === JSON.stringify(office.book.built())
  try {
    const p = [await comes(), await comes(), await comes()]; assert.equal((await built(office, HUT, { price })).no, undefined)
    for (const l of p) await until(() => knows(l), 'told')
    two[1].process.kill('SIGKILL'); await until(() => !two[1].up, 'broken'); await until(() => two[1].up, 'back'); const l = await comes(); await until(() => knows(l), 'told after the break')
  } finally { all.forEach(l => l.terminate()); two.forEach(c => c.close()); await s.close(); clearInterval(office.looks) }
})
test('page and referee sit on the same seat', async () => {
  const net = new Lines(), a = net.page('Rex'), o = new Office(); clearInterval(o.looks); await built(o, HUT, { price }); net.run(1)
  const k = await plans(HOME, o.book.standing(HOME)), of = o.book.built()[HOME]
  net.judge.world.estate = new Estate(net.judge.world.walls.blocks); net.judge.world.estate.puts(HOME, of, k); for (const s of k.seats) a.spots.more.set(s.key, s)
  const [s] = k.seats; net.put([a, s.at[0] + 0.7 * Math.sin(s.yaw), s.at[2] + 0.7 * Math.cos(s.yaw), s.at[1] - 0.4]); assert.equal(a.interact(), 'chair'); net.run(1)
  const [judged] = net.judge.players.values(); assert.equal(judged.seat?.i, s.key); assert.ok(a.walker.ride?.chair === s); assert.deepEqual(judged.refused, {})
  net.judge.world.estate.clears(HOME)
})
test('nobody is walled in, and who sat on what is gone stands up', async () => {
  const net = new Lines(), a = net.page('Rex'), b = net.page('Bo'), o = new Office(), { at: [x0, z0, x1, z1] } = plot(HOME); clearInterval(o.looks)
  await built(o, HUT, { price }); net.run(1)
  const works = o.book.standing(HOME), k = await plans(HOME, works), of = o.book.built()[HOME], { judge } = net, estate = judge.world.estate = new Estate(judge.world.walls.blocks), [s] = k.seats
  net.put([a, (x0 + x1) / 2, (z0 + z1) / 2], [b, x0 - 3, z0 - 3]); net.run(1); const was = [b.walker.x, b.walker.z]
  estate.puts(HOME, of, k); judge.site(HOME, works); net.run(1)
  assert.ok(a.walker.x < x0 || a.walker.x > x1 || a.walker.z < z0 || a.walker.z > z1, 'before the gate'); assert.ok(Math.hypot(b.walker.x - was[0], b.walker.z - was[1]) < 0.5, 'nobody else is moved')
  // Out there no wall is in the way: it walks.
  const from = [a.walker.x, a.walker.z]; a.ahead = 1; net.run(1); a.ahead = 0; assert.ok(Math.hypot(a.walker.x - from[0], a.walker.z - from[1]) > 0.5)
  a.spots.more.set(s.key, s); net.put([a, s.at[0] + 0.7 * Math.sin(s.yaw), s.at[2] + 0.7 * Math.cos(s.yaw), s.at[1] - 0.4]); a.interact(); net.run(1)
  const [judged] = judge.players.values(); assert.equal(judged.seat?.i, s.key)
  estate.clears(HOME); judge.site(HOME, []); net.run(1); assert.equal(judged.seat ?? null, null); assert.equal(a.walker.ride ?? null, null)
})
test('a page keeps up with what stands round it, and shows a plan only as a plan', async () => {
  const o = new Office(), blocks = new Blocks(), spots = {}, drawn = [], asked = []; clearInterval(o.looks); await built(o, HUT, { price })
  const n = new Neighbours({ blocks, spots, asks: async id => { asked.push(id); return { standing: o.book.standing(id) } }, works: () => ({ puts: (id, at, made, brief) => drawn.push([id, made.lists.index.length / 3, !!brief]), clears: id => drawn.push([id, 0]) }) })
  const { gate: [x, z] } = plot(HOME), eye = { x, z }; let t = 0; const looks = async (more = 1) => { for (let i = 0; i < more; i++) { n.update(eye, t += 1); await until(() => !n.busy, 'laid') } }
  n.hears({}); await looks(); assert.equal(asked.length, 0)
  n.hears(o.book.built()); await looks(3); assert.deepEqual(asked, [HOME], 'asked for once'); assert.equal(n.estate.seats.size, 1); assert.equal(spots.more, n.estate.seats); const full = drawn.at(-1)[1]; assert.ok(full > 30); assert.ok(blocks.near(...n.estate.seats.values().next().value.at.filter((_, i) => i !== 1)).length)
  // A plan: another picture, the same walls; and back again.
  n.plans(HOME, [...o.book.standing(HOME), { work: 'plan', at: [5, 5], turn: 0, y: 5, size: [2, 2, 2], list: [{ do: 'box', at: [0, 0, 0], size: [1, 1, 1], paint: 'planks 9a6a42' }] }])
  await until(() => drawn.at(-1)[2], 'the plan'); assert.ok(drawn.at(-1)[1] > full); const walls = n.estate.plots.get(HOME); await looks(2); assert.equal(n.estate.plots.get(HOME), walls)
  n.plans(HOME, null); await looks(2); assert.deepEqual(drawn.at(-1), [HOME, full, false])
  // Far away it is put aside, and when it is thrown away it is gone.
  eye.x += 3000; await looks(); assert.equal(n.estate.of(HOME), undefined); assert.equal(drawn.at(-1)[1], 0)
  eye.x -= 3000; await looks(2); assert.ok(n.estate.of(HOME)); n.hears({}); await looks(); assert.equal(n.estate.seats.size, 0); assert.equal([...blocks.cells.values()].flat().length, 0)
})
test('picture and walls of a work are one and the same, here and there', async () => {
  for (const { title, size, list } of SAMPLES) {
    const w = { at: [0, 0], turn: 1, size }, works = [{ work: 'w1', ...w, y: beds(plot('sunvale-h-002'), w)[0], list }], there = whole(structuredClone(await lays('sunvale-h-002', works))), here = await plans('sunvale-h-002', [{ ...works[0], list: undefined, data: await press(list) }])
    assert.deepEqual(there.solids.map(b => b.slice(0, 8)), here.solids.map(b => b.slice(0, 8)), title); assert.deepEqual(there.seats, here.seats, title)
    const p = there.lists.position, [[x, y, z, r], [a, b, c, d, e, f]] = there.about
    for (let i = 0; i < p.length; i += 3) assert.ok(Math.hypot(p[i] - x, p[i + 1] - y, p[i + 2] - z) < r + 0.01 && p[i] > a - 0.01 && p[i] < d + 0.01 && p[i + 1] > b - 0.01 && p[i + 1] < e + 0.01 && p[i + 2] > c - 0.01 && p[i + 2] < f + 0.01, title)
    assert.ok(there.bare.some(v => v) && there.bare.some(v => !v), title)
  }
})
test('a plot as full as may be does not hold the referee up', async () => {
  // As many pieces as there may be, in many colours, and as many walls.
  const list = Array.from({ length: 440 }, (_, i) => ({ do: 'box', at: [(i % 22) * 0.6 - 6.3, Math.floor(i / 22) * 0.35, (i % 7) - 3], size: [0.5, 0.33, 0.31], sharp: true, paint: ['planks 9a6a42', 'brick a8553c', 'plaster fff6e0'][i % 3] })), size = [14, 8, 8], w = weigh(list, size, triangles(plot(HOME).at))
  assert.deepEqual(w.wrong, []); assert.equal(w.solids, 440)
  const data = await press(w.pieces), t = performance.now(); await plans(HOME, [{ work: '1', at: [0, 0], turn: 0, y: 10, size, data }]); const ms = performance.now() - t
  assert.ok(ms < 60, `${ms.toFixed(1)} ms`)
})

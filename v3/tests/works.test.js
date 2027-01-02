import test from 'node:test'
import assert from 'node:assert/strict'
import '../server/quiet.js'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Book, DAY, HAVE, STAND } from '../src/game/land.js'
import { printOf, workAt } from '../src/game/deeds.js'
import { DEAREST, LOW, MOST, TOP, beds, builds, fits, lay, lot, press, raise, rises, stands, triangles, unfold, weigh, changes } from '../src/game/works.js'
import { Kit, Plan } from '../src/world/kit.js'
import { Blocks, topAt } from '../src/world/blocks.js'
import { PLOTS } from '../src/world/plots.js'
import { devnet } from './devnet.js'
import { ANN, BEN, village } from './village.js'

const P = PLOTS[0]
const HUT = [
  { do: 'box', at: [0, -1, 0], size: [6, 1.1, 5], paint: 'blocks b8a98a' },
  { do: 'box', at: [0, 0.1, -2.4], size: [6, 2.6, 0.2], paint: 'plaster fff6e0' },
  { do: 'board', at: [0, 0.1, 2.4], points: [[-3, 0], [-0.8, 0], [-0.8, 2], [0.8, 2], [0.8, 0], [3, 0], [3, 2.6], [-3, 2.6]], thick: 0.2, paint: 'plaster fff6e0' },
  { do: 'group', n: 2, spin: 180, of: [{ do: 'box', at: [2.9, 0.1, 0], size: [0.2, 2.6, 4.6], paint: 'plaster fff6e0' }] },
  { do: 'box', at: [-1.4, 3.2, 0], size: [3.2, 0.12, 5], roll: 30, paint: 'tiles c8523c' },
  { do: 'box', at: [1.4, 3.2, 0], size: [3.2, 0.12, 5], roll: -30, paint: 'tiles c8523c' },
  { do: 'ball', at: [2.5, 0.5, 1.9], r: 0.3, paint: 'leaf 5f9a57' }
]
const SIZE = [6.4, 5, 5.4], only = (p, size = [40, 30, 40]) => weigh([p], size)

test('a list of pieces is read, measured and priced', () => {
  const w = weigh(HUT, SIZE)
  assert.deepEqual(w.wrong, [])
  const k = new Kit(); lay(k, w.pieces)
  assert.equal(k.index.length / 3, w.triangles, 'what is counted is what is drawn')
  const q = new Plan(); lay(q, w.pieces)
  assert.equal(JSON.stringify(q.solids), JSON.stringify(k.solids), 'page and referee make the same walls')
  assert.equal(w.solids, k.solids.length)
  assert.ok(builds(w.parts) > 20e6 && builds(w.parts) < 60e6, 'a hut costs ' + builds(w.parts))
})
test('what is no piece stays out, and says why', () => {
  for (const [p, why] of [[null, /do/], [{ do: 'run' }, /do/], [{ do: 'constructor' }, /do/], [{ do: 'box', at: [0, 0], size: [1, 1, 1], paint: 'ffffff' }, /at/], [{ do: 'box', at: [0, 0, 0], size: [1, NaN, 1], paint: 'ffffff' }, /size/],
    [{ do: 'box', at: [0, 0, 0], size: [1, 1, 1], paint: 'screen ffffff' }, /paint/], [{ do: 'box', at: [0, 0, 0], size: [1, 1, 1], paint: { toString: 1 } }, /paint/], [{ do: 'box', at: [0, 0, 0], size: [1, 1, 1], paint: 'ffffff', solid: 'yes' }, /solid/],
    [{ do: 'bar', from: [0, 0, 0], to: [0, 0, 0], r: 0.1, paint: 'ffffff' }, /same/], [{ do: 'board', at: [0, 0, 0], points: [[0, 0], [1, 1], [2, 2]], thick: 1, paint: 'ffffff' }, /nothing/], [{ do: 'group', of: [] }, /of/]]) assert.match(only(p).wrong[0][1], why)
  let deep = { do: 'seat', at: [0, 0, 0] }; for (let i = 0; i < 40; i++) deep = { do: 'group', of: [deep] }
  assert.match(only(deep).wrong[0][1], /three deep/)
  const box = { do: 'box', at: [0, 0, 0], size: [1, 1, 1], paint: 'ffffff' }, t = performance.now()
  assert.match(only({ do: 'group', n: 200, of: [{ do: 'group', n: 200, of: [{ do: 'group', n: 200, of: [box] }] }] }).wrong[0][1], /pieces/)
  assert.ok(performance.now() - t < 200, 'and quickly')
  assert.match(only({ ...box, at: [30, 0, 0] }).wrong[0][1], /reaches from x 29.50 to 30.50/)
  assert.match(weigh([1, 2, 3].map(z => ({ do: 'group', at: [-15, 0, z], n: 200, step: [0.1, 0, 0], of: [box] })), [40, 20, 40]).wrong.at(-1)[1], /walls/)
  assert.deepEqual(only({ ...box, run: 'alert(1)', of: 3 }).pieces, [box], 'fields nobody knows are left out')
})
test('as high as one likes, and every metre higher costs more', () => {
  const tower = (n, more = {}) => [{ do: 'group', n, step: [0, 5, 0], of: [{ do: 'box', at: [0, 0, 0], size: [8, 5, 8], paint: 'plaster fff6e0' }], ...more }], of = n => weigh(tower(n), [10, TOP, 10])
  const parts = Array.from({ length: 120 }, (_, i) => of(i + 1)); assert.ok(parts.every(w => !w.wrong.length), 'up to the top')
  const sums = parts.map(w => builds(w.parts)), steps = sums.slice(1).map((s, i) => s - sums[i])
  assert.ok(steps.every(s => s > 0), 'higher is always dearer'); assert.ok(steps[100] > 3 * steps[10], 'and more so far up')
  assert.ok(sums.at(-1) < DEAREST, `the highest tower costs ${sums.at(-1) / 1e9}, which the contract takes`)
  // Low houses cost what they did before, and what is said beside the height is what it comes to.
  assert.equal(rises(parts[1].parts), 0); assert.equal(rises(LOW), 0); for (const i of [2, 9, 19, 119]) assert.equal(rises(parts[i].parts), rises(5 * (i + 1)))
  // A plain flagpole is as high as a tower; the box round it does not count, only what stands in it.
  const pole = weigh([{ do: 'bar', from: [0, 0, 0], to: [0, 60, 0], r: 0.1, paint: 'metal c0c0c0' }], [10, 70, 10]); assert.equal(rises(pole.parts), rises(60))
  // To add a storey costs that storey, not the whole tower again; to take some away never costs more than they did.
  const up = changes(of(20).parts, weigh([...tower(20), { do: 'box', at: [0, 100, 0], size: [8, 5, 8], paint: 'plaster fff6e0' }], [10, TOP, 10]).parts); assert.ok(up < 0.04e9, `a storey more: ${up / 1e9}`)
  const wide = { do: 'box', at: [0, 0, 0], size: [8, 1, 8], paint: 'ffffff' }; assert.match(weigh([{ ...wide, at: [0, TOP, 0] }], [10, TOP, 10]).wrong[0][1], /reaches/); assert.match(weigh([{ ...wide, at: [0, TOP + 1, 0] }], [10, TOP, 10]).wrong[0][1], /from -70 to 600/); assert.match(weigh([{ ...wide, at: [100, 0, 0] }], [10, TOP, 10]).wrong[0][1], /from -70 to 70/)
})
test('walls stand where the pieces are', () => {
  const inside = (list, x, y, z) => { const k = new Plan(); lay(k, list.map(p => only(p).pieces[0])); return new Blocks(k.solids).near(x, z).some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3] && y > b[4] && y < topAt(b, x, z)) }
  // Through the door, and against the wall beside it.
  assert.ok(!inside(HUT, 0, 1, 2.4)); assert.ok(inside(HUT, 2, 1, 2.4)); assert.ok(inside(HUT, 0, 2.4, 2.4))
  // A wall across: nobody walks through, and it is not much thicker than it looks.
  const across = [{ do: 'box', at: [0, 0, 0], size: [8, 3, 0.2], turn: 45, paint: 'ffffff' }]
  for (let t = -3.8; t < 3.9; t += 0.1) { assert.ok(inside(across, t * Math.SQRT1_2, 1, -t * Math.SQRT1_2)); assert.ok(!inside(across, t * Math.SQRT1_2 + 0.5, 1, -t * Math.SQRT1_2 + 0.5)) }
  // A ramp: its top slopes as it is drawn, and one may stand below it.
  const k = new Plan(); lay(k, only({ do: 'box', at: [0, 2, 0], size: [2, 0.2, 6], tip: 30, paint: 'ffffff' }).pieces)
  for (let z = -2; z <= 2; z += 0.25) { const top = Math.max(...k.solids.filter(b => z >= b[1] && z <= b[3]).map(b => topAt(b, 0, z))); assert.ok(Math.abs(top - (2 + 0.2 / Math.cos(Math.PI / 6) - z * Math.tan(Math.PI / 6))) < 0.02, `${z}: ${top}`) }
  // Something round is as wide as it is there.
  const tree = [{ do: 'lathe', at: [0, 0, 0], line: [[0.2, 0], [0.2, 2.4], [2, 2.4], [0, 4]], paint: 'leaf 5f9a57' }]
  assert.ok(!inside(tree, 1.4, 1, 0)); assert.ok(inside(tree, 1.4, 2.6, 0)); assert.ok(inside(tree, 0, 1, 0)); assert.ok(!inside(tree, 1.7, 3.8, 0))
  // Stairs rise to the back, whichever way they stand.
  for (const turn of [0, 90, 180, 270, 45]) { const k = new Plan(); lay(k, only({ do: 'stairs', at: [0, 0, 0], size: [2, 2, 4], turn, paint: 'ffffff' }).pieces); const a = turn * Math.PI / 180, on = d => Math.max(...k.solids.filter(b => { const x = Math.sin(a) * d, z = Math.cos(a) * d; return x > b[0] && x < b[2] && z > b[1] && z < b[3] }).map(b => topAt(b, Math.sin(a) * d, Math.cos(a) * d))); assert.ok(on(1.5) < 0.7 && on(-1.5) > 1.4, `${turn}: ${on(1.5)} ${on(-1.5)}`) }
})
test('a wall is one piece, with its door and windows', () => {
  const front = { do: 'board', at: [0, 0, 0], points: [[-3, 0], [0.5, 0], [0.5, 2], [2, 2], [2, 0], [3, 0], [3, 2.6], [-3, 2.6]], holes: [[[-2, 0.9], [-1, 0.9], [-1, 1.9], [-2, 1.9]]], thick: 0.24, paint: 'plaster fff6e0' }
  const { wrong, triangles } = weigh([front], [8, 4, 8])
  assert.deepEqual(wrong, [])
  // Two sides of twelve corners round one hole, and four quarters of the hole and eight of the outline.
  assert.equal(triangles, 2 * 12 + 2 * 12)
  const k = new Kit(); lay(k, [front])
  const blocked = (x, y) => k.solids.some(s => x > s[0] && x < s[2] && y > s[4] && y < s[5])
  for (const [x, y, is] of [[-1.5, 1.4, false], [-1.5, 0.5, true], [-1.5, 2.2, true], [-2.5, 1.4, true], [1.2, 1, false], [1.2, 2.3, true], [2.5, 1, true]]) assert.equal(blocked(x, y), is, `${x} ${y}`)
  assert.match(weigh([{ ...front, holes: [[[4, 0], [5, 0], [5, 1]]] }], [12, 4, 8]).wrong[0][1], /inside/)
})
test('every plot has its front at the gate, and room for a hut', () => {
  for (const p of PLOTS) {
    const l = lot(p), w = stands(p, { at: [0, l.deep / 2], turn: 0 }), gate = Math.hypot(w.x - p.gate[0], w.z - p.gate[1])
    assert.ok(gate <= l.wide / 2, p.id + ': the front is at the gate')
    const place = { at: [0, 0], turn: 1, size: SIZE }
    assert.ok(fits(p, place), p.id); assert.ok(!fits(p, { ...place, at: [l.wide / 2, 0] }), p.id)
    assert.ok(fits(p, { ...place, size: [6, TOP, 5] }), p.id + ': as high as one likes'); assert.ok(!fits(p, { ...place, size: [6, TOP + 1, 5] }), p.id)
    const [y, least] = beds(p, place); assert.ok(y - least < MOST.below, `${p.id}: the ground below falls ${(y - least).toFixed(2)} m`)
    const k = new Plan(); raise(k, p, { ...place, y }, weigh(HUT, SIZE).pieces)
    for (const b of k.solids) assert.ok(b[0] > p.at[0] && b[1] > p.at[1] && b[2] < p.at[2] && b[3] < p.at[3], p.id)
  }
})
test('a list comes back as it was, and nothing unfolds without end', async () => {
  const { pieces } = weigh(HUT, SIZE)
  assert.deepEqual(await unfold(await press(pieces)), pieces)
  await assert.rejects(unfold(await press('a'.repeat(5e6))), /too long/)
})

const HOME = P.id, hut = weigh(HUT, SIZE), cost = builds(hut.parts), data = await press(HUT)
const make = (v, who, m = {}, list = HUT) => v.builds(who, { title: 'Hut', size: SIZE, price: cost, parts: list, ...m }), works = async (v, who) => (await v.asks(who, { do: 'look' })).book.works

test('one builds on one’s own land, paid in SOL, and moves it for nothing', async () => {
  const v = await village(), told = []; v.office.stands = () => told.push(1)
  assert.equal(await make(v, 'ANN'), 'not yours')
  assert.equal(await v.trades('ANN', { do: 'buy', plot: HOME, price: P.buy * 1e6 }), 'done')
  assert.equal(await make(v, 'ANN', { price: 1 }), 'changed')
  assert.equal(await make(v, 'ANN', { at: [40, 0] }), 'no room')
  assert.equal(await make(v, 'ANN', {}, [{ do: 'box' }]), 'faulty')
  const had = v.net.has.get(ANN.at), purse = v.net.has.get(v.net.TREASURY); told.length = 0
  assert.equal(await make(v, 'ANN'), 'done'); assert.ok(told.length >= 1)
  assert.equal(v.net.has.get(v.net.TREASURY) - purse, cost); assert.equal(had - v.net.has.get(ANN.at), cost + 602550, 'and the deposit for the receipt')
  const [w] = await works(v, 'ANN'), kept = v.office.book.works[w.work]; assert.equal(w.title, 'Hut'); assert.equal(w.plot, HOME)
  const [receipt] = Object.values(v.net.works); assert.equal(receipt.print, kept.print)
  assert.equal(await printOf({ once: kept.once, plot: HOME, size: SIZE, data }), receipt.print, 'anybody can see that it is this hut')
  assert.deepEqual(v.office.book.built(), { [HOME]: `${w.work}.${kept.v}` })
  const { standing } = await v.asks('BEN', { do: 'works', plot: HOME }); assert.equal(standing.length, 1); assert.equal(standing[0].title, undefined, 'others see what stands there, not what it is called')
  // Moving it is free, and nobody else can.
  const move = { do: 'build', plot: HOME, work: w.work, at: [1, 0], turn: 0, price: 0 }
  assert.equal((await v.asks('BEN', move)).no, 'not yours')
  assert.equal((await v.asks('ANN', { ...move, price: 1 })).no, 'changed'); assert.equal((await v.asks('ANN', { ...move, turn: 2 })).no, undefined)
  // New pieces never come in for nothing, whatever the page says.
  const more = [...HUT.slice(1), { ...HUT[0], paint: 'blocks 808080' }], dear = changes(hut.parts, weigh(more, SIZE).parts)
  assert.ok(dear < cost / 2, `a change costs ${dear}, all of it ${cost}`)
  await v.parts('ANN', await press(more)); await v.asks('ANN', { ...move, size: SIZE, data: await press(more) }); assert.equal(v.office.book.works[w.work].data, data)
  assert.equal(await make(v, 'ANN', { work: w.work, price: 0 }, more), 'changed'); assert.equal(await make(v, 'ANN', { work: w.work, price: dear }, more), 'done')
  assert.deepEqual(await unfold(v.office.book.works[w.work].data), more); assert.equal(Object.keys(v.office.book.works).length, 1); assert.equal(Object.keys(v.net.works).length, 2)
  assert.equal((await v.asks('BEN', { do: 'clear', work: w.work })).no, 'not yours')
  assert.equal((await v.asks('ANN', { do: 'clear', work: w.work })).no, undefined)
  assert.deepEqual(v.office.book.works, {})
  assert.equal(Book.from(JSON.parse(v.office.text())).n, v.office.book.n)
})
test('when the rent ends it is packed away, and can be put up elsewhere', async () => {
  const v = await village(), q = PLOTS[1]
  await v.trades('BEN', { do: 'buy', plot: HOME, price: P.buy * 1e6 }); assert.equal(await make(v, 'BEN', { at: [-4, 0] }), 'done'); const own = (await works(v, 'BEN'))[0].work
  await v.trades('BEN', { do: 'offer', plot: HOME, sale: 0, rent: 3e6 }); assert.equal(await v.trades('ANN', { do: 'rent', plot: HOME, days: 2, price: 3e6 }), 'done')
  assert.equal((await v.asks('BEN', { do: 'pack', work: own })).no, 'not yours', 'while it is let nothing is taken away'); assert.equal(await make(v, 'BEN', { at: [4, 0] }), 'not yours')
  assert.equal(await make(v, 'ANN', { at: [4, 0], turn: 1 }), 'done'); const [w] = await works(v, 'ANN')
  assert.equal(v.office.book.on(HOME).length, 2)
  await v.later(2 * DAY + 120); await v.later(120)
  assert.deepEqual(v.office.book.on(HOME).map(([id]) => id), [own], 'what the owner built stays')
  assert.equal(v.office.book.works[w.work].plot, null)
  assert.equal(await v.trades('ANN', { do: 'rent', plot: q.id, days: 1, price: q.day * 1e6 }), 'done')
  assert.equal((await v.asks('ANN', { do: 'build', plot: q.id, work: w.work, at: [0, 0], turn: 0, price: 0 })).no, undefined)
  assert.equal(v.office.book.works[w.work].plot, q.id)
  // Sold land goes empty to its new owner.
  await v.trades('BEN', { do: 'offer', plot: HOME, sale: 50e6, rent: 0 }); assert.equal(await v.trades('ANN', { do: 'buy', plot: HOME, price: 50e6 }), 'done'); await v.later(120)
  assert.equal(v.office.book.on(HOME).length, 0); assert.equal(v.office.book.works[own].plot, null)
})
test('one person builds only so much, and a plot holds only so much', async () => {
  const v = await village(), { book } = v.office, me = ANN.at; await v.trades('ANN', { do: 'buy', plot: HOME, price: P.buy * 1e6 }); await make(v, 'ANN')
  const [first, one] = book.owned(me)[0], more = n => { for (let i = 0; i < n; i++) book.works['x' + Object.keys(book.works).length] = { ...one, at: [0, 0] } }
  more(STAND - 1); assert.equal(await make(v, 'ANN'), 'full')
  const [{ many, walls, mine }] = book.standing(HOME, me); assert.ok(many > 0 && walls > 0 && mine)
  const mineToo = await v.asks('ANN', { do: 'work', work: first }); assert.deepEqual((await unfold(mineToo.data)).length, HUT.length); assert.deepEqual(mineToo.size, SIZE)
  assert.equal((await v.asks('BEN', { do: 'work', work: first })).no, 'nonsense', 'one’s own pieces only'); assert.equal((await v.asks('ANN', { do: 'work', work: 'toString' })).no, 'nonsense')
  for (const [w] of book.on(HOME)) assert.equal((await v.asks('ANN', { do: 'pack', work: w })).no, undefined)
  more(HAVE - STAND); await v.later(61); assert.equal(await make(v, 'ANN'), 'many')
  // Room on the plot: what others built there counts.
  for (const [, x] of book.owned(me)) x.plot = null
  const w = book.works[first]; w.plot = HOME; w.many = triangles(P.at); assert.equal((await v.asks('ANN', { do: 'build', plot: HOME, work: book.owned(me)[1][0], at: [0, 0], turn: 0, price: 0 })).no, 'too much')
})
test('what was paid for stands, whatever happens on the way', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'works-'))
  try {
    let v; const net = await devnet({ clock: () => v?.time ?? 1.8e9, rich: [ANN.at, BEN.at] }); v = await village({ folder, net }); const ask = { title: 'Hut', size: SIZE, price: cost, parts: HUT }
    await v.trades('ANN', { do: 'buy', plot: HOME, price: P.buy * 1e6 })
    // Written down before it is sent, so a new start finds what the old one was waiting for.
    v.net.holds = true; let a = await v.orders('ANN', ask); assert.equal(a.paper.sum, cost); assert.match(a.once, /^[0-9a-f]{32}$/); assert.equal((await v.signs('ANN', a.paper)).no, undefined); while (!v.net.queue.length) await new Promise(r => setImmediate(r))
    assert.equal(Object.keys(JSON.parse(readFileSync(join(folder, 'land.json'))).orders).length, 1)
    assert.equal((await v.orders('ANN', ask)).no, 'writing', 'one after the other')
    net.time = v.time; v = await village({ folder, net, joined: false }); net.holds = false; net.runs()
    await v.later(20); await v.office.settles(); assert.equal(v.office.book.on(HOME).length, 1); assert.deepEqual(v.office.book.orders, {}); assert.equal((await works(v, 'ANN'))[0].title, 'Hut')
    // The land is sold in the meantime: it waits in the store.
    await v.later(70); net.holds = true; a = await v.orders('ANN', { ...ask, at: [1, 0] }); await v.signs('ANN', a.paper);
    while (!net.queue.length) await new Promise(r => setImmediate(r))
    const [order] = Object.keys(v.office.book.orders); net.runs(); const sold = net.plots[HOME]; net.plots[HOME] = { ...sold, owner: BEN.at, turn: sold.turn + 1 }; net.holds = false
    assert.equal(await v.ends('ANN'), 'done'); assert.ok(order); await v.later(20); assert.equal(v.office.book.on(HOME).length, 0); assert.equal((await works(v, 'ANN')).length, 2); assert.ok((await works(v, 'ANN')).every(w => !w.plot))
    net.plots[HOME] = { ...sold, turn: sold.turn + 2 }; await v.later(70)
    // Another wallet's paper, another sum, or a receipt for something else: nothing stands.
    a = await v.orders('ANN', ask); assert.equal((await v.asks('BEN', { do: 'send', tx: a.paper.tx })).no, 'late')
    const print = 'ab'.repeat(32), at = await workAt(ANN.at, print), { _, ...rest } = v.office.book.works[(await works(v, 'ANN'))[0].work], order2 = { ...rest, by: ANN.at, plot: HOME, sum: cost, time: v.time }, n = Object.keys(v.office.book.works).length
    for (const odd of [{ paid: cost - 1 }, { id: PLOTS[1].id }]) { v.office.book.orders[print] = { ...order2 }; net.works[at] = { print, builder: ANN.at, id: HOME, paid: cost, time: 1, ...odd }; assert.equal(await v.office.settles(), false); assert.deepEqual(v.office.book.orders, {}); assert.equal(Object.keys(v.office.book.works).length, n) }
    // What never comes is forgotten, but not while nobody knows.
    delete net.works[at]; v.office.book.orders[print] = { ...order2 }; v.time += 700; net.silent = true; await v.office.settles(); assert.equal(Object.keys(v.office.book.orders).length, 1)
    net.silent = false; await v.office.settles(); assert.deepEqual(v.office.book.orders, {})
  } finally { rmSync(folder, { recursive: true }) }
})
test('a refused payment leaves nothing standing, and says so', async () => {
  const v = await village(); await v.trades('ANN', { do: 'buy', plot: HOME, price: P.buy * 1e6 })
  const a = await v.orders('ANN', { title: 'Hut', size: SIZE, price: cost, parts: HUT }); v.net.paused = true; await v.signs('ANN', a.paper)
  assert.equal(await v.ends('ANN'), 'paused'); assert.deepEqual([v.office.book.orders, v.office.book.works], [{}, {}])
  v.net.paused = false; await v.later(61); v.net.has.set(ANN.at, cost); assert.equal(await make(v, 'ANN'), 'poor')
})
test('a street full of works stays within what a chip can take', () => {
  for (const p of PLOTS) assert.ok(triangles(p.at) >= 9000 && triangles(p.at) <= 36000, `${p.id}: ${triangles(p.at)}`)
})

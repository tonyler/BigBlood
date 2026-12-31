import test from 'node:test'
import assert from 'node:assert/strict'
import '../server/quiet.js'
import { Book, DAY, HAVE, HOUSE, STAND, START, plot } from '../src/game/land.js'
import { MOST, beds, builds, clears, fits, lay, lot, press, puts, raise, stands, triangles, unfold, weigh, changes } from '../src/game/works.js'
import { Kit, Plan } from '../src/world/kit.js'
import { Blocks, topAt } from '../src/world/blocks.js'
import { PLOTS } from '../src/world/plots.js'
import { Office } from '../server/land.js'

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
  assert.ok(builds(w.parts) > 20 && builds(w.parts) < 60, 'a hut costs ' + builds(w.parts))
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
    assert.ok(fits(p, place), p.id); assert.ok(!fits(p, { ...place, at: [l.wide / 2, 0] }), p.id); assert.ok(!fits(p, { ...place, size: [6, 40, 5] }), p.id)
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

const A = 'a'.repeat(32), B = 'b'.repeat(32), HOME = 'sunvale-r-006'
async function office() { let now = 1000; const told = []; const o = new Office({ clock: () => now, stands: () => told.push(1) }); clearInterval(o.looks); const ask = async (key, m) => o.hears({ key, ...m }, key[0]); return { o, told, ask, later: s => { now += s }, builds: async (key, m, list = HUT) => { const data = await press(list), of = Math.max(1, Math.ceil(data.length / 3500)); for (let i = 0; i < of; i++) await ask(key, { do: 'part', i, of, text: data.slice(i * 3500, i * 3500 + 3500) }); return ask(key, { do: 'build', pieces: 1, plot: HOME, at: [0, 0], turn: 0, size: SIZE, title: 'Hut', ...m }) } } }
const cost = builds(weigh(HUT, SIZE).parts)

test('one builds on one’s own land, for what it costs', async () => {
  const { o, told, ask, builds: make } = await office(), p = plot(HOME)
  assert.equal((await make(A, { price: cost })).no, 'not yours')
  await ask(A, { do: 'buy', plot: HOME, price: p.buy })
  assert.equal((await make(A, { price: 1 })).no, 'changed')
  assert.equal((await make(A, { price: cost, at: [9, 0] })).no, 'no room')
  assert.equal((await make(A, { price: cost }, [{ do: 'box' }])).no, 'faulty')
  assert.equal(told.length, 1, 'whose land it is now, said once'); told.length = 0
  const { book, no } = await make(A, { price: cost })
  assert.equal(no, undefined); assert.equal(book.tokens, START - p.buy - cost); assert.equal(told.length, 1)
  const [w] = book.works; assert.equal(w.title, 'Hut')
  assert.deepEqual(o.book.built(), { [HOME]: `${w.work}.${o.book.works[w.work].v}` })
  const { standing } = await ask(B, { do: 'works', plot: HOME }); assert.equal(standing.length, 1); assert.equal(standing[0].title, undefined, 'others see what stands there, not what it is called')
  // Moving it and changing it cost a little; nobody else can.
  assert.equal((await ask(B, { do: 'build', plot: HOME, work: w.work, at: [1, 0], turn: 0, price: 5 })).no, 'not yours')
  assert.equal((await ask(A, { do: 'build', plot: HOME, work: w.work, at: [1, 0], turn: 2, price: 5 })).no, undefined)
  const more = [...HUT.slice(1), { ...HUT[0], paint: 'blocks 808080' }], dear = changes(weigh(HUT, SIZE).parts, weigh(more, SIZE).parts)
  assert.ok(dear < cost / 2, `a change costs ${dear}, all of it ${cost}`)
  assert.equal((await make(A, { work: w.work, price: dear }, more)).no, undefined)
  const worth = o.book.works[w.work].worth
  assert.equal((await ask(B, { do: 'clear', work: w.work, price: clears(worth) })).no, 'not yours')
  assert.equal((await ask(A, { do: 'clear', work: w.work, price: clears(worth) })).no, undefined)
  assert.deepEqual(o.book.works, {})
  assert.equal(Book.from(JSON.parse(o.text())).n, o.book.n)
})
test('when the rent ends it is packed away, and can be put up elsewhere', async () => {
  const { o, ask, later, builds: make } = await office(), p = plot(HOME), q = plot('sunvale-r-005')
  await ask(B, { do: 'buy', plot: HOME, price: p.buy }); const own = (await make(B, { price: cost, at: [-4, 0] })).book.works[0].work
  await ask(B, { do: 'offer', plot: HOME, sale: null, rent: 3 })
  await ask(A, { do: 'rent', plot: HOME, days: 2, price: 3 })
  assert.equal((await ask(B, { do: 'pack', work: own })).no, 'not yours', 'while it is let nothing is taken away')
  const { book } = await make(A, { price: cost, at: [5, 0], turn: 1 }), [w] = book.works
  assert.equal(o.book.on(HOME).length, 2)
  later(2 * DAY + 1); o.tidies()
  assert.deepEqual(o.book.on(HOME).map(([id]) => id), [own], 'what the owner built stays')
  assert.equal(o.book.works[w.work].plot, null)
  await ask(A, { do: 'rent', plot: q.id, days: 1, price: q.day })
  assert.equal((await ask(A, { do: 'build', plot: q.id, work: w.work, at: [0, 0], turn: 0, price: puts(w.worth) })).no, undefined)
  assert.equal(o.book.works[w.work].plot, q.id)
  // Sold land goes empty to its new owner.
  await ask(B, { do: 'offer', plot: HOME, sale: 50, rent: null }); await ask(A, { do: 'buy', plot: HOME, price: 50 })
  assert.equal(o.book.on(HOME).length, 0); assert.equal(o.book.works[own].plot, null)
  assert.equal(HOUSE, 'sunvale')
})
test('one person builds only so much, and a plot holds only so much', async () => {
  const { o, ask, builds: make } = await office(), p = plot(HOME); await ask(A, { do: 'buy', plot: HOME, price: p.buy })
  const [me] = Object.keys(o.book.owners); o.book.owners[me].tokens = 1e6
  for (let i = 0; i < STAND; i++) assert.equal((await make(A, { price: cost })).no, undefined)
  assert.equal((await make(A, { price: cost })).no, 'full')
  const [{ many, walls, mine }] = o.book.standing(HOME, me); assert.ok(many > 0 && walls > 0 && mine)
  const first = o.book.owned(me)[0][0], { data, size } = await ask(A, { do: 'work', work: first }); assert.deepEqual((await unfold(data)).length, HUT.length); assert.deepEqual(size, SIZE)
  assert.equal((await ask(B, { do: 'work', work: first })).no, 'nonsense', 'one’s own pieces only'); assert.equal((await ask(A, { do: 'work', work: 'toString' })).no, 'nonsense')
  for (const [w] of o.book.on(HOME)) await ask(A, { do: 'pack', work: w })
  for (let i = STAND; i < HAVE; i++) { const { book, no } = await make(A, { price: cost }); assert.equal(no, undefined); await ask(A, { do: 'pack', work: book.works.find(w => w.plot).work }) }
  assert.equal((await make(A, { price: cost })).no, 'many')
  // Room on the plot: what others built there counts.
  const w = o.book.works[first]; w.plot = HOME; w.many = triangles(p.at); assert.equal((await ask(A, { do: 'build', plot: HOME, work: o.book.owned(me)[1][0], at: [0, 0], turn: 0, price: puts(o.book.owned(me)[1][1].worth) })).no, 'too much')
})
test('a street full of works stays within what a chip can take', () => {
  for (const p of PLOTS) assert.ok(triangles(p.at) >= 9000 && triangles(p.at) <= 36000, `${p.id}: ${triangles(p.at)}`)
})

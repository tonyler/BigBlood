import test from 'node:test'
import assert from 'node:assert/strict'
import '../server/quiet.js'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { base64, bytes } from '../src/game/chain.js'
import { SYSTEM, readTransaction, transaction } from '../src/game/pot.js'
import * as nft from '../src/game/buildings.js'
import { Book, DAY, HAVE, STAND } from '../src/game/land.js'
import { builds, changes, press, triangles, unfold, weigh } from '../src/game/works.js'
import { PLOTS } from '../src/world/plots.js'
import { keyIn } from '../server/buildings.js'
import { devnet, purse } from './devnet.js'
import { rent } from './masons.js'
import { ANN, BEN, CLEO, village } from './village.js'

const P = PLOTS[0], HOME = P.id, SIZE = [6.4, 5, 5.4]
const HUT = [
  { do: 'box', at: [0, -1, 0], size: [6, 1.1, 5], paint: 'blocks b8a98a' },
  { do: 'box', at: [0, 0.1, -2.4], size: [6, 2.6, 0.2], paint: 'plaster fff6e0' },
  { do: 'board', at: [0, 0.1, 2.4], points: [[-3, 0], [-0.8, 0], [-0.8, 2], [0.8, 2], [0.8, 0], [3, 0], [3, 2.6], [-3, 2.6]], thick: 0.2, paint: 'plaster fff6e0' },
  { do: 'group', n: 2, spin: 180, of: [{ do: 'box', at: [2.9, 0.1, 0], size: [0.2, 2.6, 4.6], paint: 'plaster fff6e0' }] },
  { do: 'box', at: [-1.4, 3.2, 0], size: [3.2, 0.12, 5], roll: 30, paint: 'tiles c8523c' },
  { do: 'box', at: [1.4, 3.2, 0], size: [3.2, 0.12, 5], roll: -30, paint: 'tiles c8523c' },
  { do: 'ball', at: [2.5, 0.5, 1.9], r: 0.3, paint: 'leaf 5f9a57' }
]
const hut = weigh(HUT, SIZE), cost = builds(hut.parts), data = await press(HUT), ask = { title: 'Hut', size: SIZE, price: cost, parts: HUT }
const make = (v, who, m = {}, list = HUT) => v.builds(who, { ...ask, parts: list, ...m }), works = async (v, who) => (await v.asks(who, { do: 'look' })).book.works, buys = (v, who, id = HOME, price = P.buy * 1e6) => v.trades(who, { do: 'buy', plot: id, price })
const only = v => Object.entries(v.net.records)[0], turn = () => new Promise(r => setImmediate(r)), queued = async net => { while (!net.queue.length) await turn() }
// Many small boxes, no two alike: a design that takes many parts to bring.
const big = n => Array.from({ length: n }, (_, i) => { const d = createHash('sha256').update('box ' + i).digest(), f = (k, most) => Math.round(d.readUInt16LE(k) / 65536 * most * 1000) / 1000; return { do: 'box', at: [f(0, 4) - 2, f(2, 3), f(4, 4) - 2], size: [.1 + f(6, .4), .1 + f(8, .4), .1 + f(10, .4)].map(x => Math.round(x * 1000) / 1000), turn: f(12, 90), paint: 'plaster ' + d.toString('hex').slice(40, 46) } })

test('a building is a token of whoever pays for it, with all its pieces on the chain', async () => {
  const v = await village(), told = []; v.office.stands = () => told.push(1)
  assert.equal(await make(v, 'ANN'), 'not yours'); assert.equal(await buys(v, 'ANN'), 'done')
  assert.equal(await make(v, 'ANN', { price: 1 }), 'changed'); assert.equal(await make(v, 'ANN', { at: [40, 0] }), 'no room'); assert.equal(await make(v, 'ANN', {}, [{ do: 'box' }]), 'faulty')
  const had = v.net.has.get(ANN.at), purse = v.net.has.get(v.net.TREASURY), office = v.net.has.get(v.buildings.me), length = bytes(data).length; told.length = 0
  assert.equal(await make(v, 'ANN'), 'done'); assert.ok(told.length >= 1)
  const [asset, record] = structuredClone(only(v)), print = createHash('sha256').update(bytes(data)).digest('hex'), lies = rent(126 + length) + rent(643) + rent(600) + 1.5e6 + nft.carriage(length)
  assert.equal(v.net.has.get(v.net.TREASURY) - purse, cost); assert.equal(had - v.net.has.get(ANN.at), cost + lies + 10000)
  const shown = (await v.asks('ANN', { do: 'look' })).book.chain.nft; assert.ok(shown.ready); assert.ok(Math.abs(nft.lays(length, shown.rate, true) - lies) < 1e5, 'the page can say so before')
  assert.equal(v.net.tokens[asset], ANN.at); assert.equal(record.plan.print, print); assert.deepEqual(record.plan.size, [6400, 5000, 5400]); assert.deepEqual(record.place, { plot: HOME, at: [0, 0], turn: 0, title: 'Hut' }); assert.equal(record.maker, ANN.at)
  const [w] = await works(v, 'ANN'), kept = v.office.book.works[w.work]; assert.equal(w.title, 'Hut'); assert.equal(w.plot, HOME); assert.equal(w.asset, asset); assert.equal(kept.print, print)
  // It stands at once, and the office brings the pieces.
  assert.deepEqual(v.office.book.built(), { [HOME]: `${w.work}.${kept.v}` }); assert.ok(await v.calm()); assert.equal(record.whole, 0); assert.equal(only(v)[1].whole, 1)
  const [d] = Object.values(v.net.designs); assert.deepEqual(await unfold(base64(d.raw)), HUT, 'anybody can read it there'); assert.equal((await works(v, 'ANN'))[0].writing, undefined)
  assert.equal(v.office.book.works[w.work].v, kept.v, 'nobody has to build it again for that'); assert.ok(v.net.has.get(v.buildings.me) >= office - 5000, 'whoever builds pays for the errands')
  const { standing } = await v.asks('BEN', { do: 'works', plot: HOME }); assert.equal(standing.length, 1); assert.equal(standing[0].asset, asset); assert.equal(standing[0].title, 'Hut'); assert.equal(standing[0].mine, undefined)
  assert.equal(Book.from(JSON.parse(v.office.text())).n, v.office.book.n); assert.equal(v.office.counts().buildings.nfts, 1)
  assert.equal(v.net.broke, undefined)
})
test('moved, renamed, packed away and taken down with one signature, and nobody else can', async () => {
  const v = await village(); await buys(v, 'ANN'); await make(v, 'ANN'); await v.calm(); const [{ work, asset }] = await works(v, 'ANN'), move = { do: 'move', work, plot: HOME, at: [1, 0], turn: 2 }, is = () => v.net.records[asset].place
  assert.equal(await v.works('BEN', move), 'not yours'); assert.equal(await v.works('BEN', { do: 'scrap', work }), 'not yours'); assert.equal(await v.works('BEN', { do: 'editors', work, editors: [BEN.at] }), 'not yours')
  const sol = v.net.has.get(ANN.at); assert.equal(await v.works('ANN', { ...move, title: 'House' }), 'done'); assert.equal(sol - v.net.has.get(ANN.at), 10000, 'only the fee'); assert.deepEqual(is(), { plot: HOME, at: [1000, 0], turn: 2, title: 'House' })
  const w = v.office.book.works[work]; assert.deepEqual([w.at, w.turn, w.title], [[1, 0], 2, 'House'])
  assert.equal(await v.works('ANN', { ...move, at: [30, 0] }), 'no room'); assert.equal(await v.works('ANN', { ...move, at: ['x'] }), 'no room'); assert.equal(await v.works('ANN', { ...move, work: 'toString' }), 'nonsense')
  // New pieces never come in for nothing, whatever the page says.
  const more = [...HUT.slice(1), { ...HUT[0], paint: 'blocks 808080' }], dear = changes(hut.parts, weigh(more, SIZE).parts); assert.ok(dear < cost / 2)
  await v.parts('ANN', await press(more)); await v.works('ANN', { ...move, size: SIZE, data: await press(more) }); assert.equal(v.office.book.works[work].data, data)
  assert.equal(await make(v, 'ANN', { work, price: 0 }, more), 'changed'); await v.later(61)
  assert.equal(await make(v, 'ANN', { work, price: dear }, more), 'done'); assert.ok(await v.calm()); assert.deepEqual(await unfold(v.office.book.works[work].data), more); assert.equal(Object.keys(v.net.designs).length, 1, 'the old one makes way'); assert.equal(v.net.records[asset].edition, 2)
  assert.equal(await v.works('ANN', { do: 'move', work, plot: null }), 'done'); assert.equal(is().plot, null); assert.equal(v.office.book.on(HOME).length, 0); assert.equal((await works(v, 'ANN'))[0].plot, null); assert.equal(await v.works('ANN', { do: 'move', work, plot: null }), 'nonsense')
  const was = v.net.has.get(ANN.at); const back = rent(643) + rent(126 + v.net.records[asset].plan.length); assert.equal(await v.works('ANN', { do: 'scrap', work }), 'done'); assert.deepEqual([v.office.book.works, v.net.records, v.net.designs], [{}, {}, {}]); assert.ok(v.net.has.get(ANN.at) >= was + back - 5000, `the deposits come back: ${v.net.has.get(ANN.at) - was} of ${back}`)
  assert.equal(v.net.broke, undefined)
})
test('whoever is on the list may change it where it stands, and nothing else; the list ends with the owner', async () => {
  const v = await village(); await buys(v, 'ANN'); await make(v, 'ANN'); await v.calm(); const [{ work, asset }] = await works(v, 'ANN'), move = { do: 'move', work, plot: HOME, at: [1, 0], turn: 0 }
  for (const editors of [[ANN.at], [BEN.at, BEN.at], ['x'], 'x', Array.from({ length: 9 }, (_, i) => purse(30 + i).at)]) assert.equal(await v.works('ANN', { do: 'editors', work, editors }), 'bad editors')
  assert.equal(await v.works('ANN', { do: 'editors', work, editors: [BEN.at] }), 'done'); assert.deepEqual(v.net.records[asset].editors, [BEN.at]); assert.deepEqual((await works(v, 'ANN'))[0].editors, [BEN.at])
  const { standing: [s] } = await v.asks('BEN', { do: 'works', plot: HOME }); assert.equal(s.may, 1); assert.equal(s.mine, undefined); assert.equal((await v.asks('BEN', { do: 'work', work })).data, data)
  assert.equal(await v.works('BEN', move), 'done'); assert.equal(await v.works('CLEO', move), 'not yours')
  const more = [...HUT, { do: 'box', at: [0, 3.8, 0], size: [.3, .2, .3], paint: 'ffffff' }], dear = changes(hut.parts, weigh(more, SIZE).parts), sol = v.net.has.get(ANN.at)
  assert.equal(await make(v, 'BEN', { work, price: dear, at: [1, 0] }, more), 'done'); assert.ok(await v.calm()); assert.equal(v.net.has.get(ANN.at) - sol, rent(126 + bytes(data).length), 'whoever changes it pays, and the owner has the old deposit back'); assert.equal(v.net.tokens[asset], ANN.at)
  await v.later(61); for (const no of [{ do: 'move', work, plot: null }, { do: 'scrap', work }, { do: 'editors', work, editors: [] }]) assert.equal(await v.works('BEN', no), 'not yours')
  await buys(v, 'BEN', PLOTS[1].id, PLOTS[1].buy * 1e6); assert.equal(await v.works('BEN', { ...move, plot: PLOTS[1].id }), 'not yours')
  // Given to somebody else in any wallet or shop: it is packed away, and stands on the new owner's land if they like.
  v.net.tokens[asset] = CLEO.at; await v.later(61); await v.calm(); assert.equal(v.net.records[asset].place.plot, null); assert.equal(v.office.book.on(HOME).length, 0); assert.deepEqual(await works(v, 'ANN'), [])
  assert.deepEqual((await works(v, 'CLEO'))[0].editors, []); assert.equal(await v.works('BEN', move), 'not yours')
  await buys(v, 'CLEO', PLOTS[2].id, PLOTS[2].buy * 1e6); assert.equal(await v.works('CLEO', { do: 'move', work, plot: PLOTS[2].id, at: [0, 0], turn: 0 }), 'done'); assert.equal(v.office.book.on(PLOTS[2].id).length, 1)
  assert.equal(v.net.broke, undefined)
})
test('when the rent ends it is packed away, and can be put up elsewhere', async () => {
  const v = await village(), q = PLOTS[1]
  await buys(v, 'BEN'); assert.equal(await make(v, 'BEN', { at: [-4, 0] }), 'done'); const own = (await works(v, 'BEN'))[0].work
  await v.trades('BEN', { do: 'offer', plot: HOME, sale: 0, rent: 3e6 }); assert.equal(await v.trades('ANN', { do: 'rent', plot: HOME, days: 2, price: 3e6 }), 'done')
  for (const a of [{ do: 'move', work: own, plot: null }, { do: 'scrap', work: own }]) assert.equal(await v.works('BEN', a), 'not yours', 'while it is let nothing is taken away'); assert.equal(await make(v, 'BEN', { at: [4, 0] }), 'not yours')
  assert.equal(await make(v, 'ANN', { at: [4, 0], turn: 1 }), 'done'); const [w] = await works(v, 'ANN'); assert.equal(v.office.book.on(HOME).length, 2)
  await v.later(2 * DAY + 120); await v.later(120); assert.ok(await v.calm())
  assert.deepEqual(v.office.book.on(HOME).map(([id]) => id), [own], 'what the owner built stays'); assert.equal(v.office.book.works[w.work].plot, null); assert.equal(v.net.records[w.asset].place.plot, null, 'on the chain too')
  assert.equal(await v.trades('ANN', { do: 'rent', plot: q.id, days: 1, price: q.day * 1e6 }), 'done'); assert.equal(await v.works('ANN', { do: 'move', plot: q.id, work: w.work, at: [0, 0], turn: 0 }), 'done'); assert.equal(v.office.book.works[w.work].plot, q.id)
  // Sold land goes empty to its new owner.
  await v.trades('BEN', { do: 'offer', plot: HOME, sale: 50e6, rent: 0 }); assert.equal(await buys(v, 'ANN', HOME, 50e6), 'done'); await v.later(120)
  assert.equal(v.office.book.on(HOME).length, 0); assert.equal(v.office.book.works[own].plot, null); assert.equal(v.net.broke, undefined)
})
test('one person builds only so much, and a plot holds only so much', async () => {
  const v = await village(), { book } = v.office, me = ANN.at; await buys(v, 'ANN'); await make(v, 'ANN'); await v.calm(); v.buildings.looks = async () => {}
  const [first, one] = book.owned(me)[0], more = n => { for (let i = 0; i < n; i++) { const k = 'x' + Object.keys(book.works).length; book.works[k] = { ...one, asset: k, at: [0, 0] } } }
  more(STAND - 1); assert.equal(await make(v, 'ANN'), 'full')
  const mine = await v.asks('ANN', { do: 'work', work: first }); assert.deepEqual(mine.size, SIZE); assert.equal((await v.asks('BEN', { do: 'work', work: first })).no, 'nonsense', 'one’s own pieces only'); assert.equal((await v.asks('ANN', { do: 'work', work: 'toString' })).no, 'nonsense')
  more(HAVE - STAND); for (const [, x] of book.owned(me)) x.plot = null; assert.equal(await make(v, 'ANN'), 'many')
  const w = book.works[first]; w.plot = HOME; w.many = triangles(P.at); assert.equal(await v.works('ANN', { do: 'move', plot: HOME, work: book.owned(me)[1][0], at: [0, 0], turn: 0 }), 'too much')
})
test('what was paid for stands, whatever happens on the way', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'works-'))
  try {
    let v; const net = await devnet({ clock: () => v?.time ?? 1.8e9, rich: [ANN.at, BEN.at] }); v = await village({ folder, net }); await buys(v, 'ANN')
    assert.equal(statSync(join(folder, 'office-key.pem')).mode & 0o777, 0o600); const { me } = v.buildings
    // Written down before it is sent, so a new start finds what the old one was waiting for.
    net.holds = true; let a = await v.orders('ANN', ask); assert.equal(a.paper.sum, cost); assert.equal((await v.signs('ANN', a.paper)).no, undefined); await queued(net)
    assert.equal(Object.keys(JSON.parse(readFileSync(join(folder, 'land.json'))).orders).length, 1); assert.equal((await v.orders('ANN', ask)).no, 'writing', 'one after the other')
    net.time = v.time; v = await village({ folder, net, joined: false }); assert.equal(v.buildings.me, me, 'the key stays'); net.holds = false; await net.runs()
    await v.later(20); assert.ok(await v.calm()); assert.equal(v.office.book.on(HOME).length, 1); assert.deepEqual(v.office.book.orders, {}); assert.equal((await works(v, 'ANN'))[0].title, 'Hut')
    // The land is sold in the meantime: it waits in the store.
    await v.later(70); net.holds = true; a = await v.orders('ANN', { ...ask, at: [1, 0] }); await v.signs('ANN', a.paper); await queued(net); await net.runs()
    const sold = net.plots[HOME]; net.plots[HOME] = { ...sold, owner: BEN.at, turn: sold.turn + 1 }; net.holds = false
    assert.equal(await v.ends('ANN'), 'done'); await v.later(20); assert.ok(await v.calm()); assert.equal(v.office.book.on(HOME).length, 0); assert.equal((await works(v, 'ANN')).length, 2)
    // A book that was lost: all of it is on the chain.
    net.time = v.time; rmSync(join(folder, 'land.json')); v = await village({ folder, net, joined: false }); await v.buildings.finds(); const all = Object.values(v.office.book.works); assert.equal(all.length, 2); for (const w of all) { assert.equal(w.data, data); assert.equal(w.by, ANN.at); assert.equal(w.many, hut.triangles) }
    // What never comes is forgotten, but not while nobody knows.
    v.office.book.orders['x.1'] = { ...all[0], plot: HOME, asset: purse(77).at, edition: 1, sum: cost, time: v.time }; net.silent = true; await v.later(700); assert.equal(Object.keys(v.office.book.orders).length, 1); net.silent = false; await v.later(700); await v.buildings.looks(); assert.deepEqual(v.office.book.orders, {})
    assert.equal(net.broke, undefined)
  } finally { rmSync(folder, { recursive: true }) }
})
test('a refused payment leaves nothing standing, and says so', async () => {
  const v = await village(); await buys(v, 'ANN'); const a = await v.orders('ANN', ask); v.net.paused = true; await v.signs('ANN', a.paper)
  assert.equal(await v.ends('ANN'), 'paused'); assert.deepEqual([v.office.book.orders, v.office.book.works, v.net.records], [{}, {}, {}])
  await v.later(61); assert.equal(await make(v, 'ANN'), 'paused'); v.net.paused = false; await v.later(61); v.net.has.set(ANN.at, cost + 2e6); assert.equal(await make(v, 'ANN'), 'poor', 'the deposit counts')
})
test('the office signs nothing but what it has read', async () => {
  const v = await village(); await buys(v, 'ANN'); const { me } = v.buildings
  const fresh = () => v.orders('ANN', ask), turned = f => tx => { const t = readTransaction(tx); return ANN.signs(transaction({ payer: ANN.at, steps: f(t.steps), blockhash: t.blockhash })) }
  const pays = [{ program: SYSTEM, keys: [{ address: me, signs: true, writes: true }, { address: ANN.at, signs: false, writes: true }], data: Uint8Array.from([2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]) }]
  let a = await fresh(); assert.equal((await v.signs('ANN', a.paper, turned(s => [...s, ...pays]))).no, 'wallet changed', 'not its own money')
  a = await fresh(); assert.equal((await v.signs('ANN', a.paper, turned(([s]) => [{ ...s, data: s.data.map((b, i) => i === s.data.length - 8 ? b ^ 1 : b) }]))).no, 'wallet changed', 'not another price')
  a = await fresh(); assert.equal((await v.signs('ANN', a.paper, tx => { const t = tx.slice(); t[5] ^= 1; return t })).no, 'not signed'); assert.equal((await v.asks('BEN', { do: 'send', tx: a.paper.tx })).no, 'late')
  assert.deepEqual([v.net.records, v.office.book.orders], [{}, {}])
  // Somebody else has taken the place before it was signed.
  await v.later(61); a = await fresh(); const other = await fresh(); assert.equal((await v.signs('ANN', other.paper)).no, undefined); assert.equal((await v.signs('ANN', a.paper)).no, 'late'); assert.equal(await v.ends('ANN'), 'done')
  // An office the contract does not know builds nothing.
  v.net.office = purse(99).at; await v.later(61); assert.equal(await make(v, 'ANN', { at: [1, 0] }), 'not known'); assert.ok(v.log.some(l => /another office/.test(l))); assert.ok(!v.log.some(l => l.includes('PRIVATE')))
})
test('a long design comes in many parts, whatever goes wrong on the way', async () => {
  const v = await village(), list = big(480), made = weigh(list, [6, 6, 6]), long = await press(list), length = bytes(long).length; assert.deepEqual(made.wrong, []); assert.ok(length > 10240, `${length}`); assert.ok(length < nft.LONGEST)
  const q = PLOTS.reduce((a, b) => triangles(b.at) > triangles(a.at) ? b : a), raw = bytes(long); assert.equal(await buys(v, 'ANN', q.id, q.buy * 1e6), 'done'); let n = 0; const tries = v.net.tries; v.net.tries = async tx => readTransaction(tx).payer === v.buildings.me && ++n % 5 === 2 ? { InstructionError: [0, 'Gone'] } : tries(tx)
  assert.equal(await make(v, 'ANN', { size: [6, 6, 6], price: builds(made.parts), plot: q.id }, list), 'done'); assert.ok(await v.calm(), JSON.stringify(v.log)); const [d] = Object.values(v.net.designs); assert.deepEqual(d.raw, raw)
})
test('a token that was burned in a wallet is swept up, and one that is gone is forgotten', async () => {
  const v = await village(); await buys(v, 'ANN'); await make(v, 'ANN'); await v.calm(); const [asset] = only(v), was = v.net.has.get(ANN.at)
  v.net.tokens[asset] = null; await v.later(20); for (let i = 0; i < 2000 && Object.keys(v.net.records).length; i++) await turn(); await v.later(20); assert.deepEqual((v.log ?? []).filter(l => l.startsWith('trouble')), [])
  assert.deepEqual([v.net.records, v.net.designs, v.office.book.works], [{}, {}, {}]); assert.ok(v.net.has.get(ANN.at) > was)
})
test('a building taken away by hand stays away until it looks different, and its card says what it is', async () => {
  const v = await village(); await buys(v, 'ANN'); await make(v, 'ANN'); await v.calm(); const [{ work, asset }] = await works(v, 'ANN'), got = url => { let out; const a = { writeHead(s, h) { out = { s, h }; return this }, end(t) { out.t = t } }; return v.buildings.hand({ url, method: 'GET' }, a) && { ...out, t: JSON.parse(out.t) } }
  const card = got(`/valley/building/${asset}.json`); assert.equal(card.s, 200); assert.equal(card.h['access-control-allow-origin'], '*'); assert.equal(card.t.name, 'Hut'); assert.ok(card.t.attributes.some(t => t.value === P.name)); assert.match(got('/valley/building/collection.json').t.name, /Sunvale/); assert.equal(got(`/valley/building/${ANN.at}.json`).s, 404); for (const url of ['/valley/building/../x.json', '/land', '/valley/1', `/valley/building/${asset}`]) assert.equal(got(url), false)
  assert.ok(v.office.away(work)); assert.equal(v.office.book.on(HOME).length, 0); await v.later(70); assert.equal(v.office.book.on(HOME).length, 0); assert.equal(await v.works('ANN', { do: 'move', work, plot: HOME, at: [1, 0], turn: 0 }), 'done'); assert.equal(v.office.book.on(HOME).length, 0); assert.equal((await works(v, 'ANN'))[0].away, 1)
  const more = [...HUT, { do: 'box', at: [0, 3.8, 0], size: [.3, .2, .3], paint: 'ffffff' }]; assert.equal(await make(v, 'ANN', { work, price: changes(hut.parts, weigh(more, SIZE).parts) }, more), 'done'); assert.equal(v.office.book.on(HOME).length, 1)
})
test('the key of the office is made once', () => {
  const folder = mkdtempSync(join(tmpdir(), 'key-')); try { const a = keyIn(folder), b = keyIn(folder); assert.ok(a.equals(b)); assert.ok(!keyIn(null).equals(a)) } finally { rmSync(folder, { recursive: true }) }
})
test('every step fits into a transaction, and what is signed is that step alone', async () => {
  const id = 'ab'.repeat(16), title = '𝒜'.repeat(40), who = ANN.at, office = BEN.at, own = purse(50).at, place = { plot: 'sunvale-r-017', at: [-12345, 200000], turn: 3, title }, plan = await nft.planOf(data, SIZE), asset = await nft.assetAt(id), blockhash = own, size = s => transaction({ payer: who, steps: [s], blockhash }).length
  const each = { build: { id, sum: cost }, rebuild: { asset, turn: 3, edition: 2, stale: CLEO.at, sum: cost }, alter: { asset, turn: 3 }, editors: { asset, turn: 3, editors: Array.from({ length: 8 }, (_, i) => purse(60 + i).at) }, scrap: { asset, turn: 3, edition: 3, wholeEdition: 2, whole: CLEO.at, open: BEN.at } }
  for (const [does, more] of Object.entries(each)) {
    const step = await nft.deedOf({ do: does, who, office, purse: own, place, plan, ...more }), tx = transaction({ payer: who, steps: [step], blockhash }); assert.ok(size(step) <= 1232 - 60, `${does}: ${size(step)}`)
    assert.ok(nft.agreed(tx, step, who, true), does); assert.equal(nft.agreed(tx, step, CLEO.at), null); assert.equal(nft.agreed(transaction({ payer: who, steps: [step, step], blockhash }), step, who), null)
    for (const i of [0, 9, step.data.length - 1]) { const bent = { ...step, data: step.data.map((b, k) => k === i ? b ^ 1 : b) }; assert.equal(nft.agreed(transaction({ payer: who, steps: [bent], blockhash }), step, who), null) }
    const keys = step.keys.map((k, i) => i === 1 ? { ...k, address: purse(90).at } : k); assert.equal(nft.agreed(transaction({ payer: who, steps: [{ ...step, keys }], blockhash }), step, who), null)
  }
  for (const p of nft.parts(new Uint8Array(45000))) assert.ok(transaction({ payer: office, steps: [nft.say.write({ office, record: own, design: asset, ...p })], blockhash }).length <= 1232)
  for (const bad of [{ plot: 'x y' }, { title: '' }, { title: 'x'.repeat(41) }, { at: [1.5, 0] }, { turn: 4 }]) await assert.rejects(nft.deedOf({ do: 'alter', who, office, asset, turn: 1, place: { ...place, ...bad } }))
})

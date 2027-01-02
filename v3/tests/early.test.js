// Land from the time of the play tokens, handed over by the admin's script (contracts/land/early.mjs), on a made-up Devnet.
import test from 'node:test'
import assert from 'node:assert/strict'
import { toSign } from '../src/game/pot.js'
import { Book } from '../src/game/land.js'
import { readDeed } from '../src/game/deeds.js'
import { PLOTS } from '../src/world/plots.js'
import { Solana } from '../server/solana.js'
import { Registry } from '../server/registry.js'
import { Deeds } from '../server/deeds.js'
import { early, papers, plan, runs } from '../../contracts/land/early.mjs'
import { devnet, purse } from './devnet.js'

const ids = PLOTS.map(p => p.id), [A, B, C, D, E, F] = ids, DAY = 86400
const ANN = purse(1).at, BEN = purse(2).at, BROKE = purse(3).at, NOBODY = 'a1'.repeat(10), OTHER = 'b2'.repeat(10)
const boss = purse(201), admin = { at: boss.at, signs: m => { const tx = Uint8Array.from([1, ...new Uint8Array(64), ...m]); return boss.signs(tx).subarray(1, 65) } }
const own = (owner, more) => ({ owner, sale: null, rent: null, guest: null, until: 0, ...more })

// Ann has a wallet; what she owns in B is let to somebody for two more days. Nobody has none. Broke has one that is not on Devnet yet. F, the game's, is let too.
async function place(more = {}) {
  const v = { time: 1.8e9 }, clock = () => v.time, net = await devnet({ clock, rich: [ANN, BEN, boss.at] }); net.plots = {}
  const book = new Book({ plots: { [A]: own(ANN), [B]: own(ANN, { guest: NOBODY, until: v.time + 2 * DAY }), [C]: own(NOBODY, { sale: 90 }), [D]: own(BROKE), [F]: own('sunvale', { guest: OTHER, until: v.time + DAY }) } })
  const chain = new Solana({ fetch: net.fetch, clock, sleep: async s => { v.time += s } }), lines = [], go = async o => { lines.length = 0; const fine = await runs({ book, chain, clock, writes: l => lines.push(l), ...more, ...o }); v.time += 30; return fine }
  const of = id => lines.find(l => l.startsWith(id)) ?? ''
  return Object.assign(v, { clock, net, book, chain, lines, go, of })
}

test('without a key it only says what it would do', async () => {
  const v = await place(); assert.equal(await v.go(), true); assert.equal(v.net.sent.length, 0); assert.equal(v.lines.length, PLOTS.length + 1); assert.match(v.lines.at(-1), /^5 transactions, not sent/)
  assert.deepEqual(v.net.plots, {})
})

test('before the switch the plots are made, and nothing is for sale', async () => {
  const v = await place(); assert.equal(await v.go({ admin }), true); assert.equal(Object.keys(v.net.plots).length, PLOTS.length); assert.ok(Object.values(v.net.plots).every(p => !p.sale && !p.rent && !p.owner && p.turn === 0))
  const { length } = v.net.sent; assert.equal(await v.go({ admin }), true); assert.equal(v.lines.at(-1), 'Nothing to do.'); assert.equal(v.net.sent.length, length); assert.match(v.of(A), /taken/)
})

test('after it who has a wallet gets the land, and everybody else keeps what they have', async () => {
  const v = await place(), { net } = v; await v.go({ admin }); assert.equal(await v.go({ admin, switched: true }), true)
  assert.equal(net.plots[A].owner, ANN); assert.equal(net.plots[A].sale, 0); assert.equal(net.has.get(net.TREASURY), 1e9 + 1e6)
  // A guest from before stays, also when the owner of the plot has a wallet.
  assert.equal(net.plots[B].owner, null); assert.match(v.of(B), /waits until 2027-01-17T08:02Z/); assert.match(v.of(F), /waits until 2027-01-16T08:02Z/); assert.match(v.of(C), /no wallet/); assert.match(v.of(D), /needs a little test SOL/)
  for (const id of [B, C, D, F]) assert.deepEqual([net.plots[id].sale, net.plots[id].rent, net.plots[id].owner, net.plots[id].turn], [0, 0, null, 0], id)
  const e = PLOTS.find(p => p.id === E); assert.deepEqual([net.plots[E].sale, net.plots[E].rent], [e.buy * 1e6, e.day * 1e6])
  let { length } = net.sent; await v.go({ admin, switched: true }); assert.equal(v.lines.at(-1), 'Nothing to do.'); assert.equal(net.sent.length, length)
  // One rent ends, and a little later the referee has counted it too. Then the plot goes on offer, and the other waits on.
  v.time = 1.8e9 + DAY + 60; await v.go({ admin, switched: true }); assert.equal(net.plots[F].sale, 0); v.time = 1.8e9 + DAY + 130; await v.go({ admin, switched: true }); assert.ok(net.plots[F].sale > 0); assert.equal(net.plots[B].owner, null)
  net.has.set(BROKE, 5e6); v.book.joins(NOBODY, BEN, 'Ben'); await v.go({ admin, switched: true }); assert.equal(net.plots[D].owner, BROKE); assert.equal(net.plots[C].owner, BEN)
  v.time = 1.8e9 + 2 * DAY + 130; await v.go({ admin, switched: true }); assert.equal(net.plots[B].owner, ANN); ({ length } = net.sent); await v.go({ admin, switched: true }); assert.equal(net.sent.length, length)
})

test('the office shows a guest from before until the last day, whatever the script does', async () => {
  const v = await place(); await v.go({ admin }); const registry = new Registry({ ids, chain: v.chain, clock: v.clock }), deeds = new Deeds({ registry, clock: v.clock }), kept = deeds.takes(v.book), works = { by: NOBODY, plot: B }
  kept.works.w1 = works
  for (const day of [0, 1, 1.9]) { v.time = 1.8e9 + day * DAY; await v.go({ admin, switched: true, over: true }); await registry.fresh(); kept.tidies(deeds.when); assert.equal(kept.at(B, v.time).guest, NOBODY); assert.equal(works.plot, B) }
  v.time = 1.8e9 + 2 * DAY + 130; await v.go({ admin, switched: true }); await registry.fresh(); kept.tidies(deeds.when); assert.equal(kept.at(B, v.time).owner, ANN); assert.equal(works.plot, null)
})

test('when the time is over, land without a wallet goes back on offer; one who only needs test SOL keeps it', async () => {
  const v = await place(); await v.go({ admin }); await v.go({ admin, switched: true, over: true }); assert.ok(v.net.plots[C].sale > 0); assert.equal(v.net.plots[D].sale, 0)
  // What has an owner or a guest on the chain is left alone for ever.
  Object.assign(v.net.plots[C], { guest: BEN, until: v.time + DAY, turn: 2 }); v.net.plots[D].owner = BEN; const was = structuredClone(v.net.plots); await v.go({ admin, switched: true }); assert.deepEqual(v.net.plots, was); assert.match(v.of(C), /on the chain/)
})

test('a price on land that somebody has is taken off again', async () => {
  const v = await place(); await v.go({ admin }); for (const id of [B, D]) Object.assign(v.net.plots[id], { sale: 5e6, turn: 1 }); await v.go({ admin, switched: true })
  for (const id of [B, D]) { assert.equal(v.net.plots[id].sale, 0); assert.match(v.of(id), /off the market: waits/) }
})

test('it stops for a wrong key, one wallet for two things, a pause, an odd plot, and when nobody knows', async () => {
  const v = await place(); await assert.rejects(v.go({ admin: { ...admin, at: ANN } }), /not the admin/); await v.go({ admin })
  v.net.paused = true; await v.go({ admin, switched: true }); assert.match(v.of(A), /end of the pause/); assert.equal(v.net.plots[A].owner, null); v.net.paused = false
  v.net.odd[v.net.at[A]] = { owner: ANN, lamports: 5, executable: false, data: ['', 'base64'] }; await v.go({ admin, switched: true }); assert.match(v.of(A), /by hand/); delete v.net.odd[v.net.at[A]]
  // Somebody is faster than the script: the whole hand-over is off, and the next run sees it.
  const sees = v.net.fetch, was = v.net.does; v.net.does = d => { v.net.does = was; v.net.plots[A].turn++; return was(d) }; assert.equal(await v.go({ admin, switched: true }), false); assert.match(v.lines.find(l => /NOT DONE/.test(l)), /changed/); assert.equal(v.net.plots[A].owner, null)
  assert.equal(await v.go({ admin, switched: true }), true); assert.equal(v.net.plots[A].owner, ANN); assert.equal(v.net.fetch, sees)
  v.net.silent = true; await assert.rejects(v.go({ admin, switched: true }))
  await assert.rejects(papers({ deeds: [{ id: A, do: 'hand', turn: 0, to: ANN }] }, { admin: BEN, treasury: BEN }), /the same/)
})

test('land of the admin needs no giving, and a player’s page takes none of these papers for its own', async () => {
  const v = await place(); v.book.plots[A].owner = boss.at; await v.go({ admin }); await v.go({ admin, switched: true }); assert.equal(v.net.plots[A].owner, boss.at); assert.deepEqual(early(v.book, v.time).sort(), [boss.at, ANN, BROKE].sort())
  const p = plan({ book: new Book(), land: { now: 1, odd: [], plots: {}, book: {} }, purses: new Set(), now: 1 }), all = await papers(p, { admin: boss.at, treasury: BEN }), { transaction } = await import('../src/game/pot.js')
  for (const { steps } of all) { const tx = transaction({ payer: boss.at, steps, blockhash: ANN }); assert.ok(tx.length < 1232 && toSign(tx).length); assert.equal(readDeed(tx), null) }
})

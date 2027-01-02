// A village whose land is kept on the made-up Devnet (devnet.js), for the tests of the office and of its sheet.
import assert from 'node:assert/strict'
import { base64, bytes } from '../src/game/chain.js'
import { letter } from '../src/game/letter.js'
import { PLOTS } from '../src/world/plots.js'
import { Deeds } from '../server/deeds.js'
import { builds, press, weigh } from '../src/game/works.js'
import { Office, who } from '../server/land.js'
import { Registry } from '../server/registry.js'
import { Solana } from '../server/solana.js'
import { devnet, purse } from './devnet.js'

export const PAGE = 'http://localhost:8080', DAY = 86400, [ANN, BEN, CLEO, POOR] = [11, 12, 13, 14].map(purse), KEY = { ANN: '1'.repeat(32), BEN: '2'.repeat(32), CLEO: '3'.repeat(32), POOR: '4'.repeat(32), NONE: '5'.repeat(32) }, WHO = { ANN, BEN, CLEO, POOR }
const P = PLOTS[0], ids = PLOTS.map(p => p.id)
// The office with such a Devnet behind it, and four who have shown their wallets. POOR has no money in it.
export async function village({ folder = null, seed = null, net, time = 1.8e9, joined = true } = {}) {
  const v = { time, folder }, clock = () => v.time
  v.net = net ?? await devnet({ clock: () => v.time, rich: [ANN, BEN, CLEO].map(w => w.at) }); if (net) v.time = net.time ?? time
  // The loop that waits for the chain goes on by itself, and with it the time;
  // `slow`: and not at once, or a quick computer has waited it all out before a page has looked.
  const sleep = async s => { v.time += s; await new Promise(r => v.slow ? setTimeout(r, 20) : setImmediate(r)) }
  v.opens = () => {
    const chain = new Solana({ fetch: (...a) => v.net.fetch(...a), clock, sleep, wait: .2 })
    v.deeds = new Deeds({ registry: new Registry({ ids, chain, clock }), folder, clock }); v.office = new Office({ folder, seed, clock, deeds: v.deeds }); clearInterval(v.office.looks)
  }
  v.opens()
  v.asks = (who, m) => v.office.hears({ key: KEY[who], ...m }, who[0] + who.slice(1).toLowerCase(), 'home of ' + who)
  v.joins = async who => { const { once, now } = await v.asks(who, { do: 'once' }), at = Math.round(now), a = WHO[who].at; return v.asks(who, { do: 'sign', once, at, page: PAGE, address: a, signature: WHO[who].letter(letter({ page: PAGE, address: a, once, at })) }) }
  v.sees = async (who, id = P.id) => (await v.asks(who, { do: 'look' })).book.plots[id]
  // All of it: paper, wallet, sent, and how it ended.
  v.trades = async (who, ask, bends = tx => tx) => {
    const turn = (await v.sees(who, ask.plot)).turn, a = await v.asks(who, { do: 'paper', ask: { turn, ...ask } }); if (a.no) return a.no
    const s = await v.asks(who, { do: 'send', tx: base64(bends(WHO[who].signs(bytes(a.paper.tx)))) }); if (s.no) return s.no
    assert.equal(s.book.chain.deed.how, 'writing'); return v.ends(who)
  }
  // And all of it for a building: its pieces in parts, and then the same. `pays`: another price than the office would say.
  v.parts = async (who, data) => { const of = Math.ceil(data.length / 3500); for (let i = 0; i < of; i++) assert.deepEqual(await v.asks(who, { do: 'part', i, of, text: data.slice(i * 3500, i * 3500 + 3500) }), { got: i }) }
  v.orders = async (who, { parts, data = null, ...ask }) => { data ??= await press(parts); await v.parts(who, data); return v.asks(who, { do: 'paper', ask: { do: 'build', plot: P.id, at: [0, 0], turn: 0, ...ask } }) }
  v.signs = (who, paper, bends = tx => tx) => v.asks(who, { do: 'send', tx: base64(bends(WHO[who].signs(bytes(paper.tx)))) })
  v.builds = async (who, ask) => { const a = await v.orders(who, ask); if (a.no) return a.no; const s = await v.signs(who, a.paper); return s.no ?? v.ends(who) }
  v.ends = async who => { for (let i = 0; i < 3000; i++) { const { deed } = (await v.asks(who, { do: 'look' })).book.chain; if (deed?.how !== 'writing') return deed?.how; await new Promise(r => setImmediate(r)) } return 'never' }
  v.later = async s => { v.time += s; return v.deeds.looks() }
  await v.deeds.looks()
  if (joined) for (const who of ['ANN', 'BEN', 'CLEO', 'POOR']) assert.ok(!(await v.joins(who)).no)
  return v
}
// For tests that only need something standing there, without any Solana: the plot is the player's as land was before there
// was a contract, and the building is paid for already.
export async function raises(o, key, plot, parts, size, name = 'Ada') {
  const id = who(key), now = o.clock(), made = weigh(parts, size); o.book.knows(id, name); o.book.plots[plot] ??= { owner: id, guest: null, until: 0 }
  const plan = o.book.plan(id, { plot, at: [0, 0], turn: 0, size, title: 'Hut', price: builds(made.parts) }, { ...made, data: await press(parts) }, null, now); assert.ok(plan.work, plan)
  o.book.orders.paid = { ...plan.work, sum: plan.sum, time: now, once: 'x' }; const work = o.book.paid('paid', now); o.tidies(true); return work
}

// Land from the time of the play tokens, brought to the chain by hand. The game never runs this; the admin does, on a computer of their own:
//   node contracts/land/early.mjs <copy of land.json> [--switched] [--over] [--key <key file of the admin>]
// Without a key it only writes down what it would do. RPC=address: who answers for Devnet, if not its own public server.
//
// 1. Before the switch: every plot is made, without a price, so nobody can buy on the chain what is still sold for tokens.
// 2. LAND=chain, and a fresh copy of land.json. With `--switched` the game's plots get the price of the list (1 token is
//    0.001 SOL), and who owns one and has shown a wallet gets it for nothing.
// 3. Again with a fresh copy, now and then, until nothing waits. Who has no wallet yet keeps the plot until `--over` is said.
// Every run looks first and does only what is still missing, so one too many does no harm. Somebody who rents with tokens stays
// to the last day: so long the plot is left alone, or what stands there would be packed away.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { Book, HOUSE } from '../../v3/src/game/land.js'
import { isAddress } from '../../v3/src/game/chain.js'
import { handOver, plotAt, say, stand, trouble } from '../../v3/src/game/deeds.js'
import { SYSTEM, sign, toSign, transaction } from '../../v3/src/game/pot.js'
import { PLOTS } from '../../v3/src/world/plots.js'
import { Registry } from '../../v3/server/registry.js'
import { Solana } from '../../v3/server/solana.js'
import { keyOf } from './trials/near.mjs'

const TOKEN = 1e6, SLACK = 120, OPENS = 890880, MANY = 6      // lamports; seconds the referee may still count a rent after its end; least money of a wallet; plots in one transaction

// What is to do. `book`: the one of the office; `land`: a picture of the registry; `purses`: the wallets that are there on Devnet.
// Answers { deeds: [{ id, do: 'make' | 'price' | 'hand', turn, sale, rent, to }], list: [{ id, name, says }] }, a line for each plot.
export function plan({ book, land, purses, now, switched = false, over = false }) {
  const deeds = [], list = []
  for (const p of PLOTS) {
    const { id, name } = p, c = land.plots[id] && stand(land.plots[id], land.now), old = book.at(id, now - SLACK), early = old.owner !== HOUSE, line = says => list.push({ id, name, says })
    const does = (what, says, more) => { deeds.push({ id, do: what, turn: c?.turn, ...more }); line(says) }, shut = says => c.sale || c.rent ? does('price', 'off the market: ' + says, { sale: 0, rent: 0 }) : line(says)
    const offers = says => c.sale || c.rent ? line('on offer') : does('price', says, { sale: p.buy * TOKEN, rent: p.day * TOKEN })
    if (land.odd.includes(id)) line('cannot be read: look at it by hand')
    else if (!c) does('make', 'is made, not on offer yet', { sale: 0, rent: 0 })
    else if (c.owner) line(`belongs to ${c.owner}`)
    else if (c.guest) line(`rented on the chain by ${c.guest}`)
    else if (!switched) line(early || old.guest ? 'taken, with tokens' : 'free')
    else if (old.guest) shut(`waits until ${new Date((old.until + SLACK) * 1000).toISOString().slice(0, 16)}Z, rented with tokens`)
    else if (!early) offers('goes on offer')
    else if (!isAddress(old.owner)) { if (over) offers('back on offer: its owner never showed a wallet'); else shut('waits: its owner has shown no wallet') }
    else if (!purses.has(old.owner)) shut(`waits: ${old.owner} is not there on Devnet yet and needs a little test SOL`)
    else if (land.book.paused) shut(`waits for the end of the pause: ${old.owner}`)
    else does('hand', `is handed to ${old.owner}`, { to: old.owner })
  }
  return { deeds, list }
}
// The wallets that could get something.
export const early = (book, now) => [...new Set(PLOTS.map(p => book.at(p.id, now).owner).filter(isAddress))]
// The same as transactions: [{ what, steps }]. Who gets land gets it in one of their own, so one that fails stops nobody else.
export async function papers({ deeds }, { admin, treasury }) {
  const at = Object.fromEntries(await Promise.all(deeds.map(async d => [d.id, await plotAt(d.id)]))), all = []
  for (const kind of ['make', 'price']) for (let some = deeds.filter(d => d.do === kind); some.length; some = some.slice(MANY)) {
    const now = some.slice(0, MANY)
    all.push({ what: `${kind} ${now.map(d => d.id).join(' ')}`, steps: now.map(({ id, turn, sale, rent }) => kind === 'make' ? say.make({ admin, at: at[id], id, sale, rent }) : say.setPrice({ admin, at: at[id], turn, sale, rent })) })
  }
  // To the admin it needs no giving: whoever has bought it has it.
  for (const { id, turn, to } of deeds.filter(d => d.do === 'hand')) all.push({ what: `hand ${id} to ${to}`, steps: handOver({ admin, at: at[id], treasury, turn, to }).slice(0, to === admin ? 2 : 3) })
  return all
}

// Looks, writes the list, and with `admin` (trials/near.mjs: keyOf) does it. True when all of it went well.
export async function runs({ book, chain, admin = null, switched, over, clock = () => Date.now() / 1000, writes = console.log }) {
  // Only what is settled for good counts here; there is no hurry.
  const land = await new Registry({ ids: PLOTS.map(p => p.id), chain, clock }).settles(), { admin: boss, treasury } = land.book, now = clock()
  if (boss === treasury) throw Error('admin and purse are the same wallet: name another purse first')
  if (admin && admin.at !== boss) throw Error('this key is not the admin’s')
  const who = early(book, now), lies = who.length ? (await chain.accounts(who, { settled: true })).all : []
  const purses = new Set(who.filter((_, i) => lies[i]?.owner === SYSTEM && !lies[i].executable && lies[i].lamports >= OPENS)), p = plan({ book, land, purses, now, switched, over }), all = await papers(p, land.book)
  for (const { id, name, says } of p.list) writes(`${id}  ${name.padEnd(14)} ${says}`)
  writes(all.length ? `${all.length} transactions${admin ? '' : ', not sent: no key was given'}` : 'Nothing to do.')
  let fine = true
  for (const { what, steps } of admin ? all : []) {
    const { blockhash, until } = await chain.newest(), tx = transaction({ payer: boss, steps, blockhash }), end = await chain.send(sign(tx, boss, admin.signs(toSign(tx))), until)
    writes(`${end.how === 'done' ? 'done' : 'NOT DONE, ' + end.how} | ${what} | ${end.name}${end.err ? ' | ' + (trouble(end.err) ?? JSON.stringify(end.err)) : ''}`)
    if (end.how !== 'done') fine = false
    // It may be in or not. Whoever goes on now does not know what they are doing.
    if (end.how === 'not known') break
  }
  if (admin && all.length) writes('Wait half a minute, then run it again: it shows what is left.')
  return fine
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), k = args.indexOf('--key'), [, key] = k < 0 ? [] : args.splice(k, 2), flag = f => { const i = args.indexOf(f); return i >= 0 && !!args.splice(i, 1) }, switched = flag('--switched'), over = flag('--over')
  if (args.length !== 1 || args[0].startsWith('--') || k >= 0 && !key || over && !switched) { console.log('node contracts/land/early.mjs <copy of land.json> [--switched] [--over, only with --switched] [--key <key file>]'); process.exit(2) }
  const book = Book.from(JSON.parse(readFileSync(args[0], 'utf8')))
  if (!book) throw Error('this is no book of land')
  process.exit(await runs({ book, chain: new Solana({ rpc: process.env.RPC }), admin: key ? keyOf(key) : null, switched, over }) ? 0 : 1)
}

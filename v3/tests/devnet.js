// A small Devnet, made up, for tests and checks: it knows the land contract as far as players use it, and keeps the same rules.
// `net.fetch` is for solana.js. `net.silent`: nobody answers. `net.holds`: what is sent waits until it is false.
// `net.lag`: so many seconds its clock is before ours.
// `net.works`: the receipts for paid buildings, by their address.
// `net.firm`: the plots as they are settled for good, when that is something else; `net.odd`: what lies there instead.
import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto'
import { base58, base64, bytes, unbase58 } from '../src/game/chain.js'
import { SYSTEM, readTransaction, toSign } from '../src/game/pot.js'
import { BOOK, DAY, FEE, PROGRAM, plotAt, readDeed, workAt } from '../src/game/deeds.js'
import { PLOTS } from '../src/world/plots.js'

// A wallet: its address, and how it signs a transaction or a letter.
export const purse = n => {
  const der = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, n)]), key = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' })
  const signs = tx => { const out = Uint8Array.from(tx); out.set(sign(null, toSign(tx), key), 1); return out }
  return { der, at: base58(createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(12)), signs, letter: text => base64(sign(null, Buffer.from(text), key)) }
}
const u64 = n => [...new Uint8Array(new BigUint64Array([BigInt(n)]).buffer)], key = a => a ? [...unbase58(a)] : Array(32).fill(0), unhex = h => [...Buffer.from(h, 'hex')]
const lies = (...d) => ({ owner: PROGRAM, lamports: 643750, executable: false, data: [base64(Uint8Array.from(d.flat())), 'base64'] })
const CLOCK = 'SysvarC1ock11111111111111111111111111111111'
const no = Custom => { throw { InstructionError: [0, { Custom }] } }

export async function devnet({ clock = () => Date.now() / 1000, rich = [], price = p => ({ sale: p.buy * 1e6, rent: p.day * 1e6 }) } = {}) {
  const ADMIN = purse(201).at, TREASURY = purse(202).at, at = Object.fromEntries(await Promise.all(PLOTS.map(async p => [p.id, await plotAt(p.id)]))), begun = clock()
  const net = {
    ADMIN, TREASURY, at, silent: false, holds: false, lag: 0, firm: null, odd: {}, paused: false, asked: 0, sent: [], ends: new Map(), base: 1000, queue: [], works: {},
    plots: Object.fromEntries(PLOTS.map(p => [p.id, { turn: 0, owner: null, guest: null, until: 0, ...price(p) }])), has: new Map([[TREASURY, 1e9], ...rich.map(a => [a, 5e9])]),
    get slot() { return this.base + Math.floor((clock() - begun) * 2.5) },
    get now() { return Math.floor(clock() + this.lag) },
    account(a, firm) {
      if (a in net.odd) return net.odd[a]
      if (a === CLOCK) return { owner: 'Sysvar1111111111111111111111111111111111111', lamports: 1169280, executable: false, data: [base64(Uint8Array.from([...Array(32).fill(0), ...u64(net.now)])), 'base64'] }
      if (a === BOOK) return lies(unhex('9b0caae01efacc82'), 1, 254, net.paused ? 1 : 0, key(ADMIN), key(), key(TREASURY))
      const id = Object.keys(at).find(id => at[id] === a), p = (firm && net.firm || net.plots)[id]
      if (p) return lies(unhex('535206fe2e04cee6'), 1, 255, [...Buffer.from(id.padEnd(16, '\0'))], u64(p.turn), key(p.owner), u64(p.sale), u64(p.rent), key(p.guest), u64(p.until))
      const w = net.works[a]; if (w) return { ...lies(unhex('8c0450e61fe955af'), 1, 255, unhex(w.print), key(w.builder), [...Buffer.from(w.id.padEnd(16, '\0'))], u64(w.paid), u64(w.time)), lamports: 602550 }
      return net.has.has(a) ? { owner: SYSTEM, lamports: net.has.get(a), executable: false, data: ['', 'base64'] } : null
    },
    // One deed, as the contract does it, in its order and with its numbers.
    does(d) {
      const p = net.plots[Object.keys(at).find(id => at[id] === d.at)], now = net.now, guest = p.guest && p.until > now ? p.guest : null, pays = (to, sum) => { if (!(net.has.get(d.who) >= sum + 5000)) no(1); net.has.set(d.who, net.has.get(d.who) - sum); net.has.set(to, (net.has.get(to) ?? 0) + sum) }
      if (d.do === 'build') {
        if (net.works[d.work]) no(0); if (net.paused) no(6001); if (d.who === d.purse) no(6010); if (d.purse !== TREASURY) no(6014)
        if ((guest ?? p.owner) !== d.who) no(6000); if (!(d.sum >= 1e6 && d.sum <= 5e9)) no(6003); if (!(net.has.get(d.who) >= d.sum + 602550 + 5000)) no(1)
        pays(TREASURY, d.sum); net.has.set(d.who, net.has.get(d.who) - 602550); net.works[d.work] = { print: d.print, builder: d.who, id: Object.keys(at).find(id => at[id] === d.at), paid: d.sum, time: now }; net.base++; return
      }
      if (d.do === 'offer' || d.do === 'give') {
        if (p.owner !== d.who) no(6000); if (p.turn !== d.turn) no(6004)
        if (d.do === 'offer') Object.assign(p, { sale: d.sale, rent: d.rent }); else { if (guest) no(6006); if (!(net.has.get(d.to) >= 890880)) no(6012); Object.assign(p, { owner: d.to, sale: 0, rent: 0, guest: null, until: 0 }) }
      } else {
        const each = d.do === 'buy' ? p.sale : p.rent, to = p.owner ?? TREASURY
        if (d.purse !== TREASURY) no(6014); if (net.paused) no(6001); if (p.turn !== d.turn) no(6004); if (p.owner === d.who) no(6010); if (guest && !(d.do === 'rent' && guest === d.who)) no(6006); if (!each) no(6007); if (d.seller !== to) no(6009); if (each * (d.days ?? 1) > d.most) no(6008)
        const sum = each * (d.days ?? 1), part = to === TREASURY ? 0 : Math.floor(sum * FEE / 1e4); pays(to, sum - part); if (part) pays(TREASURY, part); Object.assign(p, d.do === 'buy' ? { owner: d.who, sale: 0, rent: 0, guest: null, until: 0 } : { guest: d.who, until: Math.floor((guest ? p.until : now) + d.days * DAY) })
      }
      p.turn++; net.base++
    },
    // What the admin does: several steps in one, and all of them or none.
    rules(tx) {
      const { payer, steps } = readTransaction(tx), was = structuredClone([net.plots, net.has]), num = (d, i) => Number(new DataView(d.buffer, d.byteOffset).getBigUint64(i, true))
      try {
        for (const { data: d, keys } of steps) {
          const kind = Buffer.from(d.subarray(0, 8)).toString('hex'), a = keys.map(k => k.address), on = a[kind === 'dc487248442174cc' ? 0 : 1], id = Object.keys(at).find(id => at[id] === on)
          if (kind === '66063d1201daebea') net.does({ do: 'buy', who: a[2], at: on, seller: a[3], purse: a[4], turn: num(d, 8), most: num(d, 16) })
          else if (kind === 'dc487248442174cc') net.does({ do: 'give', who: a[1], at: on, to: a[2], turn: num(d, 8) })
          else if (payer !== ADMIN) no(6000)
          else if (kind === '8c61cbe3c9890c22') { if (net.plots[id]) no(0); net.plots[id] = { turn: 0, owner: null, sale: num(d, 24), rent: num(d, 32), guest: null, until: 0 } }
          else if (kind === '1013b608955348b5') { const p = net.plots[id]; if (p.turn !== num(d, 8)) no(6004); if (p.owner) no(6005); Object.assign(p, { sale: num(d, 16), rent: num(d, 24), turn: p.turn + 1 }) }
          else throw Error('no such step')
        }
      } catch (e) { [net.plots, net.has] = was; throw e }
    },
    runs() { for (const [name, tx] of net.queue.splice(0)) { let err = null; try { const d = readDeed(tx); if (d) net.does(d); else net.rules(tx) } catch (e) { if (e instanceof Error) throw e; err = e } net.ends.set(name, { slot: net.slot, err, confirmationStatus: 'confirmed' }) } },
  }
  const answers = {
    getGenesisHash: () => 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG', getEpochInfo: () => ({ absoluteSlot: net.slot, blockHeight: net.slot }),
    getLatestBlockhash: () => ({ context: { slot: net.slot }, value: { blockhash: base58(createHash('sha256').update('block ' + net.slot).digest()), lastValidBlockHeight: net.slot + 150 } }),
    getMultipleAccounts: ([all, { commitment }]) => ({ context: { slot: net.slot }, value: all.map(a => net.account(a, commitment === 'finalized')) }),
    sendTransaction: ([text]) => { const tx = bytes(text), name = base58(readTransaction(tx).signatures[0]); net.sent.push(name); if (!net.ends.has(name) && !net.queue.some(q => q[0] === name)) net.queue.push([name, tx]); if (!net.holds) net.runs(); return name },
    getSignatureStatuses: ([names]) => { if (!net.holds) net.runs(); return { context: { slot: net.slot }, value: names.map(n => net.ends.get(n) ?? null) } },
  }
  net.fetch = async (url, { body }) => {
    const { id, method, params } = JSON.parse(body); net.asked++
    if (net.silent) throw TypeError('fetch failed')
    return new Response(JSON.stringify({ jsonrpc: '2.0', id, result: answers[method](params) }))
  }
  return net
}

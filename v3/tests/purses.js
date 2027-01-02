import { createPublicKey, createPrivateKey, sign as put } from 'node:crypto'
import { base58, unbase58 } from '../src/game/chain.js'
import { CONFIG, PROGRAM, SYSTEM, readTransaction, share, sign, toSign } from '../src/game/pot.js'
import { agreed as signs } from '../server/chain.js'

// A little Solana in a drawer, for tests: it knows the contract of the prizes (contracts/cup) as far as the referee and the host need it, and
// its clock is the test's. The true contract has its own trials, and contracts/cup/trials/evening.mjs plays against a true validator.
const KINDS = { '6c44aba881143a6f': 'create', '9e6a66478c122353': 'add', '7a76c93c09e6a553': 'start', f02a59b40aef09d6: 'result', '7b49567c111f6b07': 'stop', '3ec6d6c1d59f6cd2': 'claim', '7712d841c0757adc': 'pay', da1f97a9873c1a6b: 'cancel', '5cb0306beb34f651': 'off', '7699a4f42880f2fa': 'refund', '4c69fef6d41777ac': 'close' }
const WORDS = ['not allowed', 'bad limits', 'bad key', 'paused', 'bad prizes', 'pot too big', 'bad players', 'bad expiry', 'bad player', 'wrong state', 'other night', 'old result', 'expired', 'bad ranks', 'too early', 'too late', 'no stops left', 'no such slot', 'not yours', 'not a wallet', 'already paid', 'bad destination', 'sums']
const must = (ok, why) => { if (!ok) throw Error(why) }, TIME = 'SysvarC1ock11111111111111111111111111111111'
export const DEPOSIT = (1700 + 128) * 6960, ADMIN = '4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM'
export const secret = n => createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, n)]), format: 'der', type: 'pkcs8' })
export const address = key => base58(createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(12))
export const puts = (tx, key) => sign(tx, address(key), put(null, toSign(tx), key))

export class Drawer {
  constructor({ server, clock, wait = 300, claim = 604800, pot = 5e9 }) { Object.assign(this, { clock, slot: 100, purses: new Map([[server, 1e9]]), nights: new Map(), sent: [], skew: 0, silent: false, config: { server, paused: false, pot, wait, claim, paid: 0, prizes: 0 }, last: null, slow: 0 }) }
  get why() { return this.silent ? 'slow' : '' }
  hears() { if (this.silent) throw Error('slow') }
  // The clock on the chain is ahead by `skew`, or behind.
  time() { return Math.floor(this.clock() + this.skew) }
  ticks() { const d = Buffer.alloc(40); d.writeBigInt64LE(BigInt(this.time()), 32); return { owner: 'Sysvar1111111111111111111111111111111111111', lamports: 1169280, data: [d.toString('base64'), 'base64'] } }
  async accounts(at) { await null; this.hears(); return { slot: ++this.slot, all: at.map(a => a === CONFIG ? this.settings() : a === TIME ? this.ticks() : this.nights.has(a) ? this.lies(this.nights.get(a)) : this.purses.has(a) ? { owner: SYSTEM, lamports: this.purses.get(a), data: ['', 'base64'] } : null) } }
  async newest() { await null; this.hears(); return { blockhash: base58(new Uint8Array(32).fill(1 + this.slot++ % 200)), until: this.slot + 150 } }
  async send(tx) {
    const t = readTransaction(tx), name = base58(t.signatures[0]), before = structuredClone([this.nights, this.purses, this.config])
    await null; for (let n = this.slow; n > 0; n--) await new Promise(r => setImmediate(r))
    if (this.silent) return { how: 'not known', name }
    if (!t.keys.filter(k => k.signs).every((k, i) => signs(k.address, t.message, t.signatures[i]))) return { how: 'refused', name, err: 'refused' }
    const kinds = []
    try { this.takes(t.payer, 5000); for (const [i, s] of t.steps.entries()) try { kinds.push(s.program === PROGRAM ? this.does(s) : 'other') } catch (e) { throw { InstructionError: [i, WORDS.includes(e.message) ? { Custom: 6000 + WORDS.indexOf(e.message) } : e.message] } } } catch (err) {
      [this.nights, this.purses, this.config] = before; this.sent.push({ kinds, err }); return { how: 'refused', name, err }
    }
    this.sent.push({ kinds, payer: t.payer }); return { how: 'done', name, slot: ++this.slot }
  }
  has(a) { return this.purses.get(a) ?? 0 }
  takes(a, n) { must(this.has(a) >= n, 'poor'); this.purses.set(a, this.has(a) - n) }
  gives(a, n) { this.purses.set(a, this.has(a) + n) }
  does({ keys, data }) {
    const kind = KINDS[Buffer.from(data.subarray(0, 8)).toString('hex')], v = new DataView(data.buffer, data.byteOffset), k = keys.map(x => x.address), now = this.time(), { config } = this; let i = 8
    const u64 = () => { const n = Number(v.getBigUint64(i, true)); i += 8; return n }, u8 = () => data[i++], hex = () => { i += 32; return data.slice(i - 32, i) }, of = at => { const n = this.nights.get(at); must(n, 'no night'); return n }
    const ends = (n, at, to) => { must(to === n.host, 'not allowed'); this.gives(to, n.left + DEPOSIT); this.nights.delete(at) }
    if (kind === 'create') {
      const [, at, host] = k, id = v.getBigUint64(i, true); i += 8
      must(!this.nights.has(at), 'there already'); must(!config.paused, 'paused')
      const all = Array.from({ length: 8 }, u64), prizes = all.filter(Boolean), pot = prizes.reduce((a, b) => a + b, 0), least = u8(), until = u64(), plan = hex()
      must(pot <= config.pot, 'pot too big'); must(until >= now + 3600 && until <= now + 14 * 86400, 'bad expiry'); this.takes(host, pot + DEPOSIT)
      this.nights.set(at, { host, id, state: 0, least, stops: 0, prizes, left: pot, born: now, until, stop: 0, take: 0, plan, result: new Uint8Array(32), won: [], players: [], by: SYSTEM })
    } else if (['add', 'start', 'result'].includes(kind)) {
      const n = of(k[1]); must(k[2] === config.server, 'not allowed'); must(u64() === n.born, 'other night'); must(n.state === (kind === 'result' ? 1 : 0), 'wrong state'); must(now < n.until, 'expired')
      if (kind === 'add') { const many = v.getUint32(i, true); i += 4; for (let j = 0; j < many; j++) { const key = base58(hex()), wallet = !!u8(); must(!n.players.some(p => p.key === key) && key !== k[1], 'bad player'); n.players.push({ key, wallet }) } must(many && n.players.length <= 40, 'bad players') }
      else if (kind === 'start') { must(n.players.length >= n.least, 'bad players'); n.state = 1 }
      else { must(u8() === n.stops, 'old result'); const many = v.getUint32(i, true); i += 4; const ranks = Array.from({ length: many }, () => ({ who: u8(), place: u8() })), sums = share(n.prizes, ranks); must(sums && ranks.every(r => r.who < n.players.length), 'bad ranks'); n.won = ranks.map((r, j) => ({ ...r, sum: sums[j], paid: false })); n.result = hex(); n.state = 2; n.by = config.server; n.stop = now + Math.min(config.wait * 4 ** n.stops, 86400); n.take = n.stop + config.claim }
    } else if (kind === 'claim' || kind === 'pay') {
      const n = of(k[1]), w = n.won[u8()], to = k.at(-1), p = w && n.players[w.who]; must(w, 'no such slot'); must(kind === 'pay' ? p.wallet : true, 'not a wallet'); must(p.key === (kind === 'pay' ? to : k[2]), 'not yours')
      must(now >= n.stop, 'too early'); must(now < n.take, 'too late'); must(!w.paid, 'already paid'); w.paid = true; n.left -= w.sum; this.gives(to, w.sum); config.paid += w.sum; config.prizes++
    } else if (kind === 'stop') { const n = of(k[0]); must(k[1] === n.host, 'not allowed'); must(n.state === 2, 'wrong state'); must(u8() === n.stops, 'old result'); must(now < n.stop, 'too late'); must(n.stops < 3, 'no stops left'); Object.assign(n, { stops: n.stops + 1, state: 1, won: [], stop: 0, take: 0, result: new Uint8Array(32), by: SYSTEM, until: Math.max(n.until, now + 3600) }) }
    else if (kind === 'cancel') { const n = of(k[0]); must(n.state === 0, 'wrong state'); ends(n, k[0], k[1]) }
    else if (kind === 'off') { const n = of(k[1]); must(k[2] === config.server, 'not allowed'); must(u64() === n.born, 'other night'); if (n.state === 2) { must(n.by !== config.server, 'wrong state'); must(now < n.stop, 'too late') } ends(n, k[1], k[3]) }
    else if (kind === 'refund') { const n = of(k[0]); must(n.state < 2, 'wrong state'); must(now >= n.until, 'too early'); ends(n, k[0], k[1]) }
    else if (kind === 'close') { const n = of(k[0]); must(n.state === 2, 'wrong state'); must(now >= n.take || now >= n.stop && n.won.every(w => w.paid), 'too early'); ends(n, k[0], k[1]) }
    else throw Error('unknown')
    return kind
  }
  // As it lies on the chain, byte for byte (state.rs).
  writes(size, kind, lamports, fills) {
    const d = new Uint8Array(size), v = new DataView(d.buffer); let i = 0
    const w = { raw: b => { d.set(b, i); i += b.length }, u8: n => { d[i++] = n }, u64: n => { v.setBigUint64(i, BigInt(n), true); i += 8 }, u32: n => { v.setUint32(i, n, true); i += 4 }, key: a => w.raw(unbase58(a)) }
    w.raw(Buffer.from(kind, 'hex')); w.u8(2); fills(w)
    return { owner: PROGRAM, lamports, data: [Buffer.from(d).toString('base64'), 'base64'] }
  }
  settings() { const c = this.config; return this.writes(147, '9b0caae01efacc82', (147 + 128) * 6960, w => { w.u8(255); w.u8(+c.paused); w.key(ADMIN); w.key(SYSTEM); w.key(c.server); [c.pot, c.wait, c.claim, c.paid, c.prizes].forEach(w.u64) }) }
  lies(n) {
    return this.writes(1700, 'e81fd4eb634657c9', n.left + DEPOSIT, w => {
      w.key(n.host); w.u64(n.id); w.u8(n.state); w.u8(255); w.u8(n.prizes.length); w.u8(n.least); w.u8(n.stops); for (let i = 0; i < 8; i++) w.u64(n.prizes[i] ?? 0); w.u64(n.left); w.u64(DEPOSIT)
      for (const t of [n.born, n.until, n.stop, n.take]) w.u64(t); w.raw(n.plan); w.raw(n.result); w.key(n.by)
      w.u32(n.won.length); for (const x of n.won) { w.u8(x.who); w.u8(x.place); w.u64(x.sum); w.u8(+x.paid) } w.u32(n.players.length); for (const p of n.players) { w.key(p.key); w.u8(+p.wallet) }
    })
  }
}

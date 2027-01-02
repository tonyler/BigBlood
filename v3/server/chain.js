import { createPublicKey, randomBytes, verify } from 'node:crypto'
import { bytes, isAddress, unbase58 } from '../src/game/chain.js'
import { letter } from '../src/game/letter.js'

// Whether a wallet really signed. The referee has no key of any wallet and pays nothing.
const HEAD = Buffer.from('302a300506032b6570032100', 'hex')       // what an Ed25519 key is wrapped in for Node
// The few keys for which anybody can make up a signature; the highest bit of the last byte does not matter.
const WEAK = new Set(['00'.repeat(32), '01' + '00'.repeat(31), '26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05', 'c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a', ...['ec', 'ed', 'ee'].map(b => b + 'ff'.repeat(30) + '7f')])
const weak = key => { const k = Buffer.from(key); k[31] &= 127; return WEAK.has(k.toString('hex')) }
// `pages`: where the game may run; none given: only on this computer.
const ours = (page, pages) => pages.length ? pages.includes(page) : ['localhost', '127.0.0.1'].includes(new URL(page).hostname) && new URL(page).origin === page

// Did the wallet at this address sign just that?
export function agreed(address, message, signature) {
  if (!isAddress(address)) return false
  try {
    const key = unbase58(address)
    return signature.length === 64 && !weak(key) && verify(null, message, createPublicKey({ key: Buffer.concat([HEAD, key]), format: 'der', type: 'spki' }), signature)
  } catch { return false }
}
// Does the letter come from this wallet, with the number drawn for it, for a page of ours, and is it fresh? Then its address, or else null.
export function signed({ address, signature, at, page, once }, now, pages = []) {
  try {
    if (!Number.isInteger(at) || Math.abs(now - at) > 600 || typeof page !== 'string' || !ours(page, pages) || !isAddress(address)) return null
    return agreed(address, Buffer.from(letter({ page, address, once, at })), bytes(signature)) ? address : null
  } catch { return null }
}

// The numbers for the letters. Each is drawn for one browser (its print) and is good once: whoever hands it back uses it up,
// whatever becomes of the letter. Nobody is ever refused one. Too many, from one address or in all, push the oldest out, so
// neither memory nor patience runs out.
export class Numbers {
  constructor({ life = 600, each = 30, all = 10000 } = {}) { Object.assign(this, { life, each, most: all, all: new Map(), homes: new Map() }) }
  gives(you, home, now) {
    this.drops(you); this.tidies(now)
    const here = this.homes.get(home) ?? new Set(), once = randomBytes(16).toString('hex')
    if (here.size >= this.each) this.drops(here.values().next().value)
    if (this.all.size >= this.most) this.drops(this.all.keys().next().value)
    this.all.set(you, { once, home, at: now }); this.homes.set(home, here.add(you))
    return once
  }
  // True once at most.
  takes(you, once, now) {
    const had = this.all.get(you)
    this.drops(you)
    return !!had && had.once === once && now - had.at <= this.life
  }
  drops(you) {
    const had = this.all.get(you), here = had && this.homes.get(had.home)
    if (!had) return
    this.all.delete(you); here.delete(you); if (!here.size) this.homes.delete(had.home)
  }
  // The oldest come first.
  tidies(now) { for (const [you, { at }] of this.all) if (now - at > this.life) this.drops(you); else break }
}

import { createPublicKey, verify } from 'node:crypto'
import { bytes, isAddress, letter, unbase58 } from '../src/game/chain.js'

// Whether a wallet really signed. The referee has no key of any wallet and pays nothing.
const HEAD = Buffer.from('302a300506032b6570032100', 'hex')       // what an Ed25519 key is wrapped in for Node
// The few keys for which anybody can make up a signature; the highest bit of the last byte does not matter.
const WEAK = new Set(['00'.repeat(32), '01' + '00'.repeat(31), '26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05', 'c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a', ...['ec', 'ed', 'ee'].map(b => b + 'ff'.repeat(30) + '7f')])
const weak = key => { const k = Buffer.from(key); k[31] &= 127; return WEAK.has(k.toString('hex')) }
// `pages`: where the game may run; none given: only on this computer.
const ours = (page, pages) => pages.length ? pages.includes(page) : ['localhost', '127.0.0.1'].includes(new URL(page).hostname) && new URL(page).origin === page

// Does the letter come from this wallet, for this browser and for a page of ours, and is it fresh? Then its address, or else null.
export function signed({ address, signature, at, page }, you, now, pages = []) {
  try {
    if (!Number.isInteger(at) || Math.abs(now - at) > 600 || typeof page !== 'string' || !ours(page, pages) || !isAddress(address)) return null
    const key = unbase58(address), s = bytes(signature)
    if (s.length !== 64 || weak(key)) return null
    return verify(null, Buffer.from(letter({ page, address, you, at })), createPublicKey({ key: Buffer.concat([HEAD, key]), format: 'der', type: 'spki' }), s) ? address : null
  } catch { return null }
}

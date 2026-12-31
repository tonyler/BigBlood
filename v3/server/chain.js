import { createHash } from 'node:crypto'
import { verify } from '@noble/secp256k1'
import { CHAIN, DENOM, address, amino, bytes, letter, plainDoc } from '../src/game/chain.js'

// What the referee knows of the Chihuahua test network: whether a wallet really signed, and whether a payment
// really happened. It has no key and pays nothing, it only reads.
const hash = (kind, data) => createHash(kind).update(data).digest()
export const walletOf = key => address(hash('ripemd160', hash('sha256', key)))

// Does the letter come from this wallet, for this browser, and is it fresh? Then its address, or else null.
export function signed({ pubkey, signature, at }, you, now) {
  try {
    if (!Number.isInteger(at) || Math.abs(now - at) > 600) return null
    const k = bytes(pubkey), s = bytes(signature)
    if (k.length !== 33 || s.length !== 64) return null
    const from = walletOf(k)
    return verify(s, hash('sha256', amino(plainDoc(from, letter(you, at)))), k, { prehash: false }) ? from : null
  } catch { return null }
}

export class Chain {
  // `url`: where the network answers; none: there is no network, and all is paid in play tokens.
  constructor(url = null, { ask = fetch, wait = 2000, log = () => {} } = {}) { Object.assign(this, { url, ask, wait, log, up: false, busy: 0 }) }
  async reads(path) {
    const a = await this.ask(this.url + path, { signal: AbortSignal.timeout(6000) })
    if (a.status === 404 || a.status === 400) return null
    if (!a.ok) throw Error('the network says ' + a.status)
    return a.json()
  }
  // Is it there, and is it the test network and no other?
  async looks() {
    if (!this.url) return false
    let up = false
    try { up = (await this.reads('/cosmos/base/tendermint/v1beta1/node_info'))?.default_node_info?.network === CHAIN } catch { /* it is away */ }
    if (up !== this.up) this.log('chain', up ? 'there' : 'away')
    return this.up = up
  }
  // Did `from` pay `to` exactly this, with these words? 'paid', 'unpaid' (not found yet) or 'wrong'.
  async paid(tx, { from, to, amount, memo }, tries = 6) {
    if (!this.url || !/^[0-9A-F]{64}$/.test(tx) || this.busy >= 20) return 'unpaid'
    this.busy++
    try {
      for (let i = 0; i < tries; i++) {
        if (i) await new Promise(r => setTimeout(r, this.wait))
        let found = null
        try { found = await this.reads('/cosmos/tx/v1beta1/txs/' + tx) } catch { /* once more */ }
        if (!found) continue
        const { body } = found.tx, { code, txhash, height } = found.tx_response, [m] = body.messages, [c] = m?.amount ?? []
        return code === 0 && txhash === tx && +height > 0 && body.messages.length === 1 && m['@type'] === '/cosmos.bank.v1beta1.MsgSend' && m.from_address === from && m.to_address === to
          && m.amount.length === 1 && c.denom === DENOM && c.amount === amount && body.memo === memo ? 'paid' : 'wrong'
      }
      return 'unpaid'
    } catch { return 'wrong' } finally { this.busy-- }
  }
}

// What the two scripts here need to talk to a chain: a key from a file of the Solana tools, and the JSON-RPC.
import { createPrivateKey, createPublicKey, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { base58, base64 } from '../../v3/src/game/chain.js'
import * as pot from '../../v3/src/game/pot.js'

export function person(seed) {
  const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' })
  return { at: base58(createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(12)), signs: m => sign(null, m, key) }
}
export const fromFile = file => person(Buffer.from(JSON.parse(readFileSync(file, 'utf8')).slice(0, 32)))

export class Chain {
  // `patience`: seconds until nobody waits any more to hear how something ended.
  constructor(url, patience = 60) { Object.assign(this, { url, patience }) }
  async ask(method, ...params) {
    const a = await (await fetch(this.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()
    if (a.error) throw Object.assign(Error(pot.trouble(a.error.data?.err) ?? a.error.message), { said: true, err: a.error.data?.err, logs: a.error.data?.logs })
    return a.result
  }
  account = async at => (await this.ask('getAccountInfo', at, { encoding: 'base64', commitment: 'confirmed' })).value
  fresh = async () => (await this.ask('getLatestBlockhash', { commitment: 'confirmed' })).value.blockhash
  // Waits until it stands. Whoever has to sign does; the first one pays.
  async does(people, ...steps) {
    let tx = pot.transaction({ payer: people[0].at, steps, blockhash: await this.fresh() })
    for (const a of pot.signers(tx)) tx = pot.sign(tx, a, people.find(p => p.at === a).signs(pot.toSign(tx)))
    return this.sends(tx)
  }
  // Answers with the signature, by which anybody can look it up. An error with a `reference`: nobody knows yet whether it is in, so look for
  // it before you try again. Any other error: it is not done.
  async sends(tx) {
    const name = base58(pot.readTransaction(tx).signatures[0]), ends = Date.now() + this.patience * 1000
    // No answer is not a no: it may have arrived.
    try { await this.ask('sendTransaction', base64(tx), { encoding: 'base64', preflightCommitment: 'confirmed' }) } catch (e) { if (e.said) throw e }
    while (Date.now() < ends) {
      const s = await this.ask('getSignatureStatuses', [name]).then(a => a.value[0], () => null)
      // Seen by one is not enough, it can still vanish.
      if (['confirmed', 'finalized'].includes(s?.confirmationStatus)) { if (s.err) throw Object.assign(Error(pot.trouble(s.err) ?? 'failed'), { err: s.err }); return name }
      await new Promise(r => setTimeout(r, 500))
    }
    throw Object.assign(Error('not known yet, reference ' + name), { reference: name })
  }
}

// A validator on this computer, for the trials: people with keys that are made up and forgotten again, and what they send.
// Any other address is refused. `passes`: this chain passes for Devnet, which is the only one the referee listens to.
import { createPrivateKey, createPublicKey, randomBytes, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { base58, base64 } from '../../../v3/src/game/chain.js'
import { SYSTEM, sign as put, signers, toSign, transaction } from '../../../v3/src/game/pot.js'

export const person = seed => {
  const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' })
  return { der: key.export({ format: 'der', type: 'pkcs8' }), at: base58(createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(12)), signs: m => sign(null, m, key) }
}
export function near(url) {
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw Error('only on this computer')
  const ask = async (method, ...params) => {
    const a = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()
    if (a.error) throw Object.assign(Error(a.error.message), { err: a.error.data?.err })
    return a.result
  }
  const rest = ms => new Promise(r => setTimeout(r, ms))
  const purse = async p => (await ask('getBalance', p.at, { commitment: 'confirmed' })).value
  // Sent without a look beforehand, so that it is the validators who refuse and not the one who is asked.
  async function sends(tx) {
    const name = await ask('sendTransaction', base64(tx), { encoding: 'base64', skipPreflight: true })
    for (let i = 0; i < 120; i++, await rest(250)) {
      const s = (await ask('getSignatureStatuses', [name])).value[0]
      if (s && s.confirmationStatus !== 'processed') return s.err
    }
    throw Error('never confirmed')
  }
  const signed = (tx, ...people) => signers(tx).reduce((t, a) => put(t, a, people.find(p => p.at === a).signs(toSign(t))), tx)
  const does = async (people, ...steps) => sends(signed(transaction({ payer: people[0].at, steps, blockhash: (await ask('getLatestBlockhash', { commitment: 'confirmed' })).value.blockhash }), ...people))
  const sendsMoney = (from, to, n) => { const d = new Uint8Array(12), v = new DataView(d.buffer); v.setUint32(0, 2, true); v.setBigUint64(4, BigInt(n), true); return { program: SYSTEM, keys: [{ address: from.at, signs: true, writes: true }, { address: to.at, signs: false, writes: true }], data: d } }
  const passes = async (u, o) => JSON.parse(o.body).method === 'getGenesisHash' ? Response.json({ jsonrpc: '2.0', id: JSON.parse(o.body).id, result: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG' }) : fetch(u, o)
  return { ask, purse, sends, signed, does, sendsMoney, passes }
}
export const stranger = () => person(randomBytes(32)), keyOf = file => person(Buffer.from(JSON.parse(readFileSync(file, 'utf8')).slice(0, 32)))

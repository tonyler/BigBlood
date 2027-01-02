import { createPrivateKey, createPublicKey, sign } from 'node:crypto'
import { base58, base64 } from '../src/game/chain.js'
import { letter } from '../src/game/letter.js'

// Wallets for the tests: `wallet(n)(once, at)` is what a page sends when that wallet has signed a letter with the number `once`.
export const PAGE = 'http://localhost:8080'
export const wallet = n => {
  const secret = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, n)]), format: 'der', type: 'pkcs8' })
  const address = base58(createPublicKey(secret).export({ format: 'der', type: 'spki' }).subarray(-32))
  return Object.assign((once, at, page = PAGE) => ({ address, at, page, once, signature: base64(sign(null, Buffer.from(letter({ page, address, once, at })), secret)) }), { at: address })
}

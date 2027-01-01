import { createPrivateKey, createPublicKey, sign } from 'node:crypto'
import { base58, base64, letter } from '../src/game/chain.js'

// Wallets for the tests: `wallet(n)(you, at)` is what a page sends when that wallet has signed for the browser `you`.
export const PAGE = 'http://localhost:8080'
export const wallet = n => {
  const secret = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, n)]), format: 'der', type: 'pkcs8' })
  const address = base58(createPublicKey(secret).export({ format: 'der', type: 'spki' }).subarray(-32))
  return Object.assign((you, at, page = PAGE) => ({ address, at, page, signature: base64(sign(null, Buffer.from(letter({ page, address, you, at })), secret)) }), { at: address })
}

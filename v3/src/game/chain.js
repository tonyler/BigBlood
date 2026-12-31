// The Chihuahua TEST network: its numbers, and how a payment on it is written down. For the page and the referee alike.
// Nothing here is worth anything: test HUAHUA is given away for free, and no other network is ever spoken to.
export const CHAIN = 'woofnet-6', REST = 'https://testnet-api.chihuahua.wtf', RPC = 'https://testnet-rpc.chihuahua.wtf', FAUCET = 'https://testnet-faucet.chihuahua.wtf'
export const DENOM = 'uhuahua', PREFIX = 'chihuahua', UNIT = 1000000
// One play token in test HUAHUA. The faucet gives 10 million at once: as much as the 1000 tokens everybody starts with.
export const RATE = 10000
// Who is paid for land of the game: the address of the network where coins are burned, so that nobody has to keep a key.
export const HOUSE_WALLET = 'chihuahua1d99pujdz48wkmn3uesfxnrctn44uuf5cuw5xuu'
export const coins = tokens => String(BigInt(tokens) * BigInt(RATE) * BigInt(UNIT))
export const memo = code => 'Sunvale land ' + code
// What a wallet signs to show that it is there. `you`: the fingerprint of the browser's own number; `at`: seconds.
export const letter = (you, at) => `Sunvale land office\n\nSigning this keeps your land with this wallet. It costs nothing and moves nothing.\nSign it only on tonyler.github.io/BigBlood\n\nBrowser ${you}\nTime ${new Date(at * 1000).toISOString()}`

// How the network wants a letter before it is signed: names in order, no gaps, three signs written otherwise.
const inOrder = v => Array.isArray(v) ? v.map(inOrder) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, inOrder(v[k])])) : v
const utf8 = new TextEncoder()
export const amino = doc => utf8.encode(JSON.stringify(inOrder(doc)).replace(/[&<>]/g, c => '\\u00' + c.charCodeAt(0).toString(16)))
export const base64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s) }
export const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))
// A letter without any payment (ADR-36), as Keplr signs it.
export const plainDoc = (signer, text) => ({ chain_id: '', account_number: '0', sequence: '0', fee: { gas: '0', amount: [] }, msgs: [{ type: 'sign/MsgSignData', value: { signer, data: base64(utf8.encode(text)) } }], memo: '' })
export const sendDoc = ({ from, to, amount, memo, gas, fee, number, sequence }) => ({ chain_id: CHAIN, account_number: String(number), sequence: String(sequence), fee: { gas: String(gas), amount: [{ denom: DENOM, amount: String(fee) }] }, msgs: [{ type: 'cosmos-sdk/MsgSend', value: { from_address: from, to_address: to, amount: [{ denom: DENOM, amount: String(amount) }] } }], memo })

// The same payment as the network carries it (protobuf): every field is its number, its length and what is in it.
const count = n => { const out = []; for (n = BigInt(n); n > 127n; n >>= 7n) out.push(Number(n & 127n) | 128); out.push(Number(n)); return out }
const part = (n, v) => { const b = typeof v === 'string' ? utf8.encode(v) : v; return b.length ? [...count(n << 3 | 2), ...count(b.length), ...b] : [] }
const digit = (n, v) => BigInt(v) ? [...count(n << 3), ...count(v)] : []
const coin = (n, c) => part(n, [...part(1, c.denom), ...part(2, c.amount)])
const any = (n, name, v) => part(n, [...part(1, name), ...part(2, v)])
const AMINO = 127
// `doc`: as it was signed, `key` and `signature`: bytes. An empty signature is enough to ask what it would cost.
export function sealed(doc, key, signature) {
  const { from_address: from, to_address: to, amount } = doc.msgs[0].value
  const body = [...any(1, '/cosmos.bank.v1beta1.MsgSend', [...part(1, from), ...part(2, to), ...amount.flatMap(c => coin(3, c))]), ...part(2, doc.memo)]
  const who = part(1, [...any(1, '/cosmos.crypto.secp256k1.PubKey', part(1, key)), ...part(2, part(1, digit(1, AMINO))), ...digit(3, doc.sequence)])
  const info = [...who, ...part(2, [...doc.fee.amount.flatMap(c => coin(1, c)), ...digit(2, doc.fee.gas)])]
  return Uint8Array.from([...part(1, body), ...part(2, info), ...count(3 << 3 | 2), ...count(signature.length), ...signature])
}

// An address: twenty bytes as letters, with six more that catch a slip of the pen (bech32).
const LETTERS = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l', GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
const poly = all => { let c = 1; for (const v of all) { const top = c >>> 25; c = (c & 0x1ffffff) << 5 ^ v; for (let i = 0; i < 5; i++) if (top >> i & 1) c ^= GEN[i] } return c }
const head = [...[...PREFIX].map(c => c.charCodeAt(0) >> 5), 0, ...[...PREFIX].map(c => c.charCodeAt(0) & 31)]
export function address(twenty) {
  const five = []; let held = 0, bits = 0
  for (const b of twenty) { held = held << 8 | b; bits += 8; while (bits >= 5) { bits -= 5; five.push(held >> bits & 31) } held &= (1 << bits) - 1 }
  if (bits) five.push(held << 5 - bits & 31)
  const c = poly([...head, ...five, 0, 0, 0, 0, 0, 0]) ^ 1
  return PREFIX + '1' + [...five, ...[0, 1, 2, 3, 4, 5].map(i => c >>> 5 * (5 - i) & 31)].map(v => LETTERS[v]).join('')
}
export const isAddress = a => {
  if (typeof a !== 'string' || !a.startsWith(PREFIX + '1') || a.length !== PREFIX.length + 39) return false
  const five = [...a.slice(PREFIX.length + 1)].map(c => LETTERS.indexOf(c))
  return !five.includes(-1) && poly([...head, ...five]) === 1
}

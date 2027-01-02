// Solana, as far as the game needs it: what an address looks like, and the letter a wallet signs to show that it is
// there. For the page and the referee alike. Nothing here pays anything.

// Bytes as letters that nobody mixes up (base58), and back; null where it is none.
const LETTERS = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
export function base58(bytes) {
  let n = 0n, out = ''
  for (const b of bytes) n = n << 8n | BigInt(b)
  for (; n; n /= 58n) out = LETTERS[Number(n % 58n)] + out
  for (const b of bytes) if (b) break; else out = '1' + out
  return out
}
export function unbase58(text) {
  const out = []; let n = 0n
  for (const c of text) { const v = LETTERS.indexOf(c); if (v < 0) return null; n = n * 58n + BigInt(v) }
  for (; n; n >>= 8n) out.unshift(Number(n & 255n))
  for (const c of text) if (c === '1') out.unshift(0); else break
  return Uint8Array.from(out)
}
// An address is a key of 32 bytes.
export const isAddress = a => typeof a === 'string' && a.length >= 32 && a.length <= 44 && unbase58(a)?.length === 32
export const base64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s) }
export const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))

// "Sign in with Solana": wallets know a letter of this form, show it as a sign-in, and only on the page that is named in it.
// Any other form gets a warning. `page`: where the game runs, as 'https://tonyler.github.io'; `once`: a number the referee has
// drawn for this one letter and this one browser, letters and digits only; `at`: seconds.
export const letter = ({ page, address, once, at }) => `${new URL(page).host} wants you to sign in with your Solana account:\n${address}\n\nYour land, your looks and your place in Sunvale stay with this wallet. Signing costs nothing and moves nothing.\n\nURI: ${page}\nVersion: 1\nNonce: ${once}\nIssued At: ${new Date(at * 1000).toISOString()}`

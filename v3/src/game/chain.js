// Solana, as far as the game needs it: what an address looks like, and what a wallet may add to a paper. For page and referee.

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

// What a wallet may put beside our steps: one limit of work, to 200,000 units, and one tip a unit. Answers the tip in lamports, or
// null: over 0.0001 SOL, or something else. Without a limit the chain counts so many units for every step. `steps`: all of them.
export const BUDGET = 'ComputeBudget111111111111111111111111111111'
export function tip(steps) {
  const said = {}; let units = 0
  for (const { program, keys, data } of steps) {
    if (program !== BUDGET) { units += 2e5; continue }
    const kind = data[0]; units += 3e3
    if (keys.length || kind in said || data.length !== { 2: 5, 3: 9 }[kind]) return null
    said[kind] = data.slice(1).reduceRight((n, b) => n * 256 + b, 0)
  }
  const sum = Math.ceil((said[2] ?? Math.min(units, 14e5)) * (said[3] ?? 0) / 1e6)
  return said[2] > 2e5 || sum > 1e5 ? null : sum
}

// A price as people write it: 0.25 and not 0.25000000.
export const sol = n => { const t = String(Math.floor(n / 1e9)), rest = String(n % 1e9).padStart(9, '0').replace(/0+$/, ''); return rest ? t + '.' + rest : t }

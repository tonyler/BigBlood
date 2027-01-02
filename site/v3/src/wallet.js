import { base64, letter } from './game/chain.js'

// Phantom: who it is, and one letter signed. Fetched only when somebody asks for it. The wallet asks its owner every
// time, and no key ever comes here. What goes wrong is thrown as one word of land.js.
const found = () => { const w = window.phantom?.solana; return w?.isPhantom ? w : null }
// It is put into the page a moment after the page itself.
export const there = async () => { for (let i = 0; i < 10 && !found(); i++) await new Promise(r => setTimeout(r, 100)); return !!found() }
// On a phone the wallet has a browser of its own: this opens the game in it.
export const inside = () => `https://phantom.com/ul/browse/${encodeURIComponent(location.origin + location.pathname)}?ref=${encodeURIComponent(location.origin)}`
const asks = async does => { try { return await does() } catch (e) { throw Error(e?.code === 4001 ? 'refused' : e?.code === -32002 ? 'open' : 'wallet') } }
// What the referee knows this browser by, made of the number only the browser has (server/land.js does the same).
const print = async key => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sunvale land ' + key)))].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('')

// The proof for the referee that the wallet is there. `at`: seconds.
export async function signs(key, at) {
  const w = found()
  if (!w) throw Error('no phantom')
  const address = (await asks(() => w.connect())).publicKey.toString(), page = location.origin, you = await print(key)
  const { signature, publicKey } = await asks(() => w.signMessage(new TextEncoder().encode(letter({ page, address, you, at })), 'utf8'))
  if (publicKey && publicKey.toString() !== address) throw Error('other wallet')
  return { address, signature: base64(signature), at, page }
}
export const leaves = async () => { try { await found()?.disconnect() } catch { /* then it stays known there */ } }

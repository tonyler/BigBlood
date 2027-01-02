import { base58, base64, isAddress, letter, unbase58 } from './game/chain.js'
import { SPEAKS } from './game/steps.js'
import { STAMP } from './game/stamp.js'
import { referee } from './referee.js'

// The player's wallet: who is there, one letter signed, one payment asked for. Fetched only when somebody asks for a wallet.
// The wallet asks its owner every time, and no key ever comes here. What goes wrong is thrown as one word of land.js.

// ---- Who is there ----
// All wallets speak the Wallet Standard (github.com/wallet-standard): the page calls out that it is ready, every wallet hands
// itself over, and one that wakes up later does so by itself. Two events, so it takes no library.
// A wallet is an extension and a stranger: its name is only ever text, and its picture only ever a picture.
const WAIT = 1000, MOST = 12, PICTURE = 200000, MARK = 'sunvale.wallet.name'
const here = new Map()                     // the wallet as it came → how it is shown: { name, icon, wallet }
let told = () => {}
const called = name => typeof name === 'string' ? [...name.normalize('NFKC').replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 24).join('').trim() : ''
const picture = icon => typeof icon === 'string' && icon.length <= PICTURE && /^data:image\/(png|webp|gif|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/.test(icon.trim()) ? icon.trim() : ''
const solana = chains => Array.from(chains ?? []).some(c => typeof c === 'string' && c.startsWith('solana:'))
// How it is shown, or null for one that is of no use here. Whatever it is made of may throw.
export const reads = wallet => {
  try {
    const name = called(wallet.name), does = wallet.features
    return name && solana(wallet.chains) && typeof does['standard:connect']?.connect === 'function' && typeof does['solana:signMessage']?.signMessage === 'function' ? { name, icon: picture(wallet.icon), wallet } : null
  } catch { return null }
}
const register = (...list) => {
  for (const w of list) { const is = here.size < MOST && !here.has(w) && reads(w); if (is) here.set(w, is) }
  told()
  return () => { for (const w of list) here.delete(w); told() }
}
const api = Object.freeze({ register })
window.addEventListener('wallet-standard:register-wallet', ({ detail }) => { try { detail(api) } catch { /* its own trouble */ } })
window.dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: api }))

// Phantom as it was before there was a standard, in the same clothes.
const old = p => ({
  name: 'Phantom', chains: ['solana:mainnet'], features: {
    'standard:connect': { connect: async how => ({ accounts: [{ address: (await p.connect(how?.silent ? { onlyIfTrusted: true } : undefined)).publicKey.toString(), chains: ['solana:mainnet'], features: ['solana:signMessage'] }] }) },
    'standard:disconnect': { disconnect: () => p.disconnect() },
    'solana:signMessage': { signMessage: async ({ account, message }) => {
      const { signature, publicKey } = await p.signMessage(message, 'utf8')
      if (publicKey && publicKey.toString() !== account.address) throw Object.assign(Error(), { word: 'other wallet' })
      return [{ signedMessage: message, signature }]
    } }
  }
})
let phantom = null
// The one used last comes first. Of two with the same name the first counts.
const last = () => { try { return localStorage.getItem(MARK) } catch { return null } }
const marks = name => { try { localStorage.setItem(MARK, name) } catch { /* then it is asked for again */ } }
const all = () => {
  const list = [...here.values()], p = window.phantom?.solana, was = last()
  if (p?.isPhantom && !list.some(w => w.name === 'Phantom')) { if (phantom?.p !== p) phantom = { p, ...reads(old(p)) }; list.push(phantom) }
  return list.filter((w, i) => list.findIndex(o => o.name === w.name) === i).map(w => ({ ...w, last: w.name === was })).sort((a, b) => b.last - a.last)
}
// All that are there, as { name, icon, last }. A wallet is put into the page a moment after the page itself.
export const wallets = async (learns = told) => {
  told = learns
  for (let i = 0; i < WAIT / 100 && !all().length; i++) await new Promise(r => setTimeout(r, 100))
  return all()
}

// ---- Who has none ----
// On a computer a wallet is added to the browser, at its maker's. On a phone each has a browser of its own, and these addresses,
// which the makers name in their own guides, open the game in there.
const MAKERS = [['Phantom', 'https://phantom.com/download', 'https://phantom.com/ul/browse/'], ['Solflare', 'https://solflare.com/download', 'https://solflare.com/ul/v1/browse/'], ['Backpack', 'https://backpack.app/download', 'https://backpack.app/ul/v1/browse/']]
export const phone = () => matchMedia('(hover: none) and (pointer: coarse)').matches
export const ways = (inside = phone()) => MAKERS.map(([name, get, opens]) => ({ name, at: inside ? `${opens}${encodeURIComponent(location.origin + location.pathname)}?ref=${encodeURIComponent(location.origin)}` : get }))

// ---- What it is asked ----
const asks = async does => {
  try { return await does() } catch (e) {
    const code = e?.code, says = String(e?.message ?? '')
    throw Error(typeof e?.word === 'string' ? e.word : code === 4001 || /reject|denied|declined|cancel/i.test(says) ? 'refused' : code === -32002 ? 'open' : 'wallet')
  }
}
// They answer in lists, for they could do several at once.
const first = async does => (await asks(does))?.[0] ?? {}
const able = (account, feature) => isAddress(account?.address) && solana(account.chains) && Array.from(account.features ?? []).includes(feature)
const finds = name => { const w = all().find(w => name ? w.name === name : w.last); if (!w) throw Error(name ? 'wallet' : 'no wallet'); return w }
const opens = async (w, feature, how) => {
  const f = w.wallet.features['standard:connect'], given = await asks(async () => (await f.connect(how))?.accounts ?? w.wallet.accounts)
  const account = Array.from(given ?? []).find(a => able(a, feature))
  if (!account) throw Error('no account')
  return account
}
// The number for the letter, when nobody is in a valley yet: a short line to the referee, one question, one answer.
export const number = (key, { at } = referee() ?? {}, Line = globalThis.WebSocket) => new Promise((yes, no) => {
  if (!at) { no(Error('quiet')); return }
  let line
  const ends = word => { clearTimeout(late); no(Error(word)); try { line?.close() } catch { /* it is shut */ } }, late = setTimeout(ends, 8000, 'quiet')
  try { line = new Line(at.replace(/[^/]*$/, 'letter?') + new URLSearchParams({ v: SPEAKS, s: STAMP })) } catch { ends('quiet'); return }
  line.onopen = () => line.send(JSON.stringify({ key }))
  line.onmessage = ({ data }) => { clearTimeout(late); try { const m = JSON.parse(data); m.once ? yes(m) : no(Error(m.no ?? 'quiet')) } catch { no(Error('quiet')) } line.close() }
  line.onerror = () => ends('quiet')
  line.onclose = ({ code }) => ends(code === 4001 ? 'old page' : 'quiet')
})
// The proof for the referee that the wallet is there. `name`: which one; `once` and `now` come from the referee.
export async function signs(name, { once, now }) {
  const w = finds(name), account = await opens(w, 'solana:signMessage'), page = location.origin, at = Math.round(now), { address } = account
  const message = new TextEncoder().encode(letter({ page, address, once, at }))
  const { signature, signedMessage: text = message } = await first(() => w.wallet.features['solana:signMessage'].signMessage({ account, message }))
  if (signature?.length !== 64) throw Error('wallet')
  // Some put words of their own around a letter. The referee would not know it again.
  if (text.length !== message.length || text.some((b, i) => b !== message[i])) throw Error('other letter')
  marks(w.name)
  return { address, signature: base64(signature), at, page, once }
}
export const leaves = async () => { try { await wallets(); await finds().wallet.features['standard:disconnect']?.disconnect() } catch { /* then it stays known there */ } }

// ---- What it pays ----
// Nothing uses this yet. `bytes`: a transaction, ready but for the signature; `from`: the address that is connected. The wallet
// used last shows it to its owner, signs and sends it; the answer is the signature, as base58, by which anybody can look it up.
// Only on Devnet, where the money is for playing: that is written here and asked nowhere, so no mistake elsewhere can change it.
// A wallet that only signs needs `sends(bytes)`, which sends it off and answers with the signature.
const CHAIN = 'solana:devnet', LONGEST = 1232
export async function pays(bytes, { from = null, chain = CHAIN, sends = null } = {}) {
  if (chain !== CHAIN) throw Error('real money')
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > LONGEST) throw Error('nonsense')
  const knows = on => Array.from(on.chains ?? []).includes(CHAIN)
  await wallets()
  const w = finds(), does = w.wallet.features, direct = does['solana:signAndSendTransaction'], signs = does['solana:signTransaction']
  if (!direct && !(signs && sends)) throw Error('no pay')
  if (!knows(w.wallet)) throw Error('no devnet')
  const account = await opens(w, direct ? 'solana:signAndSendTransaction' : 'solana:signTransaction')
  if (from && account.address !== from) throw Error('other wallet')
  if (!knows(account)) throw Error('no devnet')
  const ask = { account, transaction: bytes, chain: CHAIN }
  let signature
  if (direct) ({ signature } = await first(() => direct.signAndSendTransaction(ask)))
  else {
    const { signedTransaction } = await first(() => signs.signTransaction(ask))
    if (!(signedTransaction instanceof Uint8Array)) throw Error('wallet')
    signature = await sends(signedTransaction)
    if (typeof signature === 'string') signature = unbase58(signature)
  }
  if (signature?.length !== 64) throw Error('wallet')
  return base58(signature)
}

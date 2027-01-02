import { button, el, short } from './land.js'
import { bytes as unbase64 } from './game/chain.js'
import { designAt, ownerOf, readDesign, readRecord, recordAt } from './game/buildings.js'

// "Check on Solana": what Solana itself says about a building, compared with what the game shows. This is the one place where a page
// asks Solana directly, and only when somebody wants to know: so nobody has to believe the game about it.
const RPC = 'https://api.devnet.solana.com', WAIT = 12000
export const sees = address => `https://explorer.solana.com/address/${address}?cluster=devnet`
const hex = b => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join(''), mm = v => Math.round(v * 1000) || 0
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
async function accounts(list, fetch) {
  const answer = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(WAIT), body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getMultipleAccounts', params: [list, { encoding: 'base64', commitment: 'confirmed' }] }) })
  const { result } = await answer.json()
  if (!Array.isArray(result?.value) || result.value.length !== list.length) throw Error('quiet')
  return result.value
}
// `w`: the building as the game shows it, { asset, plot, at, turn, title, size }, and `data` its pieces. Answers { how } with 'none',
// 'writing', 'other' or 'same', and whatever could be read: { owner, record, places }. Throws when Solana does not answer.
export async function checks(w, data, fetch = globalThis.fetch) {
  const { asset } = w, record = await recordAt(asset), [token, lies] = await accounts([asset, record], fetch), owner = ownerOf(token), r = readRecord(lies, asset), places = { nft: asset, record }
  if (!owner || !r) return { how: 'none', places }
  const all = { owner, record: r, places }
  if (r.whole !== r.edition) return { how: 'writing', ...all }
  places.design = await designAt(asset, r.whole)
  const d = await readDesign((await accounts([places.design], fetch))[0], asset, r.whole), print = hex(await crypto.subtle.digest('SHA-256', unbase64(data))), { place } = r
  // The pieces themselves, by their fingerprint, which is made here from both sides. And then where it stands, and how large it is.
  const pieces = !!d?.bytes && d.plan.print === r.plan.print && d.plan.print === print && same(r.plan.size, w.size.map(mm))
  return { how: pieces && place.title === w.title && (!w.plot || same([place.plot, place.at, place.turn], [w.plot, w.at.map(mm), w.turn])) ? 'same' : 'other', ...all }
}

const WORDS = {
  same: 'Checked just now with Solana itself: it is written there piece for piece, just as you see it here.',
  writing: 'It is paid for and it is yours. Solana is still writing down its pieces, look again in a minute.',
  other: 'Solana has it a little differently from what you see here. It may have changed this moment: load the page again and check once more.',
  none: 'Solana does not know this building.', quiet: 'Solana does not answer at the moment. Try again in a while.'
}
const date = s => new Date(s * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), metres = v => (v / 1000).toLocaleString('en-GB', { maximumFractionDigits: 2 })
// The button, and under it what came of it. Whoever draws its page anew keeps the answer: `kept` is a Map that belongs to the page.
// `pieces()`: gets what the game shows, `pieces` and all (await): { ...w, data }. `draws()`: something has changed.
export function proof(w, { kept, pieces, draws }) {
  const box = el('div', 'proof'), { asset } = w, had = kept.get(asset)
  const b = button(had === 'asks' ? 'Asking Solana…' : had ? 'Check again' : 'Check on Solana', async () => {
    kept.set(asset, 'asks'); draws()
    let is
    try { const now = await pieces(); is = await checks(now, now.data) } catch { is = { how: 'quiet' } }
    kept.set(asset, is); draws()
  }, '', 'proof ' + asset)
  b.disabled = had === 'asks'; box.append(b)
  if (!had || had === 'asks') return box
  const { how, owner, record: r, places } = had, said = el('p', how === 'same' ? 'good' : 'soft', WORDS[how]); said.setAttribute('role', 'status'); box.append(said)
  if (r) {
    const facts = el('ul', 'facts')
    for (const f of [`Owner: ${short(owner)}`, `Built on ${date(r.made)} by ${short(r.maker)}`, `${r.plan.size.map(metres).join(' × ')} m, version ${r.edition}${r.edition > 1 ? `, last changed on ${date(r.changed)}` : ''}`, ...r.editors.length && r.editorsOf === owner ? [`May change it too: ${r.editors.map(short).join(', ')}`] : []]) facts.append(el('li', '', f))
    box.append(facts)
  }
  if (places && how !== 'none') {
    const row = el('p', 'soft', 'See for yourself: ')
    for (const [key, word] of [['nft', 'the NFT'], ['record', 'its record'], ['design', 'its pieces']]) if (places[key]) { const a = el('a', '', word); Object.assign(a, { href: sees(places[key]), target: '_blank', rel: 'noopener' }); row.append(key === 'nft' ? '' : ', ', a) }
    box.append(row)
  }
  return box
}

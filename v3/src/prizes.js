import { base58, base64, bytes } from './game/chain.js'
import { MOST, claimToSign, nightAt, readTransaction, say, sign, signedPot, transaction } from './game/pot.js'
import { NO, button, el } from './land.js'

// The prizes of a Cup Night, from this player's side. They come with the first night that has some, or with its plan. The page never
// speaks with Solana: it asks the referee (server/cup.js) and tells only what the referee has seen on the chain.
// Who has a wallet plays for the prizes with it. Everybody else gets a ticket: a key this browser makes and keeps, and nobody can take it out.
const MARK = 'sunvale-ticket', DAY = 86400, KEEPS = 40 * DAY * 1000           // milliseconds after which an old ticket asks no more by itself
const SOL = 1e9, POTS = [0.1, 0.5, 1, 2, 5], HOST = 2                         // ready pots; so many players at least, as server/prizes.js has it
// Sums are for playing, so four places behind the point are enough; never more than there is.
export const sum = n => (Math.floor(n / 1e5) / 1e4).toLocaleString('en-GB', { maximumFractionDigits: 4 })
export const sol = n => `${sum(n)} test SOL`
const nth = n => n + (['th', 'st', 'nd', 'rd'][n] ?? 'th'), same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
const until = t => new Date(t * 1000).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const span = s => { const m = Math.max(1, Math.ceil(s / 60)); return m === 1 ? 'a minute' : m < 90 ? `${m} minutes` : `${Math.round(m / 60)} hours` }

// What the referee, the chain or the wallet says no with, for anybody.
const WORDS = {
  quiet: 'Solana does not answer right now. Try again in a minute.', slow: 'Solana is slow right now. Try again in a minute.', busy: 'One thing after the other, please. Try again in a minute.', 'not known': 'Solana is slow right now. Try again in a minute.',
  'other key': 'There can be no prizes right now.', paused: 'New prizes are paused at the moment.', poor: 'The referee has no test SOL left for the fees, so there are no prizes right now.', 'no wallet': 'For prizes connect your wallet first.',
  'has one': 'This night has its prizes already.', 'pot too big': 'That is more than a pot may hold.', 'other night': 'Another night of yours still holds prizes. Try again when it is over.', enough: 'You have given away enough for today. Tomorrow it goes on.',
  changed: 'The wallet has changed what was written there, so it does not count. Nothing was locked.', 'not now': 'It is too late for that now.', 'not its host': 'Only the host of a night can do that.', nonsense: 'That did not work. Try it once more.',
  few: 'It takes two who can win: with a wallet, or with a ticket in a new enough browser.', other: 'What lies on Solana is not what was agreed on, so it goes back.', chain: 'Solana did not take it. Try it once more.', expired: 'Solana did not take it. Try it once more.',
  'too early': 'It can be taken in a moment.', 'too late': 'The time to take it is over.', 'one each': 'This wallet has a prize of that night already. Connect another one for this.', 'already paid': 'It was paid already.', 'no key': 'Your ticket is in another browser.'
}
const words = (word, { need, has } = {}) => word === 'too little' ? `That needs ${sol(need)} in your wallet, for the pot and a deposit that comes back. It has ${sum(has)}.` : WORDS[word] ?? NO[word] ?? WORDS.nonsense
// What a wallet said no to is told in the words of the wallet.
const told = e => e.m ? words(e.message, e.m) : e.message === 'quiet' ? WORDS.quiet : NO[e.message] ?? WORDS.nonsense

// ---- The ticket ----
// A key that cannot be read, kept as it is in the browser's own drawer. Only when it lies there does its address leave the page:
// a prize for a key that is gone with the page could never be taken.
const opened = () => new Promise((yes, no) => { const r = indexedDB.open('sunvale', 1); r.onupgradeneeded = () => r.result.createObjectStore('keys'); r.onsuccess = () => yes(r.result); r.onerror = r.onblocked = () => no(Error('no drawer')) })
const inside = async (way, does) => { const all = await opened(); try { return await new Promise((yes, no) => { const t = all.transaction('keys', way, { durability: 'strict' }), r = does(t.objectStore('keys')); t.oncomplete = () => yes(r.result); t.onabort = t.onerror = () => no(Error('no drawer')) }) } finally { all.close() } }
export const DRAWER = { finds: () => inside('readonly', s => s.get('ticket')), puts: one => inside('readwrite', s => s.add(one, 'ticket')) }
export async function ticket(drawer, makes) {
  let one = await drawer.finds()
  if (!one && makes) {
    const { privateKey, publicKey } = await crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify'])
    // Another page of this browser may have been quicker: what lies there counts, and never what was only just made.
    try { await drawer.puts({ key: privateKey, address: base58(new Uint8Array(await crypto.subtle.exportKey('raw', publicKey))) }) } catch { /* then there is one */ }
    one = await drawer.finds(); if (!one) throw Error('no drawer')
  }
  return one ? { address: one.address, signs: async what => new Uint8Array(await crypto.subtle.sign('Ed25519', one.key, what)) } : null
}

// ---- What is in the pot ----
export const SPLITS = { all: 'Winner takes all', three: '50 / 30 / 20', equal: 'All the same', own: 'My own' }
// `own`: what was written, one text for each place. Answers { prizes, sum, no }.
export function shares({ split, pot, places, own }, most = MOST.pot) {
  const lamports = t => /^\d{1,2}([.,]\d{0,4})?$|^[.,]\d{1,4}$/.test(t.trim()) ? Math.round(Number(t.trim().replace(',', '.')) * SOL) : NaN
  const prizes = split === 'all' ? [pot] : split === 'three' ? [5, 3, 2].map(n => Math.round(pot * n / 10)) : split === 'equal' ? Array(places).fill(Math.floor(pot / places)) : own.slice(0, own.findLastIndex(t => t.trim()) + 1).map(lamports)
  const all = prizes.reduce((a, b) => a + b, 0)
  return { prizes, sum: all, no: !prizes.length ? 'Write down at least one prize.' : prizes.some(Number.isNaN) ? 'Write each prize as a number, such as 0.25.' : prizes.some(p => p < MOST.prize) ? `The smallest prize is ${sol(MOST.prize)}.` : prizes.some((p, i) => p > prizes[i - 1]) ? 'No place may get more than the one before it.' : all > most ? `At most ${sol(most)} altogether.` : '' }
}
// The host's wallet signs only what was agreed on. Put together once more here, out of what this page knows, it has to be the same, byte for byte.
export async function agreed(tx, paper, { host, prizes, night: { title, games, points, double }, now = Date.now() / 1000 }) {
  const t = readTransaction(tx), plan = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify({ title, games, points, double })))), b => b.toString(16).padStart(2, '0')).join('')
  if (!t || paper?.host !== host || !Array.isArray(paper.prizes) || !same(paper.prizes, prizes) || paper.least !== HOST || paper.plan !== plan || !(paper.until > now + DAY / 24 && paper.until < now + 2 * DAY)) return false
  try { return await nightAt(host, paper.id) === paper.night && same(transaction({ payer: host, steps: [say.create(paper)], blockhash: t.blockhash }), tx) } catch { return false }
}

const STYLE = `#plan .deal{min-height:40px;gap:8px;white-space:nowrap}#plan .deal b{color:var(--leaf)}#plan .prizes{gap:14px}#plan .prizes p{margin:0;line-height:1.3}#plan .prizes .fine{color:var(--soft);font-size:15px}
#plan .prizes .times{flex-wrap:wrap;gap:6px}#plan .prizes .times>span{min-width:62px;margin:0}#plan .prizes .times button,#plan .prizes .times button+button{min-width:46px;padding:0 11px;border:1.5px solid var(--ink);border-radius:8px}
#plan .own{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}#plan .own label{display:flex;align-items:center;gap:6px;padding-left:9px;border:1.5px solid var(--ink);border-radius:8px;background:#fffaf0;font-weight:700}#plan .own input{min-height:40px;text-align:right}
#plan .won{display:flex;flex-wrap:wrap;gap:6px 8px;margin:0;padding:0;list-style:none}#plan .won li{display:flex;gap:7px;padding:5px 11px;border-radius:16px;background:var(--board);color:#fff3d0}#plan .won b{color:#ffc93a}
#plan .prizes .end{display:flex;align-items:center;flex-wrap:wrap;gap:8px 14px;padding:0;border:0}#plan .prizes .end .said{flex:1;min-width:140px}#plan .prizes .lead{min-width:120px}
#talk .pot{margin-top:7px;padding-top:6px;border-top:1px solid #fff6df29}#talk .pot strong{color:#ffc93a}#talk .pot small{margin-left:8px;color:#9fe08a}
.account .prize{display:grid;gap:8px;padding:11px 13px;border:1.5px solid var(--ink);border-radius:10px;background:#ffe9ad}.account .prize strong{font:800 20px/1.15 var(--head)}
@container(max-height:430px) or (max-width:600px){#plan .deal{min-height:34px;padding:0 9px;font-size:14.5px}#plan .scroll.prizes{gap:8px}#plan .prizes .fine{font-size:13.5px}#plan .own input{min-height:34px;font-size:16px}#plan .won li{padding:3px 9px;font-size:14.5px}#plan .prizes .times button{min-height:36px}}
@container(max-width:640px){#plan .deal{flex:none;flex-direction:column;justify-content:center;gap:1px;line-height:1.1}}@container(max-width:480px){#plan .own{grid-template-columns:1fr 1fr}#plan .deal{flex-direction:row;gap:8px}}`
const dresses = () => { if (!globalThis.document?.adoptedStyleSheets) return; const s = new CSSStyleSheet(); s.replaceSync(STYLE); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s] }

export class Prizes {
  // `night`: night.js, with `account` and `sheet()` from main.js; `drawer` and `wallet` are others in the tests.
  constructor(night, { drawer = DRAWER, wallet = () => import('./wallet.js') } = {}) {
    Object.assign(this, { night, drawer, wallet, q: 0, asked: new Map(), was: null, ticket: null, line: '', getting: false, none: false, days: 7, won: [], seen: new Set(), wish: null, busy: false, turn: 0, no: '', gave: false, may: { no: 'off' }, deals: new WeakMap(), bell: null })
    if (night.account) { night.account.prize = one => this.sheet(one); night.account.rewards = () => { if (this.ticket || this.won.length) this.looks() } }
    dresses()
  }
  get pot() { return this.night.on ? this.night.now.pot ?? null : null }
  get purse() { return this.night.account?.address ?? null }
  get now() { return this.night.company.now() }

  // ---- Asked and answered ----
  asks(deed, more = {}, seconds = 20) {
    const { night, asked } = this, q = ++this.q
    return new Promise((yes, no) => {
      if (!night.open) { no(Error('quiet')); return }
      const late = setTimeout(() => { asked.delete(q); no(Error('quiet')) }, seconds * 1000)
      asked.set(q, m => { clearTimeout(late); asked.delete(q); m.no ? no(Object.assign(Error(m.no), { m })) : yes(m) })
      night.company.net.raw(JSON.stringify({ t: 'prize', do: deed, q, key: night.account?.land.number, ...more }))
    })
  }
  hears({ q, ...m }) { this.asked.get(q)?.(m) }
  // At every new line. Somebody may have won days ago, and comes back with the same browser.
  async begins() {
    for (const answer of [...this.asked.values()]) answer({ no: 'quiet' })
    this.was = null; this.line = ''; this.wish = null; this.no = ''; this.turn++; this.busy = false; this.gave = false
    if (!this.night.open) return
    const at = (() => { try { return Number(localStorage.getItem(MARK)) } catch { return 0 } })()
    if (!at) return
    if (Date.now() - at > KEEPS) { try { localStorage.removeItem(MARK) } catch { /* then it asks once more */ } }
    await this.gets(false); await this.looks()
  }
  // Finds the ticket, or makes one, and shows the referee that it is this browser's: once for every line.
  async gets(makes) {
    const { id } = this.night
    if (this.getting || this.line === id || !id) return
    this.getting = true
    try {
      if (!(this.ticket ??= await ticket(this.drawer, makes))) return
      if (makes) try { localStorage.setItem(MARK, Date.now()) } catch { /* then it is only found when a night has prizes */ }
      const s = base64(await this.ticket.signs(new TextEncoder().encode(`Sunvale prize ticket for ${id}`)))
      if (this.night.id !== id || !(await this.asks('ticket', { ticket: this.ticket.address, s })).ok || this.night.id !== id) return
      this.line = id; this.none = false
      if (makes) { const { claim } = await this.asks('may').catch(e => e.m ?? {}); if (claim) this.days = Math.round(claim / DAY) }
    } catch (e) { if (!e.m && e.message !== 'quiet') this.none = true } finally { this.getting = false; this.draws() }
  }
  // What waits for this browser.
  async looks() {
    try { this.won = (await this.asks('mine')).won } catch { return }
    for (const w of this.won) {
      const key = w.night + w.slot; if (w.paid || this.seen.has(key)) continue
      this.seen.add(key); if (!w.wallet && !this.pot?.my) this.tells(`You won ${sol(w.sum)}! It waits in the menu under Wallet until ${until(w.take)}.`, true)
    }
    this.draws()
  }
  tells(text, loud = false) { this.night.events.push(['pot', text, loud]) }
  draws() { const { account } = this.night; if (account?.root.isConnected) account.draws() }

  // ---- The evening goes on ----
  sees() {
    const { night, pot, was } = this, { now, leads } = night
    this.was = pot
    if (!night.on || now.phase !== 'open' || !leads) { this.wish = null; if (this.busy) { this.turn++; this.busy = false } this.no = '' }
    // It is open and led by this player: now the prizes that were planned for it.
    else if (this.wish && !this.gave && !this.busy && !this.no && !pot?.live && !pot?.dropped) this.makes()
    if (!pot) { if (!this.opens) this.gave = false; return }
    const lies = p => p?.known && ['open', 'start', 'on', 'ranks', 'wait', 'pay'].includes(p.is), ends = p => !p || p.dropped || ['off', 'back', 'gone'].includes(p.is)
    if (pot.live && now.me && !this.purse && !this.none && this.line !== night.id && now.phase !== 'end') this.gets(true)
    if (pot.live && lies(pot) && !(was && lies(was)) && now.phase === 'open') this.tells(leads ? `${sol(pot.sum)} is locked on Solana. Your night has prizes!` : `${sol(pot.sum)} can be won in ${now.title}, locked on Solana.${now.me ? '' : ' Everybody can join, it is free.'}`)
    if (pot.is === 'on' && was && was.is !== 'on' && now.me) this.tells(pot.in ? `You play for ${sol(pot.sum)}.` : 'The list for the prizes is closed. You play for the points.')
    if (ends(pot) && was && !ends(was)) this.tells(this.gave ? 'No prizes this time. The pot goes back to your wallet.' : 'There are no prizes this time. The pot goes back to its host.')
    if (pot.my && !was?.my) { this.tells(this.mine(pot), true); if (!pot.my[3]) this.looks() }
    else if (pot.my?.[2] && was.my && !was.my[2]) this.tells(`Your ${sol(pot.my[1])} is in your wallet.`, true)
  }
  // To somebody who has won.
  mine({ my: [place, n, paid, wallet], pays, take }) {
    const first = `You won ${sol(n)}`
    if (!paid && take <= this.now) return first + '. The time to collect it has ended.'
    return paid ? `${first}. It is in your wallet.` : wallet ? `${first}! ${this.now < pays ? `It goes to your wallet in about ${span(pays - this.now)}.` : 'It is on its way to your wallet.'}` : `${first}! ${this.purse ? 'Take it' : 'Connect a wallet to take it'}, it waits until ${until(take)}.`
  }

  // ---- The host gives something ----
  // `prizes`: lamports for each place. The referee writes the paper, the wallet signs it, and the referee sends it on.
  async makes(prizes = this.wish ?? this.pot?.prizes) {
    const { night } = this, turn = ++this.turn, host = this.purse, still = () => turn === this.turn
    if (!prizes || !this.opens) return
    this.wish = prizes; this.busy = true; this.no = ''
    try {
      const { agrees } = await this.wallet(); if (!host) throw Error('no wallet')
      const { tx, paper } = await this.asks('make', { prizes }, 30), paperTx = bytes(tx); if (!still()) return
      if (!await agreed(paperTx, paper, { host, prizes, night: night.now, now: this.now })) throw Object.assign(Error('changed'), { m: {} })
      const signed = await agrees(paperTx, host); if (!still()) return
      if (!signedPot(signed, paper) || this.purse !== host) throw Object.assign(Error('changed'), { m: {} })
      await this.asks('made', { tx: base64(signed) }); if (still()) this.gave = true
    } catch (e) { if (still()) this.no = told(e) } finally { if (still()) this.busy = false }
  }
  drops() { this.turn++; this.busy = false; this.gave = false; this.wish = null; this.no = ''; if (this.opens) this.asks('drop').catch(e => { this.no = told(e) }) }
  // While a paper is under way nothing begins: with a key pressed too early there would be no prizes.
  get opens() { return this.night.leads && this.night.now.phase === 'open' }
  get waiting() { const { pot } = this; return this.opens && this.gave && (!pot || pot.is === 'draft' && !pot.why && !pot.dropped) }
  get holds() { const { pot } = this; return this.opens && (this.busy || this.waiting || !!pot?.live && !['open', 'on'].includes(pot.is)) }
  // What the button to begin says instead, when there are to be prizes and there are none.
  get starts() { return this.opens && !this.waiting && !this.pot?.live && !this.pot?.dropped && (this.wish || this.pot?.is === 'draft') ? 'start without prizes' : '' }

  // ---- In the hall (talk.js) ----
  // All that is to be seen of it, so that it is drawn again when something of it changes.
  get stand() { const { pot } = this; return [this.busy, this.gave, this.no, this.line === this.night.id, this.none, !!this.purse, this.wish?.length, this.now > (pot?.take ?? 0), pot?.pays ? Math.ceil((pot.pays - this.now) / 60) : 0] }
  get says() {
    const { pot, night } = this, { now, leads } = night, { is, known, live } = pot ?? {}
    if (this.waiting) return 'The prizes are on their way to Solana.'
    if (this.busy) return 'Your wallet asks you now. When you agree, the prizes are locked for this night.'
    if (this.no) return this.no
    if (!pot && !this.wish) return ''
    if (!pot || is === 'draft') return leads && pot?.why ? words(pot.why === 'refused' ? 'chain' : pot.why) : leads ? 'The prizes are not locked yet.' : ''
    if (!live) return is === 'back' ? 'There are no prizes this time. The pot is back with its host.' : pot.dropped || is === 'off' ? 'There are no prizes this time. The pot goes back to its host.' : is === 'gone' ? 'The pot was taken back.' : ''
    if (is === 'sent') return 'The prizes are on their way to Solana.'
    if (pot.my) return this.mine(pot)
    if (!known) return 'Solana does not answer right now. The game goes on, the prizes follow.'
    if (is === 'start') return 'The list of players goes to Solana, then it begins.'
    if (is === 'open') {
      if (leads && pot.why) return words(pot.why)
      return !now.me ? 'Join before it begins, and you can win them. It is free.' : this.purse ? 'You play for them with your wallet.' : this.none ? 'This browser cannot keep a ticket. Connect a wallet to play for the prizes.' : this.line === night.id ? `Your ticket is in this browser. If you win, come back with the same one within ${this.days} days to take it.` : 'You are getting a ticket…'
    }
    if (is === 'on') return pot.in ? 'You play for them.' : now.me ? 'The list was closed when it began: you play for the points.' : ''
    if (is === 'ranks') return 'The places go to Solana.'
    if (is === 'wait') return `The prizes are paid in about ${span(pot.pays - this.now)}.`
    return pot.won?.every(w => w[3]) ? 'All prizes are paid.' : 'The prizes are being paid.'
  }
  // `talk.twice` makes a button that wants to be pressed twice.
  panel(talk) {
    const { pot } = this, text = this.says, box = el('div', 'pot'), prizes = pot?.prizes ?? this.wish
    if (!text && !pot?.live) return { lines: [], deeds: [] }
    if (prizes && (pot?.live || this.busy || this.no || pot?.is === 'draft')) {
      const head = el('p'), all = pot?.live ? pot.sum : prizes.reduce((a, b) => a + b, 0); head.append(el('strong', '', sol(all)), ...this.word ? [el('small', '', this.word)] : []); box.append(head)
      box.append(el('p', '', pot?.won ? pot.won.slice(0, 5).map(([name, place, n, paid]) => `${place}. ${name || 'Somebody'}: ${sum(n)}${paid ? ' ✓' : ''}`).join(', ') : prizes.length === 1 ? 'for the winner' : prizes.every(p => p === prizes[0]) ? `${sum(prizes[0])} for each of the first ${prizes.length}` : prizes.map((p, i) => `${nth(i + 1)} ${sum(p)}`).join(', ')))
    }
    if (text) box.append(el('p', 'note', text))
    const deeds = []
    if (this.opens && this.starts && !this.busy && this.purse) deeds.push(talk.button('Lock the prizes', () => this.makes(), 'lead'))
    if (this.opens && !pot?.dropped && (pot?.live || this.busy || this.gave)) deeds.push(talk.twice('Play without prizes', 'The pot goes back?', () => this.drops()))
    if (pot?.my && !pot.my[2] && !pot.my[3] && this.now < pot.take || this.opens && this.starts && !this.purse) deeds.push(talk.button(pot?.my ? 'Take your prize' : 'Connect wallet', () => this.night.sheet?.(), 'lead'))
    return { lines: [box], deeds }
  }
  // Only said while the referee has just seen it.
  get word() { const { pot } = this; return !pot?.live || !pot.known ? '' : ['open', 'start', 'on', 'ranks', 'wait'].includes(pot.is) ? 'Locked on Solana' : pot.won?.length && pot.won.every(w => w[3]) ? 'Paid' : '' }
  // For the board over the stage (graphics/tally.js).
  get board() {
    const { pot, word } = this; if (!pot?.live || pot.is === 'sent') return null
    return { sum: sol(pot.sum), word, prizes: pot.prizes.map(sum), won: Object.fromEntries((pot.won ?? []).map(w => [w[4], `${sum(w[2])} SOL`])), wait: pot.is === 'wait' ? `Paid in ${span(pot.pays - this.now)}` : '' }
  }

  // ---- In the plan (evening.js) ----
  // Are there prizes here at all? Asked anew with every plan.
  async plans(draws) { const m = await this.asks('may').catch(e => e.m ?? { no: 'quiet' }), is = JSON.stringify(m); if (is === JSON.stringify(this.may)) return; this.may = m; draws() }
  get there() { return this.may.wallet !== undefined }
  // What was planned for this night, as the referee wants it, or nothing.
  of(z) { const d = this.deals.get(z), s = d && shares(d, this.may.pot); return s && !s.no ? s : null }
  row(z, opens) {
    if (!this.there) return []
    const b = button('', opens, 'deal', 'prizes'), deal = this.bars ? null : this.of(z)
    b.append(el('span', '', 'Prizes'), el('b', '', deal ? sol(deal.sum) : 'None')); b.title = 'Prizes for the winners'; return [b]
  }
  get bars() { const { no, wallet } = this.may; return no ? words(no) : wallet && this.purse ? '' : words('no wallet') }
  // The night is opened: its prizes follow as soon as it is there.
  opening(z) { const d = this.there && !this.bars && this.of(z); this.wish = d ? d.prizes : null; this.no = ''; this.gave = false; this.deals.delete(z) }
  page(body, evening) {
    const { z } = evening, { bars } = this, end = el('div', 'end'), said = el('p', 'said'), done = button('Done', () => evening.plan.goes('night'), 'lead', 'done')
    if (bars) { end.append(said, this.may.wallet && this.purse || this.may.no ? done : button('Connect wallet', () => this.night.sheet?.(), 'lead', 'connect')); body.append(el('p', '', bars), end); return }
    const most = this.may.pot ?? MOST.pot, d = this.deals.get(z), list = el('ul', 'won'), pick = (name, all, is, does) => evening.choice(name, all, is, does)
    const tells = () => { const { prizes, no } = this.deals.get(z) ? shares(this.deals.get(z), most) : { prizes: [] }; said.textContent = no || ''; done.disabled = !!no; list.replaceChildren(...no ? [] : prizes.map((p, i) => { const li = el('li'); li.append(el('b', '', nth(i + 1)), el('span', '', sum(p))); return li })) }
    const change = more => this.deals.set(z, { split: 'all', pot: SOL, places: 3, own: ['0.5', '0.3', '0.2'], ...this.deals.get(z), ...more })
    const pots = d?.split === 'own' ? [[0, 'None'], ['own', sol(Math.max(0, shares(d, most).sum || 0))]] : [[0, 'None'], ...POTS.filter(p => p * SOL <= most).map(p => [p * SOL, String(p)])]
    body.append(pick('Test SOL', pots, !d ? 0 : d.split === 'own' ? 'own' : d.pot, v => { if (!v) this.deals.delete(z); else if (v !== 'own') change({ pot: v }) }))
    if (d) {
      body.append(pick('Shared', Object.entries(SPLITS), d.split, split => change({ split })))
      if (d.split === 'equal') body.append(pick('Places', [2, 3, 4, 5, 6, 7, 8].map(n => [n, String(n)]), d.places, places => change({ places })))
      if (d.split === 'own') { const own = el('div', 'own'); own.append(...Array.from({ length: MOST.places }, (_, i) => { const l = el('label', '', nth(i + 1)), f = evening.plan.field('input', d.own[i] ?? '', 6, '0', t => { const all = Array.from({ length: MOST.places }, (_, k) => this.deals.get(z).own[k] ?? ''); all[i] = t; change({ own: all }); tells() }); f.inputMode = 'decimal'; f.setAttribute('aria-label', `Prize for the ${nth(i + 1)} place`); l.append(f); return l })); body.append(own) }
      body.append(list)
    }
    body.append(el('p', 'fine', d ? 'Test SOL is play money and worth nothing. When you open the night your wallet asks you. A small deposit comes back later, and the whole pot does if the night does not begin.' : 'Give test SOL to the winners. It is play money and worth nothing.'))
    end.append(said, done); body.append(end); tells()
  }

  // ---- In the menu, under Wallet (account.js) ----
  sheet(one) {
    clearTimeout(this.bell)
    const soon = this.won.filter(w => !w.paid && w.pays > this.now).map(w => w.pays - this.now)
    if (soon.length) this.bell = setTimeout(() => this.draws(), Math.min(...soon) * 1000 + 5000)
    return this.won.filter(w => !w.paid || w.fresh).map(w => {
      const box = el('div', 'prize'), early = w.pays - this.now; box.append(el('strong', '', `You won ${sol(w.sum)}`))
      if (w.paid) box.append(el('span', '', 'It is in your wallet now.'))
      else if (w.wallet) box.append(el('span', '', early > 0 ? `It goes to your wallet by itself in about ${span(early)}.` : 'It goes to your wallet by itself.'))
      else {
        box.append(el('span', '', !this.purse ? `Connect a wallet to take it, it waits until ${until(w.take)}.` : early > 0 ? `You can take it in about ${span(early)}. Then it waits until ${until(w.take)}.` : `It waits until ${until(w.take)}.`))
        if (this.purse && early <= 0) box.append(one('Take it', () => this.takes(w), 'lead', 'prize' + w.night + w.slot))
      }
      return box
    })
  }
  // The ticket signs this one claim, and only after it was read: to this wallet, this prize, and nothing else.
  takes(w) {
    return this.night.account.doing('The prize is on its way…', async () => {
      try {
        if (!this.ticket) throw Object.assign(Error('no key'), { m: {} })
        const { night, slot } = w, to = this.purse, { address } = this.ticket, { tx } = await this.asks('take', { night, slot }), paper = bytes(tx), what = to && claimToSign(paper, { night, slot, to, winner: address })
        if (!what) throw Object.assign(Error('nonsense'), { m: {} })
        await this.asks('took', { tx: base64(sign(paper, address, await this.ticket.signs(what))) }, 120)
        w.paid = w.fresh = true
        return `${sol(w.sum)} is in your wallet.`
      } catch (e) { this.looks(); throw Object.assign(Error(e.message), { words: told(e) }) }
    })
  }
}

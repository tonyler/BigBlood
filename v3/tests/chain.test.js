// A wallet instead of a browser: who is believed, what goes along with it, and what the referee keeps for it.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as chain from '../src/game/chain.js'
import { letter } from '../src/game/letter.js'
import { Book, START } from '../src/game/land.js'
import { PLOTS } from '../src/world/plots.js'
import { topAt } from '../src/world/blocks.js'
import { Numbers, signed } from '../server/chain.js'
import { Office } from '../server/land.js'
import { Saves } from '../server/saves.js'
import { footing } from '../server/places.js'
import { penned } from '../server/pen.js'
import { Lines, valley } from './lines.js'
import { PAGE, wallet } from './wallets.js'

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
const T = 1.8e9, [one, two] = PLOTS, KEY = n => n.toString(16).padStart(32, '0'), ANN = wallet(1), BEN = wallet(2)
const desk = (more = {}) => { const o = new Office({ clock: () => o.now, ...more }); o.now = T; return Object.assign(o, { asks: (n, m, name = 'P' + n) => o.hears({ key: KEY(n), ...m }, name), signs: (n, w) => o.asks(n, { do: 'sign', ...w(o.asks(n, { do: 'once' }).once, o.now) }) }) }

test('an address is a key of 32 bytes, written as Solana writes it', () => {
  assert.equal(chain.base58(new Uint8Array(32)), '1'.repeat(32)); assert.equal(chain.base58(Buffer.from('Hello World!')), '2NEpo7TZRRrLZSi2U')
  for (const a of ['11111111111111111111111111111111', '3c8HpEKegs7L9GDJCejUfodsjNZDi4NSKZbTUETxeJmw', ANN.at]) { assert.ok(chain.isAddress(a), a); assert.equal(chain.base58(chain.unbase58(a)), a) }
  for (const bad of ['', null, 7, 'sunvale', ANN.at + '1', ANN.at.slice(0, -2), ANN.at.slice(0, -1) + '0', '1'.repeat(33), 'z'.repeat(44)]) assert.ok(!chain.isAddress(bad), String(bad))
})
test('only a wallet that signed this very letter for this page, just now, is believed', () => {
  const good = ANN('abc', T), fine = (more, now = T, pages = []) => signed({ ...good, ...more }, now, pages)
  assert.equal(fine({}, T + 60), ANN.at); assert.equal(fine({}, T + 700), null); assert.equal(fine({}, T - 700), null)
  for (const bad of [{ once: 'abd' }, { once: undefined }, { at: T + 1 }, { at: 'now' }, { address: BEN.at }, { address: '' }, { address: null }, { signature: '%%' }, { signature: chain.base64(new Uint8Array(64)) }, { signature: 1 }, { page: 'http://localhost:1' }, { page: 'nowhere' }]) assert.equal(fine(bad), null, JSON.stringify(bad))
  // Where the game runs for everybody only its own address counts, and a letter for another page is none.
  const ours = 'https://tonyler.github.io', real = ANN('abc', T, ours)
  assert.equal(signed(real, T, [ours]), ANN.at); assert.equal(signed(good, T, [ours]), null); assert.equal(signed(real, T), null)
  assert.equal(signed(ANN('abc', T, 'https://sunvale.example'), T, [ours]), null); assert.equal(signed({ ...real, page: ours + '/' }, T, [ours]), null)
  // Keys that belong to nobody: one signature fits nearly every letter.
  const none = new Uint8Array(32); none[0] = 1
  const all = new Uint8Array(64); all[0] = 1
  assert.equal(fine({ address: chain.base58(none), signature: chain.base64(all) }), null)
})
test('the letter is one wallets know, and names the page, its own number and the time', () => {
  const text = letter({ page: PAGE, address: ANN.at, once: 'abc', at: T })
  assert.ok(text.startsWith(`${new URL(PAGE).host} wants you to sign in with your Solana account:\n${ANN.at}\n\n`)); assert.match(text, /\n\nURI: http:\/\/localhost:8080\nVersion: 1\nNonce: abc\nIssued At: 2027-01-15T08:00:00.000Z$/)
})
test('a letter counts once, in the browser it was written for, and not for long', () => {
  const o = desk(), once = n => o.asks(n, { do: 'once' }), shows = (n, letter) => o.asks(n, { do: 'sign', ...letter }), no = (n, letter, why = 'old letter') => { const a = shows(n, letter); assert.equal(a.no, why); assert.equal(a.book.wallet, null) }
  const a = once(1); assert.match(a.once, /^[0-9a-z]{32}$/); assert.equal(a.now, T); assert.equal(a.book, undefined)
  // In another browser it is worth nothing, whether that one has a number too or none, and it still counts at home.
  const first = ANN(a.once, T); no(2, first); once(2); no(2, first); assert.equal(shows(1, first).done, 'sign')
  // Shown again: no more, neither at once nor after signing out, and the wallet of that browser stays what it was.
  const again = shows(1, first); assert.equal(again.no, 'old letter'); assert.equal(again.book.wallet, ANN.at)
  o.asks(1, { do: 'leave' }); no(1, first)
  // Numbers nobody has drawn, and what is none at all.
  no(3, ANN('0'.repeat(32), T)); once(3); no(3, ANN('0'.repeat(32), T)); for (const bad of [undefined, null, 7, '', {}, ['x']]) { once(3); no(3, { ...first, once: bad }) }
  // One try for each number, also when the letter was no good, and a new number takes the place of the old one.
  const b = once(4).once; no(4, { ...ANN(b, T), signature: BEN(b, T).signature }, 'not signed'); no(4, ANN(b, T))
  const old = once(4).once, fresh = once(4).once; assert.notEqual(old, fresh); no(4, ANN(old, T)); no(4, ANN(fresh, T))
  // For another page: refused as before, and used up.
  const c = once(5).once; no(5, ANN(c, T, 'https://sunvale.example'), 'not signed'); no(5, ANN(c, T))
  // Ten minutes, whatever time the letter says.
  const d = once(6).once; o.now = T + 601; no(6, ANN(d, o.now)); const e = once(6).once; o.now += 599; assert.equal(shows(6, ANN(e, o.now)).done, 'sign')
  // Two in the same moment: the office does one after the other.
  const f = ANN(once(7).once, o.now); assert.deepEqual([shows(7, f), shows(7, f)].map(a => a.no ?? a.done), ['sign', 'old letter'])
})
test('asking for numbers without end fills no memory and keeps nobody else out', () => {
  const n = new Numbers({ life: 600, each: 3, all: 8 }), mine = n.gives('me', 'mine', T)
  for (let k = 0; k < 100; k++) n.gives('a' + k, 'flood', T); assert.equal(n.all.size, 4); assert.ok(n.takes('me', mine, T)); assert.ok(!n.takes('a0', undefined, T))
  // From many addresses: the oldest make room. What is too old goes by itself.
  for (let k = 0; k < 100; k++) n.gives('b' + k, 'flood' + k, T + 1); assert.equal(n.all.size, 8); assert.equal(n.homes.size, 8)
  for (let k = 0; k < 9; k++) n.gives('same', 'flood', T + 2); assert.equal(n.all.size, 8)
  n.tidies(T + 602); assert.equal(n.all.size, 1); n.tidies(T + 603); assert.equal(n.all.size, 0); assert.equal(n.homes.size, 0)
  const o = desk(); for (let k = 1; k <= 200; k++) o.hears({ key: KEY(k), do: 'once' }, 'P', 'here'); assert.equal(o.numbers.all.size, 30)
  o.now += 601; o.tidies(); assert.equal(o.numbers.all.size, 0)
})
test('land goes along to the wallet, and is there in the next browser', () => {
  const o = desk()
  o.asks(1, { do: 'buy', plot: one.id, price: one.buy }); assert.equal(o.asks(1, {}).book.wallet, null)
  const a = o.signs(1, ANN)
  assert.equal(a.done, 'sign'); assert.equal(a.book.wallet, ANN.at); assert.equal(a.book.plots[one.id].mine, 1); assert.equal(a.book.tokens, START - one.buy)
  // A second browser had spent something too. The tokens of the beginning are given only once.
  o.asks(2, { do: 'rent', plot: two.id, days: 5, price: two.day })
  const b = o.signs(2, ANN)
  assert.equal(b.book.tokens, START - one.buy - 5 * two.day); assert.equal(b.book.plots[one.id].mine, 1); assert.equal(b.book.plots[two.id].here, 1)
  assert.equal(o.asks(1, {}).book.tokens, b.book.tokens)
  // Whoever signs out has nothing, and nothing is lost. No new beginning either: the wallet has those tokens.
  const c = o.asks(2, { do: 'leave' })
  assert.equal(c.book.wallet, null); assert.ok(!c.book.plots[one.id].mine); assert.equal(c.book.tokens, 0); assert.equal(o.asks(1, {}).book.plots[one.id].mine, 1)
  assert.equal(o.asks(3, { do: 'sign', ...ANN('somebody', T) }).no, 'old letter')
  // It all lasts, also for a book from the time when land was paid for on another network.
  const again = Book.from({ ...JSON.parse(o.text()), orders: {} }); assert.deepEqual(again.links, o.book.links); assert.equal(again.at(one.id, T).owner, ANN.at)
  assert.equal(Book.from({ ...JSON.parse(o.text()), links: { x: 'nobody' } }), null)
})
test('signing in and out makes no tokens, and nothing bought is for nothing', () => {
  const o = desk(), all = () => Object.values(o.book.owners).reduce((n, p) => n + p.tokens, 0)
  o.signs(1, ANN)
  for (let n = 0; n < 5; n++) { o.asks(1, { do: 'leave' }); assert.equal(o.asks(1, { do: 'buy', plot: two.id, price: two.buy }).no, 'poor'); assert.equal(o.signs(1, ANN).book.tokens, START) }
  assert.equal(all(), START)
  // With another wallet it begins as any other does.
  o.asks(1, { do: 'leave' }); assert.equal(o.signs(1, BEN).book.tokens, START)
  // Two browsers that have both spent more than half do not fit into one wallet.
  o.asks(1, { do: 'leave' }); o.book.owners[BEN.at].tokens = 100
  assert.equal(o.asks(4, { do: 'buy', plot: one.id, price: one.buy }).done, 'buy')
  const no = o.signs(4, BEN); assert.equal(no.no, 'spent'); assert.equal(no.book.wallet, null); assert.equal(no.book.plots[one.id].mine, 1); assert.equal(no.book.tokens, START - one.buy)
  assert.ok(Book.from(JSON.parse(o.text())))
})
test('what is kept with a wallet lasts, belongs to it alone, and does not grow without end', () => {
  const folder = mkdtempSync(join(tmpdir(), 'saves-'))
  try {
    const o = desk({ folder }), at = [12.3456, 1, -7, 2], look = { body: 'chunky' }
    assert.equal(o.asks(1, { do: 'keep', look, at }).no, 'no wallet'); assert.equal(o.asks(1, { do: 'back' }).no, 'no wallet')
    o.signs(1, ANN); assert.equal(o.asks(1, { do: 'back' }).saved, null)
    assert.equal(o.asks(1, { do: 'keep', look, at }, 'Rex').kept, true); for (const bad of [null, [1, 2, 3], [1, 2, 3, NaN], 'here']) assert.equal(o.asks(1, { do: 'keep', look, at: bad }).kept, false)
    o.signs(2, ANN); assert.deepEqual(o.asks(2, { do: 'back' }).saved.at, [12.35, 1, -7, 2]); o.signs(3, BEN); assert.equal(o.asks(3, { do: 'back' }).saved, null)
    o.saves.writes(); const again = new Saves({ folder }); assert.equal(again.of(ANN.at).name, 'Rex'); assert.equal(again.of(BEN.at), null)
    // A file nobody can read is put aside, never written over.
    writeFileSync(join(folder, 'saves.json'), '{"half'); assert.equal(new Saves({ folder }).all.size, 0); assert.throws(() => readFileSync(join(folder, 'saves.json')))
  } finally { rmSync(folder, { recursive: true }) }
})

// ---- In the valley ----
const setup = () => { const net = new Lines(), o = desk(); net.judge.office = (m, name, home, answers) => answers(o.hears(m, name, home)); return [net, o] }
const proof = o => ({ do: 'sign', ...ANN(o.asks(1, { do: 'once' }).once, T) })
const heard = (net, page, m) => { const { tell } = net.judge; let a = null; net.judge.tell = (id, t) => { if (id === page.net.id && t.t === 'land') a = t; tell(id, t) }; net.judge.hear(page.net.id, JSON.stringify({ t: 'land', n: 1, key: KEY(1), ...m })); net.judge.tell = tell; return a }
const off = (p, x, z) => Math.hypot(p.x - x, p.z - z)
test('who comes back with a wallet stands where it was, and looks the same', () => {
  const [net, o] = setup(), a = net.page('Rex'); net.run(1)
  assert.equal(heard(net, a, { do: 'back' }).no, 'no wallet'); assert.equal(heard(net, a, proof(o)).done, 'sign'); assert.equal(heard(net, a, { do: 'back' }).saved, null)
  net.put([a, 40, 150]); net.run(1); const p = net.at(a), was = { ...p.place }, { look } = p
  net.judge.leave(p.id); const { at } = o.saves.of(ANN.at); assert.ok(off(was, at[0], at[2]) < 0.1)
  // Another visit, in another browser.
  net.pages.length = 0; const b = net.page('Somebody'); net.run(1); assert.ok(off(net.at(b).w, 40, 150) > 20)
  heard(net, b, proof(o)); const { saved } = heard(net, b, { do: 'back' }); net.run(1)
  assert.equal(saved.name, 'Rex'); assert.deepEqual(saved.look, look); assert.ok(off(net.at(b).w, 40, 150) < 1); assert.ok(off(b.walker, 40, 150) < 1, 'its page knows')
  // Once for each visit: it is no way to travel.
  net.put([b, 60, 150]); net.run(1); assert.equal(heard(net, b, { do: 'back' }).saved, null); assert.ok(off(net.at(b).w, 60, 150) < 1)
  net.run(31); assert.ok(Math.abs(o.saves.of(ANN.at).at[0] - 60) < 1, 'looked at again')
})
test('a page cannot say itself what is kept', () => {
  const [net, o] = setup(), a = net.page('Rex'); net.run(1); heard(net, a, proof(o)); heard(net, a, { do: 'back' })
  assert.equal(heard(net, a, { do: 'keep', at: [0, 0, 0, 0], look: {} }), null); assert.equal(net.at(a).strikes, 1); assert.equal(o.saves.of(ANN.at)?.at[0] === 0, false)
})
test('one goes to one’s own land from anywhere, and to nobody else’s', () => {
  const [net] = setup(), a = net.page('Rex'); net.run(1); const p = net.at(a)
  assert.equal(heard(net, a, { do: 'go', plot: one.id }).no, 'not yours'); for (const plot of [null, 'x', 7]) assert.equal(heard(net, a, { do: 'go', plot }).no, 'not yours')
  heard(net, a, { do: 'buy', plot: one.id, price: one.buy }); assert.equal(heard(net, a, { do: 'go', plot: one.id }).done, 'go'); net.run(1)
  assert.ok(off(p.w, ...one.gate) < 3); assert.ok(off(a.walker, ...one.gate) < 3, 'its page knows')
  p.game = { home: [0, 0, 0, 0] }; assert.equal(heard(net, a, { do: 'go', plot: one.id }).no, 'not now'); p.game = null
})
test('a place that is built over, in the lake or in the air is not where one comes back to', () => {
  const { blocks } = valley.walls
  // Every plot's middle, from high up and from the ground: there one can stand and get away.
  for (const q of PLOTS) for (const high of [0, 30]) { const x = (q.at[0] + q.at[2]) / 2, z = (q.at[1] + q.at[3]) / 2, at = footing(blocks, [x, q.floor + high, z]); assert.ok(at && Math.abs(at.foot - q.floor) < 3, q.id); assert.ok(!penned(blocks, at, [at.x - 8, at.z - 8, at.x + 8, at.z + 8])) }
  const q = one, x = (q.at[0] + q.at[2]) / 2, z = (q.at[1] + q.at[3]) / 2, block = [x - 1, z - 1, x + 1, z + 1, q.floor - 1, q.floor + 6]
  blocks.add(block)
  try { const at = footing(blocks, [x, q.floor, z]); assert.ok(at && off(at, x, z) > 1.2 && at.foot < q.floor + 1, 'beside it'); assert.equal(footing(blocks, [x, q.floor + 6, z]).foot, topAt(block, x, z), 'on its roof') } finally { blocks.drop(block) }
  assert.equal(footing(blocks, [1e5, 0, 0]), null); assert.equal(footing(blocks, [NaN, 0, 0]), null)
})

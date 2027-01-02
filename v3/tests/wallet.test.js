// The page and the wallets in it: who is shown, what is signed, what is paid, and the short line for the number of a letter.
import test from 'node:test'
import assert from 'node:assert/strict'
import { WebSocket } from 'ws'
import { valley } from './lines.js'
import { PAGE, wallet } from './wallets.js'
import { base58, base64, letter } from '../src/game/chain.js'
import { CLOSES, LIMITS, serve } from '../server/serve.js'

// As much of a browser as src/wallet.js needs.
const kept = new Map(), win = new EventTarget()
Object.assign(globalThis, { window: win, location: new URL(PAGE + '/sunvale/?x=1'), localStorage: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, matchMedia: () => ({ matches: false }) })
win.location = location
const PNG = 'data:image/png;base64,iVBORw0KGgo=', ALL = ['solana:mainnet', 'solana:devnet'], ANN = wallet(1)
// A wallet as it registers itself. `m` changes what it is, `does` its features.
const makes = (m = {}, does = {}) => {
  const account = { address: ANN.at, chains: ALL, features: ['solana:signMessage', 'solana:signAndSendTransaction', 'solana:signTransaction'] }
  const w = { version: '1.0.0', name: 'One', icon: PNG, chains: ALL, accounts: [], asked: [], ...m, features: {
    'standard:connect': { version: '1.0.0', connect: async () => ({ accounts: [m.account ?? account] }) },
    'solana:signMessage': { version: '1.1.0', signMessage: async q => { w.asked.push(q); return [{ signedMessage: q.message, signature: new Uint8Array(64).fill(7) }] } },
    ...does } }
  return w
}
const early = makes({ name: 'Early' })
win.addEventListener('wallet-standard:app-ready', ({ detail }) => { detail.register(early) })
const { leaves, number, pays, reads, signs, wallets, ways } = await import('../src/wallet.js')
const comes = w => { let goes; const e = new Event('wallet-standard:register-wallet'); e.detail = api => { goes = api.register(w) }; win.dispatchEvent(e); return goes }
const no = (p, word) => assert.rejects(p, { message: word })
const names = async () => (await wallets()).map(w => w.name)

test('wallets call themselves in, before the page and after it, and go again', async () => {
  let told = 0; assert.deepEqual((await wallets(() => told++)).map(({ name, icon, last }) => [name, icon, last]), [['Early', PNG, false]])
  const one = comes(makes()), same = comes(makes()); assert.equal(told, 2); assert.deepEqual(await names(), ['Early', 'One'])
  one(); assert.deepEqual(await names(), ['Early', 'One']); same(); assert.deepEqual(await names(), ['Early'])
  // One that breaks while it comes in disturbs nobody.
  const e = new Event('wallet-standard:register-wallet'); e.detail = () => { throw Error('oh') }; win.dispatchEvent(e); win.dispatchEvent(new Event('wallet-standard:register-wallet')); assert.deepEqual(await names(), ['Early'])
  // Nobody can fill the sheet with a hundred of them.
  const many = Array.from({ length: 40 }, (_, n) => comes(makes({ name: 'W' + n }))); assert.equal((await names()).length, 12); many.forEach(goes => goes())
})
test('only wallets for Solana that can sign a letter, with a name and a picture that are nothing else', () => {
  assert.ok(reads(makes())); assert.equal(reads(makes({ chains: ['sui:mainnet'] })), null); assert.equal(reads(makes({ chains: undefined })), null); assert.equal(reads(makes({}, { 'solana:signMessage': undefined })), null); assert.equal(reads(makes({}, { 'standard:connect': {} })), null)
  for (const bad of [null, undefined, 7, {}, makes({ name: '' }), makes({ name: 7 }), makes({ name: '\u202e\u200b ' }), Object.defineProperty({}, 'name', { get() { throw Error('no') } })]) assert.equal(reads(bad), null)
  assert.equal(reads(makes({ name: '<img src=x onerror=1>\u202e\n\u0000 evil' })).name, 'img srcx onerror1 evil'); assert.equal(reads(makes({ name: 'x'.repeat(5000) })).name.length, 24)
  for (const good of [PNG, PNG + '\n', 'data:image/svg+xml;base64,PHN2Zy8+', 'data:image/webp;base64,AAAA', 'data:image/gif;base64,AAAA']) assert.equal(reads(makes({ icon: good })).icon, good.trim())
  for (const bad of [undefined, 7, '', 'https://elsewhere.example/a.png', 'javascript:alert(1)', 'data:text/html;base64,AAAA', 'data:image/svg+xml,<svg onload=1>', 'data:image/png;base64,AA"onerror="x', PNG + ' ' + PNG, 'data:image/png;base64,' + 'A'.repeat(3e5)]) assert.equal(reads(makes({ icon: bad })).icon, '')
})
test('the letter is the one the referee reads, and the wallet used last comes first', async () => {
  const w = makes({ name: 'Two' }), goes = comes(w), p = await signs('Two', { once: 'abc', now: 1.8e9 + 0.4 })
  assert.deepEqual(p, { address: ANN.at, signature: base64(new Uint8Array(64).fill(7)), at: 1.8e9, page: PAGE, once: 'abc' })
  assert.equal(new TextDecoder().decode(w.asked[0].message), letter(p)); assert.equal(w.asked[0].account.address, ANN.at)
  assert.deepEqual((await wallets()).map(w => [w.name, w.last]), [['Two', true], ['Early', false]]); goes(); await no(signs('Two', { once: 'abc', now: 1 }), 'wallet')
  // What can go wrong, each in its own word.
  const fails = async (word, m, does) => { const goes = comes(makes({ name: 'Bad', ...m }, does)); await no(signs('Bad', { once: 'abc', now: 1.8e9 }), word); goes() }
  const throws = (e, k = 'signMessage', on = 'solana:signMessage') => ({ [on]: { [k]: async () => { throw e } } })
  for (const [word, e] of [['refused', { code: 4001 }], ['refused', Error('User rejected the request.')], ['refused', Error('Approval Denied')], ['open', { code: -32002 }], ['wallet', { code: -32000, message: 'Missing or invalid parameters.' }], ['wallet', null]]) { await fails(word, {}, throws(e)); await fails(word, {}, throws(e, 'connect', 'standard:connect')) }
  await fails('no account', { account: { address: ANN.at, chains: ['sui:mainnet'], features: ['solana:signMessage'] } }); await fails('no account', { account: { address: 'x', chains: ALL, features: ['solana:signMessage'] } }); await fails('no account', { account: { address: ANN.at, chains: ALL, features: [] } })
  await fails('other letter', {}, { 'solana:signMessage': { signMessage: async ({ message }) => [{ signedMessage: Uint8Array.of(255, ...message), signature: new Uint8Array(64) }] } })
  for (const all of [undefined, [], [{}], [{ signature: new Uint8Array(3) }]]) await fails('wallet', {}, { 'solana:signMessage': { signMessage: async () => all } })
})
test('Phantom from before the standard is found too, and only once', async () => {
  let gone = 0; const key = { toString: () => ANN.at }, old = { isPhantom: true, connect: async () => ({ publicKey: key }), signMessage: async () => ({ signature: new Uint8Array(64), publicKey: key }), disconnect: async () => { gone++ } }
  win.phantom = { solana: old }; assert.ok((await names()).includes('Phantom')); assert.equal((await signs('Phantom', { once: 'abc', now: 5 })).address, ANN.at); assert.equal((await names())[0], 'Phantom')
  await no(pays(new Uint8Array(9)), 'no pay'); await leaves(); assert.equal(gone, 1)
  win.phantom.solana = { ...old, signMessage: async () => ({ signature: new Uint8Array(64), publicKey: { toString: () => wallet(2).at } }) }; await no(signs('Phantom', { once: 'abc', now: 5 }), 'other wallet')
  const goes = comes(makes({ name: 'Phantom' })); assert.equal((await wallets()).find(w => w.name === 'Phantom').icon, PNG); assert.equal((await names()).filter(n => n === 'Phantom').length, 1); goes(); delete win.phantom
})
test('who has no wallet is shown the way: to its maker on a computer, into its own browser on a phone', () => {
  assert.deepEqual(ways().map(w => w.at), ['https://phantom.com/download', 'https://solflare.com/download', 'https://backpack.app/download'])
  const here = encodeURIComponent(PAGE + '/sunvale/'), ref = encodeURIComponent(PAGE)
  assert.deepEqual(ways(true).map(w => w.at), [`https://phantom.com/ul/browse/${here}?ref=${ref}`, `https://solflare.com/ul/v1/browse/${here}?ref=${ref}`, `https://backpack.app/ul/v1/browse/${here}?ref=${ref}`])
})
test('a payment goes to Devnet or nowhere', async () => {
  const sent = [], send = { 'solana:signAndSendTransaction': { signAndSendTransaction: async q => { sent.push(q); return [{ signature: new Uint8Array(64).fill(9) }] } } }, sig = base58(new Uint8Array(64).fill(9)), tx = Uint8Array.of(1, 2, 3)
  const using = async (m, does, then) => { const goes = comes(makes({ name: 'Pay', ...m }, does)); kept.set('sunvale.wallet.name', 'Pay'); try { await then() } finally { goes() } }
  kept.delete('sunvale.wallet.name'); await no(pays(tx), 'no wallet')
  await using({}, send, async () => {
    assert.equal(await pays(tx), sig); assert.equal(await pays(tx, { from: ANN.at }), sig); assert.equal(sent[0].chain, 'solana:devnet'); assert.equal(sent[0].transaction, tx); assert.equal(sent[0].account.address, ANN.at); sent.length = 0
    for (const chain of ['solana:mainnet', 'solana:testnet', 'mainnet-beta', null]) await no(pays(tx, { chain }), 'real money')
    for (const bad of [null, 'AQID', [1, 2], new Uint8Array(0), new Uint8Array(1233)]) await no(pays(bad), 'nonsense'); await no(pays(tx, { from: wallet(2).at }), 'other wallet')
  })
  // A wallet or an account that only knows the network with real money is never asked.
  await using({ chains: ['solana:mainnet'] }, send, () => no(pays(tx), 'no devnet')); await using({ account: { address: ANN.at, chains: ['solana:mainnet'], features: ['solana:signAndSendTransaction'] } }, send, () => no(pays(tx), 'no devnet')); assert.equal(sent.length, 0)
  const says = f => ({ 'solana:signAndSendTransaction': { signAndSendTransaction: f } })
  await using({}, says(async () => { throw { code: 4001 } }), () => no(pays(tx), 'refused')); for (const bad of [undefined, [], [{ signature: 'x' }], [{ signature: new Uint8Array(10) }]]) await using({}, says(async () => bad), () => no(pays(tx), 'wallet'))
  // One that only signs needs somebody who sends.
  const only = { 'solana:signTransaction': { signTransaction: async q => { assert.equal(q.chain, 'solana:devnet'); return [{ signedTransaction: Uint8Array.of(...q.transaction, 4) }] } } }
  await using({}, only, async () => { await no(pays(tx), 'no pay'); let got; assert.equal(await pays(tx, { sends: async b => { got = [...b]; return sig } }), sig); assert.deepEqual(got, [1, 2, 3, 4]); await no(pays(tx, { sends: async () => 'nothing' }), 'wallet') })
  await using({}, {}, () => no(pays(tx), 'no pay'))
})
test('on the title the number of the letter comes over a short line of its own, and nothing else does', async () => {
  const s = await serve({ port: 0, valley }), at = `ws://127.0.0.1:${s.port}/valley/`, KEY = n => String(n).padStart(32, '0')
  const line = (q = '', options, says) => new Promise(yes => { const l = new WebSocket(at + 'letter' + q, options), heard = []; l.on('unexpected-response', (q, a) => { yes(a.statusCode); q.destroy() }); l.on('error', () => {}); l.on('message', m => heard.push(JSON.parse(m))); l.on('open', () => says?.(l)); l.on('close', code => yes({ code, heard })) })
  try {
    const { once, now } = await number(KEY(1), { at: at + 'any' }, WebSocket); assert.match(once, /^[0-9a-z]{32}$/); assert.ok(Math.abs(now - Date.now() / 1000) < 5)
    assert.equal(s.office.hears({ key: KEY(1), do: 'sign', ...ANN(once, Math.round(now)) }, 'Ann').done, 'sign')
    await no(number('no number', { at: at + 'any' }, WebSocket), 'nonsense'); await no(number(KEY(1), { at: 'ws://127.0.0.1:1/valley/any' }, WebSocket), 'quiet'); await no(number(KEY(1), {}, WebSocket), 'quiet'); await no(number(KEY(1), undefined, WebSocket), 'quiet')
    // A page from another day is told so, and so are strangers, and whoever says something else or too much.
    const { STAMP } = await import('../src/game/stamp.js'), { SPEAKS } = await import('../src/game/steps.js'), mine = `?v=${SPEAKS}&s=${STAMP}`
    assert.deepEqual(await line('?v=' + SPEAKS + '&s=old'), { code: CLOSES.old, heard: [] }); assert.equal((await line()).code, CLOSES.old); assert.equal(await line(mine, { origin: 'https://elsewhere.example' }), 403)
    class Old extends WebSocket { constructor(url) { super(url.replace(/s=\w+/, 's=old')) } } await no(number(KEY(1), { at: at + 'any' }, Old), 'old page')
    for (const bad of ['{', 'null', '{"key":7}', `{"key":"${KEY(1)}`, Buffer.from([1, 2])]) assert.deepEqual(await line(mine, {}, l => l.send(bad)), { code: 1000, heard: [{ no: 'nonsense' }] })
    assert.deepEqual((await line(mine, {}, l => { l.send(JSON.stringify({ key: KEY(1), do: 'buy' })); l.send(JSON.stringify({ key: KEY(2) })) })).heard.map(m => Object.keys(m)), [['once', 'now']], 'one question, one answer'); assert.notEqual((await line(mine, {}, l => l.send('x'.repeat(300)))).code, 1000)
    // Who says nothing is shown out, and lines count like all others of that address.
    const was = LIMITS.desk; LIMITS.desk = 0.05; try { assert.equal((await line(mine)).code, 1006) } finally { LIMITS.desk = was }
    LIMITS.desk = 0.5; try { const all = await Promise.all(Array.from({ length: 60 }, () => line(mine))), out = all.filter(a => a === 429).length; assert.ok(out >= 60 - LIMITS.home, `${out}`) } finally { LIMITS.desk = was }
  } finally { await s.close() }
})

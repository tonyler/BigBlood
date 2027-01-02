// The prizes at the door of the referee, against a little Solana in a drawer (purses.js): what it does by itself, and what it refuses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { base64, bytes, unbase58 } from '../src/game/chain.js'
import { PROGRAM, claimToSign, readNight, readTransaction, say, transaction } from '../src/game/pot.js'
import { PRIZES, Prizes, keyOf, opens, ranks } from '../server/prizes.js'
import { Drawer, address, puts, secret } from './purses.js'

const SERVER = secret(1), HOST = secret(2), H = address(HOST), PLAN = '07'.repeat(32), key = n => String(n).padStart(32, '0'), ticket = n => address(secret(100 + n)), rest = () => new Promise(r => setImmediate(r))
function desk(more = {}) {
  const d = { now: 1.8e9, log: [], wallets: { [key(2)]: H }, ...more.old }, clock = () => d.now
  d.chain ??= new Drawer({ server: address(SERVER), clock, ...more.chain }); d.chain.clock = clock; d.chain.purses.set(H, 9e9)
  d.p = new Prizes({ key: SERVER, chain: d.chain, clock, wallet: k => d.wallets[k], log: (...a) => d.log.push(a.join(' ')), folder: more.folder })
  // The valley says it is there, and time goes by.
  d.runs = async (seconds, token = 'n1') => { for (let t = 0; t < seconds; t += 2) { d.now += 2; if (token) d.p.look({ night: token }); await d.p.turn(); for (let i = 0; i < 12; i++) await rest() } }
  d.is = (token = 'n1') => d.p.look({ night: token }).pot?.is
  d.make = (more = {}) => d.p.hears({ do: 'make', key: key(2), night: 'n1', prizes: [5e8, 3e8, 2e8], plan: PLAN, ...more }, 'Ann', 'home')
  d.made = (tx, more = {}) => d.p.hears({ do: 'made', key: key(2), night: 'n1', tx: base64(tx), ...more }, 'Ann', 'home')
  d.opens = async more => { const a = await d.make(more); assert.ok(a.tx, a.no); assert.deepEqual(await d.made(puts(bytes(a.tx), HOST), more), { ok: true }); await d.runs(6, more?.night); return a }
  d.starts = players => d.p.hears({ do: 'start', night: 'n1', players })
  d.ends = points => d.p.hears({ do: 'result', night: 'n1', points, text: 'x' })
  d.kinds = () => d.chain.sent.filter(s => !s.err).map(s => s.kinds.join('+'))
  return d
}
const THREE = [{ who: 'a', key: key(3), ticket: ticket(1) }, { who: 'b', key: key(4), ticket: ticket(2) }, { who: 'c', key: key(5), ticket: ticket(3) }]

test('a whole evening: one wallet is paid by itself, a ticket takes its prize later, the host gets the rest', async () => {
  const d = desk(); d.wallets[key(3)] = address(secret(3)); const before = d.chain.has(H)
  assert.equal(d.is(), undefined); await d.opens(); let { pot } = d.p.look({ night: 'n1' }); assert.equal(pot.is, 'open'); assert.equal(pot.known, true); assert.equal(pot.sum, 1e9); assert.deepEqual(pot.list, [])
  assert.deepEqual(await d.starts(THREE), { ok: true }); assert.equal(d.is(), 'start'); await d.runs(8); ({ pot } = d.p.look({ night: 'n1' })); assert.equal(pot.is, 'on'); assert.deepEqual(pot.list, ['a', 'b', 'c'])
  assert.deepEqual(await d.ends([['a', 5], ['b', 9], ['c', 0]]), { ok: 2 }); await d.runs(8); ({ pot } = d.p.look({ night: 'n1' })); assert.equal(pot.is, 'wait'); assert.deepEqual(pot.won.map(w => [w.who, w.place, w.sum, w.paid]), [['b', 1, 5e8, false], ['a', 2, 3e8, false]])
  const mine = { do: 'mine', key: key(4), ticket: ticket(2) }, [w] = (await d.p.hears(mine)).won; assert.equal(w.sum, 5e8)
  const take = more => d.p.hears({ do: 'take', key: key(4), ticket: ticket(2), night: w.night, slot: w.slot, ...more }, 'Ben', 'b')
  assert.equal((await take()).no, 'no wallet'); d.wallets[key(4)] = address(secret(4)); assert.equal((await take()).no, 'too early')
  await d.runs(320); assert.equal(d.chain.has(address(secret(3))), 3e8, 'the wallet is paid'); assert.equal(d.p.look({ night: 'n1' }).pot.won[1].paid, true); assert.equal(d.is(), 'pay')
  // Days later, and the night is long forgotten in the valley.
  await d.runs(4); d.now += 3 * 86400
  const a = await take(); assert.ok(a.tx, a.no); assert.equal(a.claim.to, address(secret(4))); assert.ok(claimToSign(bytes(a.tx), a.claim))
  const signed = puts(bytes(a.tx), secret(102)); assert.equal((await d.p.hears({ do: 'took', key: key(4), tx: a.tx })).no, 'nonsense', 'not signed'); assert.equal((await d.p.hears({ do: 'took', key: key(3), tx: base64(signed) })).no, 'one each', 'somebody else, who has won already')
  assert.deepEqual(await d.p.hears({ do: 'took', key: key(4), tx: base64(signed) }), { paid: true }); assert.equal(d.chain.has(address(secret(4))), 5e8); assert.deepEqual((await d.p.hears(mine)).won, [], 'all have theirs')
  await d.runs(200); assert.equal(d.chain.nights.size, 0); assert.equal(d.chain.has(H), before - 8e8 - 5000, 'what nobody won is back, and the deposit too'); await d.runs(200, null); assert.equal(d.p.pots.size, 0)
  assert.deepEqual(d.kinds(), ['create', 'add+start', 'result', 'pay', 'claim', 'close'])
})
test('a paper that came back changed is not sent, and what the host puts beside it is the host\'s affair', async () => {
  const d = desk(), a = await d.make(), t = readTransaction(bytes(a.tx)), { paper } = a, H2 = secret(9)
  const again = (steps, payer = H, who = HOST) => puts(transaction({ payer, steps, blockhash: t.blockhash }), who), limit = { program: 'ComputeBudget111111111111111111111111111111', keys: [], data: Uint8Array.of(2, 64, 13, 3, 0) }
  for (const bad of [bytes(a.tx), again([say.create({ ...paper, prizes: [6e8, 3e8, 1e8] })]), again([say.create({ ...paper, until: paper.until + 1 })]), again([limit]), again([say.create(paper), say.create(paper)]), again([say.create(paper), say.cancel({ host: H, night: paper.night })]), again([say.create({ ...paper, host: address(H2) })], address(H2), H2)]) assert.equal((await d.made(bad)).no, 'changed')
  assert.equal((await d.p.hears({ do: 'made', key: key(2), night: 'n1', tx: '!' })).no, 'changed'); assert.equal((await d.made(puts(bytes(a.tx), HOST), { key: key(3) })).no, 'changed'); assert.equal((await d.made(puts(bytes(a.tx), HOST), { night: 'n2' })).no, 'nonsense')
  assert.equal(d.chain.sent.length, 0); assert.deepEqual(await d.made(again([limit, say.create(paper)])), { ok: true }); assert.equal((await d.made(again([limit, say.create(paper)]))).no, 'busy'); await d.runs(4); assert.equal(d.is(), 'open')
  assert.equal((await d.make()).no, 'has one'); assert.equal((await d.made(again([say.create(paper)]))).no, 'has one')
})
test('called off before the start, and the host has everything back but the fee', async () => {
  const d = desk(); await d.opens(); await d.p.hears({ do: 'off', night: 'n1' }); assert.equal(d.is(), 'off'); await d.runs(30); assert.equal(d.is(), 'back'); assert.equal(d.chain.has(H), 9e9 - 5000); assert.deepEqual(d.kinds(), ['create', 'off']); assert.equal((await d.starts(THREE)).no, 'not now')
})
test('the host takes the pot back on the chain: believed after a while, and then nobody starts', async () => {
  const d = desk(), { paper } = await d.opens(); await d.chain.send(puts(transaction({ payer: H, steps: [say.cancel({ host: H, night: paper.night })], blockhash: PROGRAM }), HOST))
  await d.runs(10); assert.equal(d.is(), 'open'); await d.runs(20); assert.equal(d.is(), 'gone')
})
test('too few for the contract, the same wallet twice, a wallet and its ticket', async () => {
  const d = desk(); await d.opens(); d.wallets[key(3)] = d.wallets[key(4)] = address(secret(3))
  assert.deepEqual(await d.starts(THREE.slice(0, 2)), { no: 'few', n: 1 }); assert.equal(d.is(), 'open'); assert.deepEqual(await d.starts([THREE[2], { ...THREE[2], who: 'd', key: key(6) }]), { no: 'few', n: 1 })
  assert.deepEqual(await d.starts([...THREE, { who: 'e', key: key(7) }, { who: 'f', key: key(8), ticket: 'nonsense' }]), { ok: true }); await d.runs(6); assert.deepEqual(d.p.look({ night: 'n1' }).pot.list, ['a', 'c'])
  // Forty fit, in two goes.
  const e = desk(); await e.opens(); await e.starts(Array.from({ length: 45 }, (_, i) => ({ who: 'p' + i, ticket: ticket(i) }))); await e.runs(14); assert.equal(e.p.look({ night: 'n1' }).pot.list.length, 40); assert.deepEqual(e.kinds(), ['create', 'add', 'add+start'])
})
test('a host who stops a result hears the same again, and after three times it stands', async () => {
  const d = desk(), { paper } = await d.opens(); await d.starts(THREE); await d.runs(6); await d.ends([['a', 1]]); await d.runs(6)
  for (let stops = 0; stops < 3; stops++) { assert.equal(d.is(), 'wait'); await d.chain.send(puts(transaction({ payer: H, steps: [say.stop({ host: H, night: paper.night, stops })], blockhash: PROGRAM }), HOST)); await d.runs(14) }
  assert.equal(d.is(), 'wait'); assert.equal(readNight((await d.chain.accounts([paper.night])).all[0]).stops, 3); assert.equal(d.kinds().filter(k => k === 'result').length, 4)
  // Also long after: a stopped result puts off the day on which the pot runs out.
  const e = desk(), { paper: q } = await e.opens(); await e.starts(THREE); await e.runs(6); e.now = q.until - 100; await e.ends([['a', 1]]); await e.runs(6); await e.chain.send(puts(transaction({ payer: H, steps: [say.stop({ host: H, night: q.night, stops: 0 })], blockhash: PROGRAM }), HOST)); await e.runs(14); assert.equal(e.is(), 'wait')
})
test('nobody with a point: the pot goes back', async () => { const d = desk(); await d.opens(); await d.starts(THREE); await d.runs(6); assert.deepEqual(await d.ends([['a', 0], ['x', 9]]), { ok: 0 }); await d.runs(30); assert.equal(d.is(), 'back'); assert.equal(d.chain.has(H), 9e9 - 5000) })
test('a valley that fell silent, and a pot nobody finished: it goes back', async () => {
  const d = desk(); await d.opens(); await d.starts(THREE); await d.runs(6); await d.runs(140, null); assert.equal(d.chain.nights.size, 0); assert.equal(d.chain.has(H), 9e9 - 5000)
  // The chain silent for more than a day.
  const e = desk(); await e.opens(); await e.starts(THREE); await e.runs(6); e.chain.silent = true; await e.ends([['a', 3]]); await e.runs(80); assert.equal(e.p.look({ night: 'n1' }).pot.known, false); assert.equal(e.is(), 'ranks'); e.now += 90000; e.chain.silent = false; await e.runs(40); assert.equal(e.chain.has(H), 9e9 - 5000); assert.ok(e.kinds().includes('refund'))
})
test('the chain is silent in between: nothing untrue is said, and all follows when it answers', async () => {
  const d = desk(); await d.opens(); await d.starts(THREE); d.chain.silent = true; await d.runs(20); assert.equal(d.is(), 'start'); assert.equal(d.p.look({ night: 'n1' }).pot.known, true); await d.runs(50); assert.equal(d.p.look({ night: 'n1' }).pot.known, false)
  assert.equal((await d.p.hears({ do: 'may', key: key(2) })).no, 'quiet'); d.chain.silent = false; await d.runs(90); assert.equal(d.is(), 'on'); assert.equal(d.p.look({ night: 'n1' }).pot.known, true); assert.ok(d.chain.sent.filter(s => s.err).length === 0)
  const e = desk(); e.chain.silent = true; assert.equal((await e.make()).no, 'quiet')
  // It falls silent while the host's paper is on its way.
  const f = desk(), a = await f.make(); f.chain.slow = 3; await f.made(puts(bytes(a.tx), HOST)); assert.equal(f.is(), 'sent'); f.chain.silent = true; await f.runs(6); assert.equal(f.is(), 'draft'); assert.equal(f.p.look({ night: 'n1' }).pot.why, 'slow')
  f.chain.silent = false; f.chain.slow = 0; const b = await f.make(); assert.deepEqual(b.paper, a.paper, 'the same night, so that there are never two pots'); await f.made(puts(bytes(b.tx), HOST)); await f.runs(6); assert.equal(f.is(), 'open')
})
test('a paper that comes late for other prizes goes back', async () => {
  const d = desk(), a = await d.make(), b = await d.make({ prizes: [1e8] }); assert.notEqual(a.paper.night, b.paper.night); await d.chain.send(puts(bytes(a.tx), HOST)); await d.made(puts(bytes(b.tx), HOST)); await d.runs(20)
  assert.equal(d.is(), 'open'); assert.equal(d.p.look({ night: 'n1' }).pot.sum, 1e8); assert.equal(d.chain.nights.size, 1); assert.equal(d.chain.has(H), 9e9 - 1e8 - 1.25e7 - 10000)
  // A draft nobody signs is forgotten.
  const e = desk(); await e.make(); await e.runs(320); assert.equal(e.is(), 'none'); await e.runs(200); assert.equal(e.p.pots.size, 0)
})
test('after a restart a pot with a result is finished, and one without goes back', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'pots-'))
  try {
    const d = desk({ folder }); await d.opens(); await d.starts(THREE); await d.runs(6); d.chain.silent = true; await d.ends([['b', 3], ['a', 1]]); d.chain.silent = false
    const text = readFileSync(join(folder, 'pots.json'), 'utf8'); assert.ok(!text.includes('home') && !text.includes(key(2)), 'neither addresses of houses nor the secret numbers of browsers')
    const e = desk({ folder, old: { now: d.now + 100, chain: d.chain, wallets: d.wallets } }); await e.runs(8, null); assert.equal((await e.p.hears({ do: 'mine', ticket: ticket(2) })).won[0].sum, 5e8)
    const f = desk({ folder: folder + '/x' }); assert.equal(f.p.pots.size, 0)
    const g = mkdtempSync(join(tmpdir(), 'pots-')); const h = desk({ folder: g }); await h.opens(); await h.starts(THREE); await h.runs(6); h.p.stops(); const i = desk({ folder: g, old: { now: h.now + 60, chain: h.chain } }); i.chain.purses.set(H, 0); await i.runs(30, null); assert.equal(i.chain.nights.size, 0); assert.equal(i.chain.has(H), 1e9 + 1.25e7); rmSync(g, { recursive: true })
    writeFileSync(join(folder, 'pots.json'), '{"pots":[{}]}'); const j = desk({ folder }); assert.equal(j.p.pots.size, 0); assert.ok(readdirSync(folder).some(f => f.includes('.broken-')))
  } finally { rmSync(folder, { recursive: true }) }
})
test('what is refused before anything reaches the chain', async () => {
  const d = desk(); assert.deepEqual(await d.p.hears({ do: 'may', key: key(9) }), { wallet: false, pot: 5e9, wait: 300, claim: 604800 }); assert.equal((await d.p.hears({ do: 'may', key: key(2) })).wallet, true)
  assert.equal((await d.make({ key: key(9) })).no, 'no wallet'); for (const prizes of [[], [1e6], [1e8, 2e8], [6e9], Array(9).fill(1e8), 'x', [1e8, NaN]]) assert.equal((await d.make({ prizes })).no, 'nonsense'); assert.equal((await d.make({ plan: 'x' })).no, 'nonsense'); assert.equal((await d.p.hears({ do: 'seals' })).no, 'nonsense')
  d.chain.purses.set(H, 1e9); assert.equal((await d.make()).no, 'too little'); d.chain.purses.set(H, 9e9)
  for (const [change, why] of [[{ paused: true }, 'paused'], [{ server: H }, 'other key'], [{ pot: 1e8 }, 'pot too big']]) { const e = desk(); Object.assign(e.chain.config, change); assert.equal((await e.make()).no, why) }
  const e = desk(); e.chain.purses.set(address(SERVER), 1e7); assert.equal((await e.make()).no, 'poor'); assert.equal(e.p.counts().balance, 'low')
  // One open pot for one wallet, and no end of questions for nobody.
  await d.opens(); assert.equal((await d.make({ night: 'n2' })).no, 'other night'); let no = ''; for (let i = 0; i < 20 && no !== 'busy'; i++) no = (await d.make({ night: 'n2' })).no; assert.equal(no, 'busy')
})
test('however badly it goes, a pot does not cost the referee without end', async () => {
  const d = desk(); await d.opens(); await d.starts(THREE); const send = d.chain.send; d.chain.send = async () => ({ how: 'refused', name: 'x', err: { InstructionError: [0, { Custom: 6009 }] } }); await d.runs(3000)
  const { spent } = [...d.p.pots.values()][0]; assert.ok(spent > 5 && spent < 30, 'later and later: ' + spent); [...d.p.pots.values()][0].spent = PRIZES.tries; await d.runs(700); assert.equal([...d.p.pots.values()][0].spent, PRIZES.tries); d.chain.send = send
})
test('places: ties share, more than ten are told apart, and nobody wins without a point', () => {
  const r = (places, ...n) => ranks(n.map((p, i) => ['p' + i, p]), places).map(({ who, place }) => who.slice(1) + ':' + place).join(' ')
  assert.equal(r(3, 5, 9, 5, 0), '1:1 0:2 2:2'); assert.equal(r(2, 5, 5, 5, 4), '0:1 1:1 2:1'); assert.equal(r(1, 0, 0), ''); assert.equal(r(8, ...Array(12).fill(1)), '0:1 1:2 2:3 3:4 4:5 5:6 6:7 7:8'); assert.equal(r(3, 9, ...Array(11).fill(1)), '0:1 1:2 2:3'); assert.equal(r(1, ...Array(10).fill(1)).split(' ').length, 10)
})
test('without both settings there are no prizes, and the log never says what is in the key', () => {
  const folder = mkdtempSync(join(tmpdir(), 'keys-')), file = join(folder, 'k.json'), log = [], says = (...a) => log.push(a.join(' ')), seed = Buffer.alloc(32, 1), all = [...seed, ...unbase58(address(SERVER))]
  try {
    assert.equal(opens({}), null); assert.equal(opens({ log: says }), null); assert.equal(log.length, 0, 'switched off is no trouble')
    writeFileSync(file, JSON.stringify(all), { mode: 0o600 }); for (const o of [{ program: PROGRAM }, { file }, { program: H, file }, { program: PROGRAM, file: file + 'x' }]) assert.equal(opens({ ...o, log: says }), null)
    const p = opens({ program: PROGRAM, file, log: says, folder, chain: () => ({}) }); assert.equal(p.me, address(SERVER)); assert.ok(!JSON.stringify(Object.values(p).filter(v => typeof v !== 'function')).includes(all.slice(0, 32).join()))
    chmodSync(file, 0o644); assert.equal(opens({ program: PROGRAM, file, log: says }), null); chmodSync(file, 0o600); writeFileSync(file, JSON.stringify([...all.slice(0, 63), 1])); assert.equal(opens({ program: PROGRAM, file, log: says }), null)
    assert.equal(log.length, 6); assert.ok(!log.join().includes(all.slice(0, 32).join(','))); for (const bad of ['', '[]', 'null', '{"a":1}', JSON.stringify(Array(64).fill(300))]) assert.equal(keyOf(bad), null)
  } finally { rmSync(folder, { recursive: true }) }
})

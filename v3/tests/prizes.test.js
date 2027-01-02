// The prizes at the door of the referee, against a little Solana in a drawer (purses.js): what it does by itself, and what it refuses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { base64, bytes, unbase58 } from '../src/game/chain.js'
import { PROGRAM, claimToSign, readNight, readTransaction, say, transaction } from '../src/game/pot.js'
import { PRIZES, Prizes, keyOf, opens, ranks } from '../server/prizes.js'
import { DEPOSIT, Drawer, address, puts, secret } from './purses.js'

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
test('a wallet can add a small fee, but cannot change the pot', async () => {
  const d = desk(), a = await d.make(), t = readTransaction(bytes(a.tx)), { paper } = a, H2 = secret(9)
  const again = (steps, payer = H, who = HOST) => puts(transaction({ payer, steps, blockhash: t.blockhash }), who), limit = { program: 'ComputeBudget111111111111111111111111111111', keys: [], data: Uint8Array.of(2, 64, 13, 3, 0) }
  for (const bad of [bytes(a.tx), again([say.create({ ...paper, prizes: [6e8, 3e8, 1e8] })]), again([say.create({ ...paper, until: paper.until + 1 })]), again([limit]), again([{ ...limit, data: Uint8Array.of(3, ...Array(8).fill(255)) }, say.create(paper)]), again([say.create(paper), say.create(paper)]), again([say.create(paper), say.cancel({ host: H, night: paper.night })]), again([say.create({ ...paper, host: address(H2) })], address(H2), H2)]) assert.equal((await d.made(bad)).no, 'changed')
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
const stops = (d, night, n) => d.chain.send(puts(transaction({ payer: H, steps: [say.stop({ host: H, night, stops: n })], blockhash: PROGRAM }), HOST))
const inFolder = async f => { const folder = mkdtempSync(join(tmpdir(), 'pots-')); try { await f(folder) } finally { rmSync(folder, { recursive: true }) } }
const won = async (more = {}) => { const d = desk(more), { paper } = await d.opens(); await d.starts(THREE); await d.runs(6); await d.ends([['a', 5], ['b', 9]]); await d.runs(6); return { d, paper } }
test('a result is on the disk before it is sent, and is watched over a restart for as long as it can be stopped', () => inFolder(async folder => {
  const file = join(folder, 'pots.json'), d = desk({ folder }), { paper } = await d.opens(), send = d.chain.send.bind(d.chain); let seen = null
  d.chain.send = (tx, until) => { if (d.p.pots.get(paper.night).want === 'result') seen ??= JSON.parse(readFileSync(file, 'utf8')).pots[0]; return send(tx, until) }
  await d.starts(THREE); await d.runs(6); await d.ends([['a', 5], ['b', 9]]); await d.runs(6); assert.equal(seen.want, 'result'); assert.deepEqual(seen.ranks.map(r => r.place), [1, 2]); assert.equal(d.p.counts().stopped, 0); d.p.stops()
  // Stopped while nobody was there, and stopped again with one second left of the wait, which is four times as long by now.
  await stops(d, paper.night, 0); let e = desk({ folder, old: { now: d.now + 200, chain: d.chain } }); await e.runs(10, null); let n = d.chain.nights.get(paper.night); assert.equal(n.state, 2); assert.equal(n.stops, 1); assert.equal(n.stop - n.born > 1200, true); assert.equal(e.p.counts().stopped, 1); assert.ok(e.log.some(l => l.startsWith('trouble') && l.includes('stopped a result'))); e.p.stops()
  e = desk({ folder, old: { now: n.stop - 1, chain: d.chain } }); await stops(e, paper.night, 1); await e.runs(10, null); n = d.chain.nights.get(paper.night); assert.equal(n.state, 2); assert.equal(n.stops, 2); assert.deepEqual(n.won.map(w => w.place), [1, 2])
  assert.equal(d.kinds().filter(k => k === 'result').length, 3)
}))
test('what cannot be written down is not sent: it waits for the disk, and the health page says so', () => inFolder(async folder => {
  const d = desk({ folder }); await d.opens(); await d.starts(THREE); await d.runs(6); assert.equal(d.p.counts().kept, true); const { file } = d.p; d.p.file = join(folder, 'no', 'pots.json')
  await d.ends([['a', 5]]); await d.runs(20); assert.ok(!d.kinds().includes('result')); assert.equal(d.p.counts().kept, false); assert.equal(d.is(), 'ranks'); assert.equal(d.log.filter(l => l.startsWith('trouble the pots')).length, 1, 'said once'); d.p.file = file; await d.runs(8); assert.equal(d.is(), 'wait'); assert.equal(d.p.counts().kept, true)
}))
test('all goes by the clock of the chain, however wrong it is', async () => {
  for (const skew of [-900, -40, 40, 900]) {
    const d = desk(); d.chain.skew = skew; d.wallets[key(3)] = address(secret(3)); d.wallets[key(4)] = address(secret(4)); const { paper } = await d.opens(); assert.equal(paper.until, Math.floor(d.now - 6 + skew) + 86400); d.wallets[key(4)] = undefined
    await d.starts(THREE); await d.runs(8); await d.ends([['a', 5], ['b', 9]]); await d.runs(6); const { pot } = d.p.look({ night: 'n1' }); assert.ok(Math.abs(pot.pays - d.now - 300) < 12, 'said in our time'); d.wallets[key(4)] = address(secret(4))
    const take = () => d.p.hears({ do: 'take', key: key(4), ticket: ticket(2), night: paper.night, slot: 0 }, 'Ben', 'b'); await d.runs(280); assert.equal((await take()).no, 'too early'); await d.runs(30); assert.ok((await take()).tx); assert.equal(d.chain.has(address(secret(3))), 3e8); assert.equal(d.chain.sent.filter(s => s.err).length, 0, 'nothing too early, nothing too late')
  }
  // No clock, no deeds; and nothing is sent when it could come in too late.
  const d = desk(); await d.opens(); await d.starts(THREE); await d.runs(6); const ticks = d.chain.ticks; d.chain.ticks = () => null; await d.ends([['a', 1]]); await d.runs(10); assert.ok(!d.kinds().includes('result')); d.chain.ticks = ticks; d.now = d.chain.nights.values().next().value.until - 10; await d.runs(8); assert.ok(!d.kinds().includes('result')); await d.runs(20); assert.ok(d.kinds().includes('refund')); assert.equal(d.chain.sent.filter(s => s.err).length, 0)
})
test('for each prize of a ticket one paper is on its way, and the referee pays only for the winner', async () => {
  const { d, paper } = await won(), two = address(secret(4)); d.wallets[key(4)] = two; await d.runs(320)
  const take = (more = {}) => d.p.hears({ do: 'take', key: key(4), ticket: ticket(2), night: paper.night, slot: 0, ...more }, 'Ben', 'b' + Math.random()), took = (tx, k = 4) => d.p.hears({ do: 'took', key: key(k), tx: base64(tx) }, 'Ben', 'b' + Math.random()), count = () => d.chain.sent.length, { tx, claim } = await take(), good = puts(bytes(tx), secret(102)), had = count()
  const made = (c, more = {}, ...also) => transaction({ payer: claim.payer, steps: [say.claim({ ...claim, ...c }), ...also], blockhash: readTransaction(bytes(tx)).blockhash, ...more })
  for (const [why, bad] of [['the referee as the winner', made({ winner: address(SERVER) })], ['signed by somebody else', (() => { const t = puts(made({ winner: ticket(3) }), secret(103)), b = bytes(tx); b.set(t.subarray(65, 129), 65); return b })()], ['a step more', puts(made({}, {}, say.claim({ ...claim, slot: 1 })), secret(102))], ['somebody else pays', puts(made({}, { payer: ticket(2) }), secret(102))], ['another slot', puts(made({ slot: 1 }), secret(102))], ['another night', puts(made({ night: H }), secret(102))]]) assert.equal((await took(bad)).no, 'nonsense', why)
  assert.equal((await took(puts(made({ to: H }), secret(102)))).no, 'other wallet'); assert.equal(count(), had)
  // Two at the same moment, and then the chain says nothing for a while. It is the first paper that goes in, not another one.
  d.chain.slow = 40; const silent = took(good), second = await took(good); assert.equal(second.no, 'busy'); for (let i = 0; i < 4; i++) await rest(); d.chain.silent = true; assert.equal((await silent).no, 'slow'); assert.equal((await took(good)).no, 'busy'); d.chain.silent = false; assert.equal((await took(puts(bytes((await take()).tx), secret(102)))).no, 'busy'); assert.equal(count(), had)
  d.chain.slow = 0; await d.runs(70); assert.equal(d.chain.has(two), 5e8); assert.equal(count(), had + 1); assert.equal((await took(good)).no, 'already paid')
  // Too old is over, and then there can be another.
  const e = (await won()).d, [night] = e.chain.nights.keys(); e.wallets[key(4)] = two; await e.runs(320); const go = async () => e.p.hears({ do: 'took', key: key(4), tx: base64(puts(bytes((await e.p.hears({ do: 'take', key: key(4), ticket: ticket(2), night, slot: 0 }, '', 'b')).tx), secret(102))) }, '', 'b'), { send } = e.chain
  e.chain.send = async () => ({ how: 'old' }); assert.equal((await go()).no, 'slow'); e.chain.send = send; assert.deepEqual(await go(), { paid: true })
})
test('two prizes for one wallet at the same moment: one is paid, the other waits for another wallet', () => inFolder(async folder => {
  const d = desk({ folder }), { paper } = await d.opens(), one = address(secret(4)), night = paper.night; await d.starts(THREE); await d.runs(6); await d.ends([['a', 1], ['b', 9], ['c', 5]]); await d.runs(6); d.wallets[key(4)] = d.wallets[key(5)] = one; await d.runs(320)
  const take = (e, k, t, slot) => e.p.hears({ do: 'take', key: key(k), ticket: ticket(t), night, slot }, '', 'b' + k), took = (e, k, t, { tx }) => e.p.hears({ do: 'took', key: key(k), tx: base64(puts(bytes(tx), secret(100 + t))) }, '', 'b' + k)
  const a = await take(d, 4, 2, 0), b = await take(d, 5, 3, 1), had = d.chain.sent.length, { send } = d.chain; assert.ok(a.tx && b.tx)
  d.chain.send = async () => ({ how: 'not known' }); assert.deepEqual((await Promise.all([took(d, 4, 2, a), took(d, 5, 3, b)])).map(r => r.no), ['slow', 'busy']); assert.equal((await take(d, 5, 3, 1)).no, 'busy'); d.p.stops()
  // Also after a restart.
  const e = desk({ folder, old: { now: d.now + 5, chain: d.chain, wallets: d.wallets } }); await e.runs(2, null); assert.equal((await took(e, 5, 3, b)).no, 'busy'); d.chain.send = send; await e.runs(12, null)
  assert.equal(d.chain.has(one), 5e8); assert.equal(d.chain.sent.length, had + 1); assert.equal((await take(e, 5, 3, 1)).no, 'one each')
  const two = e.wallets[key(5)] = address(secret(5)); assert.deepEqual(await took(e, 5, 3, await take(e, 5, 3, 1)), { paid: true }); assert.equal(d.chain.has(two), 3e8)
}))
test('the night is read again before a claim is paid for', async () => {
  const { d, paper } = await won(); d.wallets[key(4)] = address(secret(4)); await d.runs(320); const { tx } = await d.p.hears({ do: 'take', key: key(4), ticket: ticket(2), night: paper.night, slot: 0 }), took = () => d.p.hears({ do: 'took', key: key(4), tx: base64(puts(bytes(tx), secret(102))) }), had = d.chain.sent.length
  const n = d.chain.nights.get(paper.night); n.won[0].paid = true; n.left -= 5e8; assert.equal((await took()).no, 'already paid'); n.won[0].paid = false; n.left += 5e8; await d.runs(10); d.chain.silent = true; assert.equal((await took()).no, 'quiet'); assert.equal(d.chain.sent.length, had); d.chain.silent = false; await d.runs(70); assert.deepEqual(await took(), { paid: true })
})
test('a paper on its way is not forgotten over a restart', () => inFolder(async folder => {
  const { d, paper } = await won({ folder }); d.wallets[key(4)] = address(secret(4)); await d.runs(320); const { tx } = await d.p.hears({ do: 'take', key: key(4), ticket: ticket(2), night: paper.night, slot: 0 }), good = { do: 'took', key: key(4), tx: base64(puts(bytes(tx), secret(102))) }, { send } = d.chain
  d.chain.send = async () => ({ how: 'not known' }); assert.equal((await d.p.hears(good)).no, 'slow'); d.p.stops(); const e = desk({ folder, old: { now: d.now + 5, chain: d.chain, wallets: d.wallets } }); await e.runs(2, null); assert.equal((await e.p.hears(good)).no, 'busy'); d.chain.send = send; await e.runs(12, null); assert.equal(d.chain.has(address(secret(4))), 5e8)
}))
test('a changed key brings back a pot whose result did not come from here, and leaves alone what did', () => inFolder(async folder => {
  const NEW = secret(8), old = address(SERVER), fresh = (d, more) => { const e = { now: d.now + 20, log: [] }; d.chain.clock = () => e.now; d.chain.purses.set(address(NEW), 1e9); e.p = new Prizes({ key: NEW, chain: d.chain, clock: () => e.now, folder, log: (...a) => e.log.push(a.join(' ')) }); e.runs = async s => { for (let t = 0; t < s; t += 2) { e.now += 2; await e.p.turn(); for (let i = 0; i < 12; i++) await rest() } }; return e }
  const d = desk({ folder }), { paper } = await d.opens(); await d.starts(THREE); await d.runs(6); const lies = d.chain.nights.get(paper.night)
  await d.chain.send(puts(transaction({ payer: old, steps: [say.result({ server: old, night: paper.night, born: lies.born, stops: 0, ranks: [{ who: 2, place: 1 }], result: PLAN })], blockhash: PROGRAM }), SERVER)); await d.runs(10); assert.equal(d.p.counts().strange, 1); assert.ok(d.chain.nights.size, 'the same key cannot'); d.p.stops()
  d.chain.config.server = address(NEW); const e = fresh(d); await e.runs(10); assert.equal(d.chain.nights.size, 0); assert.equal(d.chain.has(H), 9e9 - 5000)
  rmSync(join(folder, 'pots.json')); const { d: f } = await won({ folder }); f.p.stops(); f.chain.config.server = address(NEW); const g = fresh(f); await g.runs(10); assert.equal(f.chain.nights.size, 1); assert.equal(g.p.counts().strange, 0)
}))
test('a list with others on it does not start, nor one that grew while it was open', async () => {
  for (const early of [true, false]) {
    const d = desk(), { paper } = await d.opens(), lies = d.chain.nights.get(paper.night); if (!early) await d.starts(THREE); lies.players.push({ key: ticket(9), wallet: false }); if (early) await d.runs(4); await d.runs(30); assert.ok(!d.kinds().some(k => k.includes('start')), d.kinds().join()); assert.equal(d.chain.nights.size, 0); assert.equal(d.chain.has(H), 9e9 - 5000)
  }
  const d = desk(); await d.opens(); d.wallets[key(3)] = address(SERVER); assert.deepEqual(await d.starts([THREE[0], { ...THREE[1], ticket: address(SERVER) }]), { no: 'few', n: 0 }, 'the referee does not play')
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
  assert.equal(d.is(), 'open'); assert.equal(d.p.look({ night: 'n1' }).pot.sum, 1e8); assert.equal(d.chain.nights.size, 1); assert.equal(d.chain.has(H), 9e9 - 1e8 - DEPOSIT - 10000)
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
    const g = mkdtempSync(join(tmpdir(), 'pots-')); const h = desk({ folder: g }); await h.opens(); await h.starts(THREE); await h.runs(6); h.p.stops(); const i = desk({ folder: g, old: { now: h.now + 60, chain: h.chain } }); i.chain.purses.set(H, 0); await i.runs(30, null); assert.equal(i.chain.nights.size, 0); assert.equal(i.chain.has(H), 1e9 + DEPOSIT); rmSync(g, { recursive: true })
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
test('the last complete table survives a restart and only pays after play has stopped', () => inFolder(async folder => {
  const d = desk({ folder }), { paper } = await d.opens(); await d.starts(THREE); await d.runs(6)
  const scores = points => d.p.hears({ do: 'scores', night: 'n1', points, text: JSON.stringify(points) })
  await scores([['a', 1], ['b', 5]]); await scores([['a', 8], ['b', 5]]); await d.runs(10)
  assert.equal(d.is(), 'on'); assert.ok(!d.kinds().includes('result'))
  const e = desk({ folder, old: { now: d.now, chain: d.chain } }); await e.runs(12, null)
  const n = d.chain.nights.get(paper.night); assert.equal(n.state, 2)
  assert.deepEqual(e.p.pots.get(paper.night).n.winners.map(w => [w.key, w.place]), [[ticket(1), 1], [ticket(2), 2]])
}))

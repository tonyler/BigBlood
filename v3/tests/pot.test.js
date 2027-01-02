// The prizes of a Cup Night: what is said to the contract is what the contract understands, what it wrote down is read
// and nothing odd is, and a key signs a claim only if it is this claim and nothing else.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createPrivateKey, createPublicKey, sign as signs, verify, webcrypto } from 'node:crypto'
import { base58, base64, bytes, unbase58 } from '../src/game/chain.js'
import * as pot from '../src/game/pot.js'

// People made of a number, as in contracts/cup/trials.
const secret = n => createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, n)]), format: 'der', type: 'pkcs8' })
const raw = n => createPublicKey(secret(n)).export({ format: 'der', type: 'spki' }).subarray(12), A = n => base58(raw(n)), player = i => A(100 + i)
const ADMIN = A(1), SERVER = A(2), HOST = A(3), STRANGER = A(5), PAYER = A(6), HASH = A(50), T0 = 1.8e9, DAY = 86400, NIGHT = 'C6BiKuhHKRL51WDRiEzey9XoaoaBcTzFXVu3QnCdZ6u8'
const PLAN = '07'.repeat(32), SCORES = '09'.repeat(32), print = b => createHash('sha256').update(b).digest('hex').slice(0, 32)

// Made without pot.js: each step by the contract's own code (contracts/cup/trials/tests/papers.rs), put into a transaction
// by @solana/web3.js 1.98.4, which is not part of the game. The first half of the SHA-256 of each.
const MADE = {
  initialize: '80a66dd16df00b4213e9575efec89238',
  offerAdmin: '9c8dcd6a4ff733ee440dcf4cf309bd13',
  acceptAdmin: '2cd94f844b4dde8702063e0c604fd782',
  setServer: '331b65ec4c80b3491ba4069a0ceb9cdc',
  setLimits: '0f6c1901ae413e5c1d3d640cc703d651',
  setPaused: '99ccad940d5816af35d9aa220dc36e4c',
  create: '17a3f2b2f95e3040a6ab8514d4cb4958',
  add: '18ca2deec2ecfc4420059f02152ef97e',
  start: '6788092a9667ec7ab77aaa89270141df',
  result: '2028de48440440752d3fed527a0cdc7c',
  stop: '66f0608b198f8ff3239cf75b00b40eec',
  claim: 'c4f4236bd2367949361a74b7b3dcd49b',
  pay: '5f5bd0f1fdb1f671a88caa45a2355d33',
  cancel: 'e5b25d1e6bfad520d09a0538ea4677c1',
  callOff: 'f53ffd54826e7802df1f8643d3dcf135',
  refund: '91120d8a2b6d70b5c8b2ea0f9c628421',
  close: 'd20ec2ed3e67a8c24c37e9ec9fd67fc8',
}, MANY = '8e4b33a91196089bd8d10dd53eb0d3b9'
const CLAIM = 'AgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgEBBoqHX/8es4RRV3rNWv7kBUVlaN18ieCQhjoFV7x69J8XEqQVksi3wX1AWeeym2Ho/5bHQV8vgDNI8vAX4Fueodqz0yZYr+xWevnP4shSZTsIrO1Z2apHfp2E+JrxEfjVt6TEkqq1GsZR65GfqVQTMuK+sBFb56aV9IZkzFRBy2tjl//Ig8gL7nI375XZubcD1K1j5goh5gWGdoK3W4s/QwMtJ71a3FS0lqO3Vd/HM9kgz3ArBroPea2H+oAVFaY2UV4hLAmA5LOfwJchE0qgIQk3Tt/SYMDT0Dy1AcjWVFepAQUEAgMBBAk+xtbB1Z9s0gI='
// Accounts as the contract left them, without the zeros at the end.
const LIES = {
  open: '6B/U62NGV8kB7UkoxijRwsbq6QM4kFmVYSlZJzpcY/k2NsFGFKyHN9EBAAAAAAAAAAD8AwMAAMqaOwAAAAAAZc0dAAAAAIGy5g4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIHhTmgAAAAAPJFGAAAAAAAA0klrAAAAAIAjS2sAAAAAAAAAAAAAAAAAAAAAAAAAAAcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcH',
  stopped: '6B/U62NGV8kB7UkoxijRwsbq6QM4kFmVYSlZJzpcY/k2NsFGFKyHN9EBAAAAAAAAAAH8AwMBAMqaOwAAAAAAZc0dAAAAAIGy5g4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIHhTmgAAAAAPJFGAAAAAAAA0klrAAAAAIAjS2sAAAAAAAAAAAAAAAAAAAAAAAAAAAcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAACvCgAszFuAJIJ/9dX2rGczwroS8eukGVOHoFxLScPZTAdYvAWoe/R5P33k+tCzYRHHhup8M8E0Sh7XMcfYWKHy4ADS02QQxVsttzwvrCilJt1WclA0ry22+jFOpswJ446dGARKkFZLIt8F9QFnnspth6P+Wx0FfL4AzSPLwF+BbnqHaAFSw2B0Pp9AOSn1gDfq6bysiA1si/jNeF+31+apbsFB0AVSw2B0Pp9AOSn1gDfq6bysiA1si/jNeF+31+apbsFB0AQ==',
  paying: '6B/U62NGV8kB7UkoxijRwsbq6QM4kFmVYSlZJzpcY/k2NsFGFKyHN9EBAAAAAAAAAAL8AwMBAMqaOwAAAAAAZc0dAAAAAIGy5g4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMHV9FEAAAAAPJFGAAAAAAAA0klrAAAAAIAjS2sAAAAAkNNJawAAAAAQDlNrAAAAAAcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkDAAAABAEAypo7AAAAAAACAsALWhYAAAAAAAMCwAtaFgAAAAABBQAAACvCgAszFuAJIJ/9dX2rGczwroS8eukGVOHoFxLScPZTAdYvAWoe/R5P33k+tCzYRHHhup8M8E0Sh7XMcfYWKHy4ADS02QQxVsttzwvrCilJt1WclA0ry22+jFOpswJ446dGARKkFZLIt8F9QFnnspth6P+Wx0FfL4AzSPLwF+BbnqHaAFSw2B0Pp9AOSn1gDfq6bysiA1si/jNeF+31+apbsFB0AQ==',
  settings: 'mwyq4B76zIIB/wCKiOPddAnxlf1S2y08ul1yymcJvx2UEhvzdIgBtA9vXAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgTl3Dqh9F19Wo1Rmw0x+zMuNipG07jeiXfYPW4/Js5QA8gUqAQAAACwBAAAAAAAAgDoJAAAAAADAC1oWAAAAAAE=',
}
const night = NIGHT, server = SERVER, host = HOST, admin = ADMIN, born = T0
const STEPS = {
  initialize: pot.say.initialize({ admin, server, pot: 5e9, wait: 300, claim: 7 * DAY }), offerAdmin: pot.say.offerAdmin({ admin, to: A(7) }), acceptAdmin: pot.say.acceptAdmin({ admin: A(7) }),
  setServer: pot.say.setServer({ admin, server: A(8) }), setLimits: pot.say.setLimits({ admin, pot: 1e9, wait: 60, claim: DAY }), setPaused: pot.say.setPaused({ admin, paused: true }),
  create: pot.say.create({ host, night, id: 1, prizes: [1e9, 5e8, 25e7 + 1], least: 3, until: T0 + DAY, plan: PLAN }),
  add: pot.say.add({ server, night, born, players: Array.from({ length: 25 }, (_, i) => ({ key: player(i), wallet: i % 2 === 0 })) }), start: pot.say.start({ server, night, born }),
  result: pot.say.result({ server, night, born, stops: 1, ranks: [{ who: 4, place: 1 }, { who: 2, place: 2 }, { who: 3, place: 2 }], result: SCORES }),
  stop: pot.say.stop({ host, night, stops: 1 }), claim: pot.say.claim({ winner: player(3), night, slot: 2, to: A(200) }), pay: pot.say.pay({ night, slot: 0, to: player(4) }),
  cancel: pot.say.cancel({ host, night }), callOff: pot.say.callOff({ server, night, born, host }), refund: pot.say.refund({ night, host }), close: pot.say.close({ night, host }),
}
const wrap = (steps, payer = PAYER) => pot.transaction({ payer, steps: [].concat(steps), blockhash: HASH })

test('every step is byte for byte what the contract and web3.js make of it', () => {
  assert.deepEqual(Object.keys(STEPS).sort(), Object.keys(pot.say).sort()); assert.deepEqual(Object.keys(MADE).sort(), Object.keys(pot.say).sort())
  for (const [k, s] of Object.entries(STEPS)) assert.equal(print(wrap(s)), MADE[k], k)
  assert.equal(print(wrap([STEPS.add, STEPS.start], SERVER)), MANY); assert.equal(base64(wrap(STEPS.claim)), CLAIM)
})
test('a night lies where Solana finds it, whoever makes the fingerprints', async () => {
  assert.equal(await pot.nightAt(HOST, 1), NIGHT); assert.equal(await pot.nightAt(HOST, '1', b => createHash('sha256').update(b).digest()), NIGHT); assert.notEqual(await pot.nightAt(HOST, 2n ** 64n - 1n), NIGHT)
  assert.equal(await pot.findAt([Buffer.from('config')]), pot.CONFIG)
  assert.equal(await pot.findAt([unbase58(pot.PROGRAM)], 'BPFLoaderUpgradeab1e11111111111111111111111'), pot.PROGRAM_DATA)
  for (let i = 1; i < 60; i++) assert.ok(pot.onCurve(raw(i)), 'a key is a point of the curve')
  for (const a of [NIGHT, pot.CONFIG, pot.PROGRAM_DATA]) assert.ok(!pot.onCurve(unbase58(a)))
  await assert.rejects(pot.nightAt(HOST, 2n ** 64n)); await assert.rejects(pot.nightAt(HOST, -1)); await assert.rejects(pot.nightAt('sunvale', 1))
})
test('what is written wrongly makes no step at all', () => {
  const make = { host, night, id: 1, prizes: [1e9], least: 2, until: T0, plan: PLAN }, bad = (what, more) => assert.throws(() => pot.say[what](more), /^Error: pot: /, `${what} ${JSON.stringify(more, (_, v) => typeof v === 'bigint' ? String(v) : v)}`)
  pot.say.create(make)
  for (const more of [{ prizes: [] }, { prizes: Array(9).fill(1e9) }, { prizes: [1.5] }, { prizes: [-1] }, { prizes: [NaN] }, { prizes: 1e9 }, { least: 256 }, { until: 1.5 }, { until: '1800000000' }, { plan: 'ab' }, { plan: undefined }, { host: 'x' }, { night: null }, { id: 1.5 }]) bad('create', { ...make, ...more })
  bad('add', { server, night, born, players: [] }); bad('add', { server, night, born, players: [{ key: player(1) }] }); bad('add', { server, night, born, players: [{ key: 'x', wallet: true }] }); bad('add', { server, night, players: [{ key: player(1), wallet: true }] })
  bad('claim', { winner: player(1), night, slot: 0 }); bad('claim', { winner: player(1), night, slot: -1, to: PAYER }); bad('result', { server, night, born, stops: 0, ranks: [{ who: 1 }], result: SCORES })
  assert.throws(() => wrap([])); assert.throws(() => pot.transaction({ payer: PAYER, steps: [STEPS.pay], blockhash: 'x' }))
  assert.throws(() => wrap(pot.say.add({ server, night, born, players: Array.from({ length: 30 }, (_, i) => ({ key: player(i), wallet: true })) })), /too long/)
  assert.ok(wrap(STEPS.add, PAYER).length <= 1232)
})
test('a transaction is opened, signed and read back', async () => {
  const tx = wrap(STEPS.claim), t = pot.readTransaction(tx), m = pot.toSign(tx)
  assert.deepEqual(pot.signers(tx), [PAYER, player(3)]); assert.equal(t.blockhash, HASH); assert.deepEqual(t.steps, [STEPS.claim].map(s => ({ ...s, keys: s.keys.map(k => ({ ...k })) })))
  const half = pot.sign(tx, PAYER, signs(null, m, secret(6)))
  // The ticket of a player is a key that the browser made and that never leaves it.
  const own = await webcrypto.subtle.importKey('pkcs8', secret(103).export({ format: 'der', type: 'pkcs8' }), 'Ed25519', false, ['sign'])
  const full = pot.sign(half, player(3), new Uint8Array(await webcrypto.subtle.sign('Ed25519', own, m))), back = pot.readTransaction(full)
  assert.deepEqual(back.message, m); [6, 103].forEach((n, i) => assert.ok(verify(null, m, createPublicKey(secret(n)), back.signatures[i])))
  assert.deepEqual(pot.readTransaction(tx).signatures.map(s => s.every(b => !b)), [true, true], 'the one before is as it was')
  assert.throws(() => pot.sign(tx, STRANGER, new Uint8Array(64))); assert.throws(() => pot.sign(tx, PAYER, new Uint8Array(63))); assert.throws(() => pot.toSign(new Uint8Array(9)))
  const node = Buffer.from(tx), theirs = pot.sign(node, PAYER, signs(null, m, secret(6))); assert.deepEqual(theirs, half); assert.ok(node.equals(tx), 'nor is a Buffer written to'); assert.deepEqual(pot.toSign(node), m)
  for (const s of Object.values(STEPS)) { const t = wrap(s); for (let n = 0; n < t.length; n++) assert.equal(pot.readTransaction(t.subarray(0, n)), null); assert.equal(pot.readTransaction(Uint8Array.from([...t, 0])), null) }
  for (const odd of [null, undefined, '', CLAIM, [], [...tx], { length: 3 }]) assert.equal(pot.readTransaction(odd), null)
})

const want = { night, winner: player(3), slot: 2, to: A(200) }
test('the winner signs this one claim', () => {
  const tx = wrap(STEPS.claim)
  assert.deepEqual(pot.claimToSign(tx, want), pot.toSign(tx)); assert.deepEqual(pot.claimToSign(tx, { ...want, payer: PAYER }), pot.toSign(tx))
  const { message, ...said } = pot.readClaim(tx); assert.deepEqual(said, { payer: PAYER, ...want, blockhash: HASH })
  // With a signature in it, with the winner as payer, and with the payer's or the winner's own address as the place to go.
  assert.ok(pot.claimToSign(pot.sign(tx, PAYER, new Uint8Array(64).fill(7)), want))
  for (const [payer, to] of [[player(3), A(200)], [player(3), player(3)], [PAYER, PAYER], [PAYER, player(3)]]) assert.ok(pot.claimToSign(wrap(pot.say.claim({ ...want, to }), payer), { ...want, to, payer }))
})
test('and nothing else, however alike it looks', () => {
  const no = (tx, why) => { assert.equal(pot.claimToSign(tx, want), null, why); return tx }, tx = wrap(STEPS.claim)
  for (const [k, v] of Object.entries({ to: STRANGER, night: A(9), winner: player(4), slot: 1 })) { no(wrap(pot.say.claim({ ...want, [k]: v })), k); assert.equal(pot.claimToSign(tx, { ...want, [k]: v }), null) }
  assert.equal(pot.claimToSign(tx, { ...want, payer: STRANGER }), null); for (const k in want) assert.equal(pot.claimToSign(tx, { ...want, [k]: undefined }), null, k)
  for (const [k, s] of Object.entries(STEPS)) if (k !== 'claim') assert.equal(pot.readClaim(wrap(s)), null, k)
  // A second step beside it: everything the key has goes to a stranger.
  const gift = { program: pot.SYSTEM, keys: [{ address: player(3), signs: true, writes: true }, { address: STRANGER, signs: false, writes: true }], data: Uint8Array.from([2, 0, 0, 0, 0, 202, 154, 59, 0, 0, 0, 0]) }
  no(wrap([STEPS.claim, gift]), 'gift'); no(wrap([gift, STEPS.claim]), 'gift first'); no(wrap([STEPS.claim, STEPS.claim]), 'twice'); no(wrap(gift), 'only a gift')
  const s = STEPS.claim, but = more => wrap({ ...s, ...more }), keys = (i, more) => s.keys.map((k, j) => j === i ? { ...k, ...more } : k)
  no(but({ program: STRANGER }), 'another program'); no(but({ data: Uint8Array.from([...s.data, 0]) }), 'longer'); no(but({ data: s.data.slice(0, 8) }), 'shorter'); no(but({ data: s.data.map((b, i) => i ? b : b ^ 1) }), 'another step')
  no(but({ keys: keys(0, { address: STRANGER }) }), 'other settings'); no(but({ keys: keys(2, { writes: true }) }), 'the winner is written to'); no(but({ keys: keys(3, { signs: true }) }), 'one signature more'); no(but({ keys: keys(1, { writes: false }) }), 'the night is not')
  no(but({ keys: [...s.keys, { address: STRANGER, signs: false, writes: true }] }), 'one account more'); no(but({ keys: s.keys.slice(0, 3) }), 'one less'); no(but({ keys: [s.keys[0], s.keys[1], s.keys[3], s.keys[2]] }), 'the other way round')
  // Another kind of message, and any bit that is turned: whatever still passes asks for the very same claim.
  no(Uint8Array.from([...tx.subarray(0, 129), 128, ...tx.subarray(129)]), 'a message with a version'); let same = 0
  for (let i = 0; i < tx.length * 8; i++) { const b = tx.slice(); b[i >> 3] ^= 1 << (i & 7); const c = pot.claimToSign(b, want); if (c) { same++; const t = pot.readTransaction(b); assert.ok(t.steps.length === 1 && t.steps[0].keys[3].address === want.to && t.steps[0].keys[1].address === night); assert.ok(i >> 3 < 129 || t.payer !== PAYER || t.blockhash !== HASH) } }
  assert.equal(same, (128 + 32 + 32) * 8, 'only signatures, payer and blockhash can differ')
})

const size = k => k === 'settings' ? 147 : 1668, lies = (k, change) => { const d = new Uint8Array(size(k)); d.set(bytes(LIES[k])); change?.(d); return { owner: pot.PROGRAM, data: d } }
const rpc = a => ({ ...a, data: [base64(a.data), 'base64'], lamports: 1, executable: false })
test('what the contract wrote down is read', () => {
  assert.deepEqual(pot.readConfig(lies('settings')), { admin: ADMIN, offeredTo: null, server: SERVER, paused: false, pot: 5e9, wait: 300, claim: 7 * DAY, paid: 375e6, prizes: 1 })
  const open = pot.readNight(rpc(lies('open')))
  assert.deepEqual(open, { host, id: '1', state: 'open', least: 3, stops: 0, prizes: [1e9, 5e8, 25e7 + 1], pot: 175e7 + 1, left: 175e7 + 1, deposit: 4624700, born: T0, until: T0 + DAY, stopUntil: 0, takeUntil: 0, plan: PLAN, result: '00'.repeat(32), players: [], winners: [] })
  const stopped = pot.readNight(lies('stopped')); assert.equal(stopped.stops, 1); assert.equal(stopped.players.length, 5); assert.deepEqual(stopped.players[1], { key: player(1), wallet: false })
  const n = pot.readNight(lies('paying')), at = T0 + 100
  assert.deepEqual(n.winners, [{ slot: 0, who: 4, place: 1, sum: 1e9, paid: false, key: player(4), wallet: true }, { slot: 1, who: 2, place: 2, sum: 375e6, paid: false, key: player(2), wallet: true }, { slot: 2, who: 3, place: 2, sum: 375e6, paid: true, key: player(3), wallet: false }])
  assert.equal(n.left, n.pot - 375e6); assert.equal(n.result, SCORES); assert.equal(n.stopUntil, at + 300); assert.equal(n.takeUntil, at + 300 + 7 * DAY)
  // To the second.
  assert.deepEqual([at, at + 299, at + 300, n.takeUntil - 1, n.takeUntil].map(t => pot.phase(n, t)), ['wait', 'wait', 'pay', 'pay', 'over'])
  assert.equal(pot.phase({ ...n, winners: n.winners.map(w => ({ ...w, paid: true })) }, at + 300), 'over')
  assert.deepEqual([T0, T0 + DAY - 1, T0 + DAY].map(t => pot.phase(open, t)), ['open', 'open', 'late']); assert.equal(pot.phase(stopped, at), 'on'); assert.equal(pot.phase(stopped, T0 + DAY), 'late')
})
test('and what is odd is not', () => {
  const none = (a, why) => { assert.equal(pot.readNight(a), null, why); assert.equal(pot.readConfig(a), null, why) }, good = lies('paying')
  for (const a of [null, undefined, {}, '', { ...good, owner: pot.SYSTEM }, { ...good, owner: undefined }, { ...good, data: good.data.slice(0, -1) }, { ...good, data: Uint8Array.from([...good.data, 0]) }, { ...good, data: null }, { ...good, data: ['!', 'base64'] }, { ...good, data: [base64(good.data), 'base58'] }, { ...good, data: [base64(good.data)] }, { ...good, data: base64(good.data) }]) none(a, JSON.stringify(a)?.slice(0, 60))
  assert.equal(pot.readNight(lies('settings')), null); assert.equal(pot.readConfig(good), null)
  // Where things lie: version 8, host 9, id 41, state 49, places 51, least 52, stops 53, prizes 54, left 118, until 142, stopUntil 150, takeUntil 158, winners 230.
  for (const [why, i, v] of [['kind', 0, 0], ['version', 8, 2], ['state', 49, 3], ['not yet a result', 49, 1], ['places', 51, 0], ['places', 51, 4], ['places', 51, 9], ['least', 52, 1], ['more than there are', 52, 6], ['stops', 53, 4], ['a prize', 54, 1], ['left', 118, 1], ['long over', 145, 0], ['stop until', 153, 0], ['take until', 161, 0], ['winners', 230, 11], ['winners', 230, 2], ['winners', 231, 1], ['who', 234, 5], ['place', 235, 2], ['sum', 236, 1], ['paid', 244, 2], ['paid', 244, 1]])
    assert.equal(pot.readNight(lies('paying', d => { assert.notEqual(d[i], v, why); d[i] = v })), null, why)
  assert.equal(pot.readNight(lies('paying', d => { const at = 230 + 4 + 3 * 11 + 4; assert.equal(d[at - 4], 5); d.copyWithin(at + 33, at, at + 32) })), null, 'the same player twice')
  assert.ok(pot.readNight(lies('open', d => d.fill(9, 1000))), 'behind the lists lies what was there before')
  assert.equal(pot.readConfig(lies('settings', d => { d[10] = 2 })), null); assert.equal(pot.readConfig(lies('settings', d => { d[8] = 0 })), null); assert.equal(pot.readConfig(lies('settings', d => d.fill(255, 106, 114))), null)
})
test('who shares a place shares the prizes', () => {
  const s = (prizes, ...places) => pot.share(prizes, places.map((place, who) => ({ who, place })))
  assert.deepEqual(s([100, 50, 25], 1, 2, 3), [100, 50, 25]); assert.deepEqual(s([100, 50, 25], 1, 1, 3), [75, 75, 25]); assert.deepEqual(s([100, 50, 25], 1, 2, 2), [100, 37, 37]); assert.deepEqual(s([100, 50, 25], 1, 1, 1, 1), [43, 43, 43, 43]); assert.deepEqual(s([10], ...Array(10).fill(1)), Array(10).fill(1)); assert.deepEqual(s([100, 50], 1), [100])
  for (const bad of [[], [2], [0], [1, 1, 2], [1, 3], [2, 1], [1, 2, 1], [1, 2, 3, 4], Array(11).fill(1)]) assert.equal(s([100, 50, 25], ...bad), null, String(bad))
  assert.equal(pot.share([5, 5], [{ who: 1, place: 1 }, { who: 1, place: 2 }]), null)
})
test('the contract says why not', () => {
  const no = n => pot.trouble({ InstructionError: [0, { Custom: n }] })
  assert.equal(no(6000), 'not allowed'); assert.equal(no(6014), 'too early'); assert.equal(no(6020), 'already paid'); assert.equal(no(6022), 'sums'); for (const n of [5999, 6023, 3012, undefined]) assert.equal(no(n), null)
  for (const e of [null, undefined, 'BlockhashNotFound', { InstructionError: [0, 'x'] }, {}]) assert.equal(pot.trouble(e), null)
})

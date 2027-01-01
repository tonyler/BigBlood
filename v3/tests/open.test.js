import test from 'node:test'
import assert from 'node:assert/strict'
import { connect } from 'node:net'
import { WebSocket } from 'ws'
import { Lines, valley } from './lines.js'
import { LIMITS, CLOSES, serve } from '../server/serve.js'
import { LOOSE, fly } from '../src/game/items.js'
import { STAMP } from '../src/game/stamp.js'
import { referee } from '../src/referee.js'
import { stamped } from '../scripts/stamp.mjs'

// The referee where everybody can reach it: what strangers may send, and what page and referee must have in common.
const sleep = ms => new Promise(r => setTimeout(r, ms))
const socket = (s, path, headers = {}) => new Promise(yes => { const l = new WebSocket(`ws://127.0.0.1:${s.port}/valley/${path}`, { headers }); l.on('unexpected-response', (q, a) => { yes(a.statusCode); q.destroy() }); l.on('error', () => {}); l.on('close', code => { l.code = code; yes(code) }); l.once('message', d => yes(Object.assign(l, { first: JSON.parse(d) }))) })
const raw = (s, words) => new Promise(yes => { const c = connect(s.port, '127.0.0.1', () => c.write(words)); c.on('error', () => yes()); c.on('close', () => yes()); setTimeout(() => { c.destroy(); yes() }, 150) })

test('page and referee carry the same stamp: npm run build writes it', async () => { assert.ok(await stamped(), 'run npm run build') })
test('only the live page is sent to the live referee', () => {
  const at = (hostname, more) => ({ location: { hostname }, ...more })
  assert.equal(referee('', at('localhost')), null); assert.equal(referee('', at('tonyler.github.io.evil.example')), null)
  assert.match(referee('', at('tonyler.github.io')).at, /^wss:.*\/valley\/any$/); assert.equal(referee('Tür', at('tonyler.github.io')).ask, 'word=T%C3%BCr')
  const own = { at: 'ws://x' }; assert.equal(referee('', at('localhost', { sunvaleReferee: own })), own)
})
test('an old page, broken knocks and valleys of one\'s own', async () => {
  const s = await serve({ port: 0, valley })
  try {
    assert.equal(await socket(s, 'any?s=old'), CLOSES.old)
    for (const path of ['//', '/valley/%', '/valley/own', '/valley/own?word=a%20b', 'http://']) await raw(s, `GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`)
    const a = await socket(s, 'any?name=A&s=' + STAMP), b = await socket(s, 'own?name=B&word=' + encodeURIComponent('Τροία')), c = await socket(s, 'own?name=C&word=' + encodeURIComponent('Τροία'))
    assert.deepEqual([a, b, c].map(l => l.first.others.length), [0, 0, 1]); assert.equal(s.owns.size, 1)
    for (const l of [a, b, c]) l.send('{"t":"bye"}')
    for (let n = 0; s.owns.size && n < 60; n++) await sleep(50)
    assert.equal(s.owns.size, 0, 'an empty one is forgotten')
  } finally { await s.close() }
})
test('one house cannot take all places, nor knock without end, and others do not suffer for it', async () => {
  // On a slow computer no knock comes back while they are counted.
  const s = await serve({ port: 0, valley }), { again } = LIMITS; LIMITS.again = 1e6
  try {
    const from = ip => ({ 'x-real-ip': ip }), got = []
    for (let n = 0; n < LIMITS.knocks + 5; n++) { const l = await socket(s, 'any', from('203.0.113.7')); got.push(l); if (l.send) l.send('{"t":"bye"}') }
    assert.equal(got.filter(l => l === 429).length, 5)
    assert.ok((await socket(s, 'any', from('203.0.113.8'))).send)
    const six = []; for (let n = 0; n < LIMITS.home + 2; n++) six.push(await socket(s, 'any', from(`2001:db8:1:2::${n}`)))
    assert.equal(six.filter(l => l === 429).length, 2, 'one house, many numbers')
    // The same house, with the zeros left out; and the house next door.
    assert.equal(await socket(s, 'any', from('2001:0DB8:1:2:a::')), 429)
    assert.ok((await socket(s, 'any', from('2001:db8:1:3::1'))).send)
    for (let n = 0; n < LIMITS.home; n++) await socket(s, 'any', from(`2001:db8::${n + 1}:5`))
    assert.equal(await socket(s, 'any', from('2001:db8:0:0:7::1')), 429, 'zeros in the middle')
  } finally { LIMITS.again = again; await s.close() }
})
test('one house has a few valleys of its own, and leaves room for those of others', async () => {
  const s = await serve({ port: 0, valley })
  try {
    const own = (ip, word) => socket(s, 'own?word=' + word, { 'x-real-ip': ip }), got = []
    for (let n = 0; n < LIMITS.opens + 2; n++) got.push(await own('203.0.113.7', 'mine' + n))
    assert.equal(got.filter(l => l.send).length, LIMITS.opens); assert.equal(got.at(-1), 503)
    const friend = await own('203.0.113.9', 'theirs')
    assert.ok(friend.send); assert.ok((await own('203.0.113.7', 'theirs')).send, 'a friend\'s valley is not one\'s own')
  } finally { await s.close() }
})
// Pages that are not told to go keep asking for the time.
const goes = net => { for (const p of net.pages) p.net.leave() }
test('no words, however wrong, stop the game', () => {
  const net = new Lines(), a = net.page('A'), b = net.page('Bb'); net.run(1)
  let seed = 7; const dice = n => (seed = seed * 48271 % 2147483647) % n
  const odd = [null, undefined, true, -1, 0, 1, 1e300, NaN, '', 'x', '__proto__', [], [null], [1, 2, 3], {}, { t: 1 }, { length: 9 }, [[], {}]], any = () => odd[dice(odd.length)]
  const some = depth => dice(3) || !depth ? any() : Object.fromEntries(['i', 'k', 'p', 'v', 's', 'c', 'n', 'm', 'at', 'to', 'd', 'name', 'look', 'go', 'f', 'drift', 'e', 'why', 'seat', 'on', 'x'].filter(() => dice(2)).map(k => [k, some(depth - 1)]))
  const kinds = ['land', 'ride', 'echo', 'game', 'rope', 'sit', 'up', 'mic', 'voice', 'say', 'ping', 'x'], says = ['card', 'thing', 'bang', 'game', 'x'], dos = ['play', 'join', 'start', 'again', 'leave', 'constructor'], more = ['race', 'paint', 'toString', { toString: 1 }, ['race']]
  for (let n = 0; n < 12000; n++) {
    const j = net.judge.players.get(a.net.id); j.strikes = 0
    const m = { ...some(2), t: kinds[dice(kinds.length)] }
    if (dice(4)) Object.assign(m, { e: j.era, k: says[dice(says.length)], do: dos[dice(dos.length)], kind: more[dice(more.length)] })
    net.judge.hear(a.net.id, JSON.stringify(m))
    if (n % 3 === 0) net.judge.hear(a.net.id, Uint8Array.from({ length: dice(300) }, (_, i) => i ? dice(256) : 1 + dice(4)))
    if (n % 400 === 0) net.judge.step()
  }
  net.run(1)
  assert.ok(net.judge.players.has(b.net.id)); assert.ok(Number.isFinite(net.judge.players.get(a.net.id).w.x)); assert.ok(net.judge.players.get(b.net.id).w.foot > -50); goes(net)
})
test('looks and things are passed on only so often', () => {
  const net = new Lines(), a = net.page('A'); net.page('Bb'); net.run(1)
  let told = 0; const { tell } = net.judge; net.judge.tell = (id, m) => { if (m.k === 'card' && id !== a.net.id) told++; tell(id, m) }
  for (let n = 0; n < 200; n++) net.judge.hear(a.net.id, JSON.stringify({ t: 'say', k: 'card', d: { name: 'N' + n, look: {} } }))
  assert.ok(told <= 1); net.run(1.5); assert.ok(told <= 2); assert.equal(net.judge.players.get(a.net.id).name, 'N199')
  goes(net)
})
test('a thing lies where it falls, and not a step beside that', () => {
  const net = new Lines(), a = net.page('A'), { judge } = net; net.run(1)
  const i = judge.world.items.findIndex(o => o.state === 0 && !o.slots), p = judge.players.get(a.net.id)
  const says = (k, at, v = [0, 0, 0]) => judge.hear(a.net.id, JSON.stringify({ t: 'say', k: 'thing', d: { ...judge.about(i), k, p: at, v } }))
  for (const [aside, lies] of [[2, false], [0.1, true]]) {
    judge.changed.set(i, judge.item(i)); judge.item(i).by = null; judge.item(i).at.set(p.place.x, p.place.foot + 0.5, p.place.z)
    says('away', [0, 0, 0]); assert.equal(judge.item(i).by, a.net.id)
    const at = [p.place.x, p.place.foot + 1, p.place.z]; says('flies', at, [1, 2, 0])
    const twin = { ...judge.item(i), at: judge.item(i).at.clone(), speed: judge.item(i).speed.clone() }; let n = 0
    while (twin.state === LOOSE && n++ < 2400) fly(twin, judge.world.walls)
    says('lies', [twin.at.x + aside, twin.at.y, twin.at.z]); net.run(4)
    const o = judge.item(i); assert.equal(o.k, 'lies'); assert.ok(Math.hypot(o.at.x - twin.at.x, o.at.z - twin.at.z) < 0.3); assert.equal(!p.refused['thing lands elsewhere'], lies || aside < 1); p.refused = {}
  }
  goes(net)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { get } from 'node:http'
import { WebSocket } from 'ws'
import { Lines, valley } from './lines.js'
import { hand } from '../server/copy.js'
import { CLOSES, LIMITS, serve } from '../server/serve.js'
import { Wire } from '../src/wire.js'

// The referee on real wires.
const sleep = ms => new Promise(r => setTimeout(r, ms))
const until = async (is, what) => { for (let n = 0; n < 200; n++) { if (is()) return; await sleep(25) } assert.fail(what) }
const socket = (s, path, options) => new Promise(yes => { const l = new WebSocket(`ws://127.0.0.1:${s.port}/valley/${path}`, options); l.on('unexpected-response', (q, a) => { yes(a.statusCode); q.destroy() }); l.on('error', () => {}); l.on('close', code => { l.code = code; yes(code) }); l.once('message', d => yes(Object.assign(l, { first: JSON.parse(d) }))) })
test('whole pages over real wires, also slow ones, and strangers, floods and big messages stay out', async () => {
  const s = await serve({ port: 0, valley, slow: true, hand })
  try {
    assert.equal(await socket(s, '9'), 404)
    assert.equal(await socket(s, '1', { origin: 'https://elsewhere.example' }), 403)
    assert.equal(await socket(s, 'any?v=0'), CLOSES.old)
    // Pages as in the browser, on the clock on the wall.
    const net = new Lines(), at = `ws://127.0.0.1:${s.port}/valley/any`
    const pages = [['Rex', ''], ['Bobby', 'lag=120&shake=30']].map(([name, ask]) => { const p = net.page(name); Object.assign(p.net, { at, ask, Line: WebSocket }); clearTimeout(p.net.wait); p.net.line = null; p.net.open({ name, look: {} }); return p }), [a, b] = pages
    await until(() => a.net.state === 'together' && b.net.state === 'together', 'they meet')
    assert.equal(a.company.friends[0].name, 'Bobby'); assert.equal(a.net.valley, 1)
    b.walker.yaw += Math.PI // Down the open street, not along a wall.
    const start = Date.now()
    for (let n = 0; n < 240; n++) { for (const p of pages) { p.ahead = n < 200 ? 1 : 0; p.walker.jump = n % 90 === 20; p.frame() } await sleep(Math.max(0, start + n * 1000 / 60 - Date.now())) }
    await sleep(400)
    const judge = s.judges[0]
    for (const p of pages) { const j = judge.players.get(p.net.id); assert.equal(j.fixed, 0, JSON.stringify(j.refused)); assert.ok(j.walked > 5); assert.ok(Math.hypot(j.w.x - p.walker.x, j.w.z - p.walker.z) < 0.1) }
    assert.ok(b.net.lag > 0.1 && b.net.lag < 1, `${b.net.lag}`); assert.ok(a.net.lag < 0.1, `${a.net.lag}`)
    // Lost and back: the same dog. On purpose: gone.
    const { id } = a.net; a.net.line.terminate(); await until(() => a.net.state === 'offline', 'lost'); await until(() => a.net.state === 'together', 'back'); assert.equal(a.net.id, id)
    // Back over a new line while the old one still seems to live, as from one network to another: the same dog at the same place, once.
    const dead = a.net.line, at0 = { ...judge.players.get(id).place }; dead.onclose = null; a.net.lost(dead, 0); await until(() => a.net.state === 'together', 'back over another line'); await until(() => dead.readyState === 3, 'the old line is shut'); await sleep(50)
    assert.equal(a.net.id, id); assert.equal(judge.players.size, 2); assert.equal(s.judges[1].players.size, 0); assert.ok(Math.hypot(judge.players.get(id).place.x - at0.x, judge.players.get(id).place.z - at0.z) < 0.1)
    // A line that swallows everything is given up by the page itself, and one that is looked at again does not wait.
    const mute = a.net.line, says = mute.send; mute.send = () => {}; for (let k = 0; k < 8 && a.net.line; k++) a.net.ping(); assert.equal(a.net.state, 'offline'); mute.send = says; a.net.wakes(); assert.ok(a.net.line, 'dials at once'); await until(() => a.net.state === 'together', 'and is back'); assert.equal(a.net.id, id)
    a.net.leave(); b.net.leave(); await until(() => judge.players.size === 0, 'gone'); assert.equal(judge.naps.size, 0)
    const c = await socket(s, '2?name=Alone'), d = await socket(s, '3?name=Big')
    for (let n = 0; n < LIMITS.burst + 400; n++) c.send('{"t":"ping","at":1}')
    d.send(new Uint8Array(5000)); await until(() => c.code && d.code, 'sent away'); await sleep(50)
    assert.deepEqual(s.judges.map(j => j.players.size), [0, 0, 0, 0])
    // The page of the test copy names the referee, and nothing outside its folder is given.
    const read = path => new Promise(yes => get({ port: s.port, path }, r => { let all = ''; r.on('data', d => { all += d }).on('end', () => yes([r.statusCode, all])) }))
    assert.match((await read('/'))[1], /sunvaleReferee = /); assert.equal((await read('/%2e%2e/AGENTS.md'))[0], 404); assert.equal((await read('/..%2f..%2fv3/package.json'))[0], 404)
    const health = JSON.parse((await read('/health'))[1]); assert.equal(health.ok, true); assert.equal(health.version, null, 'only what update.sh has put there has one')
  } finally { await s.close() }
})

test('too much to do: nobody new gets in, whoever comes back does, and no more rounds begin', async () => {
  const s = await serve({ port: 0, valley }), was = { ...LIMITS }
  try {
    const net = new Lines(), at = `ws://127.0.0.1:${s.port}/valley/any`, comes = name => { const p = net.page(name); Object.assign(p.net, { at, ask: '', Line: WebSocket }); clearTimeout(p.net.wait); p.net.line = null; p.net.open({ name, look: {} }); return p }
    const a = comes('Rex'); await until(() => a.net.up, 'in')
    Object.assign(LIMITS, { all: 1 }); const b = comes('Ada'); await until(() => b.net.state === 'full', 'no room'); assert.equal(s.judges[0].players.size, 1)
    const { id } = a.net; a.net.line.terminate(); await until(() => a.net.state === 'offline', 'lost'); await until(() => a.net.up, 'back'); assert.equal(a.net.id, id)
    // As many fights as may be: the player stays in the village and is told.
    const p = s.judges[0].players.get(id), u = valley.town.uses.find(o => o.does === 'paint').at; let told = 0; a.company.tight = () => told++
    Object.assign(LIMITS, { all: was.all, rounds: 0 }); Object.assign(p.w, { x: u[0], foot: u[1], z: u[2] }); Object.assign(p.place, { x: u[0], foot: u[1], z: u[2] }); s.judges[0].fix(p, '', 0); await sleep(300); a.frame()
    a.arcade.play('paint', a.paint.maps[0], false); await until(() => told === 1, 'told'); await sleep(100); assert.ok(!p.game); assert.ok(!a.arcade.away); assert.equal(p.refused['play: no room'], 1)
    Object.assign(LIMITS, { rounds: was.rounds }); a.arcade.play('paint', a.paint.maps[0], false); await until(() => p.game, 'now it goes')
    a.net.leave(); b.net.leave()
  } finally { Object.assign(LIMITS, was); await s.close() }
})

test('full valleys: the next one opens, and whoever lost the line finds its place kept', async () => {
  const s = await serve({ port: 0, valley, most: 2 }), all = []
  const comes = (key = '') => new Promise((yes, no) => { const l = new WebSocket(`ws://127.0.0.1:${s.port}/valley/any?name=X&key=${key}`); all.push(l); l.on('error', () => {}); l.on('close', no); l.on('message', (m, binary) => { const you = !binary && JSON.parse(m); if (you?.t === 'you') yes({ l, you }) }) })
  try {
    const a = await comes(), b = await comes(), c = await comes()
    assert.deepEqual([a, b, c].map(p => p.you.valley), [1, 1, 2]); assert.equal(a.you.most, 2)
    a.l.terminate(); await until(() => s.judges[0].naps.size === 1, 'it sleeps')
    const d = await comes(); assert.equal(d.you.valley, 2, 'the place is kept')
    const again = await comes(a.you.key); assert.equal(again.you.valley, 1); assert.equal(again.you.id, a.you.id)
    // On purpose: the place is free at once.
    b.l.send('{"t":"bye"}'); await until(() => s.judges[0].players.size === 1, 'gone'); assert.equal((await comes()).you.valley, 1)
  } finally { all.forEach(l => l.terminate()); await s.close() }
})

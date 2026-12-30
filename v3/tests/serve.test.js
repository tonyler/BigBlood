import test from 'node:test'
import assert from 'node:assert/strict'
import { get } from 'node:http'
import { WebSocket } from 'ws'
import { Lines, valley } from './lines.js'
import { hand } from '../server/copy.js'
import { CLOSES, serve } from '../server/serve.js'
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
    b.walker.yaw += 2
    const start = Date.now()
    for (let n = 0; n < 240; n++) { for (const p of pages) { p.ahead = n < 200 ? 1 : 0; p.walker.jump = n % 90 === 20; p.frame() } await sleep(Math.max(0, start + n * 1000 / 60 - Date.now())) }
    await sleep(400)
    const judge = s.judges[0]
    for (const p of pages) { const j = judge.players.get(p.net.id); assert.equal(j.fixed, 0, JSON.stringify(j.refused)); assert.ok(j.walked > 5); assert.ok(Math.hypot(j.w.x - p.walker.x, j.w.z - p.walker.z) < 0.1) }
    assert.ok(b.net.lag > 0.1 && b.net.lag < 1, `${b.net.lag}`); assert.ok(a.net.lag < 0.1, `${a.net.lag}`)
    // Lost and back: the same dog. On purpose: gone.
    const { id } = a.net; a.net.line.terminate(); await until(() => a.net.state === 'offline', 'lost'); await until(() => a.net.state === 'together', 'back'); assert.equal(a.net.id, id)
    a.net.leave(); b.net.leave(); await until(() => judge.players.size === 0, 'gone'); assert.equal(judge.naps.size, 0)
    const c = await socket(s, '2?name=Alone'), d = await socket(s, '3?name=Big')
    for (let n = 0; n < 400; n++) c.send('{"t":"ping","at":1}')
    d.send(new Uint8Array(5000)); await until(() => c.code && d.code, 'sent away'); await sleep(50)
    assert.deepEqual(s.judges.map(j => j.players.size), [0, 0, 0, 0, 0, 0])
    // The page of the test copy names the referee, and nothing outside its folder is given.
    const read = path => new Promise(yes => get({ port: s.port, path }, r => { let all = ''; r.on('data', d => { all += d }).on('end', () => yes([r.statusCode, all])) }))
    assert.match((await read('/'))[1], /sunvaleReferee = /); assert.equal((await read('/%2e%2e/AGENTS.md'))[0], 404); assert.equal((await read('/..%2f..%2fv3/package.json'))[0], 404)
    assert.equal(JSON.parse((await read('/health'))[1]).ok, true)
  } finally { await s.close() }
})

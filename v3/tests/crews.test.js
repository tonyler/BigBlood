import test from 'node:test'
import assert from 'node:assert/strict'
import { get } from 'node:http'
import { WebSocket } from 'ws'
import { crews } from '../server/crews.js'
import { LIMITS, door } from '../server/serve.js'

// Valleys spread over two processes behind one door.
const sleep = ms => new Promise(r => setTimeout(r, ms))
const until = async (is, what) => { for (let n = 0; n < 3600; n++) { if (await is()) return; await sleep(25) } assert.fail(what) }
test('two processes, one door: people meet, come back to their place, and one that breaks starts again', async () => {
  // How busy this computer is must not decide who gets in here.
  const { busy } = LIMITS; LIMITS.busy = 9
  const said = [], two = await crews(2, { most: 2, log: (...a) => said.push(a.join(' ')) }), s = await door({ port: 0, most: 2, crews: two }), all = []
  const comes = async (key = '', path = 'any') => {
    const l = new WebSocket(`ws://127.0.0.1:${s.port}/valley/${path}?name=X&key=${key}`); all.push(l); l.heard = []
    l.on('message', (m, binary) => l.heard.push(binary ? m : JSON.parse(m))); l.on('error', () => {}); l.on('close', c => { l.code = c })
    await until(() => l.code || l.heard.some(m => m.t === 'you'), 'in'); return Object.assign(l, l.heard.find(m => m.t === 'you'))
  }
  const health = () => new Promise(yes => get({ port: s.port, path: '/health' }, r => { let t = ''; r.on('data', d => { t += d }).on('end', () => yes(JSON.parse(t))) }))
  try {
    assert.deepEqual(two.map(c => c.numbers), [[0, 2, 4, 6], [1, 3, 5, 7]])
    // A count that was on its way while somebody was handed over does not give that place away twice.
    const crew = two[1], { enters } = crew, rooms = []
    crew.enters = function (...a) { const is = structuredClone(this.is); enters.apply(this, a); this.process.emit('message', { is }); rooms.push(this.room(1)) }
    const p = []; for (let n = 0; n < 5; n++) { p.push(await comes()); await until(() => two.every(c => !c.given.size), 'the door hears it is in') }
    assert.deepEqual(rooms, [1, 0]); crew.enters = enters
    assert.deepEqual(p.map(l => l.valley), [1, 1, 2, 2, 3])
    // What one says the other in its valley hears, and nobody else.
    p[2].send(JSON.stringify({ t: 'say', k: 'card', d: { name: 'Ada', look: {} } })); await until(() => p[3].heard.some(m => m.t === 'say' && m.d.name === 'Ada'), 'heard'); assert.ok(!p[0].heard.some(m => m.k === 'card'))
    await until(async () => (await health()).players.join() === '2,2,1,0,0,0,0,0', 'the door counts them')
    const { key, _socket } = p[2]; _socket.destroy(); await sleep(400)
    const back = await comes(key); assert.equal(back.valley, 2); assert.equal(back._socket === _socket, false)
    // One's own valley is one and the same, whoever asks.
    const own = [await comes('', 'own?word=pierogi&x='), await comes('', 'own?word=pierogi&x=')]; await until(() => own[0].heard.some(m => m.t === 'come'), 'they meet')
    // The door hears of the end a moment after the players do; a last word that arrives later still does not bring it back.
    const last = two[1].process, is = two[1].is; last.kill('SIGKILL'); await until(() => p[3].code, 'its lines are gone'); await until(() => !two[1].up, 'the door knows')
    last.emit('message', { is }); assert.equal((await health()).ok, false)
    // Those of the other one play on, and there is room for all.
    p[0].send('{"t":"ping","at":1}'); await until(() => p[0].heard.some(m => m.t === 'pong'), 'it goes on'); assert.equal((await comes()).valley, 3)
    await until(() => two[1].up, 'it is back'); assert.ok(said.some(m => /started again/.test(m))); assert.equal((await comes()).valley, 2)
    assert.ok(LIMITS.home > 0)
  } finally { all.forEach(l => l.terminate()); two.forEach(c => c.close()); await s.close(); LIMITS.busy = busy }
})

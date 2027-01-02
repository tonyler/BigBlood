import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { Agent, get } from 'node:http'
import { connect, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Judge } from '../server/judge.js'
import { world } from '../server/world.js'
import { understudy } from './understudy.js'

// The gate (server/gate.js): one version of the referee follows the other, and nobody who knocks is sent away.
const GATE = fileURLToPath(new URL('../server/gate.js', import.meta.url)), sleep = ms => new Promise(r => setTimeout(r, ms))
const valley = world()
const free = () => new Promise(yes => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => yes(port)) }) })
const until = async (is, what) => { for (let n = 0; n < 400; n++) { const v = await is(); if (v) return v; await sleep(25) } assert.fail(what) }
async function gate(t, versions) {
  const dir = mkdtempSync(join(tmpdir(), 'gate-')), port = await free(), says = (name, v) => writeFileSync(join(dir, name), v + '\n')
  mkdirSync(join(dir, 'server')); cpSync(GATE, join(dir, 'server/serve.js')); writeFileSync(join(dir, 'package.json'), '{"type":"module"}')
  for (const [v, how] of Object.entries(versions)) { mkdirSync(join(dir, 'v', v, 'server'), { recursive: true }); writeFileSync(join(dir, 'v', v, 'VERSION'), v); writeFileSync(join(dir, 'v', v, 'package.json'), '{"type":"module"}'); writeFileSync(join(dir, 'v', v, 'server/serve.js'), understudy(how)) }
  says('NOW', Object.keys(versions)[0])
  let out = ''; const p = spawn(process.execPath, [join(dir, 'server/serve.js')], { env: { ...process.env, PORT: port, HOST: '127.0.0.1', STATE: join(dir, 'state'), LAND: 'off' } }); p.stdout.on('data', d => { out += d }); p.stderr.on('data', d => { out += d })
  const ended = new Promise(yes => p.once('exit', code => yes(code)))
  t.after(async () => { p.kill('SIGKILL'); await ended; await sleep(100); rmSync(dir, { recursive: true, force: true }) })
  const ask = (path = '/health') => new Promise(yes => get({ port, path, agent: new Agent(), timeout: 20000 }, r => { let s = ''; r.on('data', d => { s += d }).on('end', () => { try { yes(JSON.parse(s)) } catch { yes(s) } }) }).on('error', () => yes(null)).on('timeout', function () { this.destroy() }))
  return { dir, port, p, ended, says, ask, plays: v => until(async () => (await ask())?.version === v && v, `${v} plays:\n${out}`), out: () => out }
}

test('the next one gets ready beside the one that plays; then it goes on with what that one knew, and every question is answered', async t => {
  const g = await gate(t, { one: {}, two: { goes: 'for (const from = Date.now(); Date.now() - from < 300;);' } })
  await g.plays('one'); g.says('NEXT', 'two')
  await until(async () => (await g.ask()).next?.ready, 'two is ready'); const first = await g.ask()
  assert.equal(first.version, 'one'); assert.deepEqual(first.next, { now: 'one', version: 'two', ready: true, bad: null })
  const all = []; let asks = true; const asking = (async () => { while (asks) { all.push(g.ask()); await sleep(5) } })()
  g.says('NOW', 'two'); await g.plays('two'); await sleep(100); asks = false; await asking
  const heard = await Promise.all(all); assert.ok(heard.length > 30); assert.ok(heard.every(Boolean), 'nobody is sent away'); assert.ok(heard.some(a => a.version === 'one')); assert.equal(heard.at(-1).version, 'two')
  // What was written down and who was there; and who asks is still seen.
  assert.equal(heard.at(-1).was, 'one'); assert.deepEqual(heard.at(-1).stays, [{ n: 0, key: 'one' }]); assert.equal(heard.at(-1).from, '127.0.0.1')
})
test('one that cannot start, or cannot go on, changes nothing for long', async t => {
  const g = await gate(t, { one: {}, two: { begins: 'throw Error("no")' }, three: { goes: 'process.exit(1)' }, four: {} })
  await g.plays('one'); g.says('NOW', 'two')
  await until(async () => (await g.ask())?.next?.bad === 'two', 'it is known to be bad'); assert.equal((await g.ask()).version, 'one')
  g.says('NOW', 'three'); await until(() => /three did not go on/.test(g.out()), 'three tried'); await g.plays('one')
  g.says('NOW', 'four'); await g.plays('four')
})
test('one that breaks is started again; one that breaks soon after it took over gives way to the one before', async t => {
  const g = await gate(t, { one: {}, two: {} })
  await g.plays('one'); await g.ask('/breaks'); await until(async () => !await g.ask(), 'gone: then nobody waits for nothing'); await g.plays('one')
  g.says('NOW', 'two'); await g.plays('two'); await g.ask('/breaks'); await until(() => /two broke/.test(g.out()), 'it breaks'); await g.plays('one')
})
test('whoever knocks in the moment it breaks is sent away and does not hang', async t => {
  const g = await gate(t, { one: {} }); await g.plays('one')
  const knocks = path => new Promise(yes => { const s = connect(g.port, '127.0.0.1'), late = setTimeout(() => { s.destroy(); yes('hangs') }, 6000); s.on('error', () => {}).on('close', () => { clearTimeout(late); yes('away') }).on('data', () => {}); s.write(`GET ${path} HTTP/1.1\r\nhost: x\r\nconnection: close\r\n\r\n`) })
  const all = [knocks('/breaks')]; for (let n = 0; n < 60; n++) { all.push(knocks('/health'), knocks('/health')); await sleep(1) }
  assert.deepEqual([...new Set(await Promise.all(all))], ['away'])
})
test('when the service stops, what was played is written down', async t => {
  const g = await gate(t, { one: {} }); await g.plays('one')
  g.p.kill('SIGTERM'); assert.equal(await g.ended, 0); assert.equal(readFileSync(join(g.dir, 'state'), 'utf8'), 'one')
})
test('who was here stands where it stood under the next referee, and cannot be put where nobody can stand', () => {
  const heard = [], old = new Judge(valley, () => {}), next = new Judge(valley, (id, m) => { if (m.t === 'you') heard.push(m) })
  const a = old.join('A'), b = old.join('B'); Object.assign(a.w, { x: a.w.x + 3, yaw: 1.5, grounded: true }); a.place.x = a.w.x
  old.leave(b.id, true)
  const stays = JSON.parse(JSON.stringify(old.packs())); assert.equal(old.players.size, 0); assert.deepEqual(stays.map(s => s.key).sort(), [a.key, b.key].sort())
  next.expects([...stays, { key: 'deep', at: [0, -500, 0, 0] }, { key: 'odd', at: ['x'] }, { key: 7 }, stays[0]])
  assert.deepEqual([...next.naps.keys()].sort(), [a.key, b.key, 'deep', 'odd'].sort()); assert.ok(next.knows(a.key))
  const back = next.join('A', a.key); assert.ok(Math.hypot(back.w.x - a.w.x, back.w.z - a.w.z) < 0.01); assert.equal(back.w.yaw, 1.5); assert.equal(heard[0].key, a.key)
  const { start } = valley, odd = next.join('X', 'odd'), deep = next.join('X', 'deep'); assert.ok(Math.hypot(odd.w.x - start.x, odd.w.z - start.z) < 1.1); assert.ok(deep.w.foot > -60, 'not under the world')
})

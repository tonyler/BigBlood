import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { understudy } from './understudy.js'

// server/update.sh, played through with a small server in place of the referee, the real gate, and a service that is only a file:
// what goes live, and above all what does not.
const V3 = fileURLToPath(new URL('..', import.meta.url)), LIBS = ['ws', 'three']
const LOCK = JSON.parse(readFileSync(join(V3, 'package-lock.json'), 'utf8')).packages
const free = () => new Promise(yes => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => yes(port)) }) })
const put = (file, text) => { mkdirSync(join(file, '..'), { recursive: true }); writeFileSync(file, text) }
// The real libraries, as far as the book of land needs them; `versions` puts another number on one.
const libs = (at, versions = {}) => { for (const l of LIBS) {
  const from = join(V3, 'node_modules', l), to = join(at, 'node_modules', l), about = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8'))
  put(join(to, 'package.json'), JSON.stringify({ ...about, version: versions[l] ?? about.version }))
  if (l === 'three') for (const f of ['three.core.js', 'three.module.js']) put(join(to, 'build', f), readFileSync(join(from, 'build', f)))
  else if (l !== 'ws') cpSync(from, to, { recursive: true, force: false })
} }

// `old`, `next`: what the server that runs and the new one do otherwise. `cold`: there is no gate yet, as before 2 January 2027.
async function stage(t, { next = {}, old = {}, versions, refuses = false, env = {}, cold = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'update-')), here = join(dir, 'game/v3'), to = join(dir, 'live'), at = await free()
  const stop = () => { try { process.kill(+readFileSync(join(dir, 'pid'), 'utf8'), 'SIGKILL') } catch { /* gone already */ } }
  t.after(async () => { stop(); await new Promise(r => setTimeout(r, 200)); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }) })
  // The new one.
  mkdirSync(join(here, 'server'), { recursive: true }); for (const f of ['update.sh', 'gate.js']) cpSync(join(V3, 'server', f), join(here, 'server', f)); cpSync(join(V3, 'src'), join(here, 'src'), { recursive: true })
  put(join(here, 'server/serve.js'), understudy(next)); put(join(here, 'scripts/stamp.mjs'), 'export const stamped = async () => true'); put(join(here, 'package.json'), '{"type":"module"}'); cpSync(join(V3, 'package-lock.json'), join(here, 'package-lock.json')); libs(here, versions)
  const git = (...a) => execFileSync('git', ['-C', here, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { encoding: 'utf8' }).trim()
  git('init', '-q'); git('add', 'server'); git('commit', '-qm', 'new')
  // The one that runs.
  const was = cold ? to : join(to, 'v/before1')
  put(join(was, 'server/serve.js'), understudy(old)); put(join(was, 'src/old.js'), ''); put(join(was, 'VERSION'), 'before1\n'); put(join(was, 'package.json'), '{"type":"module"}'); libs(was, { ws: '1.0.0' })
  if (!cold) { put(join(to, 'NOW'), 'before1\n'); put(join(to, 'package.json'), '{"type":"module"}'); mkdirSync(join(to, 'server')); cpSync(join(V3, 'server/gate.js'), join(to, 'server/serve.js')); put(join(to, 'v/older/VERSION'), 'older\n') }
  // `sudo systemctl restart`, or a service that will not. How often it was asked is counted.
  const starts = `PORT=${at} CORES= STATE=${dir}/state nohup ${process.execPath} ${to}/server/serve.js >> ${dir}/log 2>&1 & echo $! > ${dir}/pid`
  put(join(dir, 'bin/start'), `#!/bin/bash\n${starts}\n`); put(join(dir, 'bin/sudo'), `#!/bin/bash\necho x >> ${dir}/starts\n` + (refuses ? 'exit 1\n' : `kill "$(cat ${dir}/pid)"; sleep 0.3; ${starts}\nsleep 0.6\n`)); for (const f of ['start', 'sudo']) chmodSync(join(dir, 'bin', f), 0o755)
  execFileSync(join(dir, 'bin/start'), { stdio: 'ignore' })
  const ask = () => fetch(`http://127.0.0.1:${at}/health`, { headers: { connection: 'close' } }).then(r => r.json(), () => null)
  for (let k = 0; k < 100 && !await ask(); k++) await new Promise(r => setTimeout(r, 100))
  let asks = true, missed = 0; const asking = (async () => { while (asks) { if (!await ask()) missed++; await new Promise(r => setTimeout(r, 10)) } })()
  const said = await new Promise(yes => { let out = ''; const p = spawn('bash', [join(here, 'server/update.sh')], { env: { ...process.env, PATH: join(dir, 'bin') + ':' + process.env.PATH, HOME: dir, TO: to, AT: at, WAIT: 5, ...env } }); p.stdout.on('data', d => { out += d }); p.stderr.on('data', d => { out += d }); p.on('close', code => yes({ code, out })) })
  asks = false; await asking
  let count = 0; try { count = file(dir, 'starts').length / 2 } catch { /* never */ }
  return { ...said, missed, starts: count, now: await ask(), version: git('rev-parse', '--short', 'HEAD'), to, books: join(dir, '.sunvale-land'), log: () => file(dir, 'log') }
}
const file = (...a) => readFileSync(join(...a), 'utf8')
const stays = s => { assert.equal(s.code, 1, s.out); assert.equal(s.now.version, 'before1', s.out); assert.equal(s.missed, 0); assert.equal(s.starts, 0); assert.equal(file(s.to, 'NOW').trim(), 'before1'); assert.deepEqual(readdirSync(join(s.to, 'v')).sort(), ['before1', 'older']); assert.ok(!existsSync(join(s.to, 'NEXT'))) }

test('a good one goes on without a break, with the tested libraries and the book of land', async t => {
  const s = await stage(t), at = join(s.to, 'v', s.version)
  assert.equal(s.code, 0, s.out); assert.equal(s.now.version, s.version); assert.match(s.out, new RegExp('runs, version ' + s.version))
  assert.equal(s.starts, 0, 'the service itself goes on'); assert.equal(s.missed, 0, 'every question is answered'); assert.equal(s.now.was, 'before1')
  assert.equal(JSON.parse(file(at, 'node_modules/ws/package.json')).version, LOCK['node_modules/ws'].version, 'not the one that lay there')
  assert.equal(JSON.parse(file(at, 'land.json')).n, 7); assert.equal(readdirSync(s.books).length, 2); assert.deepEqual(readdirSync(join(s.to, 'v')).sort(), ['before1', s.version].sort(), 'only the one before is kept')
})
test('the gate itself is put there by a full start', async t => {
  const [good, refused, down] = await Promise.all([stage(t, { cold: true }), stage(t, { cold: true, refuses: true }), stage(t, { cold: true, next: { extra: "if (live && q.url === '/health') { a.end(JSON.stringify({ ok: false, version })); return }" } })])
  assert.equal(good.code, 0, good.out); assert.equal(good.now.version, good.version); assert.equal(good.starts, 1); assert.ok('next' in good.now); assert.ok(!existsSync(join(good.to, 'src')))
  assert.equal(refused.code, 1, refused.out); assert.equal(refused.now.version, 'before1')
  assert.equal(down.code, 1, down.out); assert.match(down.out, /before is back: before1/); assert.equal(down.now.version, 'before1'); assert.equal(file(down.to, 'VERSION').trim(), 'before1'); assert.ok(!existsSync(join(down.to, 'NOW')))
})
test('one that does not go on, or whose valleys stay down, gives way to the version before', async t => {
  const all = await Promise.all([stage(t, { next: { goes: 'process.exit(1)' } }), stage(t, { next: { extra: "if (live && q.url === '/health') { a.end(JSON.stringify({ ok: false, version })); return }" } })])
  for (const s of all) { assert.equal(s.code, 1, s.out); assert.match(s.out, /before is back: before1/); assert.equal(s.now.version, 'before1'); assert.equal(file(s.to, 'NOW').trim(), 'before1'); assert.equal(s.starts, 0) }
})
test('nothing is touched when the new one does not start or get ready, a library is another one, the book is not handed over, or its time does not come', async t => {
  const all = await Promise.all([stage(t, { next: { extra: 'if (!live) { a.writeHead(500).end(); return }' } }), stage(t, { next: { begins: 'if (gate) process.exit(1)' } }), stage(t, { versions: { three: '0.1.0' } }), stage(t, { old: { extra: "if (q.url === '/land') { a.writeHead(404).end(); return }" } }), stage(t, { env: { UNTIL: 'exit 1' } })])
  for (const [k, words] of ['does not start', 'does not get ready', 'tested was', 'book of land', 'time for it did not come'].entries()) { assert.match(all[k].out, new RegExp(words)); stays(all[k]) }
})

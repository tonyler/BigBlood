import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

// server/update.sh, played through with a small server in place of the referee and a service that is only a file:
// what goes live, and above all what does not.
const V3 = fileURLToPath(new URL('..', import.meta.url)), LIBS = ['ws', 'three', '@noble/secp256k1']
const LOCK = JSON.parse(readFileSync(join(V3, 'package-lock.json'), 'utf8')).packages
const SERVER = extra => `import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const version = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim(), live = process.env.CORES !== '1'
createServer((q, a) => { ${extra}
  if (q.url === '/land') { a.end('{"n":7,"owners":{},"plots":{},"deeds":[],"links":{},"orders":{},"works":{}}'); return }
  a.end(JSON.stringify({ ok: true, version })) }).listen(+process.env.PORT, '127.0.0.1')`
const free = () => new Promise(yes => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => yes(port)) }) })
const put = (file, text) => { mkdirSync(join(file, '..'), { recursive: true }); writeFileSync(file, text) }
// The real libraries, as far as the book of land needs them; `versions` puts another number on one.
const libs = (at, versions = {}) => { for (const l of LIBS) {
  const from = join(V3, 'node_modules', l), to = join(at, 'node_modules', l), about = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8'))
  put(join(to, 'package.json'), JSON.stringify({ ...about, version: versions[l] ?? about.version }))
  if (l === 'three') for (const f of ['three.core.js', 'three.module.js']) put(join(to, 'build', f), readFileSync(join(from, 'build', f)))
  else if (l !== 'ws') cpSync(from, to, { recursive: true, force: false })
} }

async function stage(t, { extra = '', old = '', versions, refuses = false, env = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'update-')), here = join(dir, 'game/v3'), to = join(dir, 'live'), at = await free()
  let runs = null
  t.after(() => { try { process.kill(+readFileSync(join(dir, 'pid'), 'utf8')) } catch { /* gone already */ } runs?.kill(); rmSync(dir, { recursive: true, force: true }) })
  // The new one.
  mkdirSync(join(here, 'server'), { recursive: true }); cpSync(join(V3, 'server/update.sh'), join(here, 'server/update.sh')); cpSync(join(V3, 'src'), join(here, 'src'), { recursive: true })
  put(join(here, 'server/serve.js'), SERVER(extra)); put(join(here, 'package.json'), '{"type":"module"}'); put(join(here, 'scripts/stamp.mjs'), 'export const stamped = async () => true'); cpSync(join(V3, 'package-lock.json'), join(here, 'package-lock.json')); libs(here, versions)
  const git = (...a) => execFileSync('git', ['-C', here, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { encoding: 'utf8' }).trim()
  git('init', '-q'); git('add', 'server'); git('commit', '-qm', 'new')
  // The one that runs.
  put(join(to, 'server/serve.js'), SERVER(old)); put(join(to, 'src/old.js'), ''); put(join(to, 'VERSION'), 'before1\n'); put(join(to, 'package.json'), '{"type":"module"}'); libs(to, { ws: '1.0.0' })
  runs = spawn(process.execPath, [join(to, 'server/serve.js')], { env: { ...process.env, PORT: at, CORES: '' }, stdio: 'ignore' }); writeFileSync(join(dir, 'pid'), String(runs.pid))
  // `sudo systemctl restart`, or a service that will not.
  put(join(dir, 'bin/sudo'), refuses ? '#!/bin/bash\nexit 1\n' : `#!/bin/bash\nkill "$(cat ${dir}/pid)"; sleep 0.3; PORT=${at} CORES= nohup ${process.execPath} ${to}/server/serve.js >/dev/null 2>&1 & echo $! > ${dir}/pid\nsleep 0.6\n`); chmodSync(join(dir, 'bin/sudo'), 0o755)
  for (let k = 0; k < 50 && !await fetch(`http://127.0.0.1:${at}/health`).catch(() => null); k++) await new Promise(r => setTimeout(r, 100))
  const said = await new Promise(yes => { let out = ''; const p = spawn('bash', [join(here, 'server/update.sh')], { env: { ...process.env, PATH: join(dir, 'bin') + ':' + process.env.PATH, HOME: dir, TO: to, AT: at, WAIT: 3, ...env } }); p.stdout.on('data', d => { out += d }); p.stderr.on('data', d => { out += d }); p.on('close', code => yes({ code, out })) })
  const now = await fetch(`http://127.0.0.1:${at}/health`).then(r => r.json(), () => null)
  return { ...said, now, version: git('rev-parse', '--short', 'HEAD'), to, books: join(dir, '.sunvale-land') }
}
const file = (...a) => readFileSync(join(...a), 'utf8')

test('a good one goes live, with the tested libraries and the book of land', async t => {
  const s = await stage(t)
  assert.equal(s.code, 0, s.out); assert.equal(s.now.version, s.version); assert.match(s.out, new RegExp('runs, version ' + s.version))
  assert.equal(JSON.parse(file(s.to, 'node_modules/ws/package.json')).version, LOCK['node_modules/ws'].version, 'not the one that lay there')
  assert.equal(JSON.parse(file(s.to, 'land.json')).n, 7); assert.equal(readdirSync(s.books).length, 1)
})
test('a start that is refused, or valleys that stay down, bring the version before back', async t => {
  const [refused, down] = await Promise.all([stage(t, { refuses: true }), stage(t, { extra: "if (live && q.url === '/health') { a.end(JSON.stringify({ ok: false, version })); return }" })])
  assert.equal(refused.code, 1, refused.out); assert.equal(refused.now.version, 'before1')
  assert.equal(down.code, 1, down.out); assert.match(down.out, /before is back: before1/); assert.equal(down.now.version, 'before1'); assert.equal(file(down.to, 'VERSION').trim(), 'before1')
})
test('nothing is touched when the new one does not start, a library is another one, or the book is not handed over', async t => {
  const all = await Promise.all([stage(t, { extra: "if (!live) { a.writeHead(500).end(); return }" }), stage(t, { versions: { three: '0.1.0' } }), stage(t, { old: "if (q.url === '/land') { a.writeHead(404).end(); return }" })])
  for (const [k, words] of ['does not start', 'tested was', 'book of land'].entries()) { assert.equal(all[k].code, 1, all[k].out); assert.match(all[k].out, new RegExp(words)); assert.equal(all[k].now.version, 'before1'); assert.equal(file(all[k].to, 'VERSION').trim(), 'before1') }
})

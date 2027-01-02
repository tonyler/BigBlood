import { fork } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The gate: what the service runs, so that a new version of the referee disturbs nobody. update.sh puts this one file where the
// service looks for the referee (server/serve.js there), and every version into a folder of its own, v/<version>. NOW names the
// one that plays, NEXT one that may be got ready meanwhile.
// To build the valley takes most of a start. So the next one does that while the old one still plays. Then the old one writes
// down all it knows and ends, the new one reads it and goes on. Whoever knocks in that moment waits here instead of being sent away.
// It knows nothing of the game, and it needs nothing but Node: it is only changed by a full start.
const ROOT = fileURLToPath(new URL('..', import.meta.url)), { HOST = '127.0.0.1', PORT = 8090 } = process.env
// In thousandths of a second. `fresh`: who breaks so soon after it took over is no good, and the one before comes back.
const LOOKS = 300, BUILDS = 300000, GOES = 20000, ENDS = 5000, HOLDS = 15000, FRESH = 60000, AGAIN = [1000, 2000, 5000, 15000, 30000], MOST = 1000
const log = (...a) => console.log(new Date().toISOString(), 'gate', ...a)
const reads = name => { try { return /^[\w.-]{1,40}$/.exec(readFileSync(join(ROOT, name), 'utf8').trim())?.[0] ?? null } catch { return null } }
const within = (ms, does) => new Promise(yes => { const late = setTimeout(yes, ms, null); does(v => { clearTimeout(late); yes(v) }) })

// One version of the referee, in a process of its own.
class Turn {
  constructor(version, gently, gone) {
    Object.assign(this, { version, ready: false, up: 0, ended: false, hears: () => {}, lines: new Set() })
    const at = join(ROOT, 'v', version), p = this.process = fork(join(at, 'server/serve.js'), [], { cwd: at, env: { ...process.env, GATE: gently ? 'gently' : 'now' } })
    const ends = why => { if (this.ended) return; this.ended = true; clearTimeout(this.late); for (const line of this.lines) line.destroy(); p._pendingMessage?.handle.close(); this.hears({ gone: true }); gone(this, why) }
    p.on('message', m => { if (m.ready) { this.ready = true; clearTimeout(this.late) } this.hears(m) })
    p.on('error', e => { ends(e.message); p.kill('SIGKILL') }); p.once('exit', (code, signal) => ends(code ?? signal))
    this.late = setTimeout(() => { log(version, 'takes too long'); p.kill('SIGKILL') }, BUILDS)
  }
  // Lines go over one by one. Those on their way when this one breaks would hang for ever: the one that Node has in hand, and
  // those that wait behind it, which are remembered.
  says(m, line) {
    if (!this.process.connected) { line?.destroy(); return }
    if (line) this.lines.add(line)
    this.process.send(m, line, e => { this.lines.delete(line); if (e) line?.destroy() })
  }
  // It reads what the one before has written, and plays.
  goes(stays) { return within(GOES, yes => { this.hears = m => { if (m.up) yes(true); else if (m.gone) yes(false) }; if (this.ended) yes(false); else this.says({ go: { stays } }) }) }
  // Who was in which valley, and where.
  async ends() {
    if (this.ended) return []
    const stays = await within(ENDS, yes => { this.hears = m => { if (m.ended) yes(m.ended); else if (m.gone) yes([]) }; this.says({ end: true }) })
    // Two at the same books would be worse than one that forgets its last seconds.
    if (!this.ended) await within(stays ? 1000 : 0, yes => this.process.once('exit', yes))
    if (!this.ended) { const gone = new Promise(yes => this.process.once('exit', yes)); this.process.kill('SIGKILL'); await gone }
    return stays ?? []
  }
}

// `plays`: to whom lines go now. `spare`: built, or being built. `bad`: did not start; `before`: the last other one that did.
let plays = null, spare = null, swaps = false, over = false, bad = null, before = null, breaks = 0, not = 0, told = ''
const held = new Set()
function gone(turn, why) {
  if (over) return
  if (spare === turn) { if (!swaps) { spare = null; log(turn.version, 'ended before it played:', why); fails(turn.version) } return }
  if (plays !== turn) return
  plays = null; log(turn.version, 'broke:', why)
  if (Date.now() - turn.up < FRESH) fails(turn.version); else breaks = 0
  not = Math.max(not, Date.now() + AGAIN[0])
}
function fails(version) { if (plays || before && before !== version) bad = version; if (!plays) not = Date.now() + AGAIN[Math.min(breaks++, AGAIN.length - 1)] }
async function swap() {
  swaps = true
  const old = plays, turn = spare, from = Date.now(); plays = null
  const stays = old ? await old.ends() : []
  if (await turn.goes(stays)) {
    turn.hears = () => {}; turn.up = Date.now(); plays = turn; if (old) before = old.version
    for (const k of held) { clearTimeout(k.late); gives(k.line) } held.clear()
    log(turn.version, 'plays', old ? `instead of ${old.version}, after ${Date.now() - from} ms` : '')
    told = ''
  } else {
    if (old) before = old.version
    log(turn.version, 'did not go on'); turn.process.kill('SIGKILL'); fails(turn.version)
    for (const k of held) { clearTimeout(k.late); k.line.destroy() } held.clear()
  }
  spare = null; swaps = false
  if (turn.ended && plays === turn) { plays = null; fails(turn.version) }
}
function looks() {
  if (swaps || over) return
  const now = reads('NOW'), next = reads('NEXT')
  if (bad && bad !== now && bad !== next) bad = null
  const play = now === bad && before ? before : now ?? plays?.version, want = plays?.version !== play ? play : next !== play && next !== bad ? next : null
  if (spare && spare.version !== want) { const { process: p } = spare; spare = null; p.kill('SIGKILL') }
  if (want && !spare && (plays || Date.now() >= not)) { log(want, 'gets ready'); spare = new Turn(want, !!plays, gone) }
  if (plays) { const says = JSON.stringify({ next: { now: plays.version, version: spare?.version ?? null, ready: !!spare?.ready, bad } }); if (says !== told) { told = says; plays.says(JSON.parse(says)) } }
  if (spare?.ready && spare.version === play) swap().catch(e => { log('trouble', e.stack); process.exit(1) })
}
function gives(line) { plays.says({ line: true }, line) }
const server = createServer({ pauseOnConnect: true }, line => {
  line.on('error', () => line.destroy())
  if (plays) { gives(line); return }
  if (!swaps || held.size >= MOST) { line.destroy(); return }
  const k = { line, late: setTimeout(() => { held.delete(k); line.destroy() }, HOLDS) }; held.add(k)
})
server.on('error', e => { log('trouble', e.message); process.exit(1) })
server.listen(+PORT, HOST, () => log(`listens on port ${PORT}`))
const stops = async () => { if (over) return; over = true; server.close(); spare?.process.kill('SIGKILL'); await plays?.ends(); process.exit(0) }
process.on('SIGTERM', stops); process.on('SIGINT', stops)
setInterval(looks, LOOKS); looks()

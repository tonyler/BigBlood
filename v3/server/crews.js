import { fork } from 'node:child_process'
import { setTimeout as rests } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { LIMITS, rooms } from './rooms.js'
import { world } from './world.js'

// More players than one core can carry: several processes, each with valleys of its own. The first valley
// is in the first process, the second in the second, and so on, so the work is spread as the valleys fill.
// The door (serve.js) hands over the line itself; from then on the two have nothing to do with each other.
// `file`: what to start instead, for tests. What is known here about a process is what it said last, always all of it: who is where, and how busy it is.
const TELLS = 250, AGAIN = 1000

// ---- In the process with the valleys ----
export let here = null
if (process.env.CREW) {
  const { numbers, most, limits } = JSON.parse(process.env.CREW)
  Object.assign(LIMITS, limits)
  // The door may be gone already; then this one ends too.
  const says = m => { if (process.connected) process.send(m, () => {}) }
  // What was asked at the land office, until the answer comes: that sits at the door.
  const asked = new Map(); let asks = 0, last = 0
  // First what takes long and concerns nobody; then it waits until it may read what is written down.
  const valley = world(), ends = () => process.exit(0), waits = new Promise(yes => process.once('message', yes))
  process.once('disconnect', ends); process.once('SIGTERM', ends); process.once('SIGINT', ends)
  // What building leaves behind is swept away now, while nobody waits: a third of the memory, and when a version gets ready
  // beside the one that plays, both have to fit. It takes two goes, and big pieces kept apart (MALLOC_… below).
  setFlagsFromString('--expose-gc'); const sweeps = runInNewContext('gc'); sweeps(); await rests(300); sweeps()
  says({ built: true })
  const { go: { stays } } = await waits
  for (const end of ['disconnect', 'SIGTERM', 'SIGINT']) process.off(end, ends)
  const r = here = rooms({ valley, stays, numbers, most, folder: process.env.STATE_DIRECTORY || null, log: (...log) => says({ log }), changed: () => tells(), office: (m, name, home, answers) => { asked.set(++asks, answers); says({ land: { n: asks, m, name, home } }) } })
  const tells = () => {
    const keys = {}; for (const n of [...numbers, ...r.owns.keys()]) { const j = r.owns.get(n) ?? r.judges[numbers.indexOf(n)]; for (const p of j.players.values()) keys[p.key] = n; for (const k of j.naps.keys()) keys[k] = n }
    says({ is: { last, rooms: numbers.map(n => r.room(n)), sizes: numbers.map(n => r.size(n)), keys, owns: [...r.owns.keys()], busy: r.busy(), crowded: r.crowded() } })
  }
  process.on('message', ({ n, q, head, token, land, stands, end }, socket) => {
    if (end) { over(); return }
    if (stands) { r.stands(stands); return }
    if (land) { asked.get(land.n)?.(land.answer); asked.delete(land.n); return }
    if (!token) return
    last = token
    if (!socket) { says({ gone: token }); return }
    r.enters(n, q, socket, Buffer.from(head, 'base64'), () => says({ gone: token }))
  })
  // What the office has to hear of everybody goes out before the last word.
  let ended = false
  const over = () => { if (ended) return; ended = true; const stays = r.ends(); if (!process.connected) process.exit(0); process.send({ ended: stays }, () => process.exit(0)) }
  process.once('disconnect', over); process.once('SIGTERM', over); process.once('SIGINT', over)
  setInterval(tells, TELLS); tells()
}

// ---- At the door ----
class Crew {
  constructor(numbers, how) { Object.assign(this, { numbers, how, gones: new Map(), given: new Map(), token: 0, up: false, may: false, stone: false }); this.built = new Promise(yes => { this.raised = yes }); this.quiet() }
  quiet() { this.is = { rooms: this.numbers.map(() => 0), sizes: this.numbers.map(() => 0), keys: {}, owns: [], busy: 0, crowded: true } }
  starts() {
    const { numbers, how, how: { most, log, file = fileURLToPath(import.meta.url), args = [] } } = this
    return new Promise(yes => {
      const p = this.process = fork(file, args, { env: { ...process.env, MALLOC_MMAP_THRESHOLD_: '65536', CREW: JSON.stringify({ numbers, most, limits: LIMITS }) } })
      let ended = false
      // What it said last may still arrive after its end; by then it no longer counts.
      p.on('message', m => {
        if (ended) return
        if (m.built) { this.stone = true; this.raised(); if (this.may) this.goes() }
        if (m.ended) this.last?.(m.ended)
        if (m.log) log(...m.log)
        if (m.gone) { this.gones.get(m.gone)?.(); this.gones.delete(m.gone) }
        if (m.land && how.office) Promise.resolve(how.office.hears(m.land.m, m.land.name, m.land.home)).then(answer => { if (p.connected) p.send({ land: { n: m.land.n, answer } }, () => {}) }, e => log('trouble', 'land: ' + e.message))
        if (m.is) { if (!this.up) { this.sent = {}; this.up = true; this.stands() } this.hears(m.is); yes(this) }
      })
      p.on('error', e => log('trouble', e.message))
      // Its players lost their lines and dial again; until it is back they find room in the other valleys.
      p.once('exit', code => {
        ended = true; this.up = this.stone = false; this.last?.([]); this.quiet(); for (const gone of this.gones.values()) gone(); this.gones.clear(); this.given.clear()
        if (!this.over) { log('trouble', `the process with the valleys ${numbers} ended (${code}) and is started again`); setTimeout(() => this.starts(), AGAIN) }
      })
    })
  }
  // Whoever was handed over after it said this is not counted in it yet. `last`: the last one it had taken in.
  hears(is) {
    this.is = is
    for (const [token, k] of this.given) if (token <= is.last) this.given.delete(token); else this.counts(k)
  }
  // Until it says so itself, one place less.
  counts(k) { this.is.rooms[k]--; this.is.sizes[k]++ }
  // Tells it what stands on the land; it only gets what is new to it.
  stands() { const { office } = this.how; if (!office || !this.up) return; const stands = office.news(this.sent); if (this.process.connected) this.process.send({ stands }, () => {}) }
  get owns() { return new Set(this.is.owns) }
  room(n) { return this.is.rooms[this.numbers.indexOf(n)] ?? 0 }
  size(n) { return this.is.sizes[this.numbers.indexOf(n)] ?? 0 }
  knows(key) { return Object.hasOwn(this.is.keys, key) ? this.is.keys[key] : null }
  busy() { return this.is.busy }
  crowded() { return this.is.crowded }
  enters(n, { url, method, headers }, socket, head, gone) {
    const token = ++this.token, k = this.numbers.indexOf(n)
    this.gones.set(token, gone)
    if (k >= 0) { this.given.set(token, k); this.counts(k) }
    this.process.send({ n, q: { url, method, headers }, head: head.toString('base64'), token }, socket, e => { if (e) { this.gones.get(token)?.(); this.gones.delete(token); this.given.delete(token); socket.destroy() } })
  }
  // It may read what is written down, and let players in. `stays`: who was here under the referee before, and where; that counts once.
  goes() { this.may = true; if (!this.stone) return; this.stone = false; const { stays = [] } = this; this.stays = []; this.process.send({ go: { stays } }, () => {}) }
  // It ends, and says who was where.
  ends() { this.over = true; return new Promise(yes => { const late = setTimeout(() => this.last([]), 3000); this.last = stays => { clearTimeout(late); yes(stays) }; if (this.process.connected) this.process.send({ end: true }, () => {}); else this.last([]) }) }
  close() { this.over = true; this.process.kill() }
}
// `ready`: asked when all valleys are built, and waited for before anything is read or anybody let in: { office, stays }.
// `gently`: one is built after the other, for somebody plays meanwhile.
export async function crews(cores, how) {
  const all = Array.from({ length: cores }, (_, i) => new Crew(Array.from({ length: LIMITS.valleys }, (_, k) => i + k * cores), how)), up = []
  for (const c of all) { if (!how.ready) c.may = true; up.push(c.starts()); if (how.gently) await c.built }
  if (how.ready) {
    await Promise.all(all.map(c => c.built))
    const { stays = [], ...more } = await how.ready(); Object.assign(how, more)
    for (const c of all) { c.stays = stays.filter(({ n }) => typeof n === 'string' ? c === whose(all, n) : c.numbers.includes(n)); c.goes() }
  }
  return Promise.all(up)
}
// In which process a valley with a word is.
export const whose = (all, n) => all[[...n.slice(4)].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 9973, 7) % all.length]

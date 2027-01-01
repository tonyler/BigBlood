// A crash test: node check/crowd.mjs [--steps 24,50,100] [--per 20] [--seconds 25] [--mix all]. It starts a referee
// of its own on this computer, never the live one, and sends it more and more players until it cannot keep up.
// Most of them are lean: they press keys, drive, race, fight, cheat and lose their line like players, over real
// lines, but do not work out themselves where they are; the referee does all of its work for each of them.
// Two whole pages play among them and tell what an honest player notices.
// `--cores 2`: the valleys spread over so many processes, as on a server with more than one core for them.
// `--per`: players in one valley. `--mix walk`: only walkers, or any other part of `MIX`.
import { fork } from 'node:child_process'
import { setPriority } from 'node:os'
import { monitorEventLoopDelay, performance } from 'node:perf_hooks'
import { setTimeout as wait } from 'node:timers/promises'

const { PI, ceil, floor, max, min, random, round } = Math, [, self, part] = process.argv
// How many of a hundred do what.
export const MIX = { walk: 35, drive: 14, race: 7, sled: 3, mail: 3, paint: 10, dodge: 6, fetch: 6, parkour: 8, quits: 6, cheat: 2 }
const PORT = 18099, GAMES = ['race', 'sled', 'mail', 'paint', 'dodge', 'fetch', 'parkour'], pick = l => l[floor(random() * l.length)]
const high = (l, q) => l.length ? l.sort((a, b) => a - b)[min(l.length - 1, floor(l.length * q))] : 0

if (part === 'referee') await referee(); else if (part === 'crew') await crew(); else if (part === 'players') await players(); else if (part === 'pages') await pages(); else await tests()

// ---- The referee, and how it feels ----
async function referee() {
  const { LIMITS, door, serve } = await import('../server/serve.js'), per = +process.argv[3], cores = +process.argv[4], valleys = +process.argv[5], log = {}
  Object.assign(LIMITS, { all: 1e9, rounds: 1e9, busy: 9, valleys, home: 1e9, knocks: 1e9 })
  const says = (what, ...more) => { log[what] = (log[what] ?? 0) + 1; if (what === 'trouble') { log.said ??= more.join(' ').slice(0, 600) } }
  if (cores === 1) { const s = await serve({ port: PORT, most: per, log: says }); await gauge(s.judges, m => process.send(m), log); process.send({ ready: true }); return }
  const all = await (await import('../server/crews.js')).crews(cores, { most: per, log: says, file: self, args: ['crew'] }), answers = []
  await door({ port: PORT, most: per, crews: all })
  for (const c of all) c.process.on('message', m => { if (m.to || m.rows) (m.rows ? answers.push(m.rows) : process.send(m)) })
  process.on('exit', () => all.forEach(c => c.close()))
  process.on('message', async m => {
    if (m.t === 'over') process.exit(0)
    answers.length = 0; for (const c of all) c.process.send(m)
    if (m.t !== 'tell') return
    while (answers.length < cores) await wait(10)
    // Of all together; of what one feels, the worst.
    const sum = (a, b) => { for (const k in b) if (typeof b[k] === 'number') a[k] = ['late', 'worst', 'step'].includes(k) ? max(a[k] ?? 0, b[k]) : (a[k] ?? 0) + b[k]; else if (typeof b[k] === 'object') a[k] = sum(a[k] ?? {}, b[k]); else a[k] ||= b[k]; return a }
    const one = answers.reduce(sum, {}); process.send({ ...one, pace: round(one.pace / cores), each: answers.map(a => a.cpu), log })
  })
  process.send({ ready: true })
}
async function crew() { await import('../server/crews.js').then(({ here }) => gauge(here.judges, m => process.send(m.to ? m : { rows: m }), {})) }
async function gauge(judges, send, log) {
  const { MAPS } = await import('../src/world/race.js'), { SLOPES } = await import('../src/world/slopes.js'), { RUNS } = await import('../src/world/mailruns.js'), { DODGE } = await import('../src/world/courts.js'), { PITCHES } = await import('../src/world/pitches.js'), { PAINT } = await import('../src/world/fields.js'), { Parkour } = await import('../src/game/parkour.js'), { Part } = await import('../server/fights.js')
  // Nor what is in its paws.
  const { astray } = Part.prototype; Part.prototype.astray = function () { return !this.p.name.startsWith('Lean') && astray.call(this) }
  let said = 0, bytes = 0, steps = []
  const late = monitorEventLoopDelay({ resolution: 5 }), kinds = { race: MAPS, sled: SLOPES, mail: RUNS, paint: PAINT, dodge: DODGE, fetch: PITCHES }
  for (const j of judges) {
    const { tell, fix, step } = j
    j.tell = (id, m) => { said++; bytes += m instanceof Uint8Array ? m.length : 0; tell(id, m) }
    // Only where it is it does not know. All the rest it is told like everybody.
    j.fix = function (p, why, ...more) { if (why === 'place' && p.name.startsWith('Lean')) return; fix.call(this, p, why, ...more) }
    j.step = function () { const at = performance.now(); step.call(this); steps.push(performance.now() - at) }
  }
  const find = id => { for (const j of judges) { const p = j.players.get(id); if (p) return [j, p] } return [] }
  const puts = (j, p, x, foot, z) => { Object.assign(p.w, { x, foot, z, rise: 0, grounded: true }); Object.assign(p.place, { x, foot, z }); j.fix(p, '', 0, true) }
  let cpu = process.cpuUsage(), at = performance.now(), ticks = new Map()
  process.on('message', m => {
    if (m.t === 'over') process.exit(0)
    if (m.t === 'to') {
      const [j, p] = find(m.id)
      if (!p) return
      if (m.what === 'drive') { const free = j.road.list.filter(f => f.r.who[0] === null && f.r.family !== 'plane'), f = pick(free); if (!f) return; puts(j, p, f.r.x + 1.6, f.r.y + 0.2, f.r.z); send({ to: m.id, does: 'drive', i: j.road.list.indexOf(f) }) }
      else { const u = j.world.town.uses.find(u => u.does === m.what); kinds[m.what] ??= Parkour && new Parkour(p.w.walls, p.spots, j.world.stages ??= new Map()).maps; puts(j, p, ...u.at); send({ to: m.id, does: m.what, key: kinds[m.what][m.n % kinds[m.what].length].key }) }
    }
    if (m.t === 'mark') { cpu = process.cpuUsage(); at = performance.now(); said = bytes = 0; steps = []; late.enable(); late.reset(); ticks = new Map(judges.flatMap(j => [...j.players.values()].map(p => [p, p.next]))) }
    if (m.t === 'tell') {
      const u = process.cpuUsage(cpu), long = (performance.now() - at) / 1000, all = judges.flatMap(j => [...j.players.values()]), known = all.filter(p => ticks.has(p)), done = known.reduce((n, p) => n + max(0, p.next - ticks.get(p)), 0), notes = {}
      for (const j of judges) for (const [, , what] of j.notes.splice(0)) notes[what] = (notes[what] ?? 0) + 1
      // One thing can only be with one dog, and one seat too.
      let twice = 0
      for (const j of judges) { const seats = new Set(); for (const p of j.players.values()) if (p.ride) { const k = p.ride.i + ':' + p.ride.seat; if (seats.has(k)) twice++; seats.add(k) } }
      const doing = {}; for (const p of all) { const k = p.game ? p.game.kind + ' ' + p.game.phase : p.ride ? 'rides' : 'on foot'; doing[k] = (doing[k] ?? 0) + 1 }
      send({ players: all.length, valleys: judges.filter(j => j.players.size).length, cpu: round((u.user + u.system) / 1e4 / long), system: round(u.system / 1e4 / long), late: round(late.percentile(99) / 1e6), worst: round(late.max / 1e6), step: +high(steps, 0.99).toFixed(1), said: round(said / long), kb: round(bytes / 1024 / long), mb: round(process.memoryUsage().rss / 1048576), pace: round(done / long / 60 / max(1, known.length) * 100), fights: judges.reduce((n, j) => n + j.games.fights.size, 0), odd: judges.some(j => [...j.players.values()].some(p => ![p.place.x, p.place.foot, p.place.z].every(Number.isFinite))), twice, doing, notes, log: { ...log } })
    }
  })
}

// ---- Lean players ----
async function players() {
  const { default: WebSocket } = await import('ws'), { ASK, SPEAKS, pack } = await import('../src/game/steps.js'), { STAMP } = await import('../src/game/stamp.js'), { AT } = await import('../src/game/friends.js')
  const all = new Set(), byId = new Map(), trips = [], count = { fixes: 0, closed: {}, heard: 0, back: 0, lost: 0 }, day = () => Date.now() / 1000, wide = Object.keys(AT).length
  class Lean {
    constructor(n, what) { Object.assign(this, { n, what, id: '', key: '', era: 0, next: 0, q: 0, does: 'walk', yaw: random() * 6, side: 0, ahead: 1, keys: 0, turns: 0, until: 0, frame: new Float32Array(wide), shown: 0, since: 0 }); all.add(this); this.dial() }
    dial() {
      const line = this.line = new WebSocket(`ws://127.0.0.1:${PORT}/valley/any?v=${SPEAKS}&s=${STAMP}&name=Lean${this.n}&key=${this.key}`, { perMessageDeflate: false })
      line.binaryType = 'arraybuffer'; this.id = ''
      line.on('message', (data, binary) => { count.heard++; if (!binary && line === this.line) this.hears(JSON.parse(data.toString())) })
      line.on('error', () => {})
      line.on('close', code => { if (line !== this.line || !all.has(this)) return; byId.delete(this.id); this.id = ''; if (code !== 1006 || !this.meant) count.closed[code] = (count.closed[code] ?? 0) + 1; this.meant = false; count.lost++; setTimeout(() => all.has(this) && this.dial(), 800 + random() * 1500) })
    }
    says(m) { if (this.line.readyState === 1) this.line.send(JSON.stringify(m)) }
    hears(m) {
      if (m.t === 'you') {
        if (this.key === m.key) count.back++
        Object.assign(this, { id: m.id, key: m.key, era: m.era, next: 0, q: 0, does: 'walk', ahead_: m.now - day(), from: day(), sent: 0, at: [...m.state.n.slice(0, 3)] })
        byId.set(m.id, this); this.says({ t: 'say', k: 'card', d: { name: 'Lean' + this.n, look: {} } }); this.pinged = 0; this.asks()
      } else if (m.t === 'fix') { count.fixes++; this.era = m.era; if (!m.soft) { this.next = m.upto; if (m.ride === undefined && m.force && this.does === 'drive' && this.sits) { this.sits = false; this.does = 'walk'; this.asks(4) } } }
      else if (m.t === 'echo') this.says({ t: 'echo', n: m.n })
      else if (m.t === 'pong') trips.push((day() - m.at) * 1000)
      else if (m.t === 'over') setTimeout(() => this.id && this.says({ t: 'game', q: ++this.q, do: 'again', e: this.era, at: this.now() }), 1500)
      else if (m.t === 'tight') count.tight = (count.tight ?? 0) + 1
    }
    now() { return day() + this.ahead_ }
    // Somebody lifts it to where it wants to begin.
    asks(after = 0.5) { if (this.what === 'drive' || GAMES.includes(this.what)) setTimeout(() => this.id && process.send({ t: 'to', id: this.id, what: this.what, n: floor(this.n / 7) }), after * 1000) }
    begins({ does, i, key }) {
      this.does = does
      if (does === 'drive') { this.boards = i; return }
      const together = this.n % 3 > 0
      // First what brought it there has to arrive, then it asks.
      setTimeout(() => { if (!this.id) return; this.says({ t: 'game', q: ++this.q, do: 'play', kind: does, key, together, e: this.era, at: this.now() }); if (together) setTimeout(() => this.id && this.says({ t: 'game', q: ++this.q, do: 'start', e: this.era, at: this.now() }), 3000) }, 400)
    }
    step(s) { this.line.send(pack(this.next, this.era, this.at, s, this.now() - s.length / 60)); this.next += s.length }
    beat(now) {
      if (!this.id || this.line.readyState !== 1) return
      if (now > this.until) { this.until = now + 0.5 + random() * 2.5; this.turns = (random() - 0.5) * 3; this.ahead = random() < 0.9 ? 1 : random() * 2 - 1; this.side = random() < 0.7 ? 0 : random() * 2 - 1; this.keys = (random() < 0.5 ? ASK.run : 0) | (random() < 0.1 ? ASK.low : 0) | (random() < 0.05 ? ASK.up : 0) }
      let left = min(24, floor((now - this.from) * 60) - this.sent)
      if ((now - this.from) * 60 - this.sent > 60) this.sent = floor((now - this.from) * 60) - 3, left = 3
      if (this.boards !== undefined) { this.step([{ side: this.boards / 127, forward: 0, yaw: 0, pitch: 0, does: ASK.board }]); this.sent++; this.boards = undefined; this.sits = true; return }
      while (left >= 3) {
        const s = []
        for (let k = 0; k < 3; k++) {
          this.yaw = ((this.yaw + this.turns / 60) % (2 * PI) + 2 * PI) % (2 * PI)
          let keys = this.keys, { side, ahead } = this
          if (this.does === 'drive') { keys = ASK.rides | (this.keys & ASK.run); side = this.turns / 1.5; ahead = 1 } else if (this.does === 'race' || this.does === 'sled' || this.does === 'mail' || this.does === 'fetch') { if (this.does === 'mail' && random() < 0.02) keys |= ASK.up; side = this.turns / 1.5; ahead = 1 } else { if (random() < 0.02) keys |= ASK.jump; if (this.does === 'paint' || this.does === 'dodge') keys = keys & 3 | (random() < 0.3 ? ASK.fire : 0) | (random() < 0.01 ? ASK.load : 0) }
          s.push({ side: max(-1, min(1, side)), forward: ahead, yaw: this.yaw, pitch: 0, does: keys })
        }
        this.step(s); this.sent += 3; left -= 3
      }
      if (now - this.shown > 1 / 12) { this.shown = now; this.frame[AT.t] = now - this.from; this.frame[AT.yaw] = this.yaw; const f = new Uint8Array(4 + this.frame.byteLength); f[0] = 2; f.set(new Uint8Array(this.frame.buffer), 4); this.line.send(f) }
      if (now - this.pinged > 1) { this.pinged = now; this.says({ t: 'ping', at: day() }) }
      if (this.what === 'quits' && now - this.from > 4 + this.n % 7) { this.meant = true; if (random() < 0.5) this.line.terminate(); else this.line.close() }
      if (this.what === 'cheat' && random() < 0.02) pick([() => this.line.send(new Uint8Array(40).fill(random() * 255)), () => this.line.send('{"t":"free"'), () => this.says({ t: 'say', k: 'thing', d: { i: 3, k: 'away', p: [0, 0, 0], v: [0, 0, 0], s: [0, 0] } }), () => { for (let k = 0; k < 40; k++) this.step([{ side: 0, forward: 1, yaw: 0, pitch: 0, does: ASK.run }]) }, () => { for (let k = 0; k < 40; k++) this.says({ t: 'game', q: k, do: 'play', kind: pick(GAMES), key: 'x', e: this.era }) }, () => this.says({ t: 'game', q: 1, do: 'play', kind: { toString: 1 }, e: this.era }), () => this.says({ t: 'land', key: ceil(random() * 1e9).toString(16).padStart(32, '0'), do: 'look' }), () => { this.next += 1e6 }, () => this.says({ t: 'game', q: 1e9, do: 'play', kind: 'race', key: '__proto__' })])()
    }
  }
  let turn = 0
  setInterval(() => { const now = day(); let n = 0; for (const b of all) if (n++ % 10 === turn) b.beat(now); turn = (turn + 1) % 10 }, 5)
  process.on('message', m => {
    if (m.t === 'more') m.all.forEach(([n, what], i) => setTimeout(() => new Lean(n, what), i * m.gap))
    if (m.to) byId.get(m.to)?.begins(m)
    if (m.t === 'mark') { trips.length = 0; Object.assign(count, { fixes: 0, closed: {}, heard: 0, back: 0, lost: 0 }) }
    if (m.t === 'tell') process.send({ here: byId.size, trips: trips.splice(0), ...count, cpu: process.cpuUsage() })
  })
  process.send({ ready: true })
}

// ---- Two whole pages ----
async function pages() {
  const { default: WebSocket } = await import('ws'), { Lines } = await import('../tests/lines.js')
  const lines = new Lines(), two = ['Rex', 'Ada'].map(name => { const p = lines.page(name); p.net.leave(); Object.assign(p.net, { at: `ws://127.0.0.1:${PORT}/valley/any`, ask: '', Line: WebSocket }); p.net.open({ name, look: {} }); return p })
  let last = performance.now(), frames = 0, spent = 0, was = [0, 0], turn = 0
  setInterval(() => {
    const now = performance.now()
    let owed = min(6, floor((now - last) / 1000 * 60)); if (!owed) return
    last = owed === 6 ? now : last + owed * 1000 / 60
    while (owed--) for (const p of two) { if (++turn % 240 < 2) p.walker.yaw += random() * 3; p.ahead = 1; p.walker.sprint = turn % 900 < 400 ? 1 : 0; p.walker.jump = random() < 0.01; const at = performance.now(); p.frame(1 / 60); spent += performance.now() - at; frames++ }
  }, 8)
  process.on('message', m => {
    if (m.t === 'mark') { was = two.map(p => p.company.caller.fixes); frames = spent = 0 }
    if (m.t === 'tell') process.send({ up: two.filter(p => p.net.up).length, fixes: two.reduce((n, p, i) => n + p.company.caller.fixes - was[i], 0), lag: round(max(...two.map(p => p.net.lag)) * 1000), friends: max(...two.map(p => p.company.friends.length)), frame: +(spent / max(1, frames)).toFixed(2) })
  })
  process.send({ ready: true })
}

// ---- One step after the other ----
async function tests() {
  const ask = (k, or) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : or }
  const steps = ask('steps', '24,50,100,150,200').split(',').map(Number), per = +ask('per', 20), seconds = +ask('seconds', 25), mix = ask('mix', 'all'), prof = ask('prof', ''), cores = +ask('cores', 1), most = max(...steps), slots = mix === 'all' ? Object.entries(MIX).flatMap(([k, n]) => Array(n).fill(k)) : [mix]
  // The same crowd every time, well stirred: 37 has no part in common with a hundred.
  const what = n => slots[n * 37 % slots.length], all = []
  const starts = async (part, ...more) => { const p = fork(self, [part, ...more], { execArgv: part === 'referee' && prof ? ['--cpu-prof', '--cpu-prof-dir=' + prof] : [] }); all.push(p); await new Promise((yes, no) => { p.once('message', yes); p.once('exit', c => no(new Error(part + ' ended with ' + c))) }); return p }
  const hears = p => new Promise(yes => { const on = m => { if (m.to || m.t === 'to') return; p.off('message', on); yes(m) }; p.on('message', on); p.send({ t: 'tell' }) })
  process.on('exit', () => all.forEach(p => p.kill()))
  const boss = await starts('referee', per, cores, ceil((ceil((most + 2) / per) + 1) / cores)), eyes = await starts('pages'), hands = await Promise.all(Array.from({ length: ceil(most / 100) }, () => starts('players')))
  for (const p of [...hands, eyes]) try { setPriority(p.pid, 10) } catch { /* it is as low already */ }
  hands.forEach(h => h.on('message', m => { if (m.t === 'to') boss.send(m) })); boss.on('message', m => { if (m.to) hands.forEach(h => h.send(m)) })
  let here = 0, over = false
  boss.once('exit', c => { if (!over) { console.log(`The referee crashed with ${here} players (${c})`); process.exit(1) } })
  const rows = []
  for (const n of steps) {
    const lists = hands.map(() => []); for (let k = here; k < n; k++) lists[k % hands.length].push([k, what(k)])
    hands.forEach((h, i) => h.send({ t: 'more', all: lists[i], gap: 40 * hands.length })); here = n
    await wait(max(...lists.map(l => l.length)) * 40 * hands.length + 9000)
    for (const p of all) p.send({ t: 'mark' })
    await wait(seconds * 1000)
    const [r, e, ...h] = await Promise.all([boss, eyes, ...hands].map(hears)), trips = h.flatMap(x => x.trips), sum = k => h.reduce((a, x) => a + (x[k] ?? 0), 0), closed = {}
    for (const x of h) for (const k in x.closed) closed[k] = (closed[k] ?? 0) + x.closed[k]
    const row = { asked: n, ...r, trip: round(high(trips, 0.5)), slow: round(high(trips, 0.95)), closed, back: sum('back'), lost: sum('lost'), tight: sum('tight'), pages: e }
    rows.push(row); console.log(JSON.stringify(row))
    if (r.cpu > 115 * cores || row.slow > 1500) break
  }
  console.table(rows.map(r => ({ players: r.players, valleys: r.valleys, 'core %': r.each?.join(' + ') ?? r.cpu, 'late ms': r.late, 'answer ms': r.trip, 'slow ms': r.slow, 'steps %': r.pace, 'KB/s out': r.kb, MB: r.mb, trouble: r.log.trouble ?? 0, 'page put right': r.pages.fixes })))
  over = true
  for (const p of [eyes, ...hands]) p.kill()
  if (prof) { const gone = new Promise(yes => boss.once('exit', yes)); boss.send({ t: 'over' }); await gone }
  process.exit(0)
}

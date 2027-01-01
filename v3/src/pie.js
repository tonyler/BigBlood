import { JOBS, MEET, PIE, STANDS } from './game/bakery.js'
import { clock } from './hide.js'
import { floor, within } from './game/hideaway.js'
import { ground } from './world/terrain.js'

// Who Ate the Pie? from this player's side: what the referee (server/pie.js) says of it, what this dog could do
// where it stands, and what stands around for it: pies, empty plates, and a golden paw over each of its own jobs.
const { abs, atan2, ceil, cos, hypot, max, min, sin } = Math
const OVER = { phase: '', left: 0, kind: '', all: [], need: 0, pies: [], out: [], me: null, called: null, mine: null, voted: [], told: null, file: null, over: null, again: [] }
const AGAIN = 0.25, SHOWS = 13          // seconds between two wishes; metres from which on a page surely knows whether that pie is still there
export const dogs = n => n === 1 ? '1 dog' : `${n} dogs`

export class Whodunit {
  constructor(company) { Object.assign(this, { company, now: OVER, events: [], time: 0, until: 0, full: 0, calm: 0, ends: 0, said: -1, near: null, things: [], struck: new Set(), turns: false, floors: new Map() }) }
  // With a new line to the referee nothing is known until it says so.
  begins() { this.now = OVER; this.near = null; this.things = []; this.turns = false }

  // ---- What the referee says ----
  hears(m) {
    const { now: was, in: along } = this, { me } = this.now = { ...OVER, ...m }
    this.until = this.time + m.left || 0
    if (me) { this.full = this.time + (me.hungry ?? 0); this.calm = this.time + (me.bell ?? 0); if (me.busy) this.ends = this.time + me.busy[2] }
    if (m.phase !== was.phase) {
      if (m.phase === 'jobs' && was.phase === 'wait') this.struck.clear()
      if (m.phase === 'talk') this.turns = true
      this.events.push(['phase', m.phase, was.phase])
    }
    if (!along && this.in) this.events.push(['joined'])
    if (!was.me || !me) return
    const done = l => l.reduce((n, [, d]) => n + d, 0)
    if (me.busy && !was.me.busy) this.events.push(['busy', me.busy[0]])
    if (m.phase === 'jobs' && done(me.jobs) > done(was.me.jobs)) this.events.push(['worked', m.file && m.file.clues.length > was.file.clues.length])
    if (me.ate > was.me.ate) this.events.push(['ate'])
    if (m.file && was.file && m.file.wrong.length > was.file.wrong.length) this.events.push(['wrong', m.file.wrong.at(-1)])
  }
  crumb({ k, at }) { this.events.push(['crumb', k, at]) }

  // ---- How it stands ----
  get id() { return this.company.net.id }
  get phase() { return this.now.phase }
  get in() { return this.now.all.some(([id]) => id === this.id) }
  get left() { return max(0, this.until - this.time) }
  get plays() { return this.in && ['jobs', 'talk', 'told'].includes(this.phase) }
  get guilty() { return !!this.now.me?.guilty }
  get busy() { return this.phase === 'jobs' ? this.now.me?.busy ?? null : null }
  // How far it is with what it does just now.
  get share() { const { busy } = this; return busy ? min(1, max(0, 1 - (this.ends - this.time) / PIE[busy[0]])) : 0 }
  get hungry() { return this.guilty && this.time >= this.full }
  get open() { return this.now.me?.jobs.filter(([, done]) => !done) ?? [] }
  get bell() { return this.phase === 'jobs' && this.now.me?.bell !== undefined && this.time >= this.calm }
  get votes() { return this.phase === 'talk' && this.in && !this.now.out.includes(this.id) }
  // Who can be named, always in the same order.
  get others() { return this.now.all.map(([id]) => id).filter(id => id !== this.id) }
  // Others look for someone to play with, and this dog could come at once.
  get invites() { const { walker, arcade, boss, net, sniff } = this.company; return !!boss && net.up && this.phase === 'wait' && !this.in && !sniff.in && !walker.ride && !arcade?.away && within(walker) }
  get calls() { return this.invites || this.phase === 'wait' && this.in || this.votes && this.now.mine !== 0 || this.phase === 'end' && !this.now.again.includes(this.id) }
  name(id) { return id === this.id ? 'You' : this.company.get(id)?.name || 'Somebody' }
  folk(n) { return this.company.spots.folk[n] }

  // What this dog could do where it stands and looks.
  looks() {
    const { walker: w } = this.company, { phase, now } = this, s = sin(w.yaw), c = -cos(w.yaw)
    let best = 9, near = null
    const offer = (x, y, z, reach, cone, make) => { const dx = x - w.x, dz = z - w.z, d = hypot(dx, dz); if (d < min(best, reach) && abs(y - w.foot) < 1.2 && (d < 0.5 || dx * s + dz * c > cone * d)) { best = d; near = make() } }
    if (this.votes) {
      // Everybody stands in a ring: the one it looks at, however far that is.
      let most = 0.9
      for (const id of this.others) { const f = this.company.get(id); if (!f?.here) continue; const dx = f.x - w.x, dz = f.z - w.z, d = hypot(dx, dz), v = (dx * s + dz * c) / (d || 1); if (d < 7 && v > most) { most = v; near = { deed: 'vote', n: id, word: 'Vote', help: `vote for ${this.name(id)}` } } }
      return near?.n === now.mine ? null : near
    }
    if (phase !== 'jobs' || !now.me || this.busy || w.ride || w.climb) return null
    for (const [n] of this.open) { const [[x, z], text] = JOBS[n]; offer(x, this.floor(x, z), z, PIE.reach - 0.1, 0.2, () => ({ deed: 'work', n, word: 'Work', help: text.toLowerCase() })) }
    now.pies.forEach(([s, gone], n) => {
      const [x, z] = STANDS[s][0]
      if (gone === 1 && now.kind === 'town') offer(x, this.floor(x, z), z, PIE.reach - 0.1, 0.2, () => ({ deed: 'call', n, word: 'Bark', help: 'bark everybody together' }))
      if (!gone && this.hungry) offer(x, this.floor(x, z), z, PIE.reach - 0.1, 0.2, () => ({ deed: 'eat', n, word: 'Eat', help: 'eat the pie' }))
    })
    for (const n of now.file?.dogs ?? []) { const f = this.folk(n); if (f && !now.file.wrong.includes(n)) offer(f.at[0], f.at[1], f.at[2], 1.8, 0.75, () => ({ deed: 'accuse', n, word: 'Accuse', help: `accuse ${f.name}` })) }
    return near
  }
  floor(x, z) { const key = x * 1e3 + z; if (!this.floors.has(key)) this.floors.set(key, floor(this.company.walker.walls.blocks, x, z) ?? ground(x, z)); return this.floors.get(key) }

  // ---- What it wants ----
  wants(deed, n) {
    const { boss, net } = this.company
    if (!boss || !net.up || this.time - this.said < AGAIN && this.said >= 0) return false
    this.said = this.time
    net.raw(JSON.stringify({ t: 'pie', do: deed, n }))
    return true
  }
  // One key to come along, to begin, to name nobody and to play again.
  key() { if (this.calls) this.wants(this.invites ? 'join' : this.votes ? 'vote' : this.phase === 'end' ? 'again' : 'go', this.votes ? 0 : undefined) }
  // The key that uses things. False: it means something else.
  uses() {
    if (this.near) return this.wants(this.near.deed, this.near.n) || true
    return !!this.busy || this.in && (this.phase === 'talk' || this.phase === 'told')
  }
  // A number from the keyboard: names a dog at a meeting, crosses out one that it cannot have been.
  picks(i) {
    if (this.votes && this.others[i]) return this.wants('vote', this.others[i]) || true
    const n = this.phase === 'jobs' ? this.now.file?.dogs[i] : undefined
    if (n === undefined) return false
    this.strikes(n)
    return true
  }
  strikes(n) { if (!this.struck.delete(n)) this.struck.add(n) }
  // Rusk keeps the list, and rings the bell once for each dog.
  asks() { if (!this.in) { if (!this.plays) this.wants('join') } else if (this.phase === 'wait') this.wants('go'); else if (this.phase === 'end') this.wants('again'); else if (this.bell) this.wants('call') }

  // In words: what the keys do, and how it stands.
  get word() { return this.near ? this.near.word : this.invites ? 'Play' : this.votes ? 'Nobody' : this.phase === 'end' ? 'Play' : 'Start' }
  get does() {
    return [...this.near ? [['interact', this.near.help]] : [], ...this.calls ? [['paw', this.invites ? 'play Who Ate the Pie?' : this.votes ? 'vote for nobody' : this.phase === 'end' ? 'play again' : 'start now']] : []]
  }
  line() {
    const { phase, left, now, busy, in: along } = this
    if (phase === 'wait') return along || this.invites ? `Who Ate the Pie? in ${ceil(left)} · ${dogs(now.all.length)}` : ''
    if (!along) return ''
    if (phase === 'talk') return this.votes ? `Vote! ${clock(left)}` : clock(left)
    if (phase !== 'jobs') return ''
    const { jobs } = now.me, time = clock(left)
    if (busy) return `${time} · ${busy[0] === 'eat' ? 'Eating' : JOBS[busy[1]][1]}`
    return this.guilty ? `${time} · ${now.me.ate} of ${now.need} pies${this.hungry ? '' : ` · Full for ${ceil(this.full - this.time)}`}` : now.file && !this.open.length ? `${time} · Accuse the dog that fits` : `${time} · ${jobs.length - this.open.length} of ${jobs.length} jobs`
  }

  // What is worth walking to, as [x, height, z, words]: its nearest jobs, a pie for the thief, and who could have done it.
  marks() {
    if (this.phase !== 'jobs' || !this.now.me) return []
    const { walker: w } = this.company, { file, pies } = this.now, far = p => hypot(p[0] - w.x, p[2] - w.z)
    const nearest = (all, n) => all.sort((a, b) => far(a) - far(b)).slice(0, n).map(p => [...p, ceil(far(p))]), put = ([[x, z]], words, up) => [x, this.floor(x, z) + up, z, words]
    return [
      ...nearest(this.open.map(([n]) => put(JOBS[n], JOBS[n][1], 1.3)), this.guilty ? 1 : 3),
      ...this.guilty ? nearest(pies.filter(([, gone]) => !gone).map(([s]) => put(STANDS[s], 'Pie', 1)), 3) : [],
      ...file ? nearest(file.dogs.filter(n => !file.wrong.includes(n) && !this.struck.has(n)).map(n => { const { at: [x, y, z], name } = this.folk(n); return [x, y + 1.35, z, name] }), 4) : []
    ]
  }

  // ---- Every frame ----
  update(dt) {
    this.time += dt
    const { now, things, company: { walker: w } } = this
    things.length = 0; this.near = null
    if (!this.in) return
    this.near = this.looks()
    // At a meeting everybody looks at everybody.
    if (this.turns && hypot(w.x - MEET[0], w.z - MEET[1]) < 4) { this.turns = false; w.yaw = atan2(MEET[0] - w.x, w.z - MEET[1]); w.pitch = 0 }
    if (this.phase === 'wait') return
    for (const [s, gone] of now.pies) {
      const [x, z] = STANDS[s][0], y = this.floor(x, z), d = hypot(x - w.x, z - w.z), size = gone ? 1 : min(1, max(0, SHOWS - d) * 1.5)
      things.push({ kind: 'stand', x, y, z, yaw: s, r: 0.34 })
      if (size > 0) things.push({ kind: gone ? 'plate' : 'pie', x, y: y + 0.5, z, yaw: s, size })
    }
    if (this.phase === 'jobs') for (const [n] of this.open) { const [x, z] = JOBS[n][0]; things.push({ kind: 'mark', x, y: this.floor(x, z) + 0.9 + 0.05 * sin(this.time * 2.4 + n), z, yaw: this.time * 1.2 + n }) }
  }
}

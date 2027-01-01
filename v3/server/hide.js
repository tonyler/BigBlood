import { HIDE, HOME, SHAPES, floor, home, nooks, within } from '../src/game/hideaway.js'
import { KINDS } from '../src/game/kinds.js'
import { ground } from '../src/world/terrain.js'

// Hide & Sniff, in the middle of the village: half of the dogs turn into a chair, a barrel or a tin of beans, the
// others wait in The Wet Nose until they may come out and sniff. Whoever is found sniffs along. After that both
// change sides. No page is told more than its dog could know: who hides is a thing among many other things, under a
// number that is new in every round, and the picture of that dog goes to nobody.
const { hypot, max, min, round, trunc } = Math
const DEEDS = ['join', 'leave', 'go', 'turn', 'sniff'], EIGHTH = Math.PI / 4
// Well inside of the inn, not in its door.
const ROOM = [HOME[0] + 1, HOME[1] + 1, HOME[2] - 1, HOME[3] - 1.6]
// The dogs of the village who hide when there are too few others.
const VILLAGERS = ['Dumpling', 'Mr Waffles', 'Pickle', 'Granny Woof', 'Sergeant Fluff', 'Noodle']
const cut = (v, n = 100) => round(v * n) / n

export class Hide {
  constructor(judge, some = Math.random) { Object.assign(this, { judge, some, beat: 0 }); this.clear() }
  clear() { Object.assign(this, { phase: '', until: 0, round: 0, rounds: 0, all: [], things: new Map(), told: new Map(), knows: new Map() }) }
  of(p) { return this.all.find(m => m.p === p) }
  get dogs() { return this.all.filter(m => m.p) }
  hiding(m) { return !!m && m.side === 'hide' && !m.found && (this.phase === 'hide' || this.phase === 'seek') }
  // Whether nobody may be told where this dog is.
  veils(p) { return this.all.length > 0 && this.hiding(this.of(p)) }
  shuffled(list) { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = trunc(this.some() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } return l }
  one(list) { return list[trunc(this.some() * list.length)] }

  // What a player wants.
  asks(p, m, now) {
    const { judge } = this, { do: deed, n } = m
    if (!DEEDS.includes(deed) || !(n === undefined || Number.isInteger(n))) return judge.strikes(p, 'nonsense')
    if (!judge.spares(p, 'hide', now)) { judge.note(p, 'too many words'); return true }
    const me = this.of(p)
    if (deed === 'join') { if (!me) this.joins(p, now) } else if (!me) judge.note(p, 'hide: not in it')
    else if (deed === 'leave') this.leaves(p)
    else if (deed === 'go') { if (this.phase === 'wait') this.until = min(this.until, now + HIDE.soon) }
    else if (deed === 'turn') this.turns(me)
    else this.sniffs(me, n, now)
    this.tells(now)
    return true
  }
  joins(p, now) {
    const { judge } = this
    if (p.game || p.ride || judge.pie.of(p) || this.dogs.length >= HIDE.most) { judge.note(p, 'hide: not now'); return }
    // Whoever comes while the others hide or sniff, sniffs along.
    this.all.push({ p, id: p.id, side: 'sniff', first: 'sniff', points: 0, finds: 0, found: false, numb: 0, late: this.phase !== '' && this.phase !== 'wait' })
    if (!this.phase) { this.phase = 'wait'; this.until = now + HIDE.wait }
    else if (this.phase === 'hide') this.brings(this.of(p))
  }
  leaves(p) {
    const m = this.of(p)
    if (!m) return
    this.all = this.all.filter(o => o !== m); this.drops(m)
    if (!this.dogs.length) this.stops()
  }
  // Nobody is left: the others hear that nothing is on any more.
  stops() { for (const id of this.knows.keys()) this.judge.tell(id, { t: 'props', all: [] }); const { told } = this; this.clear(); for (const id of told.keys()) this.judge.tell(id, this.state(null, 0)) }

  // Before the others come out one turns into something else, after that only round.
  turns(m) {
    if (!this.hiding(m)) return
    if (this.phase === 'hide') m.kind = SHAPES[(SHAPES.indexOf(m.kind) + 1) % SHAPES.length]
    else m.yaw += EIGHTH
    this.shows(m)
  }
  sniffs(m, n, now) {
    const { judge } = this, thing = this.things.get(n)
    if (this.phase !== 'seek' || m.side === 'hide' && !m.found || now < m.numb || !thing) { judge.note(m.p, 'hide: no sniffing now'); return }
    const { place } = m.p
    if (hypot(place.x - thing.x, place.foot - thing.y, place.z - thing.z) > HIDE.reach + judge.ahead(m.p)) { judge.note(m.p, 'hide: too far'); return }
    if (thing.of) { m.finds++; m.points += HIDE.points.find; this.finds(thing.of, now, m) } else { m.numb = now + HIDE.numb; this.vanish(n); judge.all({ t: 'sniffed', n, by: m.id, k: thing.k }) }
  }
  // Somebody is a dog again, and sniffs along.
  finds(m, now, by = null) {
    m.found = true; m.points += trunc((now - this.began) / HIDE.points.every)
    const thing = this.things.get(m.n)
    this.judge.all({ t: 'sniffed', n: m.n, by: by?.id ?? 0, who: m.p ? m.id : 0, name: m.name ?? '', k: m.kind, at: [thing.x, thing.y, thing.z].map(v => cut(v)) })
    this.drops(m)
  }
  drops(m) { if (m.n !== undefined) this.vanish(m.n); m.n = undefined }
  vanish(n) { this.things.delete(n) }

  // ---- One after the other ----
  begins(now) {
    // Who drove off or plays something else does not wait for this.
    for (const m of this.dogs) if (m.p.ride || m.p.game) this.leaves(m.p)
    if (!this.dogs.length) return
    const { dogs } = this
    this.round++
    if (this.round === 1) {
      this.rounds = dogs.length > 1 ? 2 : 1
      this.shuffled(dogs).forEach((m, i) => { m.first = m.side = i < max(1, dogs.length >> 1) ? 'sniff' : 'hide' })
    } else for (const m of dogs) m.side = m.first === 'hide' ? 'sniff' : 'hide'
    if (!dogs.some(m => m.side === 'sniff')) this.one(dogs).side = 'sniff'
    this.all = dogs; this.things.clear()
    for (const m of dogs) Object.assign(m, { found: false, late: false, numb: 0, out: 0 })
    // Numbers in no order at all, so none says what it stands for.
    const { blocks } = this.judge.world.walls, spots = nooks(blocks, HIDE.thick + HIDE.few, this.some), numbers = this.shuffled(Array.from({ length: 99 }, (_, i) => i + 1))
    const names = this.shuffled(VILLAGERS)
    for (let i = dogs.filter(m => m.side === 'hide').length; i < HIDE.few && spots.length; i++) { const [x, y, z, yaw] = spots.pop(); this.all.push({ p: null, id: 0, name: names.pop(), side: 'hide', points: 0, found: false, kind: this.one(SHAPES), at: [x, y, z], yaw }) }
    for (const [x, y, z, yaw] of spots) this.things.set(numbers.pop(), { k: this.one(SHAPES), x, y, z, yaw, of: null })
    for (const m of this.all) if (m.side === 'hide') {
      m.n = numbers.pop()
      if (m.p) { m.kind = this.one(SHAPES); m.yaw = 0; this.frees(m.p); if (!within(m.p.place)) this.puts(m.p, [(HOME[0] + HOME[2]) / 2, HOME[3] + 2.5]) }
      this.shows(m)
    }
    this.beds = nooks(blocks, HIDE.most, this.some, ROOM, 0.9)
    for (const m of dogs) if (m.side === 'sniff') this.brings(m)
    this.phase = 'hide'; this.until = now + HIDE.hide
  }
  seeks(now) {
    this.phase = 'seek'; this.until = now + HIDE.seek; this.began = now
    for (const m of this.all) if (this.hiding(m)) this.sneezes(m, now)
  }
  ends(now) {
    for (const m of this.all) if (this.hiding(m)) { m.points += HIDE.points.held + trunc((now - this.began) / HIDE.points.every); this.shows(m); m.held = true } else m.held = false
    this.phase = 'show'; this.until = now + HIDE.show
  }
  // Behind the bar of the inn, or wherever there is room in it.
  brings(m) { const i = this.dogs.indexOf(m), [x, , z] = this.beds[i % this.beds.length] ?? [(HOME[0] + HOME[2]) / 2, 0, HOME[3] - 2]; m.bed = [x, z]; this.puts(m.p, m.bed) }
  puts(p, [x, z]) {
    const { judge } = this
    judge.fix(p, '', 0, true)
    Object.assign(p.place, { x, z, foot: floor(judge.world.walls.blocks, x, z) ?? ground(x, z) }); judge.stays(p); judge.fix(p, '', 0, true)
  }
  // A chair holds nothing and sits on no other chair. What a dog wears turns into something along with it.
  frees(p) {
    const { judge } = this, { x, foot, z } = p.place
    for (const [i, o] of judge.changed) if (o.by === p.id && !KINDS[o.kind].worn) judge.falls(i, x, foot + 0.5, z, true)
    if (p.seat) judge.fix(p, '', 0, true)
  }
  sneezes(m, now) { m.sneeze = now + HIDE.sneeze[0] + this.some() * HIDE.sneeze[1] }
  // What the others see of a hider is a thing like all others.
  shows(m) {
    const [x, y, z] = m.p ? [m.p.place.x, m.p.place.foot, m.p.place.z] : m.at, was = this.things.get(m.n)
    if (was && m.p) { const dx = x - was.x, dz = z - was.z; if (hypot(dx, dz) > 0.04) m.yaw = Math.atan2(dx, dz) }
    this.things.set(m.n, { k: m.kind, x, y, z, yaw: m.yaw, of: m })
  }

  // Twenty times a second.
  step(now) {
    if (!this.phase) return
    const { phase, round } = this
    if (now >= this.until) {
      if (this.phase === 'wait') this.begins(now)
      else if (this.phase === 'hide') this.seeks(now)
      else if (this.phase === 'seek') this.ends(now)
      else if (this.round < this.rounds && this.dogs.length) this.begins(now)
      else this.stops()
      if (!this.phase) return
    }
    for (const m of this.dogs) {
      if (this.phase === 'wait') continue
      if (m.p.ride || m.p.game) { this.leaves(m.p); if (!this.phase) return; continue }
      if (this.hiding(m)) {
        if (within(m.p.place)) m.out = 0; else if (now - (m.out ||= now) > HIDE.stray) { this.finds(m, now); continue }
        this.shows(m)
      } else if (this.phase === 'hide' && (!home(m.p.place) || hypot(m.p.place.x - m.bed[0], m.p.place.z - m.bed[1]) > 3.5)) this.puts(m.p, m.bed)
    }
    // Everybody found, or nobody left to find them.
    if (this.phase === 'seek' && !(this.all.some(m => this.hiding(m)) && this.dogs.some(m => !this.hiding(m)))) this.ends(now)
    if (this.phase === 'seek') for (const m of this.all) if (this.hiding(m) && now > m.sneeze) { this.sneezes(m, now); this.near(m.n, id => this.judge.tell(id, { t: 'sneeze', n: m.n })) }
    // What begins or ends is told at once, all else twice a second.
    if (phase !== this.phase || round !== this.round) this.tells(now)
    if (this.beat++ % 2) return
    this.looks()
    if (this.beat % 10 === 1) this.tells(now)
  }
  near(n, does) { for (const [id, known] of this.knows) if (known.has(n)) does(id) }
  // Every page hears of the things around its dog, whatever they are; of each one again only when it moved.
  looks() {
    for (const id of this.knows.keys()) if (!this.judge.players.has(id)) this.knows.delete(id)
    for (const p of this.judge.players.values()) {
      const m = this.of(p), blind = this.phase === 'wait' || p.game || this.phase === 'hide' && !this.hiding(m), had = this.knows.get(p.id) ?? new Map(), at = [], gone = []
      for (const [n, { k, x, y, z, yaw }] of blind ? [] : this.things) {
        if (hypot(p.place.x - x, p.place.z - z) > HIDE.sees + (had.has(n) ? 5 : 0)) continue
        const now = [n, SHAPES.indexOf(k), cut(x), cut(y), cut(z), cut(yaw)], key = now.join()
        if (had.get(n) !== key) { at.push(now); had.set(n, key) }
      }
      for (const n of had.keys()) { const o = this.things.get(n); if (blind || !o || hypot(p.place.x - o.x, p.place.z - o.z) > HIDE.sees + 5) { gone.push(n); had.delete(n) } }
      this.knows.set(p.id, had)
      if (at.length || gone.length) this.judge.tell(p.id, { t: 'props', ...at.length && { at }, ...gone.length && { gone } })
    }
  }
  // How it stands. Who hides is known; as what and where is told only to that dog itself.
  state(m, now) {
    const { phase, round, rounds } = this
    if (!phase) return { t: 'hide', phase }
    return {
      t: 'hide', phase, left: max(0, cut(this.until - now, 10)), round, rounds,
      all: this.all.map(o => [o.id, o.p ? 0 : o.name, o.side === 'hide' && !o.found ? 1 : 0, o.found ? 1 : 0, o.points, o.finds ?? 0]),
      ...m && this.hiding(m) && { me: [m.n, SHAPES.indexOf(m.kind)] }
    }
  }
  tells(now) {
    for (const p of this.judge.players.values()) this.greets(p, now)
    for (const id of this.told.keys()) if (!this.judge.players.has(id)) this.told.delete(id)
  }
  // The time runs by itself on the page; it is told again only when something else changed.
  greets(p, now = this.judge.clock()) {
    if (!this.phase) return
    const m = this.state(this.of(p), now), key = JSON.stringify({ ...m, left: round(this.until * 2) })
    if (this.told.get(p.id) !== key) { this.told.set(p.id, key); this.judge.tell(p.id, m) }
  }
}

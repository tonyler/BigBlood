// The maps of the parkour shop. A map is a way through the air, told as one goes along it:
// from the last platform so far ahead, so much to the side, so much up. This file knows how
// such a way is laid out, drawn and collided with, and holds all maps. What moves on them is
// played by game/parkour.js and drawn by graphics/arena.js.
import { arrows, arch, pole, trampoline } from './course.js'
import { Kit } from './kit.js'
import { THEMES, placeOf, seeded } from './arenas.js'
const { sin, cos, PI, max, min, abs, sqrt, floor, ceil, round, atan, hypot } = Math
const AHEAD = [[0, -1], [1, 0], [0, 1], [-1, 0]]                  // headings: north, east, south, west
const EVERY = 2.6
const punch = p => p < 0.05 ? p / 0.05 : p < 0.2 ? 1 : p < 0.5 ? 1 - (p - 0.2) / 0.3 : p > 0.84 ? 0.05 * (0.5 + 0.5 * sin(p * 260)) : 0

export class Way {
  constructor(g = 12) {
    this.g = g; this.light = 12 / g                              // where one weighs less, gaps and steps grow
    this.decks = []; this.floats = []; this.sweepers = []; this.swings = []; this.fists = []; this.belts = []; this.ropes = []; this.flags = []
    this.h = 0; this.n = 0
  }
  get last() { return this.tip ?? this.decks[this.decks.length - 1] }
  // A platform: `gap` metres on from the edge of the last one, w across, d along the way.
  pad({ gap = 1.4, w = 2.4, d = 2.4, up = 0, side = 0, kind = 'pad', thick, ...more } = {}) {
    const [fx, fz] = AHEAD[this.h], [rx, rz] = [-fz, fx], l = this.last, east = abs(fx) > 0.5
    const s = this.light, far = gap > 0.6 ? gap * (1 + (s - 1) * 0.72) : gap, high = up > 0 && gap <= 0.6 && up <= 0.34 ? up : up > 0 ? up * (1 + (s - 1) * 0.62) : up
    const on = l ? (east ? l.hx : l.hz) + far + d / 2 : 0
    const deck = { x: (l?.x ?? 0) + fx * on + rx * side, z: (l?.z ?? 0) + fz * on + rz * side, top: (l ? l.top - (l.slope ?? 0) : 0) + high, w, d, h: this.h, hx: (east ? d : w) / 2, hz: (east ? w : d) / 2, kind, i: this.n++, go: (l?.go ?? -1) + 1, leg: this.flags.length - 1, thick: thick ?? (gap < 0.3 && high > 0.34 ? high + 0.35 : 0.5), ...more }
    this.decks.push(deck)
    if (this.tip) { deck.lane = this.lane; this.tip = deck }
    return this
  }
  start(o = {}) { return this.pad({ w: 4.4, d: 5, kind: 'flag', ...o }).marks() }
  // From here on to the right (1) or to the left (-1).
  turn(way) { this.h = (this.h + way + 4) % 4; this.last.arrow = this.h; return this }
  // Several alike; `zig` swings them from side to side.
  hop(n, { zig = 0, ...o } = {}) { for (let i = 0; i < n; i++) this.pad({ ...o, side: (o.side ?? 0) + (zig ? (i % 2 ? -1 : 1) * zig * (i ? 1 : 0.5) : 0) }); return this }
  stairs(n, up = 0.3, o = {}) { return this.hop(n, { gap: 0, up, d: 0.9, w: 2.2, thick: 0.6, small: true, ...o }) }
  // Upwards round and round: two platforms a side.
  spiral(n, way = 1, o = {}) { for (let i = 0; i < n; i++) { this.pad({ gap: 1.3, w: 2, d: 2, up: 0.72, ...o }); if (i % 2) this.turn(way) } return this }
  flag(o = {}) { return this.pad({ gap: 1.4, w: 3.4, d: 3.4, kind: 'flag', ...o }).marks() }
  marks() { const l = this.last; l.leg = this.flags.length; l.arrow = this.h; this.flags.push({ deck: l }); return this }
  // Platforms that go to and fro: metres to the side, up and ahead, `pace` radians a second.
  float({ side = 0, rise = 0, ahead = 0, pace = 1.2, late = 0, round: ring = 0, ...o } = {}) {
    const [fx, fz] = AHEAD[this.h]
    this.pad({ w: 1.9, d: 1.9, kind: 'float', thick: 0.36, small: true, ...o })
    const a = t => t * pace + late * 2 * PI
    // `ring`: up, over and down again like a gondola of a big wheel, along the way.
    this.last.path = ring ? t => [fx * -ring * cos(a(t)), ring * sin(a(t)), fz * -ring * cos(a(t))] : t => { const s = sin(a(t)); return [(-fz * side + fx * ahead) * s, rise * s, (fx * side + fz * ahead) * s] }
    this.last.reach = [abs(fz * side) + abs(fx * (ahead || ring)), abs(fx * side) + abs(fz * (ahead || ring))]
    return this
  }
  // Tiles that come and go: there for `stay` of every `every` seconds, each `lag` seconds after the last: a wave to run with.
  blink(n, { every = 4, stay = 0.62, lag = 0.65 * (1 + (this.light - 1) * 0.8), late = 0, ...o } = {}) {
    for (let i = 0; i < n; i++) { this.pad({ gap: 1.2, w: 1.7, d: 1.7, kind: 'blink', thick: 0.3, small: true, ...o }); Object.assign(this.last, { every, stay, late: late - i * lag / every }) }
    return this
  }
  beam(d = 5, o = {}) { return this.pad({ gap: 0.5, w: 0.5, d, small: true, thick: 0.4, ...o }) }
  ice(d = 5, o = {}) { return this.pad({ gap: 0.8, d, icy: true, ...o }) }
  // Down a slope of ice with rims on both sides.
  slide(d = 9, drop = 3, o = {}) { this.pad({ gap: 0.05, w: 2.4, d, icy: true, slope: drop, small: true, thick: 0.5, ...o }); return this }
  // The floor runs: towards you when `speed` is below 0.
  belt(d = 6, speed = -1.6, o = {}) { this.pad({ gap: 0.7, w: 2, d, kind: 'belt', small: true, ...o }); this.last.speed = speed; return this }
  // A turning bar: over it, each time it comes.
  sweep({ speed = 1.2, high = 0.32, late = 0, w = 4.6, d = 4.6, ...o } = {}) {
    this.pad({ gap: 1.2, w, d, ...o }); const l = this.last
    this.sweepers.push({ deck: l, long: w / 2 - 0.15, high, speed, turn: t => t * speed + late })
    return this
  }
  // Balls that swing across a beam.
  balls(n = 3, { every = 2.6, w = 0.9, pace = 1.9, ...o } = {}) {
    this.pad({ gap: 0.6, w, d: n * every + 0.6, small: true, thick: 0.45, ...o }); const l = this.last
    for (let i = 0; i < n; i++) this.swings.push({ deck: l, along: (i - (n - 1) / 2) * every, up: 3.45, long: 2.95, ball: 0.42, angle: t => 0.95 * sin(t * pace + i * 1.15), speed: t => 0.95 * pace * cos(t * pace + i * 1.15) })
    return this
  }
  // Boxing gloves from the side.
  boxers(n = 2, { every = 2.4, w = 1.5, ...o } = {}) {
    this.pad({ gap: 0.8, w, d: n * every + 0.8, small: true, ...o }); const l = this.last
    for (let i = 0; i < n; i++) { const late = i * 0.45; this.fists.push({ deck: l, along: (i - (n - 1) / 2) * every, side: i % 2 ? -1 : 1, from: w / 2 + 0.95, far: w + 0.75, wide: 0.46, phase: t => ((t / EVERY + late) % 1 + 1) % 1, out: t => punch(((t / EVERY + late) % 1 + 1) % 1) }) }
    return this
  }
  // A trampoline, and the platform it throws you to, `up` metres above.
  spring(up = 2.4, { gap = 1.4, before = 1.2, ...o } = {}) {
    this.pad({ gap: before, w: 2.5, d: 2.5, kind: 'spring' }); const l = this.last
    l.bounce = sqrt(2 * this.g * (up + 1.05)); this.pad({ gap: gap / (1 + (this.light - 1) * 0.72), w: 3, d: 3, up: 0, ...o }); this.last.top = l.top + 0.3 + up
    return this
  }
  wall(up = 1.5, o = {}) { return this.pad({ gap: 0, up, ...o }) }
  // A rope up to the next platform, which stands right behind it.
  rope(up = 4, o = {}) {
    const from = this.last; this.pad({ gap: 0.34, w: 3, d: 3, kind: 'pad', thick: 0.7, ...o }); const l = this.last
    l.top = from.top + up; l.rope = true; this.ropes.push({ deck: l, from })
    return this
  }
  finish(o = {}) { this.pad({ gap: 1.4, w: 4.6, d: 4.6, kind: 'finish', ...o }); return this }
  // Several ways side by side from one wide platform to the next, so that a crowd does not stand in a queue.
  // Each is [metres it needs across, the way itself, without a turn]. Whatever ends too early or too low gets
  // more platforms, until all of them end level.
  lanes(list, { w, d = 7, gap = 1.5, ...o } = {}) {
    const from = this.last, [fx, fz] = AHEAD[this.h], across = list.reduce((n, [room]) => n + room, 0), first = this.decks.length
    const on = e => (e.x - from.x) * fx + (e.z - from.z) * fz + (e === from ? 0 : e.d / 2), low = e => e.top - (e.slope ?? 0), wide = 1 + (this.light - 1) * 0.72, steep = 1 + (this.light - 1) * 0.62
    // The platform they leave from is as wide as all of them, also after a turn.
    const turned = from.h % 2 !== this.h % 2, more = across - (turned ? from.d : from.w)
    if (more > 0) {
      const [ax, az] = AHEAD[from.h]
      if (turned) { from.d += more; from.x += ax * more / 2; from.z += az * more / 2 } else from.w += more
      const east = abs(ax) > 0.5; from.hx = (east ? from.d : from.w) / 2; from.hz = (east ? from.w : from.d) / 2
    }
    let at = -across / 2
    const ends = list.map(([room, told], k) => {
      const side = at + room / 2; at += room; this.lane = k
      this.tip = { ...from, x: from.x - fz * side, z: from.z + fx * side, slope: 0, top: low(from) }
      told(this); return { k, side, tip: this.tip }
    })
    const top = max(...ends.map(e => low(e.tip))), steps = e => ceil((top - low(e.tip) - 0.35) / 0.75), far = max(...ends.map(e => on(e.tip) + max(0, steps(e)) * 2.7))
    for (const e of ends) {
      const rest = far - on(e.tip), up = top - low(e.tip), n = rest < 1.1 ? 0 : max(1, round(rest / 3.7), steps(e)), gap = n && min(1.3 * wide, rest / n * 0.36)
      this.lane = e.k; this.tip = e.tip
      const drift = (e.side - ((e.tip.x - from.x) * -fz + (e.tip.z - from.z) * fx)) / max(1, n)
      for (let i = 0; i < n; i++) this.pad({ gap: gap > 0.6 * wide ? gap / wide : min(0.6, gap), d: rest / n - gap, w: 2.2, up: up > 0 ? up / n / steep : up / n, side: drift })
    }
    // How far along each platform is, in steps of the longest of them.
    const all = ends.map(e => this.decks.slice(first).filter(q => q.lane === e.k)), most = max(...all.map(q => q.length))
    for (const lane of all) lane.forEach((q, i) => { q.go = from.go + (i + 1) / (lane.length + 1) * (most + 1); q.of = list.length; q.from = from.i })
    this.tip = { x: from.x + fx * far, z: from.z + fz * far, hx: 0, hz: 0, top, go: from.go + most }
    this.pad({ gap, w: w ?? max(8, across), d, kind: 'flag', ...o }); delete this.tip.lane; this.tip = null
    return this.marks()
  }

  // Everything is told: into the middle of its place, and what follows from it.
  settle([ox, oy, oz], deep) {
    const { decks } = this, side = (f, k) => f(...decks.map(d => f === max ? d[k] + d['h' + k] : d[k] - d['h' + k]))
    const cx = round((side(min, 'x') + side(max, 'x')) / 2), cz = round((side(min, 'z') + side(max, 'z')) / 2)
    this.size = [side(max, 'x') - side(min, 'x'), side(max, 'z') - side(min, 'z')]
    for (const d of decks) { d.x += ox - cx; d.z += oz - cz; d.top += oy }
    this.floor = min(...decks.map(d => d.top - (d.slope ?? 0))) - deep
    this.high = max(...decks.map(d => d.top))
    this.middle = [ox, oy, oz]
    for (const d of decks) d.free = !decks.some(o => o !== d && o.top < d.top - 0.2 && abs(o.x - d.x) < o.hx + d.hx && abs(o.z - d.z) < o.hz + d.hz)
    const on = d => [d.x - d.hx, d.z - d.hz, d.x + d.hx, d.z + d.hz]
    this.flags = this.flags.map(({ deck: d }, i) => { const [fx, fz] = AHEAD[d.arrow]; const [wide, long] = d.arrow % 2 === d.h % 2 ? [d.w, d.d] : [d.d, d.w]; return { at: [d.x - fx * 0.6, d.top, d.z - fz * 0.6], room: wide < 7 ? null : [wide / 2 - 1.3, long / 2 - 1.3], yaw: d.arrow * PI / 2, on: on(d), pole: [d.x - (fx + -fz) * 1.35, d.z - (fz + fx) * 1.35], deck: d.i, fall: min(...decks.filter(o => o.leg === i).map(o => o.top - (o.slope ?? 0) - abs(o.path?.(0) ? 1 : 0))) - 2.4 } })
    this.goal = { on: on(this.last), high: this.last.top, deck: this.last.i }
    return this
  }
}

// Draws a settled way and all around it, and gives the kit: shapes, solids, ropes, signs.
export function build(way, theme, word, k = new Kit()) {
  const rnd = seeded(word), T = THEMES[theme], C = T.hits
  for (const d of way.decks) {
    const turn = -d.h * 90, how = { thick: d.thick, i: d.i, rnd, small: !!d.small, icy: d.icy && !d.slope, down: d.free ? d.top - way.floor : d.thick + 0.45 }
    if (d.kind === 'float' || d.kind === 'blink') continue
    k.within(d.x, d.top, d.z, turn, k => {
      if (d.slope) {
        const long = hypot(d.d, d.slope), tip = -atan(d.slope / d.d) * 180 / PI
        k.within(0, -d.slope / 2, 0, 0, k => { T.skin(k, d.w, long, { ...how, down: 1.2 }); k.box(0, -0.02, 0, d.w - 0.3, 0.04, long - 0.04, 'glass a8d8f0', { bevel: 0 }); for (const s of [-1, 1]) k.box(s * (d.w / 2 + 0.06), -0.3, 0, 0.18, 0.86, long, C.b, { bevel: 0.05 }).box(s * (d.w / 2 + 0.06), 0.56, 0, 0.2, 0.08, long, C.a, { bevel: 0.03 }) }, { tip })
        return
      }
      T.skin(k, d.w, d.d, how)
      if (d.icy) k.box(0, -0.02, 0, d.w - 0.2, 0.032, d.d - 0.2, 'glass a8d8f0', { bevel: 0 })
      if (d.kind === 'spring') trampoline(k, 0, 0, 0, 2.1, 2.1, d.bounce)
      if (d.kind === 'belt') k.box(0, -0.03, 0, d.w - 0.36, 0.05, d.d - 0.1, '3a3548', { bevel: 0.02 })
      if (d.arrow !== undefined && d.kind !== 'finish') arrows(k, 0, 0.012, 0, -(d.arrow - d.h) * 90 + 180, 2)
      if (d.kind === 'finish') arch(k, 0, 0, d.d / 2 - 0.5, 0, d.w - 0.7, 2.5, 'FINISH', T.flag.split(' ').find(w => /^[0-9a-f]{6}$/.test(w)))
      if (d.rope) {
        // A gallows for the rope, at the near edge.
        const post = C.post, high = 2.5
        for (const s of [-1, 1]) k.box(s * 0.95, 0, d.d / 2 - 0.2, 0.18, high, 0.18, post, { bevel: 0.03 })
        k.box(0, high, d.d / 2 - 0.1, 2.3, 0.2, 0.24, post, { bevel: 0.03 }).box(0, high + 0.02, d.d / 2 + 0.17, 0.16, 0.16, 0.6, post, { bevel: 0.02 })
      }
      if (d.i === 0) arch(k, 0, 0, -d.d / 2 + 0.7, 0, d.w - 0.9, 2.5, 'START', '3d8a4e')
    })
    const box = k.solids
    if (d.slope) {
      const a = d.h % 2 === 0 ? 1 : 0, fwd = AHEAD[d.h][a] > 0, low = d.top - d.slope - d.thick
      box.push([d.x - d.hx, d.z - d.hz, d.x + d.hx, d.z + d.hz, low, d.top, 0, 0, { along: a, points: fwd ? [[0, 0], [d.d, -d.slope]] : [[0, -d.slope], [d.d, 0]] }])
      box[box.length - 1].slick = true
      for (const s of [-1, 1]) {
        const [rx, rz] = [abs(AHEAD[d.h][1]), abs(AHEAD[d.h][0])], x = d.x + rx * s * (d.w / 2 + 0.06), z = d.z + rz * s * (d.w / 2 + 0.06), hx = rx ? 0.09 : d.hx, hz = rx ? d.hz : 0.09
        box.push([x - hx, z - hz, x + hx, z + hz, low, d.top + 0.62, 0, 0, { along: a, points: fwd ? [[0, 0], [d.d, -d.slope]] : [[0, -d.slope], [d.d, 0]] }])
      }
    } else {
      box.push([d.x - d.hx, d.z - d.hz, d.x + d.hx, d.z + d.hz, d.top - d.thick, d.top, 0, 0])
      if (d.icy) box[box.length - 1].slick = true
      if (d.kind === 'belt') { const [fx, fz] = AHEAD[d.h]; way.belts.push({ b: box[box.length - 1], deck: d, speed: [fx * d.speed, 0, fz * d.speed] }) }
    }
  }
  for (const { deck: d, from } of way.ropes) { const [fx, fz] = AHEAD[d.h], x = d.x - fx * (d.d / 2 + 0.26), z = d.z - fz * (d.d / 2 + 0.26); k.vine(x, z, from.top, d.top + 2.5, d.top, [-fx, -fz]) }
  for (const f of way.flags) pole(k, f.pole, f.at[1])
  // The pillars the gloves come out of, and the posts the balls hang from.
  for (const f of way.fists) at(k, f.deck, f.along, k => k.box(f.side * (f.from + 1.2), -0.7, 0, 1.6, 2.4, 1.5, C.post, { bevel: 0.08 }).box(f.side * (f.from + 1.2), 1.7, 0, 1.75, 0.16, 1.65, C.b, { bevel: 0.04 }).box(f.side * (f.from + 1.2), -5.7, 0, 0.7, 5, 0.7, C.post, { bevel: 0.05 }))
  for (const s of way.swings) at(k, s.deck, s.along, k => { for (const t of [-1, 1]) k.bar([t * 3.7, -2.5, 0], [t * 3.3, s.up, 0], 0.13, C.post, 8).ball(t * 3.3, s.up + 0.06, 0, 0.2, C.hub, { sides: 10 }); k.bar([-3.3, s.up, 0], [3.3, s.up, 0], 0.11, C.post, 8) })
  // Big things all around, never in the way.
  const free = (x, z, r) => way.decks.every(d => hypot(max(0, abs(x - d.x) - d.hx), max(0, abs(z - d.z) - d.hz)) > r + 1.6)
  const [sx, sz] = way.size, [ox, , oz] = way.middle, put = []
  for (const [n, r, draw] of T.props) for (let i = 0, tries = 0; i < n && tries < n * 60; tries++) {
    const far = r > 30 ? 1.6 : 1, a = rnd() * 2 * PI, x = r > 30 ? ox + sin(a) * 80 : ox + (rnd() - 0.5) * (sx + 34), z = r > 30 ? oz + cos(a) * 80 : oz + (rnd() - 0.5) * (sz + 34)
    if (r < 30 && !free(x, z, r) || put.some(p => hypot(p[0] - x, p[1] - z) < (p[2] + r) * 0.62 * far)) continue
    put.push([x, z, r]); i++
    const l = way.decks.reduce((a, d) => hypot(d.x - x, d.z - z) < hypot(a.x - x, a.z - z) ? d : a), base = l.top - 0.5
    k.within(x, base, z, 0, k => draw(k, rnd, base - way.floor))
  }
  return k
}
const at = (k, d, along, make) => k.within(d.x + AHEAD[d.h][0] * along, d.top, d.z + AHEAD[d.h][1] * along, -d.h * 90, make)
export { AHEAD }

// ---- The maps -----------------------------------------------------------------
// `par`: seconds of a good run, from the auto-player of tests/parkour.test.js.
export const MAPS = [
  { key: 'sugar', name: 'Sugar Rush', theme: 'candy', stars: 1, par: 25, about: 'Soft landings, sticky paws. Your dentist would like a word.', make: c => c
    .start().hop(4, { gap: 1.2, w: 2.8, d: 2.6 }).stairs(4).pad({ w: 3, d: 3, gap: 0 }).turn(1).hop(3, { gap: 1.4, zig: 0.8 }).flag()
    .float({ side: 1.3, gap: 1.2, w: 2.4, d: 2.2 }).float({ side: -1.3, gap: 1.3, w: 2.4, d: 2.2, late: 0.2 }).pad({ w: 3, d: 3 }).turn(1).spring(2.2).hop(3, { up: 0.3, gap: 1.3 }).flag()
    .beam(5, { w: 0.9 }).pad({ gap: 0.6 }).hop(3, { zig: 0.9 }).finish() },
  { key: 'cavity', name: 'Cavity Canyon', theme: 'candy', stars: 3, par: 36, about: 'Every tile you step on has a filling. Some have none left.', make: c => c
    .start().hop(3, { gap: 2, w: 1.9, d: 1.9, up: 0.35 }).blink(4).flag().turn(-1)
    .balls(3).pad({ gap: 1.6 }).spring(3, { gap: 1.8 }).turn(-1).float({ ahead: 1.3, gap: 2.2 }).float({ rise: 1.1, gap: 1.6, late: 0.3 }).flag()
    .boxers(2).pad({ gap: 1.5 }).turn(1).hop(4, { gap: 2.1, w: 1.6, d: 1.6, zig: 1 }).sweep({ speed: 1.4 }).flag()
    .beam(6, { w: 0.42 }).blink(3, { gap: 1.5, up: 0.4 }).pad({ gap: 1.6 }).wall(1.5).finish() },
  { key: 'blocks', name: 'Bark-a-Block', theme: 'toys', stars: 1, par: 25, about: 'Somebody did not tidy up. Do not step on the small ones.', make: c => c
    .start().hop(3, { gap: 1.1, w: 2.6, d: 2.6, up: 0.25 }).beam(4.5, { w: 1.1 }).pad({ gap: 0.6, w: 3, d: 3 }).turn(-1).wall(0.8, { w: 3 }).wall(0.8, { w: 3 }).hop(2, { gap: 1.5 }).flag()
    .belt(6, 1.5).pad({ gap: 0.8 }).turn(-1).hop(4, { gap: 1.4, zig: 0.9, up: -0.3 }).sweep({ speed: 0.9, high: 0.26 }).flag()
    .spring(2).float({ side: 1.2, gap: 1.2 }).pad({ gap: 1.3 }).finish() },
  { key: 'batteries', name: 'Batteries Not Included', theme: 'toys', stars: 3, par: 34, about: 'These toys run all by themselves. Nobody knows why.', make: c => c
    .start().belt(7, -1.8).hop(2, { gap: 1.9 }).boxers(3).pad({ gap: 1.2 }).turn(1).flag()
    .float({ side: 1.8, pace: 1.5, gap: 1.4 }).float({ side: -1.8, pace: 1.5, gap: 1.5, late: 0.3 }).float({ side: 1.8, pace: 1.5, gap: 1.5, late: 0.6 }).pad({ gap: 1.5 }).turn(1).wall(1.6).wall(1.6).flag()
    .sweep({ speed: -1.6 }).sweep({ speed: 1.6 }).belt(5, -2).turn(-1).pad({ gap: 1.6 }).spring(3.2, { gap: 2 }).flag()
    .balls(3, { w: 0.8 }).hop(3, { gap: 2.2, w: 1.7, d: 1.7, up: 0.4 }).finish() },
  { key: 'breakfast', name: 'Breakfast Dash', theme: 'kitchen', stars: 1, par: 22, about: 'Cheese, toast, sponge, box of flakes. The most important run of the day.', make: c => c
    .start().hop(5, { gap: 1.2, w: 2.6, d: 2.4, zig: 0.7 }).stairs(3).pad({ gap: 0, w: 3, d: 3 }).turn(1).hop(2, { gap: 1.5 }).flag()
    .spring(1.8).turn(1).beam(5, { w: 0.8 }).pad({ gap: 0.6 }).float({ side: 1.4, gap: 1.2, w: 2.2 }).pad({ gap: 1.2 }).flag()
    .belt(6, 1.8).hop(3, { gap: 1.6, up: 0.3 }).finish() },
  { key: 'cooks', name: 'Too Many Cooks', theme: 'kitchen', stars: 3, par: 39, about: 'They all want to help. With rolling pins.', make: c => c
    .start().sweep({ speed: 1.5 }).pad({ gap: 1.6 }).sweep({ speed: -1.7 }).turn(-1).pad({ gap: 1.8 }).flag()
    .boxers(3, { w: 1.3 }).hop(2, { gap: 2.1, up: 0.5 }).belt(7, -2.1).turn(-1).pad({ gap: 1.2 }).flag()
    .blink(5, { up: 0.25 }).pad({ gap: 1.4 }).rope(4).turn(1).pad({ gap: 1.6 }).flag()
    .balls(4, { w: 0.8 }).pad({ gap: 1.8 }).float({ ahead: 1.4, gap: 2.3, pace: 1.3 }).pad({ gap: 2 }).wall(1.5).finish() },
  { key: 'walkies', name: 'Neon Night Walkies', theme: 'neon', stars: 2, par: 26, about: 'The city never sleeps. Neither does a dog at 3 in the morning.', make: c => c
    .start().hop(4, { gap: 1.7, w: 2.1, d: 2.1, zig: 0.8 }).blink(3, { stay: 0.7 }).pad({ gap: 1.3 }).turn(1).flag()
    .spring(2.6).belt(7, 2.6).pad({ gap: 1.7 }).turn(1).float({ rise: 1.2, gap: 1.2 }).float({ rise: -1.2, gap: 1.3, up: 0.4 }).pad({ gap: 1.3, up: 0.3 }).flag()
    .beam(6, { w: 0.6 }).pad({ gap: 0.8 }).sweep({ speed: 1.1 }).turn(-1).hop(3, { gap: 1.8, up: 0.4 }).finish() },
  { key: 'cyber', name: 'Cyber Paws 2077', theme: 'neon', stars: 4, par: 41, about: 'Finally finished. Mostly. Report bugs to the postman.', make: c => c
    .start().blink(4, { stay: 0.5, every: 3.4 }).pad({ gap: 1.7 }).turn(1).float({ side: 2, pace: 1.6, gap: 1.8, w: 1.6, d: 1.6 }).float({ side: -2, pace: 1.6, gap: 1.8, w: 1.6, d: 1.6, late: 0.4 }).pad({ gap: 1.8 }).flag()
    .belt(6, -2.6).belt(6, -2.6).pad({ gap: 1.6 }).turn(-1).boxers(3, { w: 1.2 }).hop(2, { gap: 2.5, w: 1.6, d: 1.6 }).flag()
    .spring(3.4, { gap: 2.2 }).turn(-1).beam(6, { w: 0.36 }).balls(3, { w: 0.6, pace: 2.2 }).pad({ gap: 1.4 }).flag()
    .blink(5, { stay: 0.52, up: 0.45, gap: 1.4 }).pad({ gap: 1.8 }).sweep({ speed: 2 }).pad({ gap: 2.4 }).finish() },
  { key: 'hotpaws', name: 'Hot Paws', theme: 'lava', stars: 2, par: 25, about: 'Stay on the stones. The orange part is not soup.', make: c => c
    .start().hop(5, { gap: 1.6, w: 1.9, d: 1.9, zig: 0.9 }).pad({ gap: 1.2, w: 3, d: 3 }).turn(-1).wall(1.3).hop(2, { gap: 1.8 }).flag()
    .float({ ahead: 1.2, gap: 2, pace: 1.1 }).pad({ gap: 1.9 }).balls(2, { w: 1.1 }).pad({ gap: 1.2 }).turn(-1).flag()
    .stairs(4, 0.32).pad({ gap: 0 }).hop(3, { gap: 2, w: 1.8, d: 1.8, up: -0.4 }).sweep({ speed: 1.2 }).pad({ gap: 1.7 }).finish() },
  { key: 'lava', name: 'The Floor Is Literally Lava', theme: 'lava', stars: 4, par: 38, about: 'You trained for this on the living room sofa.', make: c => c
    .start().hop(4, { gap: 2.4, w: 1.5, d: 1.5, up: 0.3, zig: 0.7 }).float({ rise: 1.4, gap: 1.6, pace: 1.6 }).pad({ gap: 1.8, up: 0.7 }).turn(1).flag()
    .blink(5, { stay: 0.5, every: 3.2, gap: 1.3 }).pad({ gap: 1.6 }).balls(4, { w: 0.6, pace: 2.1 }).turn(1).pad({ gap: 1.4 }).flag()
    .wall(1.6, { d: 1.6 }).wall(1.6, { d: 1.6 }).wall(1.6, { d: 1.6 }).turn(-1).float({ side: 2.2, pace: 1.5, gap: 1.6, w: 1.5, d: 1.5 }).float({ side: 2.2, pace: 1.5, gap: 1.7, w: 1.5, d: 1.5, late: 0.5 }).pad({ gap: 1.7 }).flag()
    .boxers(4, { w: 1.2 }).hop(3, { gap: 2.7, w: 1.6, d: 1.6 }).finish() },
  { key: 'plank', name: 'Walk the Plank', theme: 'pirate', stars: 2, par: 31, about: 'Arrr. Also: ruff. Mind the wet end.', make: c => c
    .start().beam(6, { w: 0.7 }).pad({ gap: 1.4 }).hop(3, { gap: 1.7, zig: 1 }).turn(1).rope(3.6).pad({ gap: 1.5 }).flag()
    .beam(5, { w: 0.55, up: -0.3 }).beam(5, { w: 0.55, gap: 1.2, side: 0.5, up: -0.3 }).pad({ gap: 1.3, up: -0.4 }).turn(1).float({ side: 1.5, gap: 1.3, w: 2.1 }).float({ side: -1.5, gap: 1.4, w: 2.1 }).pad({ gap: 1.3 }).flag()
    .balls(2, { w: 1 }).pad({ gap: 1.4 }).spring(2.4).hop(2, { gap: 1.8, up: -0.4 }).finish() },
  { key: 'barkbeard', name: "Barkbeard's Revenge", theme: 'pirate', stars: 3, par: 43, about: 'He buried the bone. Then he forgot where. Now he is angry.', make: c => c
    .start().rope(4.4).beam(5, { w: 0.45 }).pad({ gap: 1.8 }).turn(-1).balls(3, { w: 0.8 }).pad({ gap: 1.7 }).flag()
    .hop(3, { gap: 2.3, w: 1.6, d: 1.6 }).float({ rise: 1.3, gap: 1.5, pace: 1.4 }).float({ rise: 1.3, gap: 1.5, pace: 1.4, late: 0.5 }).pad({ gap: 1.5 }).turn(-1).rope(4).flag()
    .boxers(2, { w: 1.3 }).beam(6, { w: 0.36, gap: 0.8 }).sweep({ speed: 1.6 }).turn(1).pad({ gap: 2 }).flag()
    .spring(3, { gap: 2.2 }).blink(4, { gap: 1.5 }).pad({ gap: 1.6 }).finish() },
  { key: 'freeze', name: 'Brain Freeze', theme: 'frost', stars: 2, par: 26, about: 'Ice, slides and no brakes. Brains were never the plan.', make: c => c
    .start().hop(3, { gap: 1.5 }).ice(6, { w: 2.6 }).pad({ gap: 1.2 }).turn(1).slide(9, 3).pad({ gap: 0.1, w: 3.4, d: 4.4 }).flag()
    .hop(3, { gap: 1.7, zig: 0.9, up: 0.3 }).ice(4, { w: 2.2, gap: 1.2 }).ice(4, { w: 2.2, gap: 1.4, side: 0.6 }).pad({ gap: 1.4 }).turn(1).flag()
    .spring(2.6).float({ side: 1.4, gap: 1.4 }).pad({ gap: 1.4 }).slide(8, 2.6).pad({ gap: 0.1, w: 3.4, d: 4.6 }).finish() },
  { key: 'slippery', name: 'Slippery When Woof', theme: 'frost', stars: 4, par: 35, about: 'The sign was there. The sign slid off.', make: c => c
    .start().ice(5, { w: 1.7 }).ice(4, { w: 1.7, gap: 1.8, side: 0.7 }).pad({ gap: 1.7 }).turn(-1).blink(4, { stay: 0.55 }).pad({ gap: 1.6 }).flag()
    .slide(10, 3.6).pad({ gap: 0.1, w: 3, d: 3 }).hop(2, { gap: 2.4, w: 1.7, d: 1.7 }).turn(-1).sweep({ speed: 1.5, icy: true }).pad({ gap: 1.8 }).flag()
    .wall(1.6).wall(1.6).beam(6, { w: 0.6, icy: true }).turn(1).pad({ gap: 1.4 }).float({ ahead: 1.6, gap: 2.4, pace: 1.4 }).pad({ gap: 2.2 }).flag()
    .balls(3, { w: 1, icy: true }).pad({ gap: 1.5 }).hop(3, { gap: 2.4, w: 1.6, d: 1.6, up: 0.4 }).finish() },
  { key: 'temple', name: 'Temple of Zoom', theme: 'jungle', stars: 2, par: 28, about: 'Built 2000 years ago by dogs who also could not sit still.', make: c => c
    .start().hop(3, { gap: 1.6, up: 0.4 }).rope(3.4).turn(-1).beam(5, { w: 0.6 }).pad({ gap: 1.4 }).flag()
    .hop(4, { gap: 1.8, w: 1.9, d: 1.9, zig: 1, up: -0.3 }).turn(-1).boxers(2, { w: 1.9 }).pad({ gap: 1.5 }).flag()
    .spiral(5, 1).pad({ gap: 1.5 }).float({ side: 1.4, gap: 1.3 }).pad({ gap: 1.4 }).finish() },
  { key: 'bones', name: 'Indiana Bones', theme: 'jungle', stars: 3, par: 40, about: 'It belongs in a mouth!', make: c => c
    .start().blink(4, { stay: 0.6 }).pad({ gap: 1.5 }).balls(3, { w: 0.8 }).turn(1).pad({ gap: 1.5 }).flag()
    .rope(4).hop(2, { gap: 2.2, w: 1.7, d: 1.7 }).turn(1).boxers(3, { w: 1.4 }).pad({ gap: 1.5 }).flag()
    .sweep({ speed: -1.5 }).hop(3, { gap: 2.3, w: 1.6, d: 1.6, up: 0.4 }).turn(-1).rope(3.6).pad({ gap: 1.8 }).flag()
    .float({ ahead: 1.5, gap: 2.4 }).beam(6, { w: 0.4, gap: 2 }).wall(1.5).finish() },
  { key: 'smallstep', name: 'One Small Step for Dog', theme: 'moon', stars: 1, par: 42, about: 'One giant leap for dogkind. You weigh as much as a biscuit here.', make: c => c
    .start().hop(4, { gap: 1.4, w: 2.8, d: 2.8, up: 0.3 }).turn(1).hop(3, { gap: 1.7, zig: 1 }).flag()
    .wall(1.2).float({ side: 1.5, pace: 0.9, gap: 1.3, w: 2.6, d: 2.4 }).pad({ gap: 1.3 }).turn(1).spring(4).flag()
    .hop(3, { gap: 1.8, up: -0.5 }).sweep({ speed: 0.8 }).pad({ gap: 1.4 }).finish() },
  { key: 'houston', name: 'Houston, We Have a Puddle', theme: 'moon', stars: 3, par: 52, about: 'Somebody should have gone before the start.', make: c => c
    .start().hop(3, { gap: 2.1, w: 1.8, d: 1.8, up: 0.5 }).float({ rise: 2, gap: 1.6, pace: 1 }).pad({ gap: 1.8 }).turn(-1).flag()
    .spring(6, { gap: 3 }).blink(4, { gap: 1.6, every: 5, up: 0.4 }).pad({ gap: 1.6 }).turn(-1).flag()
    .balls(3, { w: 0.9 }).wall(1.5).hop(3, { gap: 2.3, w: 1.7, d: 1.7, zig: 1.2, up: 0.5 }).turn(1).flag()
    .sweep({ speed: 1.3 }).float({ ahead: 2, gap: 2.2, pace: 1 }).pad({ gap: 2 }).finish() },
  { key: 'shhh', name: 'Shhh!', theme: 'library', stars: 1, par: 22, about: 'Quiet, please. The librarian is a cat.', make: c => c
    .start().hop(4, { gap: 1.2, w: 2.6, d: 2.2, up: 0.3 }).stairs(3).pad({ gap: 0, w: 3, d: 3 }).turn(-1).beam(5, { w: 0.9 }).pad({ gap: 0.6 }).flag()
    .hop(3, { gap: 1.5, zig: 0.8, up: -0.3 }).turn(-1).wall(0.8).float({ rise: 0.9, gap: 1.1, w: 2.2, d: 2.2, pace: 1 }).pad({ gap: 1.2 }).flag()
    .spring(2).hop(3, { gap: 1.4 }).finish() },
  { key: 'overdue', name: 'Overdue', theme: 'library', stars: 4, par: 40, about: 'That book was due in 1987. Run.', make: c => c
    .start().hop(4, { gap: 2.3, w: 1.4, d: 1.4, up: 0.5 }).turn(1).blink(4, { stay: 0.5, every: 3.6, up: 0.3 }).pad({ gap: 1.6 }).flag()
    .spiral(8, 1, { gap: 1.7, w: 1.6, d: 1.6, up: 0.78 }).pad({ gap: 1.8 }).flag()
    .balls(3, { w: 0.6 }).float({ side: 2, pace: 1.6, gap: 1.6, w: 1.6, d: 1.6 }).pad({ gap: 1.7 }).turn(-1).rope(4).flag()
    .boxers(3, { w: 1.2 }).hop(3, { gap: 2.7, w: 1.6, d: 1.6 }).sweep({ speed: 1.9 }).finish() },
  { key: 'roof', name: 'Roof! Roof!', theme: 'roofs', stars: 2, par: 22, about: 'Said the dog, and jumped from the baker to the bank.', make: c => c
    .start().hop(2, { gap: 1.8, w: 3.6, d: 3.6, up: 0.4 }).beam(4.5, { w: 0.8, gap: 0.4 }).pad({ gap: 0.4, w: 4, d: 4 }).turn(1).wall(1.4, { w: 3.6, d: 3.6 }).pad({ gap: 2, w: 3.4, d: 3.4, up: -0.6 }).flag()
    .float({ rise: 1.3, gap: 1.2, w: 2.2, d: 2.2 }).pad({ gap: 1.3, up: 0.8, w: 3.6, d: 3.6 }).turn(1).hop(3, { gap: 2, w: 3, d: 2.8, up: -0.5, zig: 1 }).flag()
    .spring(2.8).beam(6, { w: 0.6 }).pad({ gap: 0.8, w: 3.4, d: 3.4 }).finish() },
  { key: 'postman', name: "Postman's Nightmare", theme: 'roofs', stars: 4, par: 39, about: 'He took the roofs to avoid you. Cute.', make: c => c
    .start().hop(3, { gap: 2.6, w: 2.6, d: 2.4, up: 0.4 }).turn(-1).wall(1.7).beam(6, { w: 0.4 }).pad({ gap: 1.8 }).flag()
    .float({ side: 2.2, pace: 1.4, gap: 1.6, w: 1.7, d: 1.7 }).float({ rise: 1.4, pace: 1.5, gap: 1.6, w: 1.7, d: 1.7 }).pad({ gap: 1.8, up: 0.5 }).turn(-1).boxers(3, { w: 1.3 }).pad({ gap: 2 }).flag()
    .rope(4.6).hop(2, { gap: 2.7, w: 2, d: 2 }).balls(3, { w: 0.7, pace: 2.1 }).turn(1).pad({ gap: 1.8 }).flag()
    .blink(4, { stay: 0.5, every: 3.4, gap: 1.5 }).spring(3.4, { gap: 2.4, before: 1.6 }).pad({ gap: 2.7 }).finish() },
  { key: 'ticktock', name: 'Tick Tock Trot', theme: 'clock', stars: 2, par: 26, about: 'Everything here goes round, up, down or off.', make: c => c
    .start().hop(3, { gap: 1.6 }).sweep({ speed: 1 }).pad({ gap: 1.4 }).turn(1).float({ rise: 1.2, gap: 1.2 }).float({ rise: 1.2, gap: 1.3, late: 0.5 }).pad({ gap: 1.4 }).flag()
    .blink(4, { stay: 0.66 }).pad({ gap: 1.4 }).turn(1).belt(6, -1.6).hop(2, { gap: 1.8, up: 0.5 }).flag()
    .float({ round: 1.5, gap: 2, pace: 0.9 }).pad({ gap: 2 }).balls(2, { w: 1 }).pad({ gap: 1.3 }).finish() },
  { key: 'outoftime', name: 'Out of Time', theme: 'clock', stars: 5, par: 46, about: 'The hardest one. The clock is not on your side. It is not on any side.', make: c => c
    .start().blink(5, { stay: 0.46, every: 3.2, gap: 1.4 }).pad({ gap: 1.7 }).turn(-1).float({ round: 1.6, gap: 2.3, pace: 1.2, w: 1.6, d: 1.6 }).pad({ gap: 2.2 }).sweep({ speed: 2.1 }).flag()
    .wall(1.7, { d: 1.5 }).wall(1.7, { d: 1.5 }).beam(7, { w: 0.34 }).turn(-1).balls(4, { w: 0.55, pace: 2.2 }).pad({ gap: 1.8 }).flag()
    .belt(6, -2.8).boxers(4, { w: 1.1 }).hop(2, { gap: 2.9, w: 1.5, d: 1.5 }).turn(1).flag()
    .spiral(6, -1, { gap: 1.8, w: 1.5, d: 1.5, up: 0.8 }).pad({ gap: 2 }).flag()
    .float({ side: 2.4, pace: 1.7, gap: 1.7, w: 1.5, d: 1.5 }).float({ side: -2.4, pace: 1.7, gap: 1.8, w: 1.5, d: 1.5, late: 0.35 }).blink(3, { stay: 0.45, every: 3, gap: 1.6, up: 0.4 }).pad({ gap: 1.8 }).finish() },
  // For a crowd: wide platforms, and several ways side by side. Twenty have room on each of them.
  { key: 'walkies20', name: 'Walkies for Twenty', theme: 'toys', stars: 1, par: 38, crowd: 20, about: 'One dog is a walk. Twenty dogs are a parade.', make: c => c
    .start({ w: 17, d: 8 })
    .lanes([[5.5, c => c.hop(4, { gap: 1.2, w: 2.8, d: 2.6 })], [5.5, c => c.beam(5, { w: 1.1 }).pad({ gap: 0.7 }).beam(5, { w: 1.1 })], [5.5, c => c.hop(5, { gap: 1.3, zig: 0.9, w: 2.4 })]])
    .lanes([[5, c => c.belt(7, 1.6).pad({ gap: 1 }).belt(5, 1.6)], [6, c => c.sweep({ speed: 0.9, high: 0.26 }).hop(2, { gap: 1.3 })], [5, c => c.stairs(4).hop(3, { gap: 1.3 })]]).turn(1)
    .lanes([[6.5, c => c.float({ side: 1.3, gap: 1.2, w: 2.6, d: 2.4 }).float({ side: -1.3, gap: 1.3, w: 2.6, d: 2.4, late: 0.3 }).pad()], [5, c => c.hop(3, { gap: 1.5, up: 0.4 })], [5, c => c.spring(2).hop(2, { gap: 1.4 })]]).turn(1)
    .lanes([[8, c => c.slide(10, 3, { w: 6 })], [8, c => c.slide(10, 3, { w: 6 })]], { gap: 0.1 })
    .sweep({ w: 13, d: 13, speed: 0.55, high: 0.26 })
    .lanes([[4.5, c => c.hop(4, { gap: 1.4, zig: 0.8 })], [4.5, c => c.blink(5, { lag: 0.8, stay: 0.72 })], [4.5, c => c.beam(6, { w: 0.9 }).pad({ gap: 0.7 })]]).finish({ w: 13, d: 7 }) },
  { key: 'buffet', name: 'All You Can Leap', theme: 'kitchen', stars: 2, par: 44, crowd: 20, about: 'Open buffet. Twenty paws at every plate, and somebody is swinging the pasta.', make: c => c
    .start({ w: 18, d: 8 })
    .lanes([[5, c => c.stairs(5).hop(3, { gap: 1.5 })], [6, c => c.sweep({ speed: 1.1 }).pad({ gap: 1.5 }).sweep({ speed: -1.1 })], [6, c => c.hop(5, { gap: 1.7, w: 2, d: 2, zig: 1, up: 0.25 })]])
    .lanes([[8.6, c => c.balls(3, { w: 1.3 }).pad({ gap: 1.2 })], [8.6, c => c.boxers(3, { w: 1.8 }).pad({ gap: 1.4 })]]).turn(-1)
    .lanes([[3, c => c.blink(6, { lag: 0.8, late: 0, stay: 0.68 })], [3, c => c.blink(6, { lag: 0.8, late: 0.33, stay: 0.68 })], [3, c => c.blink(6, { lag: 0.8, late: 0.66, stay: 0.68 })], [5, c => c.belt(7, -1.4).pad({ gap: 1.3 }).belt(6, -1.4)]]).turn(-1)
    .lanes([[5, c => c.rope(3.6).hop(2, { gap: 1.6 })], [5, c => c.wall(1.3).wall(1.3).hop(3, { gap: 1.5 })], [5, c => c.spring(3).hop(2, { gap: 1.7 })]])
    .sweep({ w: 13, d: 13, speed: 0.75 })
    .lanes([[6.5, c => c.float({ side: 1.5, gap: 1.4, w: 2.2 }).float({ side: 1.5, gap: 1.4, w: 2.2, late: 0.5 }).pad()], [4.5, c => c.beam(7, { w: 0.6 }).pad({ gap: 0.8 })], [5, c => c.hop(4, { gap: 1.9, up: -0.4 })]]).finish({ w: 14, d: 7 }) },
  { key: 'stampede', name: 'Stampede!', theme: 'jungle', stars: 2, par: 54, crowd: 20, about: 'Somebody yelled "squirrel". There was no squirrel.', make: c => c
    .start({ w: 18, d: 8 })
    .lanes([[5, c => c.hop(5, { gap: 1.8, zig: 1, w: 2 })], [5, c => c.beam(6, { w: 0.7 }).beam(6, { w: 0.7, gap: 1.3 })], [7.5, c => c.boxers(3, { w: 1.9 }).pad({ gap: 1.4 })]])
    .lanes([[5, c => c.rope(4).hop(2, { gap: 1.6 })], [5, c => c.rope(4).hop(2, { gap: 1.6 })], [5, c => c.hop(6, { gap: 1.4, up: 0.66, w: 2, d: 2 })]]).turn(1)
    .lanes([[8.6, c => c.balls(4, { w: 1.2 })], [6.5, c => c.float({ side: 1.6, gap: 1.4 }).float({ side: -1.6, gap: 1.5 }).float({ side: 1.6, gap: 1.5 }).pad()]]).turn(1)
    .lanes([[5, c => c.hop(4, { gap: 2, up: -0.5, zig: 0.8 })], [5, c => c.stairs(3).beam(5, { w: 0.7 }).hop(2, { gap: 1.6 })], [5, c => c.blink(5, { lag: 0.8, stay: 0.66 })]])
    .lanes([[6, c => c.sweep({ speed: 1.2 }).hop(2, { gap: 1.7 })], [6, c => c.sweep({ speed: -1.2 }).hop(2, { gap: 1.7 })], [5, c => c.spring(2.6).pad({ gap: 1.6 })]]).turn(-1)
    .lanes([[5, c => c.hop(4, { gap: 1.9 })], [5, c => c.belt(6, -1.7).pad().belt(5, -1.7)], [5, c => c.hop(4, { gap: 1.9, zig: 1 })]]).finish({ w: 14, d: 7 }) },
  { key: 'letitslide', name: 'Let It Slide', theme: 'frost', stars: 2, par: 40, crowd: 20, about: 'Up is work. Down is twenty dogs and no brakes.', make: c => c
    .start({ w: 18, d: 8 })
    .lanes([[5, c => c.stairs(6).hop(2, { gap: 1.4 }).stairs(4)], [5, c => c.wall(1.3).hop(2, { gap: 1.4 }).wall(1.3)], [5, c => c.hop(5, { gap: 1.4, up: 0.6 })]])
    .lanes([[5, c => c.spring(3).hop(2, { gap: 1.5 })], [5, c => c.rope(3.6).hop(2, { gap: 1.5 })], [5, c => c.hop(6, { gap: 1.3, up: 0.6, w: 2, d: 2 })]]).turn(1)
    .lanes([[6.5, c => c.slide(16, 6, { w: 5 })], [6.5, c => c.slide(16, 6, { w: 5 })]], { gap: 0.1, d: 9 }).turn(1)
    .lanes([[5, c => c.ice(6, { w: 2.4 }).ice(5, { w: 2.2, gap: 1.4 })], [6, c => c.sweep({ speed: 1, icy: true }).pad({ gap: 1.5 }).ice(4)], [5, c => c.hop(4, { gap: 1.8, w: 2, d: 2 })]])
    .lanes([[6.5, c => c.float({ side: 1.5, gap: 1.4, w: 2.4 }).pad({ gap: 1.4 }).ice(5)], [5, c => c.blink(5, { lag: 0.8, stay: 0.66 })], [5, c => c.beam(7, { w: 0.8, icy: true }).pad()]]).turn(-1)
    .lanes([[6.5, c => c.slide(12, 4, { w: 5 })], [6.5, c => c.slide(12, 4, { w: 5 })]], { gap: 0.1, d: 8 }).finish({ w: 13, d: 8 }) },
  { key: 'armada', name: 'Twenty Dogs on a Dead Man\'s Chest', theme: 'pirate', stars: 3, par: 46, crowd: 20, about: 'Yo ho ho and a bottle of gravy.', make: c => c
    .start({ w: 18, d: 8 })
    .lanes([[5, c => c.beam(6, { w: 0.5 }).pad({ gap: 1.7 }).beam(5, { w: 0.5 })], [5, c => c.hop(4, { gap: 2.2, w: 1.8, d: 1.8, zig: 0.9 })], [7, c => c.float({ side: 1.9, gap: 1.5, w: 1.9 }).float({ side: -1.9, gap: 1.6, w: 1.9 }).pad({ gap: 1.5 })]])
    .lanes([[5, c => c.rope(4.4).pad({ gap: 1.8 })], [5, c => c.rope(4.4).pad({ gap: 1.8 })], [5, c => c.wall(1.5).wall(1.5).wall(1.4).pad({ gap: 1.8 })]]).turn(-1)
    .lanes([[8.6, c => c.balls(4, { w: 0.8 }).pad({ gap: 1.6 })], [8.6, c => c.boxers(4, { w: 1.3 }).pad({ gap: 1.7 })]])
    .lanes([[5, c => c.hop(4, { gap: 2.3, up: -0.5, w: 1.8, d: 1.8 })], [5, c => c.beam(6, { w: 0.4, up: -0.3 }).pad({ gap: 1.8 }).pad({ gap: 1.8, up: -0.6 })], [5, c => c.blink(5, { lag: 0.8, stay: 0.58, gap: 1.4 })]]).turn(-1)
    .sweep({ w: 13, d: 13, speed: 0.9 })
    .lanes([[6, c => c.sweep({ speed: 1.5 }).pad({ gap: 1.8 }).pad({ gap: 1.8 })], [5, c => c.spring(3, { gap: 2 }).pad({ gap: 1.8 })], [6, c => c.float({ ahead: 1.3, gap: 2.3 }).pad({ gap: 2 }).float({ ahead: 1.3, gap: 2.2 })]]).finish({ w: 15, d: 7 }) },
  { key: 'rushhour', name: 'Rush Hour', theme: 'roofs', stars: 3, par: 55, crowd: 20, about: 'Take the roofs, they said. There will be no traffic, they said.', make: c => c
    .start({ w: 18, d: 8 })
    .lanes([[6, c => c.hop(3, { gap: 2.3, w: 3, d: 2.8, up: 0.4 })], [5, c => c.beam(7, { w: 0.55 }).pad({ gap: 1.6 })], [5, c => c.wall(1.5).pad({ gap: 1.8 }).pad({ gap: 2 })]])
    .lanes([[7.5, c => c.boxers(4, { w: 1.5 })], [7.5, c => c.boxers(4, { w: 1.5 })]]).turn(1)
    .lanes([[3, c => c.blink(6, { lag: 0.8, stay: 0.58, late: 0 })], [3, c => c.blink(6, { lag: 0.8, stay: 0.58, late: 0.25 })], [3, c => c.blink(6, { lag: 0.8, stay: 0.58, late: 0.5 })], [3, c => c.blink(6, { lag: 0.8, stay: 0.58, late: 0.75 })]])
    .sweep({ w: 14, d: 14, speed: 0.95 }).pad({ w: 14, d: 4, gap: 1.6 }).turn(1)
    .lanes([[5, c => c.rope(4.4).pad({ gap: 2 })], [5, c => c.spring(3.6, { gap: 2 }).pad({ gap: 1.8 })], [6, c => c.float({ rise: 1.4, gap: 1.6 }).pad({ gap: 1.6, up: 1 }).wall(1.4)]])
    .lanes([[5, c => c.hop(4, { gap: 2.4, w: 2, d: 2, up: -0.5 })], [8.6, c => c.balls(4, { w: 0.9, pace: 2 })]]).turn(-1)
    .lanes([[5, c => c.belt(6, -2.2).pad({ gap: 1.6 }).belt(5, -2.2)], [6.5, c => c.float({ side: 1.9, gap: 1.6, pace: 1.4 }).float({ side: 1.9, gap: 1.6, pace: 1.4, late: 0.5 }).pad({ gap: 1.6 })], [5, c => c.hop(4, { gap: 2.4, w: 2, d: 2 })]]).finish({ w: 15, d: 7 }) },
  { key: 'meltdown', name: 'Group Meltdown', theme: 'lava', stars: 4, par: 40, crowd: 20, about: 'Twenty friends go in. Twenty excuses come out.', make: c => c
    .start({ w: 18, d: 8 })
    .lanes([[5, c => c.hop(5, { gap: 2.4, w: 1.6, d: 1.6, up: 0.3 })], [3.4, c => c.blink(6, { lag: 0.8, stay: 0.5, every: 3.4 })], [3.4, c => c.blink(6, { lag: 0.8, stay: 0.5, every: 3.4, late: 0.5 })], [5, c => c.beam(7, { w: 0.4 }).pad({ gap: 1.8 })]])
    .lanes([[8.6, c => c.balls(4, { w: 0.65, pace: 2.1 }).pad({ gap: 1.5 })], [8.6, c => c.boxers(4, { w: 1.2 }).pad({ gap: 1.8 })]]).turn(-1)
    .lanes([[5, c => c.wall(1.6, { d: 1.7 }).wall(1.6, { d: 1.7 }).wall(1.6, { d: 1.7 })], [5, c => c.rope(4.8)], [5, c => c.spring(3.4, { gap: 2 }).pad({ gap: 1.8, up: 0.8 })]])
    .sweep({ w: 14, d: 14, speed: 1.2 }).turn(-1)
    .lanes([[7, c => c.float({ side: 2.1, pace: 1.5, gap: 1.6, w: 1.6, d: 1.6 }).float({ side: -2.1, pace: 1.5, gap: 1.7, w: 1.6, d: 1.6, late: 0.4 }).pad({ gap: 1.7 })], [6, c => c.sweep({ speed: 1.9 }).pad({ gap: 2.2 }).pad({ gap: 2.2 })], [5, c => c.belt(6, -2.6).belt(6, -2.6)]])
    .lanes([[5, c => c.hop(4, { gap: 2.7, w: 1.7, d: 1.7 })], [5, c => c.blink(5, { lag: 0.8, stay: 0.5, every: 3.2, gap: 1.4 })], [5, c => c.beam(5, { w: 0.36 }).beam(5, { w: 0.36, gap: 1.6 })]]).finish({ w: 15, d: 7 }) },
  { key: 'space', name: 'Space for Everybody', theme: 'moon', stars: 2, par: 71, crowd: 20, about: 'There is a lot of it. Bring your friends and a jacket.', make: c => c
    .start({ w: 18, d: 8 })
    .lanes([[5, c => c.hop(4, { gap: 1.6, up: 0.4, w: 2.6, d: 2.6 })], [5, c => c.wall(1.3).pad({ gap: 1.6 }).pad({ gap: 1.6 })], [6.5, c => c.float({ side: 1.5, pace: 0.8, gap: 1.3, w: 2.6, d: 2.4 }).pad({ gap: 1.4 })]])
    .lanes([[5, c => c.spring(4.5, { gap: 2 })], [5, c => c.spring(4.5, { gap: 2 })], [5, c => c.spring(4.5, { gap: 2 })]]).turn(1)
    .sweep({ w: 14, d: 14, speed: 0.6 })
    .lanes([[5, c => c.hop(4, { gap: 2, up: -0.6 })], [8.6, c => c.balls(3, { w: 1.2, pace: 1.5 }).pad({ gap: 1.4 })]]).turn(1)
    .lanes([[3.2, c => c.blink(5, { every: 5, late: 0 })], [3.2, c => c.blink(5, { every: 5, late: 0.33 })], [3.2, c => c.blink(5, { every: 5, late: 0.66 })], [6, c => c.sweep({ speed: 0.9 }).pad({ gap: 1.6 })]])
    .lanes([[5, c => c.hop(4, { gap: 2, zig: 1.2 })], [5, c => c.pad({ gap: 1.6 }).beam(7, { w: 0.9 }).pad({ gap: 1 })], [6.5, c => c.float({ rise: 1.6, gap: 1.5, pace: 0.9, w: 2.4, d: 2.4 }).pad({ gap: 1.5 })]]).finish({ w: 15, d: 7 }) }
]
// The first two dozen stand together, then come the race tracks and the fields.
MAPS.forEach((m, i) => { m.place = placeOf(i < 24 ? i : 30 + i) })
export function layOut(map) {
  const T = THEMES[map.theme], way = new Way(T.g)
  map.make(way)
  return way.settle(map.place, T.deep)
}

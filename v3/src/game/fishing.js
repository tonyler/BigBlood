import { HALF, pool, shore } from '../world/terrain.js'
import { nearest, ponds, river } from '../world/lands.js'
import { below, mere } from '../world/under.js'
import { FISH } from './fishes.js'

// Gone Fishing: what the rod, the water and the fish do. The referee plays it for everybody in a valley, and a page
// without one plays it by itself, so both use the same `Waters`. Only the pulling in, where every moment counts, is
// done on the page of whoever holds the rod: `Fight`.
const { abs, floor, hypot, max, min, random, round } = Math
export const ROD = 'Fishing rod'
export const CAST = {
  near: 3, far: 12,                    // metres a line flies, hardly and fully drawn back
  down: 14, up: 1.5,                   // metres the water may lie below and above the paws
  walks: 16,                           // metres from the float at which the line comes in
  draws: 1.1                           // seconds to draw back fully
}
export const BITES = {
  first: 2.4, most: 7.5,               // seconds until a fish comes: at least, and how much more at most
  nibbles: 2, apart: [0.9, 1.7],       // it may only taste the bait, so many times, so many seconds apart
  sharp: 0.9,                          // seconds in which pulling at a nibble was too early
  open: 1.35,                          // seconds to answer a real bite
  fight: 90                            // seconds after which it has had enough
}
export const SHARE = { common: 60, uncommon: 28, rare: 10, legend: 2 }
const STRONG = { common: 0.25, uncommon: 0.45, rare: 0.7, legend: 1 }
export const strong = n => STRONG[FISH[n].rare]

// Which water lies at x, z for somebody at height y, and how high: null where there is none to fish in.
export function waters(x, z, y) {
  if (!(shore(x, z, y) < 0.85)) return null
  const own = abs(x) < HALF && abs(z) < HALF, level = pool(x, z, y)
  if (!own && below(x, z, y)) return mere(x, z) === null ? null : { where: 'cave', y: level }
  return { where: own ? 'lake' : river(x, z) < 3 ? 'river' : ponds(x, z) < 3 ? 'lake' : 'sea', y: level }
}
// Can a line be thrown from there to here?
export function reaches(from, [x, y, z], more = 0) {
  return hypot(nearest(x, from.x) - from.x, nearest(z, from.z) - from.z) < CAST.far + 1 + more && y > from.foot - CAST.down - more && y < from.foot + CAST.up + more
}
// What bites there, and how long it is in centimetres.
export function picks(where, chance = random) {
  const here = FISH.map((f, n) => [f, n]).filter(([f]) => f.where === where)
  const many = {}
  for (const [f] of here) many[f.rare] = (many[f.rare] ?? 0) + 1
  const share = ([f]) => SHARE[f.rare] / many[f.rare]
  let left = chance() * here.reduce((s, h) => s + share(h), 0)
  const [f, n] = here.find(h => (left -= share(h)) < 0) ?? here[0], [least, most] = f.cm
  return { n, cm: round((least + (most - least) * chance()) * 10) / 10 }
}
export const long = cm => cm >= 100 ? (cm / 100).toFixed(2) + ' m' : cm.toFixed(cm < 10 ? 1 : 0) + ' cm'

// ---- All the lines that are out in one valley ----
// `tell(id, m)` says something to one of them, `all(m)` to everybody.
export class Waters {
  constructor(tell, all, chance = random) { Object.assign(this, { tell, all, chance, lines: new Map(), best: null }) }
  // A line that is out, as somebody hears of it who has only just come.
  greets(id) { for (const [who, l] of this.lines) this.tell(id, { k: l.k === 'fight' ? 'fight' : 'out', id: who, at: l.at, ...l.k === 'fight' && { s: strong(l.n) } }); if (this.best) this.tell(id, { k: 'best', best: this.best }) }
  // `at`: where the float lies. `far`: how far from the paws.
  cast(id, at, where, far, now) {
    const { chance } = this, nibbles = floor(chance() * (BITES.nibbles + 1))
    this.lines.set(id, { at, where, far, k: 'wait', nibbles, next: now + BITES.first + chance() * BITES.most, tasted: -9, since: now })
    this.all({ k: 'out', id, at })
  }
  // The rod is pulled up. `late`: seconds its words took, and how long a page may take to see the bite.
  hook(id, now, late = 0) {
    const l = this.lines.get(id)
    if (!l || l.k === 'fight') return
    if (l.k === 'wait') { this.in(id, now - l.tasted < BITES.sharp + late ? 'early' : ''); return }
    Object.assign(l, { k: 'fight', since: now })
    this.all({ k: 'fight', id, s: strong(l.n), far: l.far })
  }
  // It says it has it in its paws. No fish comes in faster than the line can be wound up.
  landed(id, now) {
    const l = this.lines.get(id)
    if (!l || l.k !== 'fight') return null
    if (now - l.since < shortest(strong(l.n), l.far) * 0.9) { this.in(id, 'away'); return null }
    this.lines.delete(id)
    const { n, cm } = l, day = floor(now / 86400), best = this.best?.day !== day || cm > this.best.cm
    if (best) this.best = { day, n, cm, id }
    this.all({ k: 'catch', id, n, cm, best })
    return { n, cm }
  }
  // The line comes in with nothing on it. `why`: early, late, snap, away, or nothing at all.
  in(id, why = '') { if (this.lines.delete(id)) this.all({ k: 'in', id, why }) }
  step(now, late = 0) {
    for (const [id, l] of this.lines) {
      if (l.k === 'fight') { if (now - l.since > BITES.fight) this.in(id, 'away'); continue }
      if (now < l.next) continue
      if (l.k === 'bite') { this.in(id, 'late'); continue }
      if (l.nibbles > 0) { const [a, b] = BITES.apart; l.nibbles--; l.tasted = now; l.next = now + a + (b - a) * this.chance(); this.all({ k: 'nibble', id }); continue }
      Object.assign(l, picks(l.where, this.chance), { k: 'bite', next: now + BITES.open + late })
      this.all({ k: 'bite', id })
    }
  }
}

// ---- Pulling it in ----
// Wind while the fish rests, let go while it pulls. `tight` is how much the line has to bear: at 1 it snaps, and when it
// hangs loose too long the fish is off. `far` are the metres that are left.
const winds = s => 2.1 / (1 + 1.1 * s), HERE = 1.2
export const shortest = (s, far) => max(0, far - HERE) / winds(s)
export class Fight {
  constructor(s, far, chance = random) { Object.assign(this, { s, far, chance, tight: 0.3, pulls: false, left: 0.8 + chance(), loose: 0, done: '' }) }
  update(dt, wind) {
    const { s } = this
    if (this.done) return
    if ((this.left -= dt) < 0) { this.pulls = !this.pulls; this.left = this.pulls ? 0.7 + (0.5 + 0.5 * s) * this.chance() : 1.2 + 1.2 * this.chance() }
    if (wind && !this.pulls) { this.far -= winds(s) * dt; this.tight += 0.1 * dt } else if (wind) this.tight += (0.45 + 0.6 * s) * dt
    else { this.tight -= (this.pulls ? 0.35 : 0.5) * dt; if (this.pulls) this.far = min(CAST.walks - 1, this.far + (0.15 + 0.3 * s) * dt) }
    this.tight = max(0, this.tight)
    this.loose = this.tight < 0.04 ? this.loose + dt : 0
    this.done = this.tight >= 1 ? 'snap' : this.loose > 2.2 ? 'away' : this.far <= HERE ? 'here' : ''
  }
}

// ---- The book: number of the fish -> [how many, the longest in centimetres] ----
const fine = (n, v) => Object.hasOwn(FISH, n) && Array.isArray(v) && Number.isInteger(v[0]) && v[0] > 0 && v[0] < 1e6 && v[1] >= FISH[n].cm[0] && v[1] <= FISH[n].cm[1]
export const book = raw => Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([n, v]) => fine(n, v)).map(([n, v]) => [n, [v[0], v[1]]]))
export function enters(all, { n, cm }, times = 1) { const was = all[n]; all[n] = [(was?.[0] ?? 0) + times, max(was?.[1] ?? 0, cm)]; return all }

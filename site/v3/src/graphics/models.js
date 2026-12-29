import { BufferAttribute, BufferGeometry, Ray, SphereGeometry, Vector3 } from '../../vendor/three.core.js'
import { dice } from './textures.js'

// Shapes that are planted many times over.
const { sin, cos, PI, sqrt } = Math
function build(index, attributes) {
  const g = new BufferGeometry()
  for (const [name, [data, size]] of Object.entries(attributes)) g.setAttribute(name, new BufferAttribute(new Float32Array(data), size))
  g.setIndex(index)
  return g
}

// A lobe of a crown: leaf cards seated around a dark leafy core. `seat` holds a card's
// direction and size; size 0 marks the core, whose `position` is a point on a unit ball.
//
// THE RULE: a crown never changes at once. LEAVES are its shapes from fine to plain: how many cards, how
// big, and its core. The cards of a plainer one are among those of the finer one, at the same seats. On the
// way there (see `leaves` in valley.js) the shader lets those that go shrink away, `position.z` 2 and
// more, lets the others grow by GROWS, and flattens the core to the plainer one, which lies in its `seat`.
// So at the moment when one takes the other's place they look the same. See tests/leaves.test.js.
export const LEAVES = [[46, 0.38, [12, 8]], [18, 0.56, [10, 6]], [9, 0.74, [8, 5]], [6, 0.92, [5, 3]]], GROWS = 0.18
// The seats, those that stay longest first: the first 6, 9 and 18 leave no larger gap than as many would that are
// spread evenly for themselves (55, 53 and 35 degrees; found by trying).
const STAY = [7, 3, 41, 26, 37, 22, 28, 27, 1, 16, 19, 5, 25, 12, 39, 23, 21, 43]
const SEATS = (() => {
  const n = LEAVES[0][0], roll = dice(5), all = Array.from({ length: n }, (_, j) => { const y = 1 - 2 * (j + 0.5) / n, r = sqrt(1 - y * y), a = j * 2.39996; return [r * sin(a), y, r * cos(a), roll()] })
  return [...STAY.map(j => all[j]), ...all.filter((_, j) => !STAY.includes(j))]
})()
// Where the lines from the middle through these points meet a ball of fewer pieces.
function onto(p, [a, b]) {
  const ball = new SphereGeometry(1, a, b), q = ball.attributes.position, e = ball.index.array, ray = new Ray(), hit = new Vector3(), corner = k => new Vector3().fromBufferAttribute(q, k), out = []
  for (let k = 0; k < p.count; k++) {
    ray.direction.fromBufferAttribute(p, k).normalize()
    let best = ray.direction.clone()
    for (let j = 0; j < e.length; j += 3) if (ray.intersectTriangle(corner(e[j]), corner(e[j + 1]), corner(e[j + 2]), false, hit) && (best.length() > 0.99999 || hit.length() > best.length())) best = hit.clone()
    out.push(best.x, best.y, best.z, 0)
  }
  return out
}
export function puff(cards, size, core, next) {
  const position = [], seat = [], index = []
  const ball = new SphereGeometry(1, core[0], core[1]), p = ball.attributes.position
  position.push(...p.array); seat.push(...onto(p, next?.[2] ?? core))
  index.push(...ball.index.array)
  SEATS.slice(0, cards).forEach(([x, y, z, turn], j) => {
    const k = position.length / 3
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { position.push(u, v, turn + (next && j >= next[0] ? 2 : 0)); seat.push(x, y, z, size) }
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
  })
  return build(index, { position: [position, 3], seat: [seat, 4] })
}
export const puffs = () => LEAVES.map(([cards, size, core], k) => puff(cards, size, core, LEAVES[k + 1]))

// Trunks, limbs, roots and logs: [turn 0..1, along -1..1, 2 on the wall / 1 and 0 on the end caps].
export function tube(sides, rings, caps) {
  const position = [], index = [], n = sides + 1
  for (let j = 0; j <= rings; j++) for (let k = 0; k < n; k++) position.push(k / sides, j / rings * 2 - 1, 2)
  for (let j = 0; j < rings; j++) for (let k = 0; k < sides; k++) { const a = j * n + k; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
  if (caps) for (const end of [-1, 1]) {
    const middle = position.length / 3
    position.push(0, end, 0)
    for (let k = 0; k < n; k++) position.push(k / sides, end, 1)
    for (let k = 0; k < sides; k++) index.push(middle, middle + 1 + k, middle + 2 + k)
  }
  return build(index, { position: [position, 3] })
}

// A boulder cut by flat planes, with a bevel along each edge. `worn` rises to 1 at the edges.
export function rock(seed, count = 15) {
  const roll = dice(seed), planes = []
  const add = (x, y, z, d) => planes.push({ n: new Vector3(x, y, z).normalize(), d })
  for (let j = 0; j < count; j++) {
    const y = 1 - 2 * (j + 0.5) / count, r = sqrt(1 - y * y), a = j * 2.39996 + seed
    add(r * cos(a) + (roll() - 0.5) * 0.5, y + (roll() - 0.5) * 0.45, r * sin(a) + (roll() - 0.5) * 0.5, 0.74 + 0.2 * roll())
  }
  add((roll() - 0.5) * 0.4, 1, (roll() - 0.5) * 0.4, 0.66)
  // Corners are where three planes meet and no other cuts them off.
  const corners = [], m = planes.length
  for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) for (let c = b + 1; c < m; c++) {
    const [A, B, C] = [planes[a], planes[b], planes[c]], bc = B.n.clone().cross(C.n), det = A.n.dot(bc)
    if (Math.abs(det) < 1e-4) continue
    const at = bc.multiplyScalar(A.d).addScaledVector(C.n.clone().cross(A.n), B.d).addScaledVector(A.n.clone().cross(B.n), C.d).divideScalar(det)
    if (planes.every(q => q.n.dot(at) < q.d + 1e-6)) corners.push({ at, of: [a, b, c] })
  }
  const position = [], normal = [], worn = [], index = [], seats = new Map()
  const vertex = (p, n, w) => { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); worn.push(w); return worn.length - 1 }
  // Turn every triangle to face away from the middle.
  const face = (a, b, c) => {
    const at = k => new Vector3(...position.slice(k * 3, k * 3 + 3)), p = at(a)
    index.push(...(at(b).sub(p).cross(at(c).sub(p)).dot(p) < 0 ? [a, c, b] : [a, b, c]))
  }
  planes.forEach((plane, f) => {
    const mine = corners.map((c, k) => ({ ...c, k })).filter(c => c.of.includes(f))
    if (mine.length < 3) return
    const middle = mine.reduce((s, c) => s.add(c.at), new Vector3()).divideScalar(mine.length)
    const u = mine[0].at.clone().sub(middle).normalize(), v = plane.n.clone().cross(u)
    const turn = c => { const d = c.at.clone().sub(middle); return Math.atan2(d.dot(v), d.dot(u)) }
    mine.sort((a, b) => turn(a) - turn(b))
    const hub = vertex(middle, plane.n, 0)
    const rim = mine.map(c => {
      const d = middle.clone().sub(c.at), k = vertex(c.at.clone().addScaledVector(d, Math.min(0.4, 0.075 / d.length())), plane.n, 1)
      seats.set(f + ':' + c.k, k)
      return k
    })
    rim.forEach((k, j) => face(hub, k, rim[(j + 1) % rim.length]))
  })
  const seat = (f, c) => seats.get(f + ':' + c)
  for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) {
    const ends = corners.flatMap((c, k) => c.of.includes(a) && c.of.includes(b) ? [k] : [])
    if (ends.length !== 2 || ends.some(e => seat(a, e) === undefined || seat(b, e) === undefined)) continue
    const [p, q] = ends
    face(seat(a, p), seat(a, q), seat(b, p)); face(seat(b, p), seat(a, q), seat(b, q))
  }
  corners.forEach((c, k) => { const t = c.of.map(f => seat(f, k)); if (t.every(x => x !== undefined)) face(...t) })
  return build(index, { position: [position, 3], normal: [normal, 3], worn: [worn, 1] })
}

// Three crossed cards of drawn grass: [side, height, which card].
export function tuft() {
  const position = [], index = []
  for (let j = 0; j < 3; j++) { position.push(-1, 0, j, 1, 0, j, -1, 1, j, 1, 1, j); index.push(j * 4, j * 4 + 1, j * 4 + 2, j * 4 + 2, j * 4 + 1, j * 4 + 3) }
  return build(index, { position: [position, 3] })
}

// Three flowers on stems. `part`: which flower, 0 stem / 1 petal / 2 heart.
export function flower() {
  const position = [], part = [], index = []
  for (let f = 0; f < 3; f++) {
    let k = part.length / 2
    for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { position.push(x, y, 0); part.push(f, 0) }
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    for (let j = 0; j < 7; j++) {
      const a = j / 7 * 2 * PI, at = (r, t, y) => { position.push(r * sin(a + t), y, r * cos(a + t)); part.push(f, 1) }
      k = part.length / 2
      at(0.12, 0, 0); at(0.72, -0.33, 0.16); at(0.72, 0.33, 0.16); at(1, 0, 0.1)
      index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    }
    k = part.length / 2
    position.push(0, 0.22, 0); part.push(f, 2)
    for (let j = 0; j < 6; j++) { const a = j / 6 * 2 * PI; position.push(0.27 * sin(a), 0.1, 0.27 * cos(a)); part.push(f, 2); index.push(k, k + 1 + j, k + 1 + (j + 1) % 6) }
  }
  return build(index, { position: [position, 3], part: [part, 2] })
}

// What grows outside the valley comes as whole shapes with a colour at each corner (`tone`)
// and how far the wind moves it (`sway`; 0 is wood, flesh or fruit).
export class Shape {
  constructor() { this.position = []; this.tone = []; this.sway = []; this.index = [] }
  dot(p, c, sway) { this.position.push(p.x, p.y, p.z); this.tone.push(...c); this.sway.push(sway); return this.sway.length - 1 }
  // A bent tube through `path`, `wide` and `colour` told by how far along and around one is.
  sweep(path, sides, wide, colour) {
    const x = new Vector3(), z = new Vector3(), way = new Vector3(), first = this.sway.length
    path.forEach((p, k) => {
      way.copy(path[Math.min(k + 1, path.length - 1)]).sub(path[Math.max(k - 1, 0)]).normalize()
      x.set(1, 0, 0).addScaledVector(way, -way.x)
      if (x.length() < 0.2) x.set(0, 0, 1).addScaledVector(way, -way.z)
      x.normalize(); z.crossVectors(x, way)
      for (let s = 0; s <= sides; s++) {
        const a = s % sides / sides * 2 * PI, r = wide(k / (path.length - 1), s)
        this.dot(p.clone().addScaledVector(x, r * cos(a)).addScaledVector(z, r * sin(a)), colour(k / (path.length - 1), s), 0)
      }
    })
    const n = sides + 1
    for (let k = 0; k < path.length - 1; k++) for (let s = 0; s < sides; s++) { const a = first + k * n + s; this.index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
  }
  make() {
    const g = build(this.index, { position: [this.position, 3], tone: [this.tone, 3], sway: [this.sway, 1] })
    g.computeVertexNormals()
    return g
  }
}
export const mixed = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t)

// The head of a palm, one wide and one high: arching fronds, dead ones hanging below, nuts between.
export function palm(fine) {
  const s = new Shape(), roll = dice(31), fronds = fine ? 13 : 8, steps = fine ? 9 : 4
  const at = new Vector3(), side = new Vector3(), out = new Vector3()
  for (let f = 0; f < fronds; f++) {
    const a = f * 2.39996 + 0.3 * roll(), rise = 0.62 - 0.62 * f / fronds + 0.1 * roll(), old = f >= fronds - 2, long = (old ? 0.62 : 0.9) + 0.16 * roll()
    out.set(sin(a), 0, cos(a)); side.set(cos(a), 0, -sin(a))
    const leaf = old ? [0.62, 0.50, 0.24] : mixed([0.30, 0.52, 0.17], [0.52, 0.68, 0.22], roll()), pale = mixed(leaf, [0.80, 0.82, 0.38], 0.45)
    const spine = t => at.copy(out).multiplyScalar(long * (t - (old ? 0.4 : 0.16) * t * t)).setY((old ? 0.15 : rise + 0.22) * t * 1.5 - (old ? 1.15 : 1.05 + 0.35 * rise) * t * t).clone()
    if (!fine) {
      // Far away a frond is one folded blade.
      let last
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, p = spine(t), w = 0.17 * sin(PI * (0.12 + 0.86 * t)), row = [s.dot(p.clone().addScaledVector(side, w).setY(p.y - w * 0.7), leaf, 0.1 + t), s.dot(p, pale, 0.1 + t), s.dot(p.clone().addScaledVector(side, -w).setY(p.y - w * 0.7), leaf, 0.1 + t)]
        if (last) for (const j of [0, 1]) s.index.push(last[j], last[j + 1], row[j], row[j], last[j + 1], row[j + 1])
        last = row
      }
      continue
    }
    let rib
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, p = spine(t), w = 0.012 * (1.4 - t), row = [s.dot(p.clone().addScaledVector(side, w), pale, 0.05 + t), s.dot(p.clone().addScaledVector(side, -w), pale, 0.05 + t)]
      if (rib) s.index.push(rib[0], rib[1], row[0], row[0], rib[1], row[1])
      rib = row
    }
    // Leaflets point outward and hang from both sides, longest in the middle.
    for (let k = 0; k < 13; k++) for (const e of [-1, 1]) {
      const t = 0.13 + 0.87 * k / 12.4, p = spine(t), q = spine(t + 0.055), l = 0.33 * sqrt(sin(PI * (0.1 + 0.84 * t))) * (0.9 + 0.2 * roll())
      const tip = p.clone().addScaledVector(side, e * l * (1 - 0.45 * t)).addScaledVector(out, l * (0.42 + 0.5 * t)).setY(p.y - l * (0.5 + 0.35 * roll())), mid = p.clone().add(q).multiplyScalar(0.5).lerp(tip, 0.45)
      mid.y += 0.045 * l / 0.3
      const wide = q.clone().sub(p).multiplyScalar(0.62), n = [s.dot(p, leaf, 0.05 + t), s.dot(q, pale, 0.05 + t), s.dot(mid.clone().sub(wide), leaf, 0.15 + t), s.dot(mid.clone().add(wide), pale, 0.15 + t), s.dot(tip, mixed(leaf, pale, 0.5), 0.3 + t)]
      s.index.push(n[0], n[1], n[2], n[2], n[1], n[3], n[2], n[3], n[4])
    }
  }
  const ball = new SphereGeometry(1, fine ? 9 : 5, fine ? 7 : 4), p = ball.attributes.position
  for (let n = 0; n < (fine ? 5 : 2); n++) {
    const a = n * 1.9, k0 = s.sway.length, tone = n % 2 ? [0.45, 0.29, 0.16] : [0.56, 0.52, 0.20]
    for (let k = 0; k < p.count; k++) s.dot(at.set(p.getX(k) * 0.058 + 0.085 * sin(a), p.getY(k) * 0.075 - 0.085, p.getZ(k) * 0.058 + 0.085 * cos(a)), tone, 0)
    for (const e of ball.index.array) s.index.push(k0 + e)
  }
  return s.make()
}

// A cactus one high: a ribbed column with two arms.
export function cactus() {
  const s = new Shape(), groove = [0.17, 0.33, 0.21], ridge = [0.50, 0.66, 0.34], sides = 18
  const colour = (t, k) => k % 2 ? groove : mixed(ridge, [0.74, 0.80, 0.46], Math.max(0, t * 3 - 2) * 0.6)
  const round = r => (t, k) => r * (k % 2 ? 0.80 : 1) * (t > 0.86 ? sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1) * (0.88 + 0.12 * sin(PI * Math.min(1, t * 1.2)))
  const line = (list, n) => { const c = []; for (let k = 0; k <= n; k++) { const t = k / n * (list.length - 1), i = Math.min(list.length - 2, Math.floor(t)); c.push(new Vector3(...list[i]).lerp(new Vector3(...list[i + 1]), t - i)) } return c }
  // Close rings at the top make the dome round.
  const domed = path => { const end = path.at(-1), n = path.length - 1; return [...path.slice(0, n), ...[0.35, 0.65, 0.85, 0.95, 1].map(t => path[n - 1].clone().lerp(end, t))] }
  const trunk = domed(line([[0, 0, 0], [0.02, 0.5, 0], [0, 1, 0]], 7)), far = trunk.length - 1
  s.sweep(trunk, sides, (t, k) => { const y = trunk[Math.round(t * far)].y; return 0.17 * (k % 2 ? 0.80 : 1) * (y > 0.86 ? sqrt(Math.max(0, 1 - ((y - 0.86) / 0.14) ** 2)) : 0.9 + 0.1 * sin(PI * y)) }, (t, k) => colour(trunk[Math.round(t * far)].y, k))
  for (const [e, low, high, out] of [[1, 0.36, 0.76, 0.40], [-1, 0.50, 0.84, 0.35]]) {
    const arm = domed([[0.05 * e, low, 0], [0.22 * e, low - 0.005, 0.01], [(out - 0.05) * e, low + 0.02, 0.02], [out * e, low + 0.075, 0.025], [out * e, (low + high) / 2, 0.025], [out * e, high, 0.02]].map(p => new Vector3(...p)))
    const n = arm.length - 1
    s.sweep(arm, 14, (t, k) => round(0.105)(t * n > n - 5 ? 0.86 + 0.14 * [0, 0.35, 0.65, 0.85, 0.95, 1][Math.round(t * n) - n + 5] : 0.5, k), colour)
  }
  return s.make()
}

// Big leaves that arch out of the ground, one wide.
export function fan(fine) {
  const s = new Shape(), roll = dice(77), rows = fine ? 12 : 3
  for (let f = 0; f < (fine ? 9 : 6); f++) {
    const a = f * 2.39996 + 0.4 * roll(), long = 0.72 + 0.34 * roll(), rise = 0.95 - 0.07 * f + 0.2 * roll(), out = new Vector3(sin(a), 0, cos(a)), side = new Vector3(cos(a), 0, -sin(a))
    const deep = mixed([0.13, 0.33, 0.15], [0.26, 0.48, 0.17], roll()), pale = mixed(deep, [0.62, 0.78, 0.34], 0.62)
    let last
    for (let k = 0; k <= rows; k++) {
      const t = k / rows, p = out.clone().multiplyScalar(long * (0.03 + t * 0.97)).setY(rise * 1.75 * t - rise * 1.45 * t * t), b = (t - 0.22) / 0.78
      const w = b <= 0 ? 0.012 : 0.235 * long * Math.pow(sin(PI * Math.pow(b, 0.72)), 0.8) + 0.004, notch = fine && k % 2 && b > 0 ? 0.86 : 1
      const row = [s.dot(p.clone().addScaledVector(side, w * notch).setY(p.y + w * 0.32), mixed(deep, pale, k % 2 ? 0.5 : 0.12), 0.05 + 0.7 * t), s.dot(p, pale, 0.05 + 0.7 * t), s.dot(p.clone().addScaledVector(side, -w * notch).setY(p.y + w * 0.32), mixed(deep, pale, k % 2 ? 0.32 : 0), 0.05 + 0.7 * t)]
      if (last) for (const j of [0, 1]) s.index.push(last[j], last[j + 1], row[j], row[j], last[j + 1], row[j + 1])
      last = row
    }
  }
  return s.make()
}

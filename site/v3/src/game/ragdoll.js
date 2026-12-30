import { Matrix4, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { clamp, ground, pool, shore, slope } from '../world/terrain.js'
import { topAt, wayOut } from '../world/blocks.js'

// Thrown out, run into or fallen from far up, a Huahua goes limp: nine points held together by
// sticks and strings, which fall, bounce and roll over the ground. Nobody is hurt. When it lies
// still it gets up again. Points: hips, shoulders (left, right), head, paws, feet.
const { abs, min, max, hypot, round, PI } = Math
const G = 12, STEP = 1 / 240, UP = new Vector3(0, 1, 0)
const REST = [[0.074, 0.27, 0], [-0.074, 0.27, 0], [0.088, 0.54, 0], [-0.088, 0.54, 0], [0, 0.8, 0.02], [0.27, 0.32, 0.04], [-0.27, 0.32, 0.04], [0.09, 0.08, 0], [-0.09, 0.08, 0]]
const OUT = [...REST.slice(0, 5), [0.33, 0.66, -0.02], [-0.33, 0.66, -0.02], [0.17, 0.12, -0.06], [-0.17, 0.12, -0.06]]
const ROUND = [0.13, 0.13, 0.12, 0.12, 0.22, 0.06, 0.06, 0.06, 0.06], HEAVY = [1, 1, 1, 1, 0.8, 0.25, 0.25, 0.3, 0.3]
const far = (a, b) => hypot(...REST[a].map((n, i) => n - REST[b][i]))
// From, to, shortest, longest, how stiff.
const TIES = [
  ...[[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]].map(([a, b]) => [a, b, far(a, b), far(a, b), 1]),
  [4, 2, 0.24, 0.29, 0.8], [4, 3, 0.24, 0.29, 0.8], [4, 0, 0.46, 0.57, 0.5], [4, 1, 0.46, 0.57, 0.5],
  [5, 2, 0.12, 0.29, 0.9], [6, 3, 0.12, 0.29, 0.9], [5, 0, 0.12, 9, 0.5], [6, 1, 0.12, 9, 0.5], [5, 6, 0.14, 9, 0.5],
  [7, 0, 0.13, 0.2, 0.9], [8, 1, 0.13, 0.2, 0.9], [7, 2, 0.3, 9, 0.6], [8, 3, 0.3, 9, 0.6], [7, 8, 0.12, 0.4, 0.6]
]
const RISES = 0.75                      // how long getting up takes
const m = new Matrix4(), a = new Vector3(), b = new Vector3(), c = new Vector3(), q = new Quaternion()
// Askew by chance, but the same chance for the same fall: the referee on a server has to see it end where the player does.
export const chance = (...n) => { let s = n.reduce((h, v) => Math.imul(h ^ round(v * 100), 16777619), 2166136261) >>> 0; return () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 1831565813 >>> 0; return ((s ^ s >>> 13) >>> 0) / 4294967296 - 0.5 } }
export const KO = { swear: 1, stars: 2, splat: 3 }

export class Ragdoll {
  // `v` is how it flies off, in metres a second; `swears` when that was its own idea.
  // It stood until now, or lay on the wind the way `turn` says, all fours out.
  constructor(walker, v, swears = false, turn = null) {
    this.walls = walker.walls; this.swears = swears
    const yaw = round(walker.yaw * 100) / 100, wild = chance(walker.x, walker.foot, walker.z, ...v)
    this.turn = turn?.clone() ?? new Quaternion().setFromAxisAngle(UP, PI - yaw)
    this.p = (turn ? OUT : REST).map(r => { a.fromArray(r); a.y -= 0.27; a.applyQuaternion(this.turn); return [walker.x + a.x, walker.foot + 0.27 + a.y, walker.z + a.z] })
    // The head goes ahead: it tips over the way it flies, and a little askew.
    const fast = hypot(v[0], v[2]), spin = min(5, 1.2 + fast * 0.35), askew = [wild() * 2.4, wild() * 3, wild() * 2.4], along = fast > 0.5 ? [v[0] / fast, v[2] / fast] : [-Math.sin(yaw) * 0.4, Math.cos(yaw) * 0.4], mid = this.middle()
    this.o = this.p.map(p => {
      const [x, y, z] = p.map((n, i) => n - mid[i]), w = [along[1] * spin + askew[0], askew[1], -along[0] * spin + askew[2]]
      const u = [v[0] + w[1] * z - w[2] * y, v[1] + w[2] * x - w[0] * z, v[2] + w[0] * y - w[1] * x]
      return p.map((n, i) => n - u[i] * STEP)
    })
    this.age = this.spare = this.lies = this.up = 0
    this.limp = 1; this.touch = false; this.quiet = 0; this.wet = false; this.over = false
    this.head = 0; this.limbs = new Array(12).fill(0)
    this.hits = []                        // how hard it hit: for eyes and ears
    this.read()
  }
  middle() { const { p } = this; return [0, 1, 2].map(i => (p[0][i] + p[1][i]) / 2) }
  get speed() { let s = 0; for (let k = 0; k < 4; k++) s += hypot(...this.p[k].map((n, i) => n - this.o[k][i])); return s / 4 / STEP }
  get rise() { return (this.p[0][1] - this.o[0][1]) / STEP }

  update(dt, walker) {
    this.age += dt
    if (this.up) { this.stand(dt, walker); return }
    this.spare += min(dt, 0.1)
    while (this.spare >= STEP) { this.spare -= STEP; this.step(walker) }
    this.read()
    const [x, y, z] = this.middle(), level = pool(x, z, y), swims = shore(x, z, y) < 1.2 && level - ground(x, z, y) > 0.5
    ;[walker.x, , walker.z] = [x, 0, z]; walker.foot = y - 0.13
    walker.rise = this.rise; walker.go[0] = walker.go[1] = 0; walker.grounded = this.touch
    // In deep water it wakes at once, and swims.
    if (swims && y < level - 0.05) { this.ends(walker, max(ground(x, z, y), walker.foot)); walker.rise = max(-4, this.rise * 0.4); this.hits.push(['splash', min(1, abs(this.rise) / 9)]); return }
    this.lies = this.touch && this.speed < 0.9 ? this.lies + dt : max(0, this.lies - dt)
    if (this.lies > 0.9 || this.age > 9 && this.touch || this.age > 20) { this.up = 1e-4; this.from = this.turn.clone(); this.low = [...this.base(x, walker.foot, z)] }
  }
  step(walker) {
    const { p, o } = this
    for (let k = 0; k < 9; k++) for (let i = 0; i < 3; i++) {
      const n = p[k][i], v = clamp((n - o[k][i]) * 0.9996, -0.17, 0.17)
      o[k][i] = n; p[k][i] = n + v - (i === 1 ? G * STEP * STEP : 0)
    }
    for (let turn = 0; turn < 3; turn++) for (const [k, j, least, most, stiff] of TIES) {
      const x = p[j][0] - p[k][0], y = p[j][1] - p[k][1], z = p[j][2] - p[k][2], d = hypot(x, y, z) || 1e-5, want = clamp(d, least, most)
      if (want === d) continue
      const f = (d - want) / d * stiff / (HEAVY[k] + HEAVY[j]), u = f * HEAVY[j], w = f * HEAVY[k]
      p[k][0] += x * u; p[k][1] += y * u; p[k][2] += z * u; p[j][0] -= x * w; p[j][1] -= y * w; p[j][2] -= z * w
    }
    let into = 0; this.touch = this.quiet > 0; this.quiet -= STEP
    for (let k = 0; k < 9; k++) into = max(into, this.meets(k, walker))
    if (into > 1.4 && this.age - (this.last ?? -1) > 0.16) { this.last = this.age; this.hits.push(['thud', into]) }
  }
  // One point against the ground, the houses, trunks and stones. How hard it hit.
  meets(k, walker) {
    const [x, y, z] = this.p[k], r = ROUND[k]
    let floor = ground(x, z, y), u = 0, w = 0, into = 0
    if (y < floor + r * 1.5) [u, w] = slope(x, z, y)
    for (const box of this.walls.blocks?.near(x, z) ?? []) {
      const top = topAt(box, x, z)
      if (y - r > top || y + r < box[4]) continue
      const out = wayOut(box, x, z, r)
      if (!out) continue
      if (y > top - 0.2) { if (top > floor) { floor = top; u = w = 0 } } else into = max(into, this.push(k, out[0], 0, out[1], out[2]))
    }
    for (const list of this.age > 0.35 ? [this.walls, walker.movers] : [this.walls]) for (let i = 0; i < list.length; i += 7) {
      const dx = x - list[i], dz = z - list[i + 1], e = list[i + 2], f = list[i + 3], thick = abs(list[i + 4])
      if (abs(dx) > 4 || abs(dz) > 4) continue
      const t = clamp((dx * e + dz * f) / max(1e-5, e * e + f * f), -1, 1), s = dx - e * t, n = dz - f * t, d = hypot(s, n) || 1e-5, top = list[i + 5] + t * list[i + 6]
      if (d > thick + r || y - r > top) continue
      if (y > top - 0.16) { if (top > floor) { floor = top; u = w = 0 } } else into = max(into, this.push(k, s / d, 0, n / d, thick + r - d))
    }
    const l = hypot(u, 1, w), deep = (floor + r - y) / l + r - r / l
    if (y < floor + r * l && deep > 0) { into = max(into, this.push(k, -u / l, 1 / l, -w / l, min(deep, (floor - y) / l + r))); if (k < 5) { this.quiet = 0.1; this.touch = true } }
    return into
  }
  // Out of what it is in, bouncing a little and rubbing along.
  push(k, x, y, z, deep) {
    if (deep <= 0) return 0
    const p = this.p[k], o = this.o[k], v = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], n = v[0] * x + v[1] * y + v[2] * z
    p[0] += x * deep; p[1] += y * deep; p[2] += z * deep
    let s = v[0] - n * x, t = v[1] - n * y, u = v[2] - n * z
    const fast = hypot(s, t, u), into = max(0, -n), rub = fast ? max(0, 1 - (0.5 * into + 5 * STEP * STEP) / fast) : 0
    const back = n < 0 ? into / STEP > 1 ? into * 0.46 : 0 : n
    s *= rub; t *= rub; u *= rub
    o[0] = p[0] - s - x * back; o[1] = p[1] - t - y * back; o[2] = p[2] - u - z * back
    return into / STEP
  }
  // How the body lies, and where its limbs are from there.
  read() {
    const { p } = this, mid = i => (p[2][i] + p[3][i] - p[0][i] - p[1][i]) / 2
    b.set(mid(0), mid(1), mid(2)).normalize()
    a.set(p[2][0] + p[0][0] - p[3][0] - p[1][0], p[2][1] + p[0][1] - p[3][1] - p[1][1], p[2][2] + p[0][2] - p[3][2] - p[1][2])
    a.addScaledVector(b, -a.dot(b)).normalize(); c.crossVectors(a, b)
    this.turn.setFromRotationMatrix(m.makeBasis(a, b, c))
    const [x, y, z] = this.base(...this.lowest())
    q.copy(this.turn).conjugate()
    const seen = k => a.set(p[k][0] - x, p[k][1] - y, p[k][2] - z).applyQuaternion(q)
    seen(4); this.head = clamp(Math.atan2(a.z, a.y - 0.54), -0.8, 0.9)
    for (let k = 5; k < 9; k++) { seen(k); this.limbs[k * 3 - 15] = a.x; this.limbs[k * 3 - 14] = a.y; this.limbs[k * 3 - 13] = a.z }
  }
  lowest() { const [x, y, z] = this.middle(); return [x, y - 0.13, z] }
  base(x, foot, z) { return base(x, foot, z, this.turn) }
  // Up on its feet, looking where the player looks.
  stand(dt, walker) {
    this.up = min(1, this.up + dt / RISES)
    const k = this.up * this.up * (3 - 2 * this.up), [x, , z] = this.low, foot = this.floor(walker)
    this.limp = 1 - min(1, this.up * 1.5)
    this.turn.copy(this.from).slerp(q.setFromAxisAngle(UP, PI - walker.yaw), k)
    this.stood = [x + (walker.x - x) * k, this.low[1] + (foot - this.low[1]) * k + Math.sin(k * PI) * 0.1, z + (walker.z - z) * k]
    walker.foot += (foot - walker.foot) * k; walker.rise = 0; walker.grounded = true
    if (this.up >= 1) this.ends(walker, foot)
  }
  floor(walker) { const keep = walker.foot; walker.foot += 0.2; const f = walker.footing(walker.x, walker.z); walker.foot = keep; return f }
  ends(walker, foot) { this.over = true; walker.tumble = null; walker.foot = foot; walker.go[0] = walker.go[1] = walker.rise = 0; walker.lift = 0; walker.spare = 0 }
  // Where its feet would be, if it stood the way it lies.
  get at() { return this.stood ?? this.base(...this.lowest()) }
}
export const base = (x, foot, z, turn) => { a.set(0, -0.27, 0).applyQuaternion(turn); return [x + a.x, foot + 0.13 + a.y, z + a.z] }
// What a limp body does: nothing by itself.
export const limply = t => ({ down: true, limp: t.limp, limbs: t.limbs, nod: t.head * t.limp, aloft: t.limp > 0.5, spot: true, hear: [0, 0], goal: [0, 0, 0] })

import { Box3, Euler, Matrix4, Quaternion, Sphere, Vector3 } from '../../vendor/three.core.js'
import { KINDS, kindOf } from '../game/kinds.js'

// A box of building bricks for houses, furniture and machines. Every call adds a shape to
// one list of corners; a house or a car becomes a single mesh. Sizes are metres, x and z
// say where the middle is, y where the bottom is.
//
// A paint is a short text: how the surface looks and its colour, such as 'planks 9a6a42'
// or just 'f6e3c0'. The names are below; graphics/built.js paints them.
export const PAINTS = ['matt', 'glow', 'neon', 'planks', 'grain', 'brick', 'tiles', 'sign', 'checks', 'disco', 'screen', 'leaf', 'metal', 'wet', 'cloth', 'plaster', 'glass', 'dirty', 'slabs', 'lamp', 'blocks', 'kelp', 'fish', 'bubble', 'foam', 'paper', 'rock']
const { sin, cos, PI, min, max, hypot, abs } = Math
// How a corner is painted lies in four short numbers: the kind of paint and where on its pattern, in steps of
// one to `PATTERN` metres, for a sign in quarters of a dot of the sheet. The fourth is empty: chips like it in fours.
export const PATTERN = 800, DOTS = 8192
const paints = new Map()
export function paint(text) {
  let p = paints.get(text)
  if (p) return p
  const [name, hex, u = 0, v = 0] = text.includes(' ') ? text.split(' ') : ['matt', text], kind = PAINTS.indexOf(name)
  if (kind < 0 || !/^[0-9a-f]{6}$/.test(hex)) throw Error('No such paint: ' + text)
  p = { kind, colour: [16, 8, 0].map(s => parseInt(hex, 16) >> s & 255), u: +u, v: +v }
  paints.set(text, p)
  return p
}
const scaleOf = ({ elements: e }, i) => hypot(e[i * 4], e[i * 4 + 1], e[i * 4 + 2])
const at = new Vector3(), up = new Vector3(), one = new Matrix4(), two = new Matrix4()

export class Kit {
  // `shared` collects what is more than a picture: walls to bump into, seats, dogs, wares, signs.
  constructor(shared = {}) {
    Object.assign(this, { solids: [], seats: [], folk: [], wares: [], vines: [], signs: [], uses: [], lamps: [] }, shared)
    this.corners = 0; this.index = []
    this.room(64)
    this.matrix = new Matrix4(); this.stack = []
    this.indoor = 0
  }
  // What the corners are like, in lists the graphics chip can take as they are. They double when full:
  // a village has millions of numbers, and plain lists of them take seconds.
  room(n) {
    const more = (list, old, size) => { const l = new list(n * size); if (old) l.set(old); return l }
    this.places = more(Float32Array, this.places, 3); this.ways = more(Int8Array, this.ways, 3); this.tints = more(Uint8Array, this.tints, 4); this.looks = more(Int16Array, this.looks, 4)
    this.space = n
  }
  // Built: no list is longer than it has to be, and where the corners are lies there half as long, as steps of the
  // building's own size (less than a tenth of a millimetre in a house). After `take` they belong to whoever asked for them.
  fit(small = true) {
    if (this.space !== this.corners) { const { places, ways, tints, looks, corners: n } = this; Object.assign(this, { places: places.slice(0, n * 3), ways: ways.slice(0, n * 3), tints: tints.slice(0, n * 4), looks: looks.slice(0, n * 4), space: n }) }
    if (Array.isArray(this.index)) this.index = new (this.corners < 65536 ? Uint16Array : Uint32Array)(this.index)
    if (small) this.pack()
    return this
  }
  pack() {
    const { places: p, corners: n } = this
    if (this.packed || !n) return
    const low = [1e9, 1e9, 1e9], most = [-1e9, -1e9, -1e9], small = new Uint16Array(n * 3)
    for (let i = 0; i < p.length; i++) { const v = p[i], k = i % 3; if (v < low[k]) low[k] = v; if (v > most[k]) most[k] = v }
    const step = low.map((v, k) => (most[k] - v) / 65535 || 1)
    for (let i = 0; i < p.length; i++) small[i] = Math.round((p[i] - low[i % 3]) / step[i % 3])
    this.places = small; this.packed = { low, step }
  }
  unpack() {
    if (!this.packed) return
    const { places: small, packed: { low, step } } = this, p = new Float32Array(small.length)
    for (let i = 0; i < p.length; i++) p[i] = low[i % 3] + small[i] * step[i % 3]
    this.places = p; this.packed = null
  }
  // Where one corner is.
  point(i) { const { places, packed } = this; return [0, 1, 2].map(k => packed ? packed.low[k] + places[i * 3 + k] * packed.step[k] : places[i * 3 + k]) }
  // Corners that no triangle asks for any more are let go of, before it is built.
  squeeze() {
    const used = new Uint8Array(this.corners), to = new Uint32Array(this.corners), marks = this.signs.filter(m => m.kit === this)
    for (const i of this.index) used[i] = 1
    for (const m of marks) used.fill(1, m.at, m.at + 4)
    let n = 0
    for (let i = 0; i < used.length; i++) if (used[i]) {
      if (n < i) for (const [list, size] of [[this.places, 3], [this.ways, 3], [this.tints, 4], [this.looks, 4]]) list.copyWithin(n * size, i * size, (i + 1) * size)
      to[i] = n++
    }
    this.corners = n; for (const m of marks) m.at = to[m.at]
    for (let i = 0; i < this.index.length; i++) this.index[i] = to[this.index[i]]
  }
  take() {
    this.fit(false).unpack()
    const { places: position, ways: normal, tints: tint, looks: look, index } = this
    this.places = this.ways = this.tints = this.looks = null
    this.corners = 0; this.index = []; this.room(1)
    return { position, normal, tint, look, index }
  }
  get position() { this.unpack(); return this.places.subarray(0, this.corners * 3) }
  get normal() { return this.ways.subarray(0, this.corners * 3) }
  get tint() { return this.tints.subarray(0, this.corners * 4) }
  get look() { return this.looks.subarray(0, this.corners * 4) }
  // Everything made inside `make` is moved to x, y, z and turned by degrees round the upright axis.
  // `tip` leans it towards its front, `roll` to its side.
  within(x, y, z, turn, make, { tip = 0, roll = 0, size = 1 } = {}) {
    this.stack.push(this.matrix.clone())
    one.makeTranslation(x, y, z); this.matrix.multiply(one)
    if (turn) this.matrix.multiply(one.makeRotationY(turn * PI / 180))
    if (tip) this.matrix.multiply(one.makeRotationX(tip * PI / 180))
    if (roll) this.matrix.multiply(one.makeRotationZ(roll * PI / 180))
    if (size !== 1) this.matrix.multiply(one.makeScale(size, size, size))
    make(this)
    this.matrix = this.stack.pop()
    return this
  }
  spot(x, y, z) { at.set(x, y, z).applyMatrix4(this.matrix); return [at.x, at.y, at.z] }
  // Something that hides whatever is behind it, for cover.js: a flat round of corners, inside of what one sees.
  screen(corners) { (this.veils ??= []).push(corners.map(c => this.spot(...c))) }
  // Where something that faces `turn` degrees here looks in the valley, as a walker's yaw.
  yaw(turn) { up.set(sin(turn * PI / 180), 0, cos(turn * PI / 180)).transformDirection(this.matrix); return Math.atan2(up.x, -up.z) }

  corner(x, y, z, nx, ny, nz, p, u = p.u, v = p.v) {
    // Written out by hand: this runs some hundred thousand times.
    const e = this.matrix.elements, a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, c = e[2] * nx + e[6] * ny + e[10] * nz, l = 127 / (Math.sqrt(a * a + b * b + c * c) || 1)
    if (this.corners === this.space) this.room(this.space * 2)
    const { places, ways, tints, looks } = this, n = this.corners++, i = n * 3, j = n * 4, { colour } = p
    places[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; places[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; places[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
    ways[i] = Math.round(a * l); ways[i + 1] = Math.round(b * l); ways[i + 2] = Math.round(c * l)
    tints[j] = colour[0]; tints[j + 1] = colour[1]; tints[j + 2] = colour[2]; tints[j + 3] = this.indoor * 255
    looks[j] = p.kind; looks[j + 1] = Math.round(u * PATTERN); looks[j + 2] = Math.round(v * PATTERN)
    return n
  }
  // One flat piece of wall; seen from its front, the four corners go round it anticlockwise.
  face(a, b, c, d, colour) {
    const p = paint(colour), [ux, uy, uz] = b.map((v, i) => v - a[i]), [vx, vy, vz] = d.map((v, i) => v - a[i])
    const q = [a, b, c, d].map(([x, y, z]) => this.corner(x, y, z, uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, p))
    this.index.push(q[0], q[1], q[2], q[0], q[2], q[3])
    return this
  }
  // A slab that looks along z, with worn edges: `line` goes round it anticlockwise as [x, y], and its first side, on the
  // ground, is never seen. `front` says for every x how far out it stands, and it reaches back to `back`.
  slab(line, front, back, worn, colour) {
    const p = paint(colour), n = line.length, away = line.map(([x, y], i) => { const [u, v] = line[(i + 1) % n], l = hypot(u - x, v - y); return [(v - y) / l, (x - u) / l] }), first = this.corners
    line.forEach(([x, y], i) => { const [a, b] = away[(i + n - 1) % n], [c, d] = away[i], t = worn / (1 + a * c + b * d), low = i < 2 ? 0 : b + d; this.corner(x - (a + c) * t, y - low * t, front(x), 0, 0, 1, p) })
    for (let i = 1; i + 1 < n; i++) this.index.push(first, first + i, first + i + 1)
    for (let i = 1; i < n; i++) {
      const [a, b] = away[i], j = (i + 1) % n, o = this.corners
      for (const [x, y] of [line[i], line[j]]) for (const z of [front(x) - worn, back]) this.corner(x, y, z, a, b, 0, p)
      this.index.push(first + i, o, o + 2, first + i, o + 2, first + j, o, o + 1, o + 3, o, o + 3, o + 2)
    }
    return this
  }
  // Something to bump into and stand on, from low to top. With a rise it is a flight of stairs: `top` is then where x0 or z0 is.
  solid(x0, z0, x1, z1, low, top, riseX = 0, riseZ = 0) {
    const a = this.spot(x0, low, z0), b = this.spot(x1, top, z1), o = this.spot(0, 0, 0), r = this.spot(riseX, 0, riseZ)
    const u = r[0] - o[0], w = r[2] - o[2], rise = riseX + riseZ, tidy = v => abs(v) < 1e-6 ? 0 : v
    // Turned half round, stairs begin at their other end.
    const y = b[1] + ((u + w) * rise < 0 ? rise : 0)
    this.solids.push([min(a[0], b[0]), min(a[2], b[2]), max(a[0], b[0]), max(a[2], b[2]), a[1], y, tidy(u), tidy(w)])
    return this
  }
  // A rope that hangs from `top` to `floor`, to climb up to `ceiling`: the climber hangs on its side
  // `out` and steps off `step` metres to the other one.
  vine(x, z, floor, ceiling, top, out, step = 0.8, colour = 'grain a98a52') {
    const a = this.spot(x, floor, z), b = this.spot(x + out[0], ceiling, z + out[1]), c = this.spot(x, top, z), [u, w] = [b[0] - a[0], b[2] - a[2]]
    this.bar([x, floor + 0.12, z], [x, top, z], 0.026, colour, 7).ball(x, floor + 0.14, z, 0.06, colour, { sides: 7 })
    for (let y = floor + 0.9; y < top - 0.3; y += 0.9) this.ball(x, y, z, 0.042, colour, { sides: 6 })
    this.vines.push({ at: [a[0], a[2]], floor: a[1], ceiling: b[1], top: c[1], out: [u, w], over: { x: a[0] - u * step, z: a[2] - w * step } })
    return this
  }
  // A roof to walk on, from x0 to x1 and z0 to z1: `line` lists [x, height] from side to side.
  roof(z0, z1, low, line) {
    const x0 = line[0][0], x1 = line[line.length - 1][0], least = min(...line.map(p => p[1]))
    this.solid(x0, z0, x1, z1, min(low, least), least)
    const a = this.spot(0, 0, 0), b = this.spot(1, 0, 0), along = abs(b[0] - a[0]) > 0.5 ? 0 : 1, back = b[along * 2] < a[along * 2]
    const points = line.map(([x, y]) => [back ? x1 - x : x - x0, y - least])
    this.solids[this.solids.length - 1].push({ along, points: back ? points.reverse() : points })
    return this
  }

  // A box with its edges taken off, so they catch the light.
  // `wall`: its back lies against one or in it, where nobody can look; that is a third of its triangles.
  box(x, y, z, w, h, d, colour, { bevel = min(0.022, min(w, h, d) * 0.22), solid = false, wall = false, turn = 0, tip = 0, roll = 0 } = {}) {
    if (turn || tip || roll) return this.within(x, y, z, turn, () => this.box(0, 0, 0, w, h, d, colour, { bevel, solid, wall }), { tip, roll })
    const p = paint(colour), base = this.corners, a = w / 2, b = h / 2, c = d / 2, cy = y + b
    if (!bevel) {
      for (const [nx, ny, nz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        if (wall && nz < 0) continue
        // Two directions along the face, so that their cross is the way it looks.
        const [ux, uy, uz] = ny ? [1, 0, 0] : [nz, 0, -nx], vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux
        const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => this.corner(x + (nx + ux * s + vx * t) * a, cy + (ny + uy * s + vy * t) * b, z + (nz + uz * s + vz * t) * c, nx, ny, nz, p))
        this.index.push(q[0], q[1], q[2], q[0], q[2], q[3])
      }
    } else {
      // Eight corners, each with three points: one for every face that meets there.
      const id = (sx, sy, sz, k) => base + ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + k
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 3; k++) {
        this.corner(x + sx * (k === 0 ? a : a - bevel), cy + sy * (k === 1 ? b : b - bevel), z + sz * (k === 2 || wall && sz < 0 ? c : c - bevel), k === 0 ? sx : 0, k === 1 ? sy : 0, k === 2 ? sz : 0, p)
      }
      const quad = (i, j, k, l, flip) => flip ? this.index.push(i, k, j, i, l, k) : this.index.push(i, j, k, i, k, l)
      for (const s of [-1, 1]) {
        quad(id(s, -1, -1, 0), id(s, 1, -1, 0), id(s, 1, 1, 0), id(s, -1, 1, 0), s < 0)
        quad(id(-1, s, -1, 1), id(-1, s, 1, 1), id(1, s, 1, 1), id(1, s, -1, 1), s < 0)
        if (!wall || s > 0) quad(id(-1, -1, s, 2), id(1, -1, s, 2), id(1, 1, s, 2), id(-1, 1, s, 2), s < 0)
      }
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        quad(id(s, t, -1, 0), id(s, t, -1, 1), id(s, t, 1, 1), id(s, t, 1, 0), s * t < 0)
        if (wall && t < 0) continue
        quad(id(s, -1, t, 2), id(s, -1, t, 0), id(s, 1, t, 0), id(s, 1, t, 2), s * t < 0)
        quad(id(-1, s, t, 1), id(-1, s, t, 2), id(1, s, t, 2), id(1, s, t, 1), s * t < 0)
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of wall ? [1] : [-1, 1]) {
        const [i, j, k] = [id(sx, sy, sz, 0), id(sx, sy, sz, 1), id(sx, sy, sz, 2)]
        if (sx * sy * sz > 0) this.index.push(i, j, k); else this.index.push(i, k, j)
      }
    }
    if (solid) this.solid(x - a, z - c, x + a, z + c, y, y + h)
    return this
  }

  // Turned on a lathe: `line` lists [radius, height] from the bottom up.
  lathe(x, y, z, line, colour, { sides = 14, smooth = false, solid = false, tip = 0, roll = 0, turn = 0, flat = 1 } = {}) {
    if (tip || roll || turn) return this.within(x, y, z, turn, () => this.lathe(0, 0, 0, line, colour, { sides, smooth, solid, flat }), { tip, roll })
    const p = paint(colour)
    const slope = i => { const a = line[max(0, i)], b = line[min(line.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = hypot(dr, dy) || 1; return [dy / l, -dr / l] }
    // Where it runs to a point every other triangle would have no size, so it is left out.
    if (smooth) {
      // Rounded all the way: neighbours share their corners.
      const first = this.corners, row = sides + 1
      line.forEach(([r, h], i) => { const a = slope(max(0, i - 1)), b = slope(min(i, line.length - 2)), n = [a[0] + b[0], a[1] + b[1]]; for (let k = 0; k <= sides; k++) { const s = sin(k / sides * 2 * PI), c = cos(k / sides * 2 * PI); this.corner(x + r * s, y + h, z + r * c * flat, n[0] * s, n[1], n[0] * c, p) } })
      for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k < sides; k++) { const o = first + i * row + k; if (line[i][0] > 1e-6) this.index.push(o, o + 1, o + row); if (line[i + 1][0] > 1e-6) this.index.push(o + row, o + 1, o + row + 1) }
    } else for (let i = 0; i + 1 < line.length; i++) {
      const own = slope(i), first = this.corners, [r0, h0] = line[i], [r1, h1] = line[i + 1]
      // A flat lid is a fan round one corner in its middle.
      if (h0 === h1 && min(r0, r1) < 1e-6) {
        this.corner(x, y + h0, z, 0, own[1], 0, p)
        for (let k = 0; k < sides; k++) this.corner(x + max(r0, r1) * sin(k / sides * 2 * PI), y + h0, z + max(r0, r1) * cos(k / sides * 2 * PI) * flat, 0, own[1], 0, p)
        for (let k = 0; k < sides; k++) { const a = first + 1 + k, b = first + 1 + (k + 1) % sides; r0 < r1 ? this.index.push(a, first, b) : this.index.push(a, b, first) }
        continue
      }
      for (let k = 0; k <= sides; k++) {
        const s = sin(k / sides * 2 * PI), c = cos(k / sides * 2 * PI)
        for (const [[r, h], n] of [[line[i], own], [line[i + 1], own]]) this.corner(x + r * s, y + h, z + r * c * flat, n[0] * s, n[1], n[0] * c, p)
      }
      for (let k = 0; k < sides; k++) { const o = first + k * 2; if (line[i][0] > 1e-6) this.index.push(o, o + 2, o + 1); if (line[i + 1][0] > 1e-6) this.index.push(o + 1, o + 2, o + 3) }
    }
    if (solid) { const r = max(...line.map(q => q[0])) * 0.85, h = line[line.length - 1][1]; this.solid(x - r, z - r, x + r, z + r, y, y + h) }
    return this
  }
  drum(x, y, z, r, h, colour, { top = r, bevel = min(0.02, r * 0.2, h * 0.2), ...more } = {}) {
    if (!bevel) return this.lathe(x, y, z, [[0, 0], [r, 0], [top, h], [0, h]], colour, more)
    return this.lathe(x, y, z, [[0, 0], [max(0, r - bevel), 0], [r, bevel], [top, h - bevel], [max(0, top - bevel), h], [0, h]], colour, more)
  }
  ball(x, y, z, r, colour, { tall = 1, sides = 14, ...more } = {}) {
    const n = Math.round(sides * 0.6), line = Array.from({ length: n + 1 }, (_, i) => [r * sin(i / n * PI), r * tall * (1 - cos(i / n * PI))])
    return this.lathe(x, y - r * tall, z, line, colour, { sides, smooth: true, ...more })
  }
  // A shape cut from a board: `points` are x, y going round it anticlockwise as seen from the front; it reaches from z0 to z1.
  board(points, z0, z1, colour) {
    const p = paint(colour), n = points.length
    for (const [z, s] of [[z1, 1], [z0, -1]]) {
      const ids = points.map(([x, y]) => this.corner(x, y, z, 0, 0, s, p))
      for (let i = 1; i + 1 < n; i++) s > 0 ? this.index.push(ids[0], ids[i], ids[i + 1]) : this.index.push(ids[0], ids[i + 1], ids[i])
    }
    for (let i = 0; i < n; i++) {
      const [ax, ay] = points[i], [bx, by] = points[(i + 1) % n], q = [[ax, ay, z1], [ax, ay, z0], [bx, by, z0], [bx, by, z1]].map(([x, y, z]) => this.corner(x, y, z, by - ay, ax - bx, 0, p))
      this.index.push(q[0], q[1], q[2], q[0], q[2], q[3])
    }
    return this
  }
  // A round bar from one point to another.
  bar(a, b, r, colour, sides = 8) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hypot(dx, dy, dz)
    this.stack.push(this.matrix.clone())
    up.set(dx / l, dy / l, dz / l)
    const side = abs(up.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0).cross(up).normalize(), other = side.clone().cross(up)
    this.matrix.multiply(two.set(side.x, up.x, other.x, a[0], side.y, up.y, other.y, a[1], side.z, up.z, other.z, a[2], 0, 0, 0, 1))
    this.lathe(0, 0, 0, [[0, 0], [r, 0], [r, l], [0, l]], colour, { sides })
    this.matrix = this.stack.pop()
    return this
  }
  // Words or a picture on a flat board that looks along z; x, y are its middle.
  sign(x, y, z, w, h, text, more = {}) {
    const mark = { text, w, h, ...more }, p = paint((more.glow ? 'sign 0000ff 0 0' : 'sign 0000fe 0 0'))
    this.signs.push(mark)
    const q = [[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]].map(([s, t, u, v]) => this.corner(x + s * w / 2, y + t * h / 2, z, 0, 0, 1, p, u * DOTS / PATTERN, v * DOTS / PATTERN))
    this.index.push(q[0], q[1], q[2], q[0], q[2], q[3])
    // Where its corners are, to be told its place on the sheet of signs.
    mark.kit = this; mark.at = q[0]
    return this
  }
  seat(x, y, z, turn = 0, more = {}) { this.seats.push({ at: this.spot(x, y, z), yaw: this.yaw(turn), ...more }); return this }
  dog(x, z, turn, who, y = 0) { this.folk.push({ at: this.spot(x, y, z), yaw: this.yaw(turn), house: this.house, ...who }); return this }
  // Something to take along, standing at a height of y: a number or a name from game/kinds.js. For small goods
  // also how they lie there, in degrees, a colour of their own and a size of their own.
  ware(kind, x, y, z, { turn = 0, tip = 0, roll = 0, size = 1, hue } = {}) {
    const n = typeof kind === 'string' ? kindOf(kind) : kind, { half, goods, colour } = KINDS[n]
    if (!goods) { this.wares.push([n, ...this.spot(x, y, z)]); return this }
    const own = (Array.isArray(size) ? size : [size, size, size]).map((s, i) => s * scaleOf(this.matrix, i)), k = PI / 180
    const lies = new Quaternion().setFromEuler(new Euler(tip * k, turn * k, roll * k, 'YXZ')), m = new Matrix4().makeRotationFromQuaternion(lies).elements
    const up = [0, 1, 2].reduce((s, i) => s + abs(m[i * 4 + 1]) * half[i] * own[i], 0) / scaleOf(this.matrix, 1)
    const all = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(this.matrix)).multiply(lies)
    this.wares.push([n, ...this.spot(x, y + up, z), { turn: all.toArray(), hue: parseInt(hue ?? colour, 16), inside: this.indoor > 0, ...own.some(s => abs(s - 1) > 1e-6) && { size: own } }])
    return this
  }
  use(word, does, x, y, z, reach = 1.1) { this.uses.push({ word, does, at: this.spot(x, y, z), reach }); return this }
}

// Only what one bumps into, climbs or sits on: the same calls, and nothing is drawn. For whoever
// has to know a place at once, long before anybody sees it.
export class Plan extends Kit {
  corner() { return 0 }
  face() { return this }
  slab() { return this }
  board() { return this }
  bar() { return this }
  sign() { return this }
  box(x, y, z, w, h, d, colour, { solid = false, turn = 0, tip = 0, roll = 0 } = {}) {
    if (!solid) return this
    if (turn || tip || roll) return this.within(x, y, z, turn, () => this.box(0, 0, 0, w, h, d, colour, { solid }), { tip, roll })
    return this.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + h)
  }
  lathe(x, y, z, line, colour, { solid = false, tip = 0, roll = 0, turn = 0 } = {}) {
    if (!solid) return this
    if (tip || roll || turn) return this.within(x, y, z, turn, () => this.lathe(0, 0, 0, line, colour, { solid }), { tip, roll })
    const r = max(...line.map(q => q[0])) * 0.85
    return this.solid(x - r, z - r, x + r, z + r, y, y + line[line.length - 1][1])
  }
}

// The ball and the box around all corners, as three.js works them out, only faster.
export function round(p) {
  if (!p.length) return [new Sphere(new Vector3(), 0), new Box3(new Vector3(), new Vector3())]
  let a = 1e9, b = 1e9, c = 1e9, d = -1e9, e = -1e9, f = -1e9, r = 0
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z }
  const x = (a + d) / 2, y = (b + e) / 2, z = (c + f) / 2, box = new Box3(new Vector3(a, b, c), new Vector3(d, e, f))
  for (let i = 0; i < p.length; i += 3) { const u = p[i] - x, v = p[i + 1] - y, w = p[i + 2] - z, l = u * u + v * v + w * w; if (l > r) r = l }
  return [new Sphere(new Vector3(x, y, z), Math.sqrt(r)), box]
}

// Finds a place for every sign on one square sheet: rows of the same height, filled from the left. Signs that look
// the same share one picture. `scale`: points for a metre; when there are too many, all of them get a little less sharp.
// Large ones are read from further away and make do with fewer.
export function sheet(signs, size = 2048, scale = 110) {
  const pictures = new Map()
  for (const s of signs) {
    const k = min(scale * (s.sharp ?? 1) * min(1, (1.2 / (s.w * s.h)) ** 0.25), (size - 4) / s.w, 380 / s.h), { kit, at, nr, x, y, pw, ph, spot, way, ...looks } = s, key = JSON.stringify(looks)
    s.pw = Math.ceil(s.w * k); s.ph = Math.ceil(s.h * k)
    if (!pictures.has(key)) pictures.set(key, [])
    pictures.get(key).push(s)
  }
  let x = 0, y = 0, high = 0, nr = 0
  for (const same of [...pictures.values()].sort((a, b) => b[0].ph - a[0].ph)) {
    const { pw, ph } = same[0]
    if (x + pw + 2 > size) { x = 0; y += high + 2; high = 0 }
    if (y + ph > size) { if (scale < 20) throw Error('Too many signs for one sheet'); return sheet(signs, size, scale * 0.94) }
    nr++
    for (const s of same) hang(Object.assign(s, { x, y, nr }), size)
    x += pw + 2; high = max(high, ph)
  }
  return y + high
}
// Tells the four corners of a sign where on the sheet its picture is, and its number in the two colours that
// nobody sees (see graphics/closer.js); and the sign where in the valley it hangs and which way it looks.
function hang(s, size) {
  const { look, tint, normal } = s.kit, n = s.at * 3, inset = 0.5
  for (const [k, u, v] of [[0, 0, 1], [1, 1, 1], [2, 1, 0], [3, 0, 0]]) {
    look[(s.at + k) * 4 + 1] = (s.x + inset + u * (s.pw - 2 * inset)) / size * DOTS
    look[(s.at + k) * 4 + 2] = (s.y + inset + v * (s.ph - 2 * inset)) / size * DOTS
    tint[(s.at + k) * 4] = s.nr & 255; tint[(s.at + k) * 4 + 1] = s.nr >> 8
  }
  const low = s.kit.point(s.at), far = s.kit.point(s.at + 2)
  s.spot = low.map((v, k) => (v + far[k]) / 2); s.way = [0, 1, 2].map(k => normal[n + k] / 127)
}

// Does a piece of work that stops now and then (a generator) in one go.
export function finish(work) {
  for (;;) { const { done, value } = work.next(); if (done) return value }
}

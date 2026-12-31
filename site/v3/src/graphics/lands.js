import { BufferAttribute, BufferGeometry, GLBufferAttribute, Group, Mesh, Sphere, Vector3 } from '../../vendor/three.core.js'
import { HALF, clamp, hill, soil } from '../world/terrain.js'
import { ISLANDS, REACH, ROUND, SEA, SUNK, lands, way, wrap } from '../world/lands.js'
import { PLACES, below } from '../world/under.js'
import { thick, track } from '../world/thickets.js'
import { under } from './cover.js'

// The lands outside the valley, drawn in square tiles: small ones around the viewer, each ring
// further out twice as wide with the same number of corners. They are made a few rows a frame,
// so nobody ever waits for them; a tile shows until all four smaller ones that replace it are ready.
// They lie side by side in a few big books on the graphics chip, so that all that is in sight of one book
// is one drawing. The page keeps no copy of them.
const { abs, floor, hypot, max, min } = Math
export const FAR = 1500                // there everything has turned into haze
const FINE = 50, ROOT = 800, CELLS = 25, SIDE = CELLS + 1, RING = SIDE + 2, NEAR = 430, MANY = 330, OVER = 700, LEAP = 60
const SKIRT = 4 * SIDE

// Every tile has the same triangles, with a hem hanging down all around that hides the gaps.
const rim = []
for (let k = 0; k < SIDE; k++) rim.push(k)
for (let k = 0; k < SIDE; k++) rim.push(k * SIDE + CELLS)
for (let k = 0; k < SIDE; k++) rim.push(CELLS * SIDE + CELLS - k)
for (let k = 0; k < SIDE; k++) rim.push((CELLS - k) * SIDE)
const CORNERS = SIDE * SIDE + SKIRT, PAGES = floor(65536 / CORNERS)      // corners of a tile, tiles of a book
const LONG = 6 * (CELLS * CELLS + SKIRT - 4)                              // numbers in a tile's list of triangles
function triangles() {
  const one = [], all = new Uint16Array(PAGES * LONG)
  for (let a = 0; a < CELLS; a++) for (let b = 0; b < CELLS; b++) for (const o of [0, 1, SIDE, SIDE, 1, SIDE + 1]) one.push(a * SIDE + b + o)
  for (let k = 0; k < SKIRT; k++) { if (k % SIDE === CELLS) continue; const s = SIDE * SIDE + k; one.push(rim[k], rim[k + 1], s, s, rim[k + 1], s + 1) }
  for (let p = 0; p < PAGES; p++) for (let i = 0; i < LONG; i++) all[p * LONG + i] = one[i] + p * CORNERS
  const index = new BufferAttribute(all, 1)
  index.onUpload(() => { index.array = null })
  return index
}
// The tiles of a book share the lists on the chip, one after the other. `looks`: a painter for each way they
// are drawn; whichever tiles are to be seen then go into one call, the nearest first.
class Book {
  constructor(index, looks) {
    this.free = Array.from({ length: PAGES }, (_, i) => PAGES - 1 - i); this.tiles = new Set()
    const g = this.shape = new BufferGeometry()
    g.setIndex(index); g.boundingSphere = new Sphere()
    this.meshes = looks.map(([group, material, its]) => {
      // three.js knows such a mesh as a BatchedMesh: `starts` in bytes, `counts` in corners.
      const m = new Mesh(g, material), starts = new Int32Array(PAGES), counts = new Int32Array(PAGES).fill(LONG)
      Object.assign(m, { isBatchedMesh: true, _multiDrawStarts: starts, _multiDrawCounts: counts, _multiDrawCount: 0, _colorsTexture: null })
      m.frustumCulled = m.matrixAutoUpdate = m.visible = false
      const now = () => [...this.tiles].filter(t => its(t)?.visible).sort((a, b) => a.body.renderOrder - b.body.renderOrder)
      m.onBeforeRender = () => {
        const all = now()
        all.forEach((t, i) => { starts[i] = t.page * LONG * 2 })
        // Before there is any land, one that is all nothing gets the paint ready, see `prepare` in view.js.
        m._multiDrawCount = all.length || +!this.tiles.size
      }
      group.add(m)
      return Object.assign(m, { its, now })
    })
  }
  // Some browsers (Firefox) cannot draw many at once: there every tile in sight is a drawing of its own.
  single() {
    for (const m of this.meshes) {
      const g = m.geometry = new BufferGeometry()
      g.setIndex(this.shape.index); g.attributes = this.shape.attributes; g.boundingSphere = new Sphere(); g.addGroup(0, LONG, 0)
      m.isBatchedMesh = false; m.material = [m.material]; m.onBeforeRender = () => {}
      m.parted = () => { g.clearGroups(); for (const t of m.now()) g.addGroup(t.page * LONG, LONG, 0) }
    }
  }
  open(gl) {
    this.gl = gl
    const put = (name, size, kind, bytes, normalized) => {
      const buffer = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, PAGES * CORNERS * size * bytes, gl.DYNAMIC_DRAW)
      this.shape.setAttribute(name, new GLBufferAttribute(buffer, kind, size, bytes, PAGES * CORNERS, normalized))
      return [buffer, CORNERS * size * bytes]
    }
    this.lists = [put('position', 3, gl.FLOAT, 4, false), put('normal', 3, gl.FLOAT, 4, false), put('lay', 4, gl.UNSIGNED_BYTE, 1, true)]
    if (!gl.getExtension('WEBGL_multi_draw')) this.single()
  }
  take(tile, lists) {
    const { gl } = this
    tile.book = this; tile.page = this.free.pop(); this.tiles.add(tile)
    lists.forEach((list, i) => { const [buffer, bytes] = this.lists[i]; gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, tile.page * bytes, list) })
  }
  drop(tile) { this.free.push(tile.page); this.tiles.delete(tile); tile.book = null }
  // Which of its ways to be drawn have anything to show, and how near that is.
  show() {
    for (const m of this.meshes) {
      m.visible = false; m.renderOrder = 9
      for (const t of this.tiles) { const o = m.its(t); if (o?.visible) { m.visible = true; m.renderOrder = min(m.renderOrder, o.renderOrder) } }
      m.parted?.()
    }
  }
}

// What the land is made of at a place, for the shader: sand, jungle, woods (more where it is autumn), and how near a way or a trail is.
// `step`: metres between corners; a way must be as wide as that to be drawn whole, 0 leaves it out.
export function made(x, z, high, out, k, step = 0) {
  const { sand, jungle } = soil(x, z, high), { woods, autumn } = thick(x, z)
  out[k] = 255 * sand; out[k + 1] = 255 * jungle; out[k + 2] = 127 * woods * (1 + autumn)
  const road = way(x, z), trod = min(road[4], road[7], step && step < 5 && (woods > 0.3 || jungle > 0.6) ? track(x, z) + 0.7 : 99)
  out[k + 3] = step ? 255 * clamp(0.5 - (trod - max(1.7, 0.55 * step)) / max(12, 3 * step), 0, 1) : 0
}

class Tile {
  constructor(x, z, size) {
    Object.assign(this, { x, z, size, below: null, body: null, sea: null, ready: false, low: 0, high: 0, seen: 0 })
    this.ball = new Sphere(new Vector3(), 0)
    // Beyond the middle of the open water the other side of the world follows: the same land, laid here once more.
    const { shift } = Object.assign(this, { shift: [x, z].map(v => wrap(v + size / 2) - v - size / 2) }); x += shift[0]; z += shift[1]
    // Whether the valley's own square is in it.
    this.home = x < HALF && z < HALF && x + size > -HALF && z + size > -HALF
    this.isles = ISLANDS.some(([a, b, r]) => a + r + 30 > x && a - r - 30 < x + size && b + r + 30 > z && b - r - 30 < z + size)
    // Whether a cave leads in from it.
    this.dug = PLACES.some(p => x < p.x1 && x + size > p.x0 && z < p.z1 && z + size > p.z0)
    // Whether a city lies in it, at the bottom of the bay.
    this.sunk = SUNK.some(([a, b, r]) => a + r > x && a - r < x + size && b + r > z && b - r < z + size)
  }
  // Metres from a place to its nearest corner or side.
  from(x, z) { return hypot(max(this.x - x, 0, x - this.x - this.size), max(this.z - z, 0, z - this.z - this.size)) }
  *build() {
    const step = this.size / CELLS, high = new Float32Array(RING * RING), n = CORNERS
    const p = new Float32Array(n * 3), up = new Float32Array(n * 3), lay = new Uint8Array(n * 4), v = new Vector3()
    for (let a = 0, k = 0; a < RING; a++) {
      for (let b = 0; b < RING; b++) high[k++] = hill(this.x + this.shift[0] + (a - 1) * step, this.z + this.shift[1] + (b - 1) * step)
      yield
    }
    let least = 1e9, most = -1e9
    for (let a = 0, i = 0; a < SIDE; a++) {
      for (let b = 0; b < SIDE; b++, i++) {
        const k = (a + 1) * RING + b + 1, x = this.x + a * step, z = this.z + b * step, h = high[k]
        p[i * 3] = x; p[i * 3 + 1] = h; p[i * 3 + 2] = z
        v.set(high[k - RING] - high[k + RING], 2 * step, high[k - 1] - high[k + 1]).normalize().toArray(up, i * 3)
        made(x + this.shift[0], z + this.shift[1], h, lay, i * 4, this.size < 300 ? step : 0)
        if (h < least) least = h
        if (h > most) most = h
      }
      if (a % 2) yield
    }
    const deep = 0.6 + this.size * 0.03
    for (let k = 0; k < SKIRT; k++) {
      const i = SIDE * SIDE + k, from = rim[k]
      for (let c = 0; c < 3; c++) { p[i * 3 + c] = p[from * 3 + c]; up[i * 3 + c] = up[from * 3 + c] }
      p[i * 3 + 1] -= deep
      lay.copyWithin(i * 4, from * 4, from * 4 + 4)
    }
    this.low = least; this.high = most
    const c = this.size / 2
    this.ball.center.set(this.x + c, (least + most) / 2, this.z + c)
    this.ball.radius = hypot(c, c, (most - least) / 2)
    // What of it hides things, see cover.js. Where a cave leads in there may be a hole.
    this.veil = most > 0 && !this.dug ? under(this.x, this.z, step, SIDE, (a, b) => p[(a * SIDE + b) * 3 + 1]) : null
    return [p, up, lay]
  }
}

export class Lands {
  // `ground` and `sea` are what they are painted with, `ground` twice: for land no cave leads into, which
  // hides what is behind it from the start, and for the land above the caves. `split`: how eagerly tiles are cut up.
  constructor(scene, ground, sea, split) {
    Object.assign(this, { ground, sea, split })
    this.group = new Group(); this.waters = new Group()
    this.group.matrixAutoUpdate = this.waters.matrixAutoUpdate = false
    scene.add(this.group, this.waters)
    this.roots = new Map()
    this.index = triangles(); this.books = [this.book()]
    this.wish = []; this.tiles = new Set()
    this.work = null; this.frame = this.hurry = 0
    this.near = true                     // whether the valley shows its own fine land
  }
  // As soon as there is a graphics chip.
  open(gl) { this.gl = gl; for (const b of this.books) b.open(gl) }
  book() {
    const { group, waters, ground, sea } = this
    return new Book(this.index, [[group, ground[0], t => !t.dug && t.body], [group, ground[1], t => t.dug && t.body], [waters, sea, t => t.sea]])
  }
  root(i, j) {
    const key = i * 64 + j
    if (!this.roots.has(key)) this.roots.set(key, new Tile(i * ROOT, j * ROOT, ROOT))
    return this.roots.get(key)
  }
  // Chooses the tiles for this frame. `near` is told which quarters of the valley are close by.
  update(x, y, z, seen, haze = null) {
    this.frame++
    // Somewhere else all at once, behind a white blink: most of what is around there is made before that clears.
    if (hypot(x - this.x, z - this.z) > LEAP) this.hurry = 12
    this.x = x; this.z = z
    for (const t of this.shown ?? []) { t.body.visible = false; if (t.sea) t.sea.visible = false }
    const shown = this.shown = []
    this.late = Infinity                 // how near there is no land at all yet, for check/race.mjs
    this.wish.length = 0
    const wish = (t, rank) => { t.rank = rank; this.wish.push(t) }
    const drowned = y < SEA && max(abs(x), abs(z)) > HALF && !below(x, z, y)
    const show = t => {
      t.seen = this.frame
      shown.push(t)
      if (haze?.murk && t.from(x, z) > haze.reach(t.high) || !seen(t.ball)) return
      // The deep ground only shows to whoever is under water, and then nothing far off does.
      if (drowned ? t.from(x, z) < 170 : t.high > -14) t.body.visible = true
      // The nearest first: they save painting the hills behind them.
      t.body.renderOrder = 2 + min(0.9, 0.0004 * t.from(x, z))
      if (t.sea) t.sea.visible = true
    }
    const visit = t => {
      const { size } = t, d = t.from(x, z)
      t.seen = this.frame
      if (t.home && size === 200) { if (d < NEAR) { this.fine.push(t); return } } else if (t.home && size < 200) return
      const land = !t.ready || t.high > -3 || t.isles || t.sunk && y < 4
      const cut = t.home ? size > 200 : size > FINE && land && hypot(d, 0.5 * max(0, y - t.high)) < this.split * size
      // Nor is anything made finer that the mist hides anyway.
      if (cut && !(t.ready && !t.home && haze?.murk && d > haze.reach(t.high))) {
        this.parts(t)
        // Coarse ones first, so that there is always something to see.
        const whole = t.below.every(c => c.ready || c.home && (c.size > 200 || c.from(x, z) < NEAR))
        if (whole || t.home) { for (const c of t.below) visit(c); return }
        for (const c of t.below) if (!c.ready) wish(c, d / size + 0.4)
      }
      if (t.ready) show(t); else { wish(t, d / size); this.late = min(this.late, d) }
    }
    this.fine = []
    this.around(x, z, FAR, visit)
    // Near the middle of the open water one will be over on the other side at once: what shows there is made ready.
    const near = v => abs(v) > REACH - 400 ? [v, v - Math.sign(v) * ROUND] : [v]
    if (!drowned) for (const a of near(x)) for (const b of near(z)) if (a !== x || b !== z) this.scout(a, b, y, wish)
    for (const b of this.books) b.show()
    if (this.frame % 60 === 0) this.tidy()
  }
  // The same choice for a place one is not at yet, without showing anything.
  scout(x, z, y, wish) {
    const visit = t => {
      const { size } = t, d = t.from(x, z)
      if (d > OVER) return
      t.seen = this.frame
      if (!t.ready) return wish(t, 1 + d / size)
      if (size <= FINE || !(t.high > -3 || t.isles) || hypot(d, 0.5 * max(0, y - t.high)) >= this.split * size) return
      for (const c of this.parts(t)) visit(c)
    }
    this.around(x, z, OVER, visit)
  }
  around(x, z, far, visit) {
    for (let i = floor((x - far) / ROOT); i <= floor((x + far) / ROOT); i++) for (let j = floor((z - far) / ROOT); j <= floor((z + far) / ROOT); j++) { const t = this.root(i, j); if (t.from(x, z) < far) visit(t) }
  }
  parts(t) { const h = t.size / 2; return t.below ??= [[0, 0], [0, h], [h, 0], [h, h]].map(([a, b]) => new Tile(t.x + a, t.z + b, h)) }
  veil(cover) { for (const t of this.shown) if (t.body.visible && t.veil && t.high - t.low > 2 && cover.sees(t.ball.center.x, t.ball.center.y, t.ball.center.z, t.ball.radius) && !cover.behind(t.x, t.low - 0.6 - t.size * 0.03, t.z, t.x + t.size, t.high, t.z + t.size)) cover.veil(t.veil, 1) }
  behind(off) {
    for (const t of this.shown) {
      if (t.body.visible) off.bounds(t.body, t.x, t.low - 0.6 - t.size * 0.03, t.z, t.x + t.size, t.high, t.z + t.size)
      if (t.sea?.visible) off.bounds(t.sea, t.x, SEA - 1, t.z, t.x + t.size, SEA + 1, t.z + t.size)
    }
  }
  // Is this corner of the valley close enough for its own fine land?
  close(x, z) { return this.fine.some(t => x >= t.x && z >= t.z && x < t.x + t.size && z < t.z + t.size) }
  get busy() { return this.wish.length }
  // Builds for so many milliseconds.
  make(ms) {
    if (this.hurry) { this.hurry--; ms = max(ms, 40) }
    const until = performance.now() + ms
    while (performance.now() < until) {
      if (!this.work) {
        let best = null
        for (const t of this.wish) if (!t.ready && (!best || t.rank < best.rank)) best = t
        if (!best) return
        this.work = { tile: best, rows: best.build() }
      }
      const { tile, rows } = this.work, { done, value } = rows.next()
      if (!done) continue
      this.work = null
      let book = this.books.find(b => b.free.length)
      if (!book) { this.books.push(book = this.book()); book.open(this.gl) }
      book.take(tile, value)
      tile.ready = true; tile.body = { visible: false, renderOrder: 2 }
      if (tile.low < SEA && !tile.home) tile.sea = { visible: false, renderOrder: 3 }
      tile.seen = this.frame
      this.tiles.add(tile)
    }
  }
  // Tiles nobody looked at for long are thrown away.
  tidy() {
    if (this.tiles.size < MANY) return
    const old = [...this.tiles].filter(t => this.frame - t.seen > 240).sort((a, b) => a.seen - b.seen).slice(0, 60)
    for (const t of old) {
      t.book.drop(t)
      t.body = t.sea = null; t.ready = false
      this.tiles.delete(t)
    }
  }
}

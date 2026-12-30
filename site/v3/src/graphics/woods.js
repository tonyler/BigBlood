import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, BufferGeometry, Mesh, Sphere, Vector3 } from '../../vendor/three.core.js'
import { KIND } from '../world/plants.js'
import { HALF, TILE } from '../world/terrain.js'
import { ACROSS, BLOCK, TINT, TRUNK, blockOf, leafOf, lobes, tip, unpack } from '../world/afar.js'
import { Shape, mixed, tube } from './models.js'

// Every tree of the world, all the way into the haze: cards for its lobes, a plain trunk, plain palms.
// They stand in fixed meshes, one set for each 400 m, so that a forest costs next to nothing. The
// plants of flora.js grow inside them when somebody comes close; the shader makes them give way there.
// Trunks and palms are few but there are some in every square: all in sight of one kind are drawn at once,
// see `Stand`, so that one more square in the corner of the eye costs no more draws.
const { sin, cos, PI, floor, hypot, max, min } = Math
const WIDE = 2 * BLOCK, MANY = ACROSS / 2
export const SQUARES = 80, FIRST = SQUARES / 2      // squares of flora.js along a side, and which one is number 0
// How far each is drawn, as a part of the whole way.
const LOBES = 1, TRUNKS = 0.52, HEADS = 0.72, CANES = 0.6
const at = (x, y, z) => new Vector3(x, y, z)

function card() {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3))
  g.setIndex([0, 1, 2, 2, 1, 3])
  return g
}
// Seven folded blades, two pieces each.
function palm() {
  const s = new Shape()
  for (let f = 0; f < 7; f++) {
    const a = f * 2.39996 + 0.2, rise = 0.66 - 0.6 * f / 7, long = 0.95, leaf = mixed([0.30, 0.52, 0.17], [0.52, 0.66, 0.24], f * 0.37 % 1), pale = mixed(leaf, [0.80, 0.82, 0.38], 0.45), side = at(cos(a), 0, -sin(a))
    let last
    for (const t of [0.04, 0.5, 1]) {
      const p = at(sin(a), 0, cos(a)).multiplyScalar(long * (t - 0.16 * t * t)).setY((rise + 0.22) * t * 1.5 - (1.05 + 0.35 * rise) * t * t), w = t === 0.5 ? 0.17 : 0.05
      const row = [s.dot(p.clone().addScaledVector(side, w).setY(p.y - w * 0.7), leaf, 0.1 + t), s.dot(p, pale, 0.1 + t), s.dot(p.clone().addScaledVector(side, -w).setY(p.y - w * 0.7), leaf, 0.1 + t)]
      if (last) for (const j of [0, 1]) s.index.push(last[j], last[j + 1], row[j], row[j], last[j + 1], row[j + 1])
      last = row
    }
  }
  return s.make()
}
// A clump of plumes that bend outward.
function canes() {
  const s = new Shape()
  for (let c = 0; c < 4; c++) {
    const a = c * 2.39996, r = 0.17 * Math.sqrt(c + 0.4), high = 6.6 - 0.5 * c, out = c ? 1.5 : 0.4, p = t => at(r * sin(a) + sin(a) * out * t * t, -0.15 + high * t * (1 - 0.13 * t * t), r * cos(a) + cos(a) * out * t * t)
    s.sweep([0, 0.62, 1].map(p), 3, t => t < 0.1 ? 0.07 : t < 0.9 ? 0.52 : 0.04, (t, k) => t < 0.1 ? [0.48, 0.54, 0.2] : mixed([0.34, 0.50, 0.17], [0.62, 0.72, 0.27], (k % 2) * 0.6 + 0.4 * (t > 0.9)))
  }
  s.sway.fill(0.3)
  return s.make()
}
// How far one of them reaches from where it stands, whatever the shader does with it: aside, down and up.
function reach(form) {
  const p = form.attributes.position
  let wide = 0, low = 0, high = 0
  for (let i = 0; i < p.count; i++) { wide = max(wide, hypot(p.getX(i), p.getZ(i))); low = min(low, p.getY(i)); high = max(high, p.getY(i)) }
  return (x, y, z) => [(wide + 0.1) * max(x, z) + 1, (0.1 - low) * y + 1, (high + 0.1) * y + 1]
}
const lobe = (x, y, z) => { const r = 1.25 * (0.78 * max(x, y, z) + 0.14 * (x + y + z)); return [1.95 * max(r, x, y, z) + 1, 1.25 * max(r, y, x, z) + 1, 1.25 * max(r, y, x, z) + 1] }
const trunk = (x, y) => [3 * x + 2, y + 1.5, y + 1.5]
function cactus() {
  const s = new Shape(), green = (t, k) => k % 2 ? [0.30, 0.46, 0.26] : [0.44, 0.60, 0.32]
  s.sweep([[0, 0, 0], [0, 0.88, 0], [0, 1, 0]].map(p => at(...p)), 6, t => t < 0.9 ? 0.155 : 0.05, green)
  for (const [e, low, high, out] of [[1, 0.36, 0.76, 0.40], [-1, 0.50, 0.84, 0.35]]) s.sweep([[0.05 * e, low, 0], [out * e, low + 0.05, 0.025], [out * e, high, 0.02]].map(p => at(...p)), 4, t => t > 0.9 ? 0.06 : 0.095, green)
  return s.make()
}

// The box around records of eight, wide enough for what the shader makes of them.
function around(list, reach) {
  const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]
  for (let o = 0; o < list.length; o += 8) {
    const [aside, down, up] = reach(list[o + 3], list[o + 4], list[o + 5])
    for (let c = 0; c < 3; c++) { box[c] = min(box[c], list[o + c] - (c === 1 ? down : aside)); box[c + 3] = max(box[c + 3], list[o + c] + (c === 1 ? up : aside)) }
  }
  return box
}
const ballOf = ([x0, y0, z0, x1, y1, z1]) => new Sphere(at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), hypot(x1 - x0, y1 - y0, z1 - z0) / 2)
function formed(form) {
  const g = new InstancedBufferGeometry()
  g.index = form.index
  for (const [name, data] of Object.entries(form.attributes)) if (name !== 'uv') g.setAttribute(name, data)
  return g
}
// The form of a tree belongs to all of its kind: it stays on the chip when one wood goes.
function forget(g) {
  g.index = null
  for (const name in g.attributes) if (name !== 'base' && name !== 'shape') g.deleteAttribute(name)
  g.dispose()
}
// All trunks, or all palms, that are in sight: one mesh, however many squares they stand in. A clump holds
// those of 200 m. They are only written anew when a clump comes into sight or leaves it.
export class Stand {
  constructor(kind) {
    this.kind = kind; this.now = []; this.room = 0
    const m = this.mesh = new Mesh(formed(kind.shape), kind.look)
    m.frustumCulled = m.matrixAutoUpdate = m.visible = false; m.renderOrder = kind.order
    this.grow(256)
  }
  grow(room) {
    const { mesh } = this, g = formed(this.kind.shape), many = name => { const a = new InstancedBufferAttribute(new Float32Array(room * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a) }
    many('base'); many('shape'); g.instanceCount = 0
    forget(mesh.geometry); mesh.geometry = g; this.room = room; this.now.length = 0
  }
  clumps(list) {
    const by = new Map(), { kind } = this
    for (let o = 0; o < list.length; o += 8) { const key = floor(list[o] / BLOCK) * 1000 + floor(list[o + 2] / BLOCK); if (!by.has(key)) by.set(key, []); const l = by.get(key); for (let c = 0; c < 8; c++) l.push(list[o + c]) }
    return [...by.values()].map(l => { const box = around(l, kind.reach); return { stand: this, to: kind.to, list: new Float32Array(l), box, ball: ballOf(box), visible: false } })
  }
  show(clumps) {
    const { now, mesh } = this
    if (now.length === clumps.length && now.every((c, i) => c === clumps[i])) { mesh.visible = now.length > 0; return }
    let n = 0
    for (const c of clumps) n += c.list.length / 8
    if (n > this.room) this.grow(max(n, this.room * 2))
    const { base, shape } = mesh.geometry.attributes
    let i = 0
    for (const { list } of clumps) for (let o = 0; o < list.length; o += 8, i += 4) for (let c = 0; c < 4; c++) { base.array[i + c] = list[o + c]; shape.array[i + c] = list[o + 4 + c] }
    for (const a of [base, shape]) { a.clearUpdateRanges(); a.addUpdateRange(0, i); a.needsUpdate = true }
    mesh.geometry.instanceCount = n; mesh.visible = n > 0; this.now = clumps
  }
}

export class Woods {
  // `paint` makes a material as the valley does; `edged`: how leaf edges are drawn.
  constructor(scene, uniforms, paint, glsl, edged, records) {
    this.scene = scene; this.hand = uniforms.hand.value
    const solid = (vert, frag, FAR) => paint(vert, frag, { defines: { FAR: FAR.toFixed(2) } })
    this.kinds = [
      { shape: card(), look: paint(glsl.lobeVert, glsl.lobeFrag, edged), to: LOBES, order: 5, reach: lobe },
      { shape: tube(3, 1, false), look: solid(glsl.barkVert, glsl.barkFrag, TRUNKS), to: TRUNKS, order: 2, reach: trunk },
      { shape: palm(), look: solid(glsl.plantVert, glsl.plantFrag, HEADS), to: HEADS, order: 2 },
      { shape: canes(), look: solid(glsl.plantVert, glsl.plantFrag, CANES), to: CANES, order: 2 },
      { shape: cactus(), look: solid(glsl.plantVert, glsl.plantFrag, CANES), to: CANES, order: 2 }
    ]
    for (const k of this.kinds) k.reach ??= reach(k.shape)
    this.stands = this.kinds.map((k, i) => i ? new Stand(k) : null)
    for (const s of this.stands) if (s) scene.add(s.mesh)
    this.parts = new Map()               // what stands, by its 400 m square; the valley's own trees are 'home'
    this.data = null; this.start = null
    this.parts.set('home', this.build(this.valley(records)))
  }
  // The trees of the valley, from what is planted there.
  valley(v) {
    const all = this.kinds.map(() => [])
    for (let i = 0; i < v.length; i += 8) {
      const kind = v[i + 6]
      if ((kind === KIND.crown || kind === KIND.shrub) && v[i + 3] >= BIG) all[0].push(v[i], v[i + 1], v[i + 2], v[i + 3] * 0.9, v[i + 4] * 0.9, v[i + 5] * 0.9, KIND.bulk, v[i + 7])
      if (kind === KIND.trunk) all[1].push(...v.subarray(i, i + 8))
    }
    return all
  }
  load(url) { return fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => this.take(new Uint16Array(b))) }
  // Where each block begins; they lie one after the other.
  take(data) {
    const n = data.length / 5, start = new Uint32Array(ACROSS * ACROSS + 1)
    for (let k = 0; k < n; k++) start[blockOf(data[k * 5] / 16 - 2048, data[k * 5 + 1] / 16 - 2048) + 1]++
    for (let b = 0; b < ACROSS * ACROSS; b++) start[b + 1] += start[b]
    this.data = data; this.start = start
  }
  // The trees of one 400 m square as records of eight, by kind of mesh.
  gather(a, b) {
    const all = this.kinds.map(() => []), [leaf, wood, heads, clumps, spines] = all
    for (let i = a * 2; i < a * 2 + 2; i++) for (let k = this.start[i * ACROSS + b * 2]; k < this.start[i * ACROSS + b * 2 + 2]; k++) {
      const [sort, x, y, z, s, r, h] = unpack(this.data, k)
      if (sort === 'bamboo') { clumps.push(x, y - 0.03, z, s, s * 1.02, s, KIND.bamboo, r); continue }
      if (sort === 'cactus') { spines.push(x, y - 0.05, z, 0.9 + 0.5 * s, 1.7 + 1.7 * s, 0.9 + 0.5 * s, KIND.cactus, r); continue }
      const t = TINT[sort](r)
      if (sort === 'palm') { const half = 2.7 * s; heads.push(x + tip(half, t) / 0.4, y + 2 * half - 0.42, z, 2.5 * s, 2.1 * s, 2.5 * s, KIND.palm, t) }
      const [mid, thick, half] = TRUNK[sort]
      wood.push(x, y + mid * s - (sort === 'palm' ? 0.3 : 0), z, thick * s, half * s, thick * s, KIND.trunk, sort === 'kapok' || sort === 'fig' ? 10 + r : t)
      const tint = leafOf(sort, r, h)
      for (const [p, q, w, l, m, n] of lobes(sort, r)) leaf.push(x + p * s, y + q * s, z + w * s, l * s, m * s, n * s, KIND.bulk, tint)
    }
    return all
  }
  // Each kind has its own bounds: the few palms of a square need not be drawn because its firs are in view.
  build(all) {
    const meshes = [], clumps = []
    all.forEach((list, k) => {
      if (!list.length) return
      if (this.stands[k]) { clumps.push(...this.stands[k].clumps(list)); return }
      const n = list.length / 8, base = new Float32Array(n * 4), shape = new Float32Array(n * 4), { shape: form, look, order, to, reach } = this.kinds[k], g = formed(form)
      for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { base[i * 4 + c] = list[i * 8 + c]; shape[i * 4 + c] = list[i * 8 + 4 + c] }
      g.setAttribute('base', new InstancedBufferAttribute(base, 4)); g.setAttribute('shape', new InstancedBufferAttribute(shape, 4))
      g.instanceCount = n
      const m = new Mesh(g, look)
      m.frustumCulled = m.matrixAutoUpdate = m.visible = false
      m.renderOrder = order; m.to = to; m.box = around(list, reach); m.ball = ballOf(m.box)
      this.scene.add(m); meshes.push(m)
    })
    return { meshes, all: [...meshes, ...clumps] }
  }
  drop(part) { for (const m of part.meshes) { this.scene.remove(m); forget(m.geometry) } }
  get shown() { return [...[...this.parts.values()].flatMap(p => p.meshes), ...this.stands.map(s => s?.mesh)].filter(m => m?.visible) }
  // What is still in sight once it is known what hides behind what: called before each picture of the valley.
  settle() {
    const sight = this.stands.map(() => [])
    for (const { all } of this.parts.values()) for (const c of all) if (c.stand && c.visible) sight[this.stands.indexOf(c.stand)].push(c)
    this.stands.forEach((s, k) => s?.show(sight[k]))
  }
  behind(off) { for (const { all } of this.parts.values()) for (const m of all) if (m.visible) off.bounds(m, ...m.box) }
  // `ms`: how long it may take to put up more of them.
  update(ex, ez, seen, ms) {
    const end = this.hand.y
    for (const { all } of this.parts.values()) for (const m of all) {
      // Metres to the nearest tree, not to the edge of the ball around them all: that is much wider.
      const { box } = m
      m.visible = hypot(max(box[0] - ex, 0, ex - box[3]), max(box[2] - ez, 0, ez - box[5])) < end * m.to && seen(m.ball)
    }
    if (!this.data) return
    const until = performance.now() + ms, wish = [], from = v => floor(v / WIDE + MANY / 2)
    for (let a = max(0, from(ex - end)); a <= min(MANY - 1, from(ex + end)); a++) for (let b = max(0, from(ez - end)); b <= min(MANY - 1, from(ez + end)); b++) {
      const d = hypot((a + 0.5 - MANY / 2) * WIDE - ex, (b + 0.5 - MANY / 2) * WIDE - ez)
      if (!this.parts.has(a * MANY + b) && d < end + WIDE * 0.7) wish.push([d, a, b])
    }
    wish.sort((a, b) => a[0] - b[0])
    for (const [, a, b] of wish) { this.parts.set(a * MANY + b, this.build(this.gather(a, b))); if (performance.now() > until) break }
    for (const [key, part] of this.parts) if (key !== 'home' && hypot((floor(key / MANY) + 0.5 - MANY / 2) * WIDE - ex, (key % MANY + 0.5 - MANY / 2) * WIDE - ez) > end + WIDE * 1.6) { this.drop(part); this.parts.delete(key) }
  }
}
// From this size on a crown or a bush of the valley is seen from far away.
export const BIG = 0.7
// Which squares have their real plants, for the shader: the valley's own always have.
export function squares() {
  const all = new Uint8Array(SQUARES * SQUARES)
  for (let i = 0; i < SQUARES; i++) for (let j = 0; j < SQUARES; j++) if (max(Math.abs((i - FIRST + 0.5) * TILE), Math.abs((j - FIRST + 0.5) * TILE)) < HALF - 50) all[j * SQUARES + i] = 255
  return all
}

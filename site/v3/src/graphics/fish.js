import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, ShapeUtils, Vector2, Vector3 } from '../../vendor/three.core.js'
import { Kit, paint } from '../world/kit.js'
import { ROD_TIP } from '../character/goods.js'
import { FISH } from '../game/fishes.js'
import { geometry, painted } from './built.js'

// Gone Fishing as it is seen: the lines from the tips of the rods, the floats, and what hangs on a line that has just
// come out of the water. Every fish is put together from the same parts the book shows flat, see game/fishes.js, and
// only when somebody catches it.
const LINES = 8, STEPS = 12, SEES = 45, SHOWN = 3
const { cos, hypot, max, min, PI, sin, sqrt } = Math
const inside = (x, y, points) => { let odd = false; for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const [a, b] = points[i], [c, d] = points[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) odd = !odd } return odd }
// How far the side of the fish stands out at x, y.
const surface = (looks, x, y) => looks.reduce((most, o) => {
  if (o.is === 'board') return inside(x, y, o.points) ? max(most, o.deep) : most
  if (o.is !== 'ball') return most
  const a = (o.roll ?? 0) * PI / 180, dx = x - o.x, dy = y - o.y, u = (dx * cos(a) + dy * sin(a)) / o.rx, v = (dy * cos(a) - dx * sin(a)) / o.ry
  return max(most, o.deep * sqrt(max(0, 1 - u * u - v * v)))
}, 0)
// A flat piece of any outline, from z0 to z1.
function piece(k, points, z0, z1, colour) {
  const p = paint(colour), ring = points.map(([x, y]) => new Vector2(x, y)), n = ring.length
  if (ShapeUtils.isClockWise(ring)) ring.reverse()
  const faces = ShapeUtils.triangulateShape(ring, [])
  for (const [z, s] of [[z1, 1], [z0, -1]]) { const ids = ring.map(({ x, y }) => k.corner(x, y, z, 0, 0, s, p)); for (const [a, b, c] of faces) s > 0 ? k.index.push(ids[a], ids[b], ids[c]) : k.index.push(ids[a], ids[c], ids[b]) }
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], q = [[a, z1], [a, z0], [b, z0], [b, z1]].map(([v, z]) => k.corner(v.x, v.y, z, b.y - a.y, a.x - b.x, 0, p)); k.index.push(q[0], q[1], q[2], q[0], q[2], q[3]) }
}
// A round mark that lies on the skin, on both sides.
function mark(k, looks, { x, y, rx, ry, colour, roll = 0, glows, out }) {
  const p = paint((glows ? 'glow ' : '') + colour), a = roll * PI / 180, around = 14
  for (const s of [1, -1]) {
    const at = (u, v) => { const px = x + u * rx * cos(a) - v * ry * sin(a), py = y + u * rx * sin(a) + v * ry * cos(a); return k.corner(px, py, s * ((out ?? surface(looks, px, py)) + 0.005), 0, 0, s, p) }
    const middle = at(0, 0), rings = [0.5, 1].map(r => Array.from({ length: around }, (_, i) => at(r * cos(i / around * 2 * PI), r * sin(i / around * 2 * PI))))
    const face = (a, b, c) => s > 0 ? k.index.push(a, b, c) : k.index.push(a, c, b)
    for (let i = 0; i < around; i++) { const j = (i + 1) % around; face(middle, rings[0][i], rings[0][j]); face(rings[0][i], rings[1][i], rings[1][j]); face(rings[0][i], rings[1][j], rings[0][j]) }
  }
}
const PARTS = {
  ball: (k, o) => k.within(o.x, o.y, 0, 0, k => k.ball(0, 0, 0, o.rx, o.colour, { tall: o.ry / o.rx, flat: o.deep / o.rx, sides: o.rx > 0.15 ? 20 : 12 }), { roll: o.roll ?? 0 }),
  board: (k, o) => piece(k, o.points, -o.deep, o.deep, o.colour),
  side: (k, o) => { for (const s of o.one ? [o.one] : [1, -1]) piece(k, o.points, s * o.out - 0.006, s * o.out + 0.006, o.colour) },
  mark: (k, o, looks) => mark(k, looks, o),
  eye: (k, o, looks) => { const z = max(0, (o.out ?? surface(looks, o.x, o.y)) - o.r * 0.25); for (const s of o.one ? [o.one] : [1, -1]) k.ball(o.x, o.y, s * z, o.r, 'fffdf6', { sides: 12 }).ball(o.x + o.r * 0.2, o.y, s * (z + o.r * 0.5), o.r * 0.62, '23202a', { sides: 10 }) },
  top: (k, o) => k.within(0, o.high, 0, 0, k => piece(k, o.points, -0.006, 0.006, o.colour), { tip: -90 }),
  flower: (k, o, looks) => { for (let i = 0; i < 5; i++) mark(k, looks, { x: o.x + 0.028 * sin(i * 0.4 * PI), y: o.y + 0.028 * cos(i * 0.4 * PI), rx: 0.018, ry: 0.018, colour: o.colour }); k.ball(o.x, o.y, surface(looks, o.x, o.y), 0.014, 'f4cf3c', { sides: 7 }).ball(o.x, o.y, -surface(looks, o.x, o.y), 0.014, 'f4cf3c', { sides: 7 }) },
  ring: (k, o) => { for (let i = 0; i < 12; i++) { const at = i => [o.x + o.r * 0.8 * cos(i / 6 * PI), o.y + o.r * 0.8 * sin(i / 6 * PI), 0]; k.bar(at(i), at(i + 1), o.r * 0.2, o.colour, 7) } },
  swirl: (k, o, looks) => { for (const s of [1, -1]) for (let i = 0, was = null; i < 30; i++) { const a = i / 29 * 4.4 * PI, r = o.r * (1 - i / 32), x = o.x + r * cos(a), y = o.y + r * sin(a), now = [x, y, s * (surface(looks, x, y) + 0.004)]; if (was) k.bar(was, now, o.r * 0.085, o.colour, 5); was = now } }
}
export function modelled(n) { const k = new Kit(), { looks } = FISH[n]; for (const o of looks) PARTS[o.is](k, o, looks); return geometry(k) }

const bob = () => { const k = new Kit(); k.ball(0, 0.012, 0, 0.055, 'fbf6ea', { sides: 14 }).lathe(0, 0.012, 0, [[0.0565, 0], [0.049, 0.029], [0.029, 0.049], [0, 0.0565]], 'e23f3a', { sides: 14, smooth: true }).bar([0, 0.05, 0], [0, 0.15, 0], 0.009, 'e23f3a', 6).ball(0, 0.155, 0, 0.016, 'fbf6ea', { sides: 7 }); return geometry(k) }
// A bit of line, one long, along +y.
const bit = () => { const k = new Kit(); k.lathe(0, 0, 0, [[1, 0], [1, 1]], 'f4f1e6', { sides: 4 }); return geometry(k) }
const place = new Matrix4(), a = new Vector3(), b = new Vector3(), d = new Vector3(), way = new Vector3(), UP = new Vector3(0, 1, 0), q = new Quaternion(), e = new Euler(), size = new Vector3()

export class Fish {
  constructor(valley, signs) {
    const skin = painted(valley, signs, undefined, false, null, true)
    this.many = (g, n) => {
      const o = new InstancedMesh(g, skin, n)
      o.instanceMatrix.setUsage(DynamicDrawUsage); o.count = 0; o.visible = o.frustumCulled = o.matrixAutoUpdate = false
      valley.scene.add(o); valley.lowly.push(o)
      return o
    }
    this.string = this.many(bit(), LINES * STEPS); this.bobs = this.many(bob(), LINES); this.shown = []; this.models = new Map()
    this.tip = new Vector3()
  }
  // Where the tip of somebody's rod is. In one's own eyes the paws have a lens of their own, and what they hold is
  // where it looks to be through that one.
  tipOf(entry, paws, camera) {
    if (!entry) return null
    const t = this.tip.set(0, ROD_TIP, 0).applyMatrix4(entry.frame)
    if (!paws) return t
    const k = Math.tan(camera.fov * PI / 360) / paws.lens.half
    return t.set(t.x * k, t.y * k, t.z).applyMatrix4(camera.matrixWorld)
  }
  // A line from `a` to `b`, hanging through by `sag`.
  draws(from, to, sag, eye) {
    const { string } = this
    for (let i = 0; i < STEPS && string.count < LINES * STEPS; i++) {
      const at = (v, t) => v.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - sag * 4 * t * (1 - t), from.z + (to.z - from.z) * t)
      at(a, i / STEPS); at(b, (i + 1) / STEPS)
      const thick = max(0.002, 0.0009 * eye.distanceTo(a)), long = way.copy(b).sub(a).length()
      if (long < 1e-5) continue
      string.setMatrixAt(string.count++, place.compose(a, q.setFromUnitVectors(UP, way.divideScalar(long)), size.set(thick, long, thick)))
    }
  }
  model(n) {
    let g = this.models.get(n)
    if (!g) { if (this.models.size > 7) { const [old, was] = this.models.entries().next().value; if (!this.shown.some(o => o.visible && o.geometry === was)) { was.dispose(); this.models.delete(old) } } this.models.set(n, g = modelled(n)) }
    return g
  }
  // `who(id)`: the dog of a friend, null where it is not drawn. `mine`: what this player holds, and the paws if it is
  // seen through its own eyes.
  update(fishing, who, mine, paws, camera) {
    const { string, bobs, shown } = this, eye = camera.position
    string.count = bobs.count = 0
    let fish = 0
    if (fishing?.lines.size || fishing?.caught.size) for (const id of new Set([...fishing.lines.keys(), ...fishing.caught.keys()])) {
      const own = id === fishing.id, entry = own ? mine : who(id), tip = this.tipOf(entry, own && paws, camera), line = fishing.lines.get(id)
      if (!tip || tip.distanceTo(eye) > SEES) continue
      if (line && bobs.count < LINES) {
        // Far away the float is drawn larger: whoever fishes has to see it tremble.
        const [x, y, z] = fishing.floats(id, tip), far = hypot(x - tip.x, z - tip.z), big = min(4, max(1, eye.distanceTo(d.set(x, y, z)) / 3.5)), tight = line.k === 'fight' ? 0 : line.k === 'bite' ? 0.02 : 0.07
        bobs.setMatrixAt(bobs.count++, place.compose(d.set(x, y, z), q.setFromEuler(e.set(0, 0, line.k === 'fight' ? 0.5 * sin(fishing.time * 9) : 0.12 * sin(fishing.time * 1.7 + x))), size.setScalar(big)))
        this.draws(tip, { x, y: y + 0.16 * big, z }, max(0, min(tight * far, (tip.y - y) * 0.4)), eye)
      }
      const got = fishing.caught.get(id)
      if (!got || fish === SHOWN) continue
      // It hangs by its nose, as large as it can be and still be looked at, and shows the eye one side, then after a quick turn the other.
      const t = fishing.time - got.since, large = max(0.2, min(0.85, got.cm / 100)), up = min(1, t / 0.5), deep = 0.3 + 0.5 * (1 - up) * (1 - up), swing = 0.22 * sin(t * 2.6) * Math.exp(-t * 0.5)
      d.set(tip.x + swing * deep, tip.y - deep, tip.z)
      this.draws(tip, d, 0, eye)
      const o = shown[fish] ??= this.many(this.model(got.n), 1), nose = FISH[got.n].looks.reduce((m, o) => max(m, o.points && o.is !== 'top' ? max(...o.points.map(p => p[0])) : o.rx ? o.x + o.rx : -9), 0)
      fish++; o.geometry = this.model(got.n); o.count = 1
      const turns = t / 3.2, late = max(0, turns % 1 - 0.75) * 4, side = Math.atan2(eye.x - d.x, eye.z - d.z) + PI * (Math.floor(turns) + late * late * (3 - 2 * late)) + 0.35 * sin(t * 1.7)
      q.setFromEuler(e.set(0, side, PI / 2 + swing + 0.1 * sin(t * 14) * Math.exp(-t * 0.8), 'YXZ'))
      d.sub(a.set(nose * large, 0, 0).applyQuaternion(q))
      o.setMatrixAt(0, place.compose(d, q, size.setScalar(large))); o.instanceMatrix.needsUpdate = true
    }
    for (let i = 0; i < shown.length; i++) shown[i].visible = i < fish
    for (const o of [string, bobs]) if (o.visible = o.count > 0) o.instanceMatrix.needsUpdate = true
  }
}

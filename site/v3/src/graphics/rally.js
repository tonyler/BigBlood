import { BufferGeometry, CanvasTexture, DataTexture, Frustum, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, Sphere, Vector3 } from '../../vendor/three.core.js'
import { drawn, joined } from '../game/stages.js'
import { Kit } from '../world/kit.js'
import { land } from '../world/terrain.js'
import { terra } from '../world/plan.js'
import { crowd } from '../world/raceway.js'
import { geometry, none, painted, shaped } from './built.js'
import { draw } from './signs.js'
import { Shades, flings, tread } from './machines.js'
import { Karts } from './karts.js'
import { Post } from './mailplanes.js'
import { once } from './textures.js'

// A race through open country (world/wild.js) has no place of its own: it runs through the lands themselves, and here is what
// is there only as long as it is on. The karts, what their wheels leave behind, and what stands along the road; all of it in the
// paints of the village, in the light of the valley. Whoever leaves takes every bit of it away again.
const { sin, cos, PI, hypot, min, max, abs, floor, random } = Math
const MOST = 24, HALF = 0.62, LONG = 0.98, PRINT = 0.68        // karts; half of what one covers; and one print of a tyre
const seen = new Matrix4(), inView = new Frustum(), ball = new Sphere(), spot = new Vector3()
const below = (k, x, z) => land(x, z)
export class Rally {
  constructor(valley, built) { this.valley = valley; this.built = built; this.stage = null }
  enter(map, stage) {
    if (this.stage === stage) return
    this.leave()
    const { valley, built } = this, { way } = stage, { lists, patches, about, signs: marks, used, picture } = stage.drawn ?? drawn(stage)
    this.stage = stage; stage.drawn = null; this.patches = patches
    const signs = this.signs = once(new CanvasTexture(picture ?? draw(marks, used)))
    signs.minFilter = LinearMipmapLinearFilter; signs.magFilter = LinearFilter; signs.anisotropy = valley.quality.sharp; signs.flipY = false
    // The finer pictures of closer.js are those of the village: of these signs there are none.
    this.none = new DataTexture(new Uint8Array(64 * 16 * 4), 64, 16); this.none.needsUpdate = true
    const paint = this.paint = painted(valley, signs, { ...none(), where: { value: this.none } }, false, null, true)
    this.group = new Group(); this.shapes = new Set(); this.shades = []; this.group.matrixAutoUpdate = false
    const big = shaped(lists, about), add = (g, coat = paint) => { const m = new Mesh(g, coat); m.matrixAutoUpdate = false; m.frustumCulled = false; this.group.add(m); this.shapes.add(g); return m }
    for (const a of [...Object.values(big.attributes), big.index]) a.onUpload(function () { this.array = null })
    // What stands there is one list; of that, only the pieces in sight.
    const piece = () => { const g = new BufferGeometry(); for (const key in big.attributes) g.setAttribute(key, big.attributes[key]); g.setIndex(big.index); g.boundingSphere = big.boundingSphere; g.boundingBox = big.boundingBox; this.shapes.add(g); return g }
    this.runs = Array.from({ length: 5 }, () => add(piece()))
    this.casts = Array.from({ length: 2 }, () => { const m = new Mesh(piece(), built.cast); m.matrixAutoUpdate = m.frustumCulled = m.visible = false; valley.casting.add(m); valley.shades.push(m); return m })
    this.crowd = way.stands.length ? [0, 1].map(half => { const k = new Kit(); for (const [i, s] of way.stands.entries()) k.within(s.x - way.middle[0], s.y, s.z - way.middle[2], s.turn, k => crowd(k, half, map.key + i)); return add(geometry(k)) }) : []
    this.karts = new Karts(g => add(g, built.solid), valley); this.post = map.mail ? new Post(g => add(g, built.solid)) : null
    this.soft = new Shades(MOST); this.shapes.add(this.soft.mesh.geometry); this.group.add(this.soft.mesh)
    this.wheels = new WeakMap(); this.heavy = []
    valley.scene.add(this.group); valley.lowly.push(this.group); valley.sunAt = null; valley.aloft = !!map.mail
  }
  leave() {
    if (!this.stage) return
    const { valley } = this, off = (list, o) => { const i = list.indexOf(o); if (i >= 0) list.splice(i, 1) }
    valley.scene.remove(this.group); off(valley.lowly, this.group); valley.aloft = false
    for (const m of this.casts) { valley.casting.remove(m); off(valley.shades, m) }
    for (const o of this.heavy) off(valley.heavy, o)
    for (const g of this.shapes) g.dispose()
    for (const o of [this.paint, this.signs, this.none, this.soft.mesh.material]) o.dispose()
    this.karts.leave()
    this.stage = this.karts = this.post = this.group = this.soft = null; this.runs = this.casts = this.crowd = this.heavy = []; valley.sunAt = null
  }
  update(game, camera, t, dt, traces) {
    const { valley, patches } = this, { position: eye } = camera, { way } = this.stage, far = valley.haze.reach?.(eye.y) ?? 400
    inView.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const shows = (meshes, counts) => { const now = joined(patches, counts, meshes.length); meshes.forEach((m, i) => { if (m.visible = i < now.length) m.geometry.setDrawRange(...now[i]) }) }
    shows(this.runs, ([, , x, y, z, r]) => hypot(x - eye.x, z - eye.z) - r < far && inView.intersectsSphere(ball.set(spot.set(x, y, z), r)))
    shows(this.casts, ([, , x, , z, r]) => hypot(x - eye.x, z - eye.z) - r < valley.quality.reach * 1.5)
    this.crowd.forEach((m, i) => { m.matrix.makeTranslation(way.middle[0], 0.26 * max(0, sin(t * 5.2 + i * PI)) ** 0.7, way.middle[2]) })
    const karts = [...game.karts()].slice(0, MOST)
    this.karts.update(karts, dt, eye); this.post?.update(game, eye, t)
    // Their shadows lie on the ground, and grow pale over a cliff. What grows gives way to them, as it does to every car.
    karts.forEach((k, n) => {
      const high = max(0, k.y - land(k.x, k.z)), h = this.heavy[n] ??= valley.heavy[valley.heavy.push({ half: HALF, long: LONG }) - 1]
      Object.assign(h, { x: k.mail && high > 1 ? 1e6 : k.x, y: k.y, z: k.z, yaw: k.yaw })
      if (k.mail) { this.soft.lay(n, k, 2.4 * (1 + high * 0.02), 2.1 * (1 + high * 0.02), below); this.soft.tone(n, 0.42 / (1 + high * 0.05), 0); return }
      this.soft.lay(n, k, HALF * 1.28 * (1 + high * 0.02), LONG * 1.155 * (1 + high * 0.02), below); this.soft.tone(n, 0.62 / (1 + high * 0.3), 1)
      const away = hypot(k.x - eye.x, k.z - eye.z)
      if (dt && away < 70) this.rolls(k, dt, traces, away < 30)
    })
    for (const o of this.heavy.splice(karts.length)) valley.heavy.splice(valley.heavy.indexOf(o), 1)
    this.soft.shows(karts.map((_, n) => n))
    this.group.updateMatrixWorld(true)
  }
  // Tyres press into soft ground, and throw it behind them.
  rolls(k, dt, traces, near) {
    let w = this.wheels.get(k)
    if (!w) this.wheels.set(k, w = { went: 0, due: 0 })
    if (k.ground === false) return
    const speed = hypot(k.vx, k.vz), slide = k.slide ? 1 : 0, what = terra(k.x, k.z, k.y), hard = what === 'road' || what === 'paving' || what === 'rock'
    w.went += speed * dt; w.due += (abs(k.u) * 0.5 + slide * 8) * dt * (traces.calm ? 0.4 : 1)
    const n = min(5, floor(w.due)), how = { vx: k.vx, vz: k.vz, yaw: k.yaw, y: k.y, slip: slide * 0.5, drift: slide * 2, speed: k.u, gas: k.gas ?? 1 }
    w.due -= floor(w.due)
    // They go so fast that one step of the picture is several prints: those lie behind one another on the way it came.
    if (hard && !slide || !near) w.went %= PRINT
    else for (; w.went > PRINT; w.went -= PRINT) for (const s of [-1, 1]) {
      const [x, , z] = k.spot(s * 0.5, 0.04, 0.6), back = min(1, (w.went - PRINT) / (speed || 1))
      tread(traces, what, x - k.vx * back, z - k.vz * back, how, hard, PRINT / 2)
    }
    for (let i = 0; i < n; i++) { const [x, y, z] = k.spot(random() < 0.5 ? -0.5 : 0.5, 0.06, 0.72); flings(traces, what, x, y, z, how, sin(k.yaw), cos(k.yaw), hard, slide * 0.8) }
  }
}

import { Group, Mesh } from '../../vendor/three.core.js'
import { Kit, paint } from '../world/kit.js'
import { DOOR, DRIFT, LAMPS } from '../world/heart.js'
import { at, cave } from '../world/under.js'
import { BASINS, GATE } from '../world/ages.js'
import { eyes } from '../world/sculpt.js'
import { paw } from '../world/paw.js'
import { geometry, painted } from './built.js'

// What moves in the heart of the mountain: the door, the lamps on it and on its plates, and the snow in the way
// out. Only drawn near them. See game/heart.js for when.
const { floor, hypot, max, sin } = Math
const NEAR = 46, FAR = 75       // metres: the door is seen from there, and the snow, that closes a mouth
const made = make => { const k = new Kit(); make(k); return geometry(k) }

function leaf(k) {
  const { half, high, thick } = DOOR
  k.box(0, 0, 0, 2 * half + 0.3, high + 0.1, thick, 'metal 7d879c', { bevel: 0.03 })
  for (const e of [-1, 1]) k.within(0, 0, 0, e > 0 ? 0 : 180, k => {
    for (const y of [0.35, 1.45, 2.55]) k.box(0, y - 0.09, thick / 2 + 0.02, 2 * half + 0.1, 0.18, 0.05, 'metal b98a4a')
    // Two paws, one on either half.
    for (const s of [-1, 1]) paw(k, s * 0.62, 1.02, thick / 2, 0.42, 'metal d8b070')
  })
}
// The gate behind the hall: a slab with a crown, and under it five hollows, one for each age.
function slab(k) {
  const { half, high, thick } = GATE
  k.box(0, 0, 0, 2 * half + 0.3, high + 0.1, thick, 'blocks 6f778e', { bevel: 0.04 })
  for (const e of [-1, 1]) k.within(0, 0, 0, e > 0 ? 0 : 180, k => {
    k.board([[-0.62, 1.7], [0.62, 1.7], [0.78, 2.5], [0.36, 2.12], [0, 2.7], [-0.36, 2.12], [-0.78, 2.5]], thick / 2 - 0.02, thick / 2 + 0.06, 'metal d8a84a')
    for (let i = 0; i < 5; i++) k.lathe((i - 2) * 0.5, 1.15, thick / 2, [[0, 0.01], [0.13, 0.01], [0.13, 0.05], [0.19, 0.05], [0.19, 0]].reverse(), 'metal b98a4a', { sides: 12, tip: 90 })
  })
}
// Drifted snow from wall to wall and up to the rock over it: a slope full of soft humps, one to each side.
function snow(k) {
  const N = 14, M = 8, white = paint('e2ecfd'), hump = (x, y) => 0.55 * sin(x * 1.1 + y * 0.7) + 0.4 * sin(x * 2.3 - y * 1.6 + 1) + 0.25 * sin(y * 2.9 + x * 0.4)
  for (const e of [-1, 1]) {
    const spot = (i, j) => {
      const x = (i / N * 2 - 1) * DRIFT.half; cave(DRIFT.x + x, DRIFT.z)
      const low = at.f - DRIFT.y - 0.4, y = low + max(0.2, at.c - at.f + 0.7) * j / M
      return [x, y, e * (0.35 + 3.4 * (1 - j / M) ** 1.6 + 0.8 * hump(x + e, y) * (1 - 0.6 * j / M))]
    }
    const ids = Array.from({ length: (N + 1) * (M + 1) }, (_, n) => {
      const i = n % (N + 1), j = floor(n / (N + 1)), a = spot(i + 0.4, j), b = spot(i - 0.4, j), c = spot(i, j + 0.4), d = spot(i, j - 0.4)
      const u = a.map((v, q) => v - b[q]), v = c.map((w, q) => w - d[q]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map(w => w * e), l = hypot(...m)
      const up = m[1] / l + 1.1, w = hypot(m[0] / l, up, m[2] / l)     // Snow lets light through: soft, as if it lay flatter than it does.
      return k.corner(...spot(i, j), m[0] / l / w, up / w, m[2] / l / w, white)
    })
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const p = ids[j * (N + 1) + i], q = p + 1, r = p + N + 1, t = r + 1; if (e > 0) k.index.push(p, q, r, q, t, r); else k.index.push(q, p, r, q, r, t) }
  }
}
const lamps = list => k => { for (const [x, y, z] of list) k.ball(x, y, z, 0.11, 'glow ffd27a', { sides: 8 }) }

export class Doorway {
  constructor(valley, signs) {
    const paint = painted(valley, signs), mesh = make => { const m = new Mesh(made(make), paint); m.visible = false; return m }
    this.group = new Group()
    this.door = mesh(leaf); this.door.position.set(DOOR.x, DOOR.y, DOOR.z)
    this.lamps = LAMPS.map(list => mesh(lamps(list)))
    this.snow = mesh(snow); this.snow.position.set(DRIFT.x, DRIFT.y, DRIFT.z)
    this.gate = mesh(slab); this.gate.position.set(GATE.x, GATE.y, GATE.z); this.shut = 0
    this.looks = BASINS.map(({ eyes: [x, y, z, turn], stage }) => mesh(k => k.within(x, y, z, turn, k => eyes(k, stage))))
    this.group.add(this.door, this.snow, this.gate, ...this.lamps, ...this.looks); this.group.updateMatrixWorld(true); valley.scene.add(this.group)
    valley.lowly?.push(this.group)
    this.up = this.away = 0; this.clock = 0
  }
  update(eye, dt, heart, ages) {
    if (!heart) return
    if (ages) this.hall(eye, ages)
    const near = hypot(eye.x - DOOR.x, eye.y - DOOR.y, eye.z - DOOR.z) < NEAR, { door, snow } = this
    this.clock += dt
    door.visible = near && heart.up < 1
    if (near && heart.up !== this.up) { this.up = heart.up; door.position.y = DOOR.y + this.up * (DOOR.high + 0.12); door.updateMatrixWorld() }
    // Lit while a paw is on it; both, while it is open.
    this.lamps.forEach((m, n) => { m.visible = near && (heart.time < heart.lit[n] || heart.time < heart.until) })
    snow.visible = heart.away < 1 && hypot(eye.x - DRIFT.x, eye.y - DRIFT.y, eye.z - DRIFT.z) < FAR
    if (snow.visible && heart.away !== this.away) {
      // It slumps, and what is left lies on the floor.
      this.away = heart.away; snow.position.y = DRIFT.y - this.away * 7; snow.position.x = DRIFT.x + (this.away > 0 && this.away < 1 ? 0.06 * sin(this.clock * 60) : 0); snow.updateMatrixWorld()
    }
  }
  // The five kings, and the gate they watch.
  hall(eye, ages) {
    const near = hypot(eye.x - GATE.x, eye.y - GATE.y, eye.z - GATE.z) < NEAR, { gate } = this
    gate.visible = near && ages.up < 1
    if (near && ages.up !== this.shut) { this.shut = ages.up; gate.position.y = GATE.y + this.shut * (GATE.high + 0.12); gate.position.x = GATE.x + (this.shut > 0 && this.shut < 1 ? 0.012 * sin(this.clock * 70) : 0); gate.updateMatrixWorld() }
    this.looks.forEach((m, n) => { m.visible = near && ages.lit(n) })
  }
}

import { Matrix4, Vector3 } from '../../vendor/three.core.js'
import { terra } from '../world/plan.js'
import { Kit } from '../world/kit.js'
import { geometry } from './built.js'
import { both, paw } from './truck.js'
import { SLIDES } from '../game/kart.js'
import { BAR, plough, reins, sledge } from './sleds.js'
import { build, flies } from './mailplanes.js'

// The karts of the race shop: a tray, a round nose, a seat between two fat pods, the engine behind
// the driver's back. Built looking along z like the cars, then turned round.
const { sin, cos, PI, random, abs, min, floor } = Math
const DARK = 'dirty 34343c', BLACK = '26262d', IRON = 'metal 8a8f98', PIPE = 'metal d5d9dc', CREAM = 'f8ecd2', SEAT = 'cloth 5a4638', YELLOW = 'f2b632'
const FRONT = [0.5, 0.17, 0.6], REAR = [0.5, 0.2, -0.6], WHEEL = [0, 0.655, 0.015]
const made = draw => { const k = new Kit(); k.within(0, 0, 0, 180, () => draw(k)); return geometry(k) }
const shade = (hex, f) => [0, 2, 4].map(i => Math.round(min(255, parseInt(hex.slice(i, i + 2), 16) * f)).toString(16).padStart(2, '0')).join('')

export const body = coat => k => {
  const C = coat, D = shade(coat, 0.72)
  k.box(0, 0.09, 0, 0.72, 0.05, 1.62, DARK, { bevel: 0.015 })
  // The nose, a cream stripe over it, and the paw.
  k.within(0, 0.215, 0.32, 0, () => { k.lathe(0, 0, 0, [[0.2, -0.06], [0.215, 0.02], [0.21, 0.22], [0.17, 0.42], [0.1, 0.56], [0, 0.6]], C, { sides: 24, smooth: true, flat: 1.45 }); k.lathe(0, 0, 0, [[0.213, 0.24], [0.216, 0.245], [0.2, 0.31], [0.196, 0.31]], CREAM, { sides: 24, flat: 1.45, smooth: true }) }, { tip: 90 })
  k.within(0, 0.408, 0.68, 0, () => { k.drum(0, 0, 0, 0.105, 0.012, CREAM, { sides: 20, bevel: 0.004 }); k.within(0, 0.012, 0, 0, () => paw(k, 0.075, D, CREAM)) }, { tip: 17 })
  // A cowl before the wheel, a small screen on it.
  k.within(0, 0.3, 0.3, 0, () => k.box(0, 0, 0, 0.5, 0.2, 0.14, C, { bevel: 0.06 }), { tip: -24 })
  both(s => {
    // Pods at the sides, with a cream line; they keep the paws in.
    k.within(s * 0.4, 0.23, -0.02, 0, () => k.lathe(0, 0, 0, [[0, -0.36], [0.09, -0.34], [0.13, -0.24], [0.135, 0.18], [0.1, 0.32], [0, 0.36]], C, { sides: 18, smooth: true }), { tip: 90 })
    k.box(s * 0.515, 0.215, -0.02, 0.05, 0.035, 0.46, CREAM, { bevel: 0.012 })
    // Axles and their arms.
    k.bar([s * 0.18, 0.17, 0.6], [s * 0.46, 0.17, 0.6], 0.024, IRON, 8); k.bar([s * 0.2, 0.15, 0.42], [s * 0.42, 0.17, 0.58], 0.016, PIPE, 6)
    // Bumpers of bent pipe, before and behind.
    k.bar([s * 0.2, 0.14, 0.86], [s * 0.36, 0.14, 0.84], 0.022, PIPE, 8); k.bar([s * 0.36, 0.14, 0.84], [s * 0.42, 0.14, 0.72 + 0.1], 0.022, PIPE, 8); k.bar([s * 0.2, 0.14, 0.7], [s * 0.2, 0.14, 0.86], 0.018, PIPE, 7)
    k.bar([0, 0.24, -0.94], [s * 0.36, 0.24, -0.92], 0.024, PIPE, 8); k.bar([s * 0.36, 0.24, -0.92], [s * 0.34, 0.14, -0.78], 0.02, PIPE, 7); k.ball(s * 0.36, 0.24, -0.92, 0.024, PIPE, { sides: 8 })
    // Lamps like a frog's eyes.
    k.within(s * 0.21, 0.36, 0.56, 0, () => { k.lathe(0, 0, 0, [[0, -0.08], [0.05, -0.07], [0.072, 0], [0.072, 0.03], [0.058, 0.03]], PIPE, { sides: 16, smooth: true }); k.drum(0, 0.018, 0, 0.058, 0.014, 'glow fff3c4', { sides: 16 }) }, { tip: 90 })
    // Two pipes that turn up at the back.
    k.bar([s * 0.17, 0.22, -0.7], [s * 0.2, 0.22, -0.88], 0.032, PIPE, 10); k.bar([s * 0.2, 0.22, -0.88], [s * 0.21, 0.4, -0.99], 0.038, PIPE, 10); k.ball(s * 0.2, 0.22, -0.88, 0.038, PIPE, { sides: 10 })
    k.within(s * 0.21, 0.4, -0.99, 0, () => k.drum(0, 0, 0, 0.029, 0.008, BLACK, { sides: 10, bevel: 0 }), { tip: -31 })
    k.box(s * 0.3, 0.3, -0.87, 0.09, 0.055, 0.04, 'glow d8372c', { bevel: 0.012 })
    // What the wing stands on.
    k.bar([s * 0.24, 0.3, -0.72], [s * 0.26, 0.74, -0.86], 0.014, IRON, 6)
  })
  // Seat and belt.
  k.box(0, 0.13, -0.3, 0.42, 0.07, 0.42, SEAT, { bevel: 0.03 }); k.box(0, 0.17, -0.53, 0.44, 0.42, 0.08, SEAT, { bevel: 0.035, tip: -9 })
  // The engine, with fins and a filter.
  k.box(0, 0.15, -0.7, 0.34, 0.2, 0.24, 'metal 9aa0a8', { bevel: 0.03 }); for (let i = 0; i < 4; i++) k.box(0, 0.355 + i * 0.03, -0.7, 0.26, 0.014, 0.2, IRON, { bevel: 0 })
  k.box(0, 0.35, -0.7, 0.18, 0.13, 0.13, DARK); k.lathe(0, 0.48, -0.7, [[0.04, 0], [0.04, 0.03], [0.085, 0.04], [0.085, 0.09], [0, 0.1]], PIPE, { sides: 16 })
  // The wing.
  k.within(0, 0.735, -0.87, 0, () => { k.box(0, 0, 0, 0.84, 0.03, 0.2, C, { bevel: 0.012 }); both(s => k.box(s * 0.425, -0.06, 0, 0.022, 0.15, 0.24, CREAM, { bevel: 0.008 })); k.box(0, 0.028, -0.04, 0.2, 0.006, 0.12, CREAM, { bevel: 0 }) }, { tip: -10 })
  k.bar([-0.46, 0.2, -0.6], [0.46, 0.2, -0.6], 0.026, IRON, 8)
  k.bar([0, 0.2, 0.34], [0, 0.62, 0.05], 0.02, IRON, 7)
}
const tyre = (r, w) => k => k.within(0, 0, 0, 0, () => {
  k.lathe(0, 0, 0, [[r * 0.5, -w * 0.42], [r * 0.86, -w * 0.5], [r, -w * 0.34], [r, w * 0.34], [r * 0.86, w * 0.5], [r * 0.5, w * 0.42]], 'dirty 2b2b31', { sides: 24 })
  for (const s of [-1, 1]) {
    k.lathe(0, 0, 0, [[r * 0.6, s * w * 0.3], [r * 0.64, s * w * 0.5], [r * 0.56, s * w * 0.52], [r * 0.5, s * w * 0.2]], CREAM, { sides: 20 })
    k.drum(0, s > 0 ? w * 0.18 : -w * 0.18 - 0.012, 0, r * 0.58, 0.012, IRON, { sides: 18, bevel: 0 }); k.drum(0, s > 0 ? w * 0.2 : -w * 0.2 - 0.035, 0, r * 0.2, 0.035, YELLOW, { sides: 10, bevel: 0.006 })
    for (let i = 0; i < 5; i++) k.within(0, 0, 0, i * 72, () => k.drum(r * 0.38, s > 0 ? w * 0.2 : -w * 0.2 - 0.012, 0, r * 0.09, 0.012, BLACK, { sides: 8, bevel: 0 }))
  }
}, { roll: 90 })
const hold = k => {
  const at = a => [0.125 * cos(a), 0.125 * sin(a), 0]
  for (let i = 0; i < 24; i++) k.bar(at(i / 12 * PI), at((i + 1) / 12 * PI), 0.015, i % 12 > 1 && i % 12 < 10 ? '2c2b33' : 'cloth 7a4a2c', 6)
  for (const a of [0, 2, 4]) k.bar([0, 0, 0], at(a / 3 * PI + PI / 2), 0.012, IRON, 6)
  k.within(0, 0, 0.01, 0, () => k.drum(0, -0.014, 0, 0.036, 0.02, YELLOW, { sides: 12 }), { tip: 90 })
}

// One that stands still, with everything on it, for the shop.
export const parked = coat => k => {
  body(coat)(k)
  both(s => { k.within(s * FRONT[0], FRONT[1], FRONT[2], 0, tyre(FRONT[1], 0.17)); k.within(s * REAR[0], REAR[1], REAR[2], 0, tyre(REAR[1], 0.22)) })
  k.within(...WHEEL.map((v, i) => i === 2 ? -v : v), 180, hold, { tip: -31 })
}
export const wheel = tyre(0.2, 0.22)

// What moves on a kart by itself.
const loose = s => [s.hold, ...s.rear ? [s.rear] : [], ...s.front.map(w => w[1])]
const FAR = 45                                               // metres from where one no longer sees its wheels turn
const m = new Matrix4(), base = new Matrix4(), spinning = new Matrix4(), one = new Vector3(1, 1, 1), at = new Vector3()
export class Karts {
  // `add(geometry)` puts a shape on the stage, see graphics/arena.js.
  constructor(add, valley) { this.add = add; this.valley = valley; this.clock = 0; this.sets = new Map(); this.shapes = new Map() }
  shape(key, draw) { if (!this.shapes.has(key)) this.shapes.set(key, made(draw)); return this.shapes.get(key) }
  build(kart) {
    if (kart.sled) return this.sleigh(kart)
    if (kart.mail) return build(this, kart)
    // Its shadow is one shape for the whole kart, and so is the kart itself from far away. The hind wheels only roll, so they are one too.
    const { add } = this, whole = this.shape(kart.coat + ' whole', parked(kart.coat)), near = this.shape(kart.coat, body(kart.coat))
    return { near, whole, body: add(near, true, whole), front: [-1, 1].map(s => [s, add(this.shape('front', tyre(FRONT[1], 0.17)), false)]), rear: add(this.shape('rear', k => both(s => k.within(s * REAR[0], 0, 0, 0, tyre(REAR[1], 0.22)))), false), hold: add(this.shape('hold', hold), false), roll: 0 }
  }
  // A sled has no wheels: one shape near and far, and the bar in the paws.
  sleigh(kart) { const whole = this.shape(kart.coat, sledge(kart.coat)); return { near: whole, whole, body: this.add(whole, true), front: [], rear: null, hold: this.add(this.shape('hold', reins), false), roll: 0 } }
  // What only belongs to this one stage, and not to its shapes.
  leave() { for (const s of this.sets.values()) s.blur?.material.dispose() }
  update(karts, dt, eye) {
    this.clock += dt
    for (const s of this.sets.values()) s.seen = false
    for (const k of karts) {
      let set = this.sets.get(k)
      if (!set) {
        // Whoever left gives the kart to the next one of the same colour.
        const old = [...this.sets].find(([o, s]) => !s.seen && s.idle > 1 && o.coat === k.coat)
        if (old) { this.sets.delete(old[0]); set = old[1] } else set = this.build(k)
        this.sets.set(k, set)
      }
      set.seen = true; set.idle = 0
      set.roll = (set.roll + (k.u ?? 0) * dt / 0.19) % (2 * PI)
      // The engine shakes it a little; a hard landing presses it down.
      k.dip = (k.dip ?? 0) * Math.exp(-dt * 9)
      const shake = 0.004 * sin(k.x * 7 + set.roll * 9) * min(1, abs(k.u) / 9) - 0.05 * k.dip
      base.compose(at.set(k.x, k.y + (k.lifts ?? 0), k.z), k.turn, one)
      if (k.mail) { flies(set, k, base, Math.hypot(k.x - eye.x, k.y - eye.y, k.z - eye.z), dt, this.clock); continue }
      const far = Math.hypot(k.x - eye.x, k.z - eye.z) > FAR, put = (mesh, x, y, z) => { mesh.visible = true; if (mesh.shade) mesh.shade.visible = true; mesh.matrix.copy(base).multiply(m.setPosition(x, y, z)) }
      m.identity(); put(set.body, 0, shake, 0); set.body.geometry = far ? set.whole : set.near
      if (far) { for (const w of loose(set)) w.visible = false; continue }
      if (k.sled) { m.makeRotationY(-k.wheel * 0.3); put(set.hold, BAR[0], BAR[1] + shake, BAR[2]); continue }
      for (const [s, w] of set.front) { m.makeRotationY(-k.wheel * 0.75).multiply(spinning.makeRotationX(-set.roll)); put(w, s * FRONT[0], FRONT[1], -FRONT[2]) }
      m.makeRotationX(-set.roll * 0.88); put(set.rear, 0, REAR[1], -REAR[2])
      m.makeRotationX(-0.55).multiply(spinning.makeRotationZ(-k.wheel * 1.2)); put(set.hold, WHEEL[0], WHEEL[1] + shake, WHEEL[2])
    }
    for (const s of this.sets.values()) if (!s.seen) { s.idle = (s.idle ?? 0) + dt; for (const w of [s.body, ...loose(s)]) { w.visible = false; if (w.shade) w.shade.visible = false } }
  }
}
// Sparks of a slide, in the colour of the push it has earned; fire when it pushes; dust behind the wheels.
const SPARK = [null, [0.45, 0.8, 1], [1, 0.72, 0.2], [0.95, 0.45, 0.95]], due = new WeakMap()
export function smoke(traces, karts, eye, dt) {
  for (const k of karts) {
    if (k.mail || Math.hypot(k.x - eye.x, k.z - eye.z) > 55) continue
    let n = (due.get(k) ?? 0) + dt * 30
    const times = min(3, floor(n)); due.set(k, n - floor(n))
    for (let i = 0; i < times; i++) {
      const level = SLIDES.filter(t => k.charge > t).length, v = [k.vx * 0.7, 0.2, k.vz * 0.7], back = s => k.spot(s * 0.5, 0.05, 0.72)
      if (k.slide && k.ground !== false) for (const s of [-1, 1]) { if (level) traces.spray(SPARK[level], ...back(s), 1 + (random() < 0.5), 2.2 + level * 0.5, { v, size: 0.02 + level * 0.004, wide: 0.06 }); else if (!k.sled && random() < 0.35) traces.cloud('pale', ...back(s), 1, { v: [k.vx * 0.3, 0, k.vz * 0.3], wide: 0.05, size: 0.13, rise: 0.5, life: 0.45 }) }
      if (k.sled) { plough(traces, k); if (!k.slide) continue }
      if (k.push > 0 && !k.sled) for (const s of [-1, 1]) traces.cloud('fire', ...k.spot(s * 0.21, 0.42, 1.02), 1, { v: [k.vx * 0.75, 0.3, k.vz * 0.75], wide: 0.03, size: 0.075, rise: 0.4, life: 0.16 })
      if (k.held && k.gas > 0 && random() < 0.5) traces.cloud('pale', ...back(random() < 0.5 ? -1 : 1), 1, { v: [-sin(k.yaw) * 1.5, 0, cos(k.yaw) * 1.5], wide: 0.06, size: 0.14, rise: 0.5, life: 0.5 })
    }
  }
}
// Out in the open it is what lies there that flies up.
const SOFT = { snow: 'snow', sand: 'sand', earth: 'dust', grass: 'dust', rock: 'dust' }
export function event(traces, k, [name, x, y, z, hard]) {
  const pale = k.sled ? 'snow' : 'pale'
  // The post: a stamp one flew through, and a parcel that came down, with paper in the air where somebody waited for it.
  if (name === 'stamp') traces.spray([1, 0.92, 0.45], x, y, z, 12, 3, { v: [k.vx * 0.8, 0.5, k.vz * 0.8], size: 0.04, wide: 0.5 })
  if (name === 'parcel') { traces.cloud(SOFT[terra(x, z, y)] ?? 'pale', x, y + 0.1, z, 9, { wide: 0.7, size: 0.3, rise: 1, life: 0.7 }); if (hard) for (const c of [[1, 0.86, 0.3], [0.9, 0.3, 0.25], [0.3, 0.6, 0.95]]) traces.spray(c, x, y + 0.3, z, floor(4 + hard * 10), 4 + hard * 3, { size: 0.06, wide: 0.5, floor: y }) }
  if (name === 'crash' || name === 'bump') traces.spray([0.98, 0.86, 0.5], x, y, z, floor(4 + hard * 8), 2 + hard * 2, { size: 0.02, floor: y - 0.5 })
  if (name === 'land') traces.cloud(y < 850 && SOFT[terra(x, z, y - 0.5)] || pale, x, y - 0.5, z, floor(4 + hard * 7), { wide: 0.7, size: 0.2, rise: 0.8, life: 0.6 })
  if (name === 'back') traces.cloud(pale, x, y, z, 9, { wide: 0.5, size: 0.28, rise: 0.8, life: 0.7 })
  // A new step of the drift: a ring of sparks off both hind wheels.
  if (name === 'spark') for (const s of [-1, 1]) traces.spray(SPARK[Math.round(hard * 3)], ...k.spot(s * 0.5, 0.08, 0.72), 9, 3.4, { v: [k.vx * 0.8, 0.6, k.vz * 0.8], size: 0.032, wide: 0.1 })
  if (name === 'trick') traces.spray([1, 0.92, 0.45], x, y, z, 10, 3, { v: [k.vx * 0.9, 0.5, k.vz * 0.9], size: 0.03, wide: 0.3 })
  if (name === 'swept') traces.cloud('snow', x, y + 0.6, z, 34, { v: [k.vx * 0.6, 1, k.vz * 0.6], wide: 2, size: 0.9, rise: 2.4, life: 1.2 })
  if (name === 'crash' && k.sled) traces.cloud('snow', x, y, z, 10, { v: [k.vx * 0.3, 0.6, k.vz * 0.3], wide: 0.6, size: 0.3, rise: 1.4, life: 0.8 })
  if (name === 'smoke') traces.cloud('smoke', x, y, z, 10, { wide: 0.5, size: 0.3, rise: 1, life: 1.1 })
  if (name === 'hit') traces.spray([1, 0.86, 0.3], x, y + 0.4, z, 14, 3.4, { size: 0.03, floor: y - 0.5 })
}

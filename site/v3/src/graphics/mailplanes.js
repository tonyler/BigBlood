import { Matrix4, PlaneGeometry, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { HIGH } from '../world/arenas.js'
import { Kit } from '../world/kit.js'
import { lowest } from '../world/mailruns.js'
import { place } from '../world/race.js'
import { falls } from '../game/mail.js'
import { geometry, shaped } from './built.js'
import { aileron, blurred, flap, flown, plane, propeller, rudder } from './machines.js'
import { plain } from './plain.js'
import { WRITTEN } from './plainer.js'

// Air Mail as one sees it: the planes, which are the red one of the airfield in other coats, and the post: parcels in the air and
// where they fell, stamps to fly through, an arrow over whoever still waits, and a ring where a parcel would come down. See game/mail.js.
const { sin, cos, PI, hypot, min, max } = Math
const FULL = 15, MIDDLE = 60                                   // metres up to where its flaps move, and up to where most of its corners are there
const AT = { prop: [0, 0.95, -1.97], tail: [0, 0.95, 2.62], lift: [0, 1.03, 2.55], left: [-2.62, 1.985, -0.04], right: [2.62, 1.985, -0.04] }
const DRAWN = { prop: () => propeller, tail: coat => flown(coat, rudder), lift: () => flap, left: () => aileron, right: () => aileron }
const one = new Matrix4()

// All of it in one shape, but for what turns in front.
function whole(coat, n) {
  const k = new Kit()
  k.within(0, 0, 0, 180, () => flown(coat, plane, n)(k))
  for (const key in AT) if (key !== 'prop') k.within(...AT[key], 180, () => DRAWN[key](coat)(k))
  return k.take()
}
// `karts`: see graphics/karts.js. Near by it is made of parts that move, from some metres on it is one shape with fewer corners.
export function build(karts, { coat }) {
  const { shapes } = karts, n = 1 + [...coat].reduce((n, c) => n + c.charCodeAt(0), 0) % 9, part = key => karts.shape(key === 'tail' ? coat + ' tail' : 'plane ' + key, DRAWN[key](coat))
  if (!shapes.has(coat + ' middle')) { const lists = whole(coat, n); shapes.set(coat + ' middle', shaped(plain(lists, 0.06, WRITTEN))); shapes.set(coat + ' far', shaped(plain(lists, 0.22, WRITTEN))) }
  const near = karts.shape(coat, flown(coat, plane, n)), middle = shapes.get(coat + ' middle'), far = shapes.get(coat + ' far')
  const parts = Object.fromEntries(Object.keys(AT).map(key => [key, karts.add(part(key), false)])), blur = karts.add(new PlaneGeometry(2, 2), false)
  blur.material = blurred(karts.valley); blur.renderOrder = 11
  return { near, middle, far, body: karts.add(near, true, middle), parts, blur, front: [...Object.values(parts), blur].map(m => [0, m]), rear: null, hold: blur, roll: 0, turn: 0 }
}
export function flies(set, k, base, away, dt, clock) {
  const { parts, blur, body } = set, full = away < FULL, [roll, up, yaw] = k.flaps, put = (m, [x, y, z]) => { m.visible = true; m.matrix.copy(base).multiply(one.setPosition(x, y, z)) }
  body.visible = true; body.matrix.copy(base); body.geometry = full ? set.near : away < MIDDLE ? set.middle : set.far
  set.turn = (set.turn + k.blades * dt * 55) % (2 * PI)
  for (const m of Object.values(parts)) m.visible = false
  if (k.blades < 0.55 && away < MIDDLE) { one.makeRotationZ(set.turn); put(parts.prop, AT.prop) }
  if (full) {
    one.makeRotationY(-yaw); put(parts.tail, AT.tail); one.makeRotationX(-up); put(parts.lift, AT.lift)
    one.makeRotationX(-roll); put(parts.left, AT.left); one.makeRotationX(roll); put(parts.right, AT.right)
  }
  blur.visible = k.blades > 0.2 && away < MIDDLE * 2
  if (blur.visible) { one.identity(); put(blur, [0, 0.95, -1.99]); blur.material.uniforms.weight.value = 0.42 * min(1, (k.blades - 0.2) * 2) * (0.85 + 0.15 * sin(clock * 47)) }
}

// ---- The post -------------------------------------------------------------------------
const PARCELS = 12, STAMPS = 5, ARROWS = 3, SEES = 110          // how many of each are drawn at once, and metres
const made = draw => { const k = new Kit(); draw(k); return geometry(k) }
const parcel = k => {
  k.box(0, -0.3, 0, 0.9, 0.6, 0.72, 'grain d8a25e', { bevel: 0.03 }).box(0, -0.305, 0, 0.11, 0.61, 0.73, 'cloth e2483f', { bevel: 0 }).box(0, -0.305, 0, 0.91, 0.61, 0.11, 'cloth e2483f', { bevel: 0 })
  for (const s of [-1, 1]) k.within(s * 0.13, 0.34, 0, 0, () => k.ball(0, 0, 0, 0.12, 'cloth e2483f', { sides: 8, flat: 0.5 }), { roll: s * 30 })
}
// A stamp as tall as a door, with a paw on it and the little teeth all around.
const stamp = k => {
  const w = 1.0, h = 1.25, c = 'glow fff6df'
  k.box(0, -h, 0, 2 * w, 2 * h, 0.06, c, { bevel: 0 }).box(0, -h + 0.2, 0, 2 * w - 0.4, 2 * h - 0.4, 0.09, 'glow 3f8fe0', { bevel: 0 })
  for (const s of [-1, 1]) { for (let i = -2; i <= 2; i++) k.box(s * w, i * 0.46 - 0.12, 0, 0.16, 0.24, 0.06, c, { bevel: 0 }); for (let i = -2; i <= 2; i++) k.box(i * 0.4, s * h - 0.08, 0, 0.22, 0.16, 0.06, c, { bevel: 0 }) }
  for (const s of [-1, 1]) k.within(0, -0.18, s * 0.05, 0, () => { k.drum(0, 0, 0, 0.34, 0.02, c, { sides: 16, bevel: 0 }); for (const [x, z] of [[-0.42, 0.3], [-0.16, 0.52], [0.16, 0.52], [0.42, 0.3]]) k.drum(x, 0, -z * s, 0.14, 0.02, c, { sides: 10, bevel: 0 }) }, { tip: s * 90 })
}
const arrow = k => k.lathe(0, 0, 0, [[0, 0], [1.0, 1.3], [0.42, 1.3], [0.42, 2.5], [0, 2.5]], 'glow ffd23a', { sides: 20 }).lathe(0, 0, 0, [[1.0, 1.28], [1.06, 1.34], [0.98, 1.4], [0.42, 1.36]], 'glow fff6df', { sides: 20 })
const ring = colour => k => { const r = 1.5, at = i => [r * cos(i / 24 * 2 * PI), 0, r * sin(i / 24 * 2 * PI)]; for (let i = 0; i < 24; i++) k.bar(at(i), at(i + 1), 0.13, colour, 6); k.ball(0, 0, 0, 0.24, colour, { sides: 10 }) }
const turn = new Quaternion(), tilt = new Quaternion(), spot = new Vector3(), size = new Vector3(), UPWARD = new Vector3(0, 1, 0), SIDEWAYS = new Vector3(1, 0, 0)
export class Post {
  constructor(add) {
    const some = (n, draw) => { const g = made(draw); return Array.from({ length: n }, () => add(g)) }
    this.parcels = some(PARCELS, parcel); this.stamps = some(STAMPS, stamp); this.arrows = some(ARROWS, arrow); this.rings = ['glow ffe9a0', 'glow 7cf04a'].map(c => add(made(ring(c))))
  }
  update(game, eye, t) {
    const { kart, stage: { way }, map: { wind } } = game, off = (p, x, z) => hypot(x - eye.x, z - eye.z), all = []
    // Parcels: those in the air first, then what lies there, the nearest first.
    for (const k of game.karts()) {
      for (const p of k.air) { const [x, y, z] = falls(p.from, wind, p.age); all.push([off(p, x, z) - SEES, x, y, z, p.age]) }
      for (const [x, y, z] of k.laid) { const d = off(k, x, z); if (d < SEES) all.push([d, x, y + 0.28, z, -1]) }
    }
    all.sort((a, b) => a[0] - b[0])
    this.parcels.forEach((m, i) => {
      if (!(m.visible = i < all.length)) return
      const [, x, y, z, age] = all[i]
      turn.setFromAxisAngle(UPWARD, x * 3 + z); if (age >= 0) turn.multiply(tilt.setFromAxisAngle(SIDEWAYS, age * 3.1))
      m.matrix.compose(spot.set(x, y - HIGH, z), turn, size.setScalar(1))
    })
    const next = way.stamps.filter(s => !(kart.took >> s.i & 1) && s.s > kart.s - 2 && s.s < kart.s + SEES).slice(0, STAMPS)
    this.stamps.forEach((m, i) => {
      const s = next[i]
      if (!(m.visible = !!s)) return
      const p = place(way, s.s, s.q)
      m.matrix.compose(spot.set(p.x, lowest(way, s.s, s.q) + s.h + 0.12 * sin(t * 2 + s.i), p.z), turn.setFromAxisAngle(UPWARD, -p.yaw + 0.35 * sin(t * 1.3 + s.i * 2)), size.setScalar(1))
    })
    const waits = way.spots.filter(p => !(kart.served >> p.i & 1) && p.s > kart.s - 6 && p.s < kart.s + SEES * 1.6).slice(0, ARROWS)
    this.arrows.forEach((m, i) => {
      const p = waits[i]
      if (m.visible = !!p) m.matrix.compose(spot.set(p.x, p.y - HIGH + 4.2 + 0.35 * sin(t * 3.2 + i), p.z), turn.setFromAxisAngle(UPWARD, t), size.setScalar(1))
    })
    for (const m of this.rings) m.visible = false
    if (kart.load > 0 && kart.h > 0.8 && kart.s < way.long) { const [x, y, z, hits] = kart.aims, m = this.rings[hits ? 1 : 0]; m.visible = true; m.matrix.compose(spot.set(x, y - HIGH + 0.3, z), turn.identity(), size.setScalar(max(0.8, 1 + (hits ? 0.12 * sin(t * 12) : 0)))) }
  }
}

import { Euler, Matrix4, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { clamp, ground, smooth } from '../world/terrain.js'
import { AWAY, HELD, LOOSE, REST, STOWED, WORN, socket } from '../game/items.js'
import { things } from '../game/things.js'
import { KINDS } from '../game/kinds.js'
import { BEFORE, GRIP, hangs } from '../game/sky.js'
import { PART, RIG, THUMB } from './shapes.js'
import { flame } from './gear.js'

// The walker's own paws: where they are and what they do, in the eye's space
// (right, up, back).
export const SPAN = 0.064
const { sin, cos, min, max } = Math
const vec = (x, y, z) => new Vector3(x, y, z)
const knot = new Vector3(), turning = new Quaternion()
const ramp = (a, b, t) => a + (b - a) * t
const toward = (v, goal, by) => v + clamp(goal - v, -by, by)
const X = vec(1, 0, 0), Y = vec(0, 1, 0), Z = vec(0, 0, 1)
const spin = (axis, a) => new Quaternion().setFromAxisAngle(axis, a)

// Turn a paw so its toes point one way and its back another.
function aim(toes, back) {
  const z = toes.clone().normalize().negate(), x = back.clone().cross(z).normalize(), y = z.clone().cross(x)
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
}
// Parts drawn beyond the carved ones: one for each kind with its own shape, and the flame.
const own = KINDS.filter(k => typeof k.shape === 'function'), first = Math.max(...Object.values(PART)) + 1
export const MORE = [...own.map(k => k.shape), flame]
export const FLAME = first + own.length
export const partOf = kind => typeof kind.shape === 'function' ? first + own.indexOf(kind) : PART[kind.shape]

// ---- Poses -------------------------------------------------------------------
// The toes round a thing `thick` from its middle to its skin, all in paw sizes: how sharply
// they curl, how far they run straight first, how much they lengthen; where its middle is, and
// the thumb's way over it from the other side, where it lies down on the thing.
export function wrap(thick) {
  const r = thick + 0.24, y = 0.146 - r, z = -Math.sqrt((0.78 + thick) ** 2 - y * y)
  // Thin things are gone round almost once, thick ones a little less.
  const straight = -z - 0.38, long = straight + r * (3.3 - 1.3 * thick)
  return { clasp: vec(1 / r, straight, long / 0.69 - 1), middle: vec(0, y, z), thumb: vec(-1.1, y - thick - 0.3, z + 0.14).sub(RIG[6]).multiplyScalar(0.8) }
}
// p place, q turn, elbow, bend how far the toes close, fan how far they spread, clasp how
// they wrap round what they hold.
const FOLDED = vec(-0.62, -0.95, -0.62).sub(RIG[6])
const pose = ({ at, toes, back, elbow, bend = 0, fan, thick, thumb }) => ({ p: vec(...at), q: aim(vec(...toes), vec(...back)), elbow: vec(...elbow), bend, fan, clasp: thick ? wrap(thick).clasp : vec(0, 0, 0),
  thumb: thumb ? vec(...thumb).sub(RIG[6]) : thick ? wrap(thick).thumb : THUMB.clone().lerp(FOLDED, clamp(bend, 0, 1)) })
const between = (a, b, t) => ({
  p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), elbow: a.elbow.clone().lerp(b.elbow, t),
  bend: ramp(a.bend, b.bend, t), fan: ramp(a.fan, b.fan, t), clasp: a.clasp.clone().lerp(b.clasp, t), thumb: a.thumb.clone().lerp(b.thumb, t)
})
const HOLDS = KINDS.map(k => k.worn ? null : ({
  hold: pose(k.hold), use: k.use?.pose && pose(k.use.pose), seat: vec(...k.seat).add(k.hold.thick ? wrap(k.hold.thick).middle : vec(0, 0, 0)),
  turn: new Quaternion().setFromEuler(new Euler(...k.turn, 'ZYX'))
}))
// On the way in or out, with nothing to do.
const idle = () => pose({ at: [0.215, -0.2, -0.5], toes: [-0.3, 0.4, -0.86], back: [0.1, 0.86, 0.5], elbow: [0.36, -0.52, -0.2], bend: 0.35, fan: 0.02 })
// Sprinting like a runner: a loose fist, palm to the middle, on an arm bent at the elbow
// that swings from the shoulder. s goes from -1, elbow driven back and the fist by the hip,
// out of sight, to 1, the fist up in front of the chest and a little across it.
const DRIVE = [
  pose({ at: [0.29, -0.43, -0.20], toes: [-0.02, 0.05, -1], back: [1, 0.1, 0], elbow: [0.34, -0.47, 0.16], bend: 0.95, fan: -0.04 }),
  pose({ at: [0.265, -0.195, -0.44], toes: [-0.2, 0.5, -0.85], back: [0.95, 0.3, 0], elbow: [0.37, -0.45, -0.06], bend: 1, fan: -0.04 }),
  pose({ at: [0.10, -0.05, -0.50], toes: [-0.46, 0.8, -0.38], back: [0.84, 0.5, 0.1], elbow: [0.27, -0.36, -0.36], bend: 1, fan: -0.04 })
]
function pump(s, rising) {
  // The middle one only pulls the way there into a bow.
  const f = s * 0.5 + 0.5, [back, by, front] = DRIVE, out = between(between(back, by, f), between(by, front, f), f)
  // Close to the body on the way up, further out on the way down.
  out.p.addScaledVector(vec(-0.02, 0.012, -0.02), rising * 4 * f * (1 - f))
  return out
}
// Sneaking: both paws out in front, held like a cat about to step. s is how far a paw is
// into its own step: up, forward and softly down again.
// Afloat: out ahead and together, then wide and back, over and over.
function swimming(t, pace) {
  const a = Math.sin(t), b = Math.cos(t), k = smooth(pace / 1.2)
  return pose({ at: [0.16 + 0.07 * max(0, -a) + 0.03 * b, -0.17 + 0.075 * b * k, -0.52 - 0.13 * a * k], toes: [-0.12 + 0.2 * max(0, -a), 0.18 + 0.4 * b, -0.95], back: [0.12, 0.95, 0.25 + 0.3 * b], elbow: [0.34, -0.5, -0.12], bend: 0.12, fan: 0.1 })
}
// Down the snow on the belly, paws out in front.
const ahead = () => pose({ at: [0.23, -0.19, -0.56], toes: [-0.1, 0.12, -1], back: [0.12, 0.97, 0.15], elbow: [0.4, -0.42, -0.1], bend: 0.1, fan: 0.12 })
function creep(s) {
  return pose({ at: [0.15 - 0.012 * s, -0.175 + 0.055 * s, -0.49 - 0.055 * s], toes: [-0.2, 0.34 - 0.5 * s, -0.92], back: [0.12, 0.9, 0.42 + 0.1 * s], elbow: [0.3, -0.5, -0.18], bend: 0.3 + 0.55 * s, fan: 0.07 - 0.05 * s })
}
// Both paws on a rope: G is the point of the rope in the fist, `along` its direction.
const SLANT = 0.6
const ROUND = wrap(0.2), FIST = ROUND.middle, ROUNDS = [0.74, 0.12, -0.66]   // ROUNDS: where the back of a paw on a rope looks, so that its toes are seen
function clasp(G, along, elbow, off, toes = [0.42, -0.55, -0.7]) {
  const up = along.clone().normalize()
  // The rope lies across the palm, which looks at the eye; the toes close over it.
  const y = vec(...toes), x = up.clone().negate()
  y.addScaledVector(up, -y.dot(up)).normalize()
  const z = x.clone().cross(y), arm = elbow.clone().sub(G)
  const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
  // Nobody holds a rope square to the arm: the fist turns over it towards the elbow, as far as the
  // rope still runs through it. So the arm goes on straight from the paw, without a hump at the wrist.
  q.multiply(spin(Y, clamp(Math.atan2(arm.dot(x), arm.dot(z)), -SLANT, SLANT)))
  return { p: G.clone().sub(FIST.clone().multiplyScalar(SPAN).applyQuaternion(q)), q, elbow, bend: 0.25 * off, fan: 0.1, clasp: ROUND.clasp.clone().multiplyScalar(1 - off), thumb: ROUND.thumb.clone().lerp(THUMB, off) }
}
// Hand over hand: t is one paw's own turn, 0 to 1 holding on, 1 to 2 reaching out again.
// Returns how far along its pull it is, and how far it is off the rope.
function turnabout(t) {
  t = ((t % 2) + 2) % 2
  return t < 1 ? [t, 0] : [1 - smooth(t - 1), sin((t - 1) * 3.1416)]
}
// From where the thumb should reach to what the shader turns: about its root, then its tip
// hooks a little further towards the toes.
const ALONG = THUMB.clone().normalize()
function thumbs(o, to) {
  const way = to.clone().normalize(), q = new Quaternion().setFromUnitVectors(ALONG, way), half = Math.acos(min(1, q.w))
  o.swing.set(q.x, q.y, q.z).normalize().multiplyScalar(half * 2)
  o.reach = to.length() / THUMB.length()
  o.hook.crossVectors(way, vec(0.1, 0.1, -1)).multiplyScalar(0.8 * clamp(half, 0, 1))
}
const STRIDE = 0.8, CREEP = 0.56, BOUND = 1.16 // metres from one foot to the other: walking, crouched, in a sprint
export const STROKE = 0.3                     // metres of rope one paw brings in, or climbs

const frame = (q, p, size, own) => new Matrix4().compose(p, q, own ? own.clone().multiplyScalar(size) : vec(size, size, size))
// How a thing lies in the world: rocks flat, ears on their side, end over end in flight.
const lying = (o, yaw) => o.pose ? o.pose.clone() : o.state === AWAY
  ? spin(Y, o.slot * 2.1 + 0.5).multiply(spin(X, o.socket ? 0 : 0.2))
  : spin(Y, yaw).multiply(spin(X, o.turn))

export class Paws {
  constructor(items) {
    this.items = items; this.near = null
    this.begun = false
    this.last = [0, 0]; this.look = [0, 0]
    this.pace = 0; this.stride = 0; this.breath = 0
    this.run = 0; this.sly = 0
    this.wet = 0; this.stroke = 0; this.flat = 0; this.seat = 0   // swimming, sliding, at a wheel
    this.sway = [0, 0]
    this.spring = 0; this.springing = 0       // a landing drops the paws
    this.grip = 0; this.kind = 0
    this.held = null
    this.thrown = 9; this.eating = 9; this.reach = 9   // seconds since each began
    this.pull = 0; this.bites = 0
    this.raise = 0                            // how far a thing in use is up
    this.rope = 0; this.scale = 0             // how much the paws are on a rope, or climbing one
    this.zoom = 1; this.glass = 0             // what binoculars do to the view
    this.lamp = { at: vec(0, 0, 0), strength: 0, colour: vec(1, 1, 1), reach: 1 }
    this.pulling = 0; this.edge = null        // pulling itself up on an edge
    this.climbing = null                      // both paws' last grip on a hanging rope
    this.cord = null                          // the rope as drawn
    this.goal = vec(0, 0, 0)                  // what a reach reaches for
    this.taken = new Quaternion()             // how the thing lay when taken
    this.gone = { item: null, clock: 0, offset: vec(0, 0, 0), turn: new Quaternion(), size: 1 }
    this.headings = items.map((_, k) => k * 2.3 + 0.4)
    this.shown = [0, 0]
    this.room = 1                             // drawn together to leave space for touch buttons
    this.lens = { half: 0.508, aspect: 1 }
    this.sun = vec(0, 1, 0)
    this.hands = [0, 1].map(() => ({ frame: new Matrix4(), wrist: vec(0, 0, 0), shown: false, bend: 0, fan: 0, clasp: vec(0, 0, 0), swing: vec(0, 0, 0), hook: vec(0, 0, 0), reach: 1, at: vec(0, 0, 0), fist: vec(0, 0, 0), up: vec(0, 0, 0) }))
    this.things = []
  }

  // Poses the paws and lists everything small to draw. `edge` is the left side of the
  // touch buttons in screen units, 1 when there are none.
  update(walker, hand, aspect, dt, { calm = false, edge = 1 } = {}) {
    const { items } = this, h = clamp(dt, 0.0001, 0.1)
    const eye = vec(walker.x, walker.eye, walker.z), view = spin(Y, -walker.yaw).multiply(spin(X, walker.pitch)), unview = view.clone().conjugate()
    const trod = [walker.x - walker.borne[0], walker.z - walker.borne[1]] // without what carried it
    if (!this.begun) { this.begun = true; this.last = trod; this.look = [walker.yaw, walker.pitch] }
    const lively = calm ? 0.22 : 1, ease = k => min(1, h * k)

    // Steps are counted in ground covered, so a wall stops the paws too. A foot comes down at
    // every half: 0.5, 1.5, 2.5. The paws, the view and the sounds all go by this count.
    const covered = Math.hypot(trod[0] - this.last[0], trod[1] - this.last[1])
    this.last = trod
    this.pace += (covered / h - this.pace) * ease(14)
    const aloft = !walker.grounded
    const swims = walker.swimming, sly = walker.crouching, keen = walker.sprint > 0 && !sly && !swims && !(walker.sliding || walker.leap > 0) && !walker.ride && this.pace > 2.9
    this.run = toward(this.run, keen && (!aloft || this.run > 0.5) ? 1 : 0, h / 0.28)
    const run = smooth(this.run)
    this.sly = toward(this.sly, sly ? 1 : 0, h / 0.28)
    const low = smooth(this.sly)
    const seat = walker.ride?.grips
    this.wet = toward(this.wet, swims ? 1 : 0, h / 0.35); this.flat = toward(this.flat, (walker.sliding || walker.leap > 0) ? 1 : 0, h / 0.3); this.seat = toward(this.seat, seat ? 1 : 0, h / 0.3)
    this.stroke += h * (2.6 + 3.6 * min(this.pace, 2.2))
    if (!aloft && covered < 1 && !swims && !(walker.sliding || walker.leap > 0) && !walker.ride) this.stride += covered / ramp(ramp(STRIDE, CREEP, low), BOUND, run)
    this.breath += h
    const walk = smooth(this.pace / 2.2) * (1 - run) * (1 - low), stride = this.stride * Math.PI
    const bob = vec(0.0085 * sin(stride), -0.0075 * cos(stride * 2), 0.006 * sin(stride)).multiplyScalar(walk * lively)
      .addScaledVector(vec(0.0015 * sin(this.breath * 0.9), 0.0036 * sin(this.breath * 1.7), 0), lively * (1 - run))
    // Looking about drags the paws a little; a jump leaves them behind, a landing drops them.
    const turn = clamp((walker.yaw - this.look[0]) / h * 0.007, -0.03, 0.03), nod = clamp((walker.pitch - this.look[1]) / h * 0.006, -0.02, 0.02)
    this.look = [walker.yaw, walker.pitch]
    this.sway[0] += (-turn * lively - this.sway[0]) * ease(9)
    this.sway[1] += (-nod * lively - this.sway[1]) * ease(9)
    for (let left = h; left > 1e-7; left -= 0.008) {
      const s = min(left, 0.008), goal = walker.climb ? 0 : clamp(-walker.rise * 0.011, -0.045, 0.045) * lively
      this.springing += s * ((goal - this.spring) * 190 - this.springing * 21)
      this.spring += s * this.springing
    }

    // What the paw has been told to do since the last frame.
    const now = hand.held, was = this.held
    this.thrown += h; this.eating += h; this.gone.clock += h; this.reach += h
    if (now && now !== was) {
      this.kind = now.kind
      this.bites = now.bites
      this.eating = 9
      this.reach = 0
      this.raise = this.rope = 0
      this.goal.set(hand.start.x, hand.start.y, -hand.start.z)
      this.taken.copy(now.pose ?? spin(Y, this.headings[things(items).indexOf(now)]).multiply(spin(X, now.turn)))
    }
    if (now) {
      if (now.bites > this.bites && this.eating > 0.6) this.eating = 0
      if (this.eating > 0.24) this.bites = now.bites
    }
    if (was && !now) {
      const thrown = was.state !== AWAY && was.speed.length() > 1.5
      if (thrown) this.thrown = 0
      else if (was.state === STOWED) { this.reach = 0; this.goal.set(0.3, -0.42, -0.22) }
      else { this.reach = 0; this.goal.set(0.1, -0.16, -0.85) }
      this.headings[things(items).indexOf(was)] = thrown ? Math.atan2(was.speed.x, was.speed.z) : walker.yaw + 1.2
    }
    const kind = KINDS[this.kind], own = HOLDS[this.kind], pair = kind.paws === 2, line = now?.line?.out ? now.line : null
    this.grip = toward(this.grip, now ? 1 : 0, h / (now ? 0.2 : 0.3))
    this.pull += ((now ? hand.charge : 0) - this.pull) * ease(now ? 18 : 30)
    this.raise = toward(this.raise, now?.on && own.use ? 1 : 0, h / (kind.zoom ? 0.34 : 0.2))
    if (line && !this.rope) this.thrown = 0
    this.rope = toward(this.rope, line ? 1 : 0, h / 0.3)
    this.scale = toward(this.scale, walker.climb && !walker.climb.mount ? 1 : 0, h / 0.24)

    // Lens: the same as the world's, but narrower when the screen is tall.
    const tall = clamp((1.1 - aspect) / 0.6, 0, 1), lens = 0.508 + 0.24 * tall
    this.lens = { half: lens, aspect }
    this.sun.set(0.86, 0.64, -0.42).applyQuaternion(unview).normalize().multiplyScalar(0.55).addScaledVector(vec(-0.45, 0.72, 0.52), 0.62).normalize()

    const swing = sin(stride) * lively, rising = cos(stride) * lively
    // Careful steps: one paw reaches while the other waits, and both rest when stopped.
    const sneak = sin(stride) * smooth(this.pace / 0.7) * lively
    const free = side => between(between(idle(), pump(swing * side, rising * side), run), creep(max(0, sneak * side)), low)
    // A held thing rides along with the pumping arm instead of leaving it.
    const holding = side => {
      const o = between(own.hold, own.hold, 0), s = pair ? swing * 0.35 : swing * side
      o.p.addScaledVector(vec(-0.045 * s - 0.01, 0.075 * s - 0.01, -0.07 * s), run)
      o.elbow.addScaledVector(vec(0, -0.02 * s, -0.09 * s), run)
      o.q.premultiply(spin(X, 0.34 * s * run))
      o.p.addScaledVector(vec(-0.02, 0.012, -0.02), low).addScaledVector(vec(0, 0.018, -0.02), low * max(0, sneak * side))
      if (!own.use || kind.use.does === 'eat') return o
      const up = between(o, own.use, smooth(this.raise))
      // Binoculars swing up over an arc instead of straight at the face.
      if (kind.zoom) up.p.y += 0.02 * sin(smooth(this.raise) * 3.1416)
      return up
    }
    const g = smooth(this.grip)
    let one = between(free(1), holding(1), g), two = pair ? between(free(-1), holding(-1), g) : free(-1)
    // The thumb goes up to the wheel of a lighter and rolls it.
    if (kind.light && now) one.thumb.add(vec(-0.75, -0.05, -0.12).multiplyScalar(sin(3.1416 * this.raise)))
    // Wind up, then let fly with open toes.
    const c = smooth(this.pull), wind = o => {
      o.p.addScaledVector(vec(0.035, 0.05, 0.075), c * (0.4 + 0.6 * lively))
      o.elbow.addScaledVector(vec(0.03, 0.03, 0.05), c)
      o.q.premultiply(spin(X, 0.5 * c))
    }
    wind(one)
    if (pair) wind(two)
    const fling = smooth(this.thrown / 0.09) * (1 - smooth((this.thrown - 0.13) / 0.3))
    if (fling > 0) {
      const open = pose({ at: [0.1, -0.06, -0.64], toes: [-0.3, 0.05, -0.95], back: [0.1, 0.95, 0.3], elbow: [0.32, -0.42, -0.26], bend: -0.12, fan: 0.16 })
      one = between(one, open, fling)
      if (pair) two = between(two, open, fling)
    }
    // Reach out for a thing, or towards where it goes.
    const r = sin(3.1416 * min(1, this.reach / 0.36))
    if (r > 0) {
      const far = this.goal.clone().multiplyScalar(min(1, 0.7 / max(0.1, this.goal.length())))
      const stretch = (o, side) => {
        o.p.lerp(vec(pair ? o.p.x : far.x * side * 0.8 + 0.05, far.y * 0.7 - 0.02, far.z), 0.6 * r)
        o.bend *= 1 - 0.7 * r
        o.clasp.multiplyScalar(1 - r)
        o.thumb.lerp(THUMB, r)
      }
      stretch(one, 1)
      if (pair) stretch(two, -1)
    }
    const e = kind.use?.does === 'eat' ? smooth(this.eating / 0.16) * (1 - smooth((this.eating - 0.36) / 0.24)) : 0
    if (e > 0) {
      const bite = between(own.use, own.use, 0)
      bite.p.y += 0.006 * sin(this.eating * 34) * lively
      one = between(one, bite, e)
    }

    // Where both paws hold a hanging rope; after the last grip they leave from there.
    if (walker.climb && !walker.climb.mount) {
      const { rope, floor, top } = walker.climb, u = (walker.foot - floor) / STROKE, upright = Y.clone().applyQuaternion(unview)
      const grab = (t, side) => {
        const [d, off] = turnabout(t), high = max(-0.5, min(top - eye.y, 0.1 - STROKE * d))
        const down = max(0, top - eye.y - high) / (top - floor)
        const at = vec(rope.x + rope.lean.x * down - eye.x, high, rope.z + rope.lean.z * down - eye.z).applyQuaternion(unview).add(vec(0.035 * off * side, 0, 0.05 * off))
        if (side < 0) at.x *= -1
        // The elbow hangs beside and below each paw and comes along with it.
        const up = side < 0 ? vec(-upright.x, upright.y, upright.z) : upright
        return clasp(at, up, at.clone().addScaledVector(up, -0.2).add(vec(0.23, -0.02, 0.2)), off, ROUNDS)
      }
      this.climbing = [grab(u, 1), grab(u + 1, -1)]
    }

    // The rope: hold it with both paws, bring it in, or go up it.
    const w = smooth(this.rope) * (1 - fling), k = smooth(this.scale)
    if (w > 0 && line) {
      const t = line.hauled / STROKE
      // The same fist as round an ear of corn, thumb up: the rope comes in over the thumb and
      // leaves below, down to the other paw, which waits further back and lower.
      const haul = t => {
        const [d, off] = turnabout(t), at = vec(0.055 + 0.055 * d + 0.035 * off, -0.095 - 0.105 * d + 0.03 * off, -0.6 + 0.2 * d)
        return clasp(at, vec(-0.12, 0.96, -0.22 + 0.2 * d), vec(0.38, -0.44, -0.08 + 0.05 * d), off, ROUNDS)
      }
      let near = haul(t), far = haul(t + 1)
      if (k > 0) { near = between(near, this.climbing[0], k); far = between(far, this.climbing[1], k) }
      one = between(one, near, w); two = between(two, far, w)
    } else if (k > 0 && this.climbing) { one = between(one, this.climbing[0], k); two = between(two, this.climbing[1], k) }
    const firm = line ? w * k : k             // on a hanging rope the paws stay where the rope is
    const sway = vec(this.sway[0], this.sway[1] + this.spring, 0).multiplyScalar(1 - firm), shift = bob.clone().multiplyScalar(1 - firm).add(sway)
    one.p.add(shift)
    one.elbow.addScaledVector(shift, 0.5)
    two.p.add(vec(-shift.x, shift.y, shift.z))

    // Paws come up only for a reason, and finish what they are doing before they go.
    if (this.wet > 0) { const k = smooth(this.wet) * (now ? 0 : 1); one = between(one, swimming(this.stroke, this.pace), k); two = between(two, swimming(this.stroke + Math.PI, this.pace), smooth(this.wet) * (pair && now ? 0 : 1)) }
    if (this.flat > 0) { const k = smooth(this.flat); if (!now) one = between(one, ahead(), k); if (!now || !pair) two = between(two, ahead(), k) }
    // On a steering wheel: palms to the rim, the backs outwards. The right paw is the first one.
    if (seat) {
      const [l, r] = seat.map(g => g.clone().sub(eye).applyQuaternion(unview)), across = r.clone().sub(l), along = vec(0, 0.34, 0.94).cross(across)
      this.wheel = [r, l].map((g, i) => { const t = along.clone(); if (i) { g.x *= -1; t.x *= -1 } return clasp(g, t, vec(0.36, -0.5, -0.02), 0, [0.25, -0.1, -0.95]) })
    }
    if (this.seat > 0 && this.wheel) { const k = smooth(this.seat); one = between(one, this.wheel[0], k); two = between(two, this.wheel[1], k) }
    // Under a canopy: a strap in each paw.
    const hung = walker.dive?.kind === 2
    this.straps = toward(this.straps ?? 0, hung ? 1 : 0, h / 0.3)
    if (hung) {
      hangs(walker.dive, knot, turning, BEFORE)
      this.strap = [-1, 1].map(s => {
        const at = vec(s * GRIP[0], GRIP[1], GRIP[2]).applyQuaternion(turning).add(knot).sub(eye).applyQuaternion(unview), along = vec(s * 0.04, 0.3, 0).applyQuaternion(turning).applyQuaternion(unview)
        if (s > 0) { at.x *= -1; along.x *= -1 }
        return clasp(at, along, vec(0.42, -0.5, -0.1), 0)
      })
    }
    if (this.straps > 0 && this.strap) { const k = smooth(this.straps); if (!now) one = between(one, this.strap[0], k); if (!now || !pair) two = between(two, this.strap[1], k) }
    // Up onto something: both palms on its edge, wherever that is by now.
    const { vault } = walker
    this.pulling = toward(this.pulling, vault ? 1 : 0, h / 0.09)
    if (vault) {
      const { from, to, dir: [dx, dz] } = vault
      this.edge = [1, -1].map(side => {
        const at = vec(from[0] + dx * 0.36 - dz * 0.14 * side - eye.x, to[1] + 0.02 - eye.y, from[2] + dz * 0.36 + dx * 0.14 * side - eye.z).applyQuaternion(unview)
        at.x *= side; at.x = max(0.07, at.x)
        return pose({ at: [at.x, max(-0.6, at.y), min(-0.22, at.z)], toes: [-0.2, 0.1, -1], back: [0.1, 1, 0.1], elbow: [0.36, -0.4, -0.12], bend: 0.3, fan: 0.1 })
      })
    }
    if (this.pulling > 0 && this.edge) { const k = smooth(this.pulling); if (!now) one = between(one, this.edge[0], k); if (!now || !pair) two = between(two, this.edge[1], k) }
    const busy = now || this.thrown < 0.42 || this.reach < 0.36 || this.eating < 0.6, both = k > 0 || this.run > 0.5 || keen || sly || swims && this.pace > 0.35 || (walker.sliding || walker.leap > 0) || vault || seat || hung
    const up = [busy || both, both || (pair && busy) || line]
    // Fit the screen: closer together when it is narrow or the right side has touch buttons,
    // both alike, so the pair stays in the middle.
    const wide = min(1, lens * aspect / 0.9), size = 1 - tall * 0.3
    const want = edge < 1 ? clamp((edge * lens * aspect * 0.5 - 0.062) / 0.225, 0.45, 1) : 1
    this.room += (want - this.room) * (this.shown[0] + this.shown[1] ? ease(7) : 1)
    const fit = (0.12 + 0.88 * wide) * ramp(this.room, 1, max(firm, pair ? 0.6 : 0)), under = lens * 0.55 + 0.14
    ;[one, two].forEach((s, i) => {
      this.shown[i] = toward(this.shown[i], up[i] ? 1 : 0, h / (up[i] ? 0.3 : 0.36))
      const from = s.p.x
      s.p.x *= ramp(fit, 1, smooth(max(this.seat, this.straps)))
      s.elbow.x += (s.p.x - from) * 0.55
      // In and out along the arm: up from below and outside, turning in as it comes.
      const t = 1 - this.shown[i], away = up[i] ? t * t * (1 + 0.5 * (1 - t)) : smooth(t)
      s.p.add(vec(0.09, -1, 0.1).multiplyScalar(under * away))
      s.elbow.add(vec(0.05, -0.8, 0.1).multiplyScalar(under * away))
      s.q.premultiply(spin(X, -0.7 * away))
      const o = this.hands[i]
      o.frame.copy(frame(s.q, s.p, SPAN * size))
      // The arm swings about the middle of the ball, so no wrist ever shows.
      const d = s.elbow.clone().sub(s.p).applyQuaternion(s.q.clone().conjugate()).normalize()
      o.wrist.set(-d.y, d.x, 0).normalize().multiplyScalar(min(1.45, Math.acos(clamp(d.z, -1, 1))))
      o.shown = this.shown[i] > 1e-4 && !(kind.zoom && this.raise > 0.96)
      o.bend = s.bend; o.fan = s.fan; o.clasp.copy(s.clasp)
      thumbs(o, s.thumb)
      o.fist = FIST.clone().multiplyScalar(SPAN * size).applyQuaternion(s.q).add(s.p)
      o.up.set(-1, 0, 0).applyQuaternion(s.q)
      if (i) { o.frame.premultiply(new Matrix4().makeScale(-1, 1, 1)); o.fist.x *= -1; o.up.x *= -1 }
      o.at = vec(i ? -s.p.x : s.p.x, s.p.y, s.p.z)
    })
    const near = kind.zoom && now ? smooth((this.raise - 0.72) / 0.28) : 0
    this.glass = near; this.zoom = 1 + ((kind.zoom ?? 1) - 1) * near

    this.list(walker, hand, eye, view, one, two, size, lens, aspect)
    this.held = now
  }

  // Everything small in the world or in the hand: shape, glow, bites, in hand, frame.
  list(walker, hand, eye, view, one, two, size, lens, aspect) {
    this.near = hand.near
    const { items, gone } = this, kind = KINDS[this.kind], own = HOLDS[this.kind], now = hand.held, was = this.held
    const out = this.things = []
    // In one paw a thing turns with it; between two it follows the middle of the pair.
    const seatAt = kind.paws === 2
      ? own.seat.clone().add(vec((one.p.x - two.p.x) / 2, (one.p.y + two.p.y) / 2 - own.hold.p.y, (one.p.z + two.p.z) / 2 - own.hold.p.z))
      : one.p.clone().add(own.seat.clone().multiplyScalar(SPAN * size).applyQuaternion(one.q))
    // What hangs stays upright, swinging a little behind the paw.
    const seatTurn = kind.hangs ? spin(Z, this.sway[0] * 9 + 0.1 * sin(this.stride * Math.PI) * min(1, this.pace / 2)).multiply(spin(Y, 0.9)).multiply(own.turn)
      : kind.paws === 2 ? spin(X, one.q.clone().multiply(own.hold.q.clone().conjugate()).x).multiply(own.turn) : one.q.clone().multiply(own.turn)
    this.lamp.strength = 0
    this.cord = null
    // The world is drawn through a wider lens on tall screens; land on the same spot.
    const k = (aspect < 1 ? 0.9131 : 0.508) / lens
    if (was && !now) {
      gone.item = was
      gone.clock = 0
      gone.offset.set(seatAt.x * k, seatAt.y * k, seatAt.z).applyQuaternion(view).add(eye).sub(was.state === AWAY ? was.from : was.at)
      gone.turn.copy(view).multiply(seatTurn)
      gone.size = k * kind.size * size
    }
    // Soft shadows that lean with the slope, tight under what touches the ground.
    const dark = (x, y, z, wide) => {
      const g = ground(x, z, y), fade = 1 - smooth((y - g - 0.1) / 1.6), w = wide * (1.6 - 0.6 * fade) * 0.5
      const sx = (ground(x + 0.1, z, y) - ground(x - 0.1, z, y)) * 5, sz = (ground(x, z + 0.1, y) - ground(x, z - 0.1, y)) * 5
      out.push({ shape: PART.shadow, lit: fade, bites: 0, held: false, frame: new Matrix4().makeBasis(vec(w, w * sx, 0), Y, vec(0, w * sz, w)).setPosition(x, g + 0.012, z) })
    }
    for (let s = 0; s < 2; s++) {
      const p = socket(s)
      dark(p.x, p.y, p.z, 0.62)
      out.push({ shape: PART.basket + s, lit: hand.fits && hand.socket === s ? hand.fits + 1 : 0, bites: 0, held: false, frame: new Matrix4().makeTranslation(p) })
    }
    const show = (o, i) => {
      const kind = KINDS[o.kind], shape = partOf(kind)
      if (o === now) {
        if (o.line?.out) { this.lay(o.line, eye, view, k); return }
        if (walker.climb) return
        const f = smooth(hand.clock / 0.2), q = view.clone().conjugate().multiply(this.taken).slerp(seatTurn, f)
        const from = vec(this.goal.x / k, this.goal.y / k, this.goal.z)
        const at = from.lerp(seatAt, f), big = ramp(1 / k, kind.size * size, f)
        if (kind.zoom && this.raise > 0.96) return
        out.push({ shape, lit: 0, bites: this.bites, held: true, on: o.on, hue: o.hue, frame: frame(q, at, big, o.size) })
        if (kind.light && o.on) this.burn(kind.light, at, q, big, out)
        return
      }
      if (o.state === STOWED || o.state === WORN || o.state === HELD) return   // (a held one that is not here was thrown in a game, which draws it)
      // What nobody has touched yet is drawn with the others of its kind, except the one in reach.
      if (o.quiet && hand.near !== o) return
      if (o !== gone.item && o.at.distanceToSquared(eye) > (kind.goods ? 900 : 4900)) return
      const place = o.at.clone(), q = lying(o, this.headings[i])
      if (o.state !== AWAY && !kind.goods) place.y -= 0.009
      let big = 1
      if (gone.item === o && gone.clock < 0.5) {
        const w = 1 - smooth(gone.clock / 0.22)
        place.addScaledVector(gone.offset, w)
        q.slerp(gone.turn, w)
        big += (gone.size - 1) * w
      }
      const d = place.distanceTo(eye)
      if (d > (kind.goods ? 30 : 70)) return
      if ((o.state === REST || o.state === LOOSE) && !o.quiet) dark(o.at.x, o.at.y, o.at.z, o.slots ? 0.62 : kind.goods ? 0.1 + 3 * o.radius : 0.3)
      const lit = hand.near === o ? 1 : o.state === REST && !now && !kind.goods ? 0.45 * (1 - smooth((d - 3) / 3)) : 0
      out.push({ shape, lit, bites: o.bites, held: false, hue: o.hue, frame: frame(q, place, big, o.size) })
    }
    // What nobody has touched yet only shows here when it is in reach or in the paw.
    const all = things(items)
    for (const o of all.roused) show(o, all.indexOf(o))
    if (hand.near?.quiet) show(hand.near, all.indexOf(hand.near))
    if (now && now.home !== all) show(now, all.indexOf(now))
  }
  // A flame on the wick, always pointing up and leaning away from where it is carried, and
  // its light. `lamp` is in the eye's space; the picture is lit from there.
  burn({ at, colour, strength, reach }, place, q, big, out) {
    const b = this.breath, flick = 0.5 * sin(b * 23) + 0.3 * sin(b * 37 + 1) + 0.2 * sin(b * 61 + 2)
    const wick = vec(...at).multiplyScalar(big).applyQuaternion(q).add(place)
    const lean = spin(Z, clamp(this.sway[0] * 14, -0.5, 0.5) + 0.05 * flick).multiply(spin(X, clamp(this.pace * 0.13, 0, 0.6)))
    out.push({ shape: FLAME, lit: 0, bites: 0, held: true, on: true, frame: new Matrix4().compose(wick, lean, vec(1 - 0.06 * flick, 1 + 0.12 * flick, 1 - 0.06 * flick).multiplyScalar(big)) })
    this.lamp.at.copy(wick).y += 0.03
    this.lamp.strength = strength * (1 + 0.06 * flick)
    this.lamp.colour.set(...colour)
    this.lamp.reach = reach
  }
  // The rope as drawn: a tail out of the rear paw, through both fists and on to its end.
  lay(line, eye, view, k) {
    const world = p => vec(p.x * k, p.y * k, p.z).applyQuaternion(view).add(eye), [a, b] = this.hands
    if (line.climb) { this.cord = line.path(eye); return }
    const [front, rear] = a.fist.z < b.fist.z ? [a, b] : [b, a], on = ({ fist, up }, by) => world(fist.clone().addScaledVector(up, by))
    const low = rear.fist, tail = vec(low.x * 1.3, low.y - 0.36, low.z + 0.03)
    this.cord = [world(tail), on(rear, -0.17), on(rear, -0.06), on(rear, 0), on(rear, 0.045), on(front, -0.05), on(front, 0), ...line.path(on(front, 0.05))]
  }
}

import { Matrix4, Quaternion, Vector3 } from 'three'
import { clamp, ground, smooth } from '../world/terrain.js'
import { AWAY, CORN, LOOSE, REST, socket } from '../game/items.js'
import { PART } from './shapes.js'

// The walker's own paws: where they are and what they do, in the eye's space
// (right, up, back).
export const SPAN = 0.064
const { sin, cos, min, max } = Math
const vec = (x, y, z) => new Vector3(x, y, z)
const ramp = (a, b, t) => a + (b - a) * t
const toward = (v, goal, by) => v + clamp(goal - v, -by, by)
const X = vec(1, 0, 0), Y = vec(0, 1, 0), Z = vec(0, 0, 1)
const spin = (axis, a) => new Quaternion().setFromAxisAngle(axis, a)

// Turn a paw so its toes point one way and its back another.
function aim(toes, back) {
  const z = toes.clone().normalize().negate(), x = back.clone().cross(z).normalize(), y = z.clone().cross(x)
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
}
// p place, q turn, elbow, bend how far the toes close, fan how far they spread.
const between = (a, b, t) => ({
  p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), elbow: a.elbow.clone().lerp(b.elbow, t),
  bend: ramp(a.bend, b.bend, t), fan: ramp(a.fan, b.fan, t)
})
// On the way in or out, with nothing to do.
const idle = () => ({ p: vec(0.225, -0.17, -0.5), q: aim(vec(-0.36, 0.45, -0.82), vec(-0.05, 0.8, 0.6)), elbow: vec(0.34, -0.46, -0.3), bend: 0.1, fan: 0.04 })
// s runs from -1, elbow back, to 1, paw high in front.
function pump(s) {
  const f = s * 0.5 + 0.5
  return { p: vec(0.245 - 0.115 * f, -0.195 + 0.09 * f, -0.44 - 0.09 * f), q: aim(vec(-0.22 - 0.12 * f, 0.62 + 0.22 * f, -0.74 + 0.14 * f), vec(0.05, 0.7, 0.7)), elbow: vec(0.36 - 0.03 * f, -0.42 - 0.05 * f, -0.22 - 0.05 * f), bend: 0.15, fan: 0 }
}
// Sneaking: both paws out in front with their toes hanging. s is how far a paw is into
// its own small step: up, forward and softly down again.
const creep = s => ({ p: vec(0.15, -0.16 + 0.04 * s, -0.5 - 0.035 * s), q: aim(vec(-0.26, 0.6 - 0.06 * s, -0.78), vec(-0.05, 0.8, 0.6)), elbow: vec(0.27, -0.44, -0.26), bend: 0.32 + 0.16 * s, fan: 0.05 })
const grip = corn => corn
  ? { p: vec(0.235, -0.14, -0.5), q: aim(vec(-0.84, 0.36, -0.4), vec(0.02, 0.68, 0.73)), elbow: vec(0.38, -0.44, -0.3), bend: 0.6, fan: 0 }
  : { p: vec(0.24, -0.145, -0.49), q: aim(vec(-0.62, 0.62, -0.48), vec(0.05, 0.66, 0.75)), elbow: vec(0.38, -0.45, -0.28), bend: 0.5, fan: 0.06 }
// Where the thing sits against the palm, how it is turned there, and its size to the eye.
export const seat = corn => corn ? vec(0.62, -1.1, -1.26) : vec(0.1, -1.28, -1.52)
const seated = corn => corn ? spin(Z, -1.5708).multiply(spin(Y, 1.2)) : spin(X, 1.35).multiply(spin(Y, 0.6))
const small = corn => corn ? 1.05 : 1.1

const frame = (q, p, size) => new Matrix4().compose(p, q, vec(size, size, size))
// How a thing lies in the world: rocks flat, ears on their side, end over end in flight.
const lying = (o, yaw) => o.state === AWAY
  ? spin(Y, o.slot * 2.1 + 0.5).multiply(spin(X, o.kind * 0.2))
  : spin(Y, yaw).multiply(spin(X, o.turn))

export class Paws {
  constructor(items) {
    this.items = items
    this.begun = false
    this.last = [0, 0]; this.look = [0, 0]
    this.pace = 0; this.stride = 0; this.breath = 0
    this.run = 0; this.sly = 0
    this.sway = [0, 0]
    this.spring = 0; this.springing = 0       // a landing drops the paws
    this.grip = 0; this.corn = false
    this.held = null
    this.thrown = 9; this.eating = 9; this.reach = 9   // seconds since each began
    this.pull = 0; this.bites = 0
    this.goal = vec(0, 0, 0)                  // what a reach reaches for
    this.taken = new Quaternion()             // how the thing lay when taken
    this.gone = { item: null, clock: 0, offset: vec(0, 0, 0), turn: new Quaternion(), size: 1 }
    this.headings = items.map((_, k) => k * 2.3 + 0.4)
    this.shown = [0, 0]
    this.room = null                          // space made for touch buttons
    this.lens = { half: 0.508, aspect: 1 }
    this.sun = vec(0, 1, 0)
    this.hands = [0, 1].map(() => ({ frame: new Matrix4(), wrist: vec(0, 0, 0), shown: false, bend: 0, fan: 0, at: vec(0, 0, 0) }))
    this.things = []
  }

  // Poses the paws and lists everything small to draw. `edge` and `shelf` are the left
  // and top of the touch buttons in screen units, 1 and -1 when there are none.
  update(walker, hand, aspect, dt, { calm = false, edge = 1, shelf = -1 } = {}) {
    const { items } = this, h = clamp(dt, 0.0001, 0.1)
    const eye = vec(walker.x, walker.eye, walker.z), view = spin(Y, -walker.yaw).multiply(spin(X, walker.pitch)), unview = view.clone().conjugate()
    if (!this.begun) { this.begun = true; this.last = [walker.x, walker.z]; this.look = [walker.yaw, walker.pitch] }
    const lively = calm ? 0.22 : 1, ease = k => min(1, h * k)

    // Steps are counted in ground covered, so a wall stops the paws too.
    const covered = Math.hypot(walker.x - this.last[0], walker.z - this.last[1])
    this.last = [walker.x, walker.z]
    this.pace += (covered / h - this.pace) * ease(14)
    const aloft = !walker.grounded
    if (!aloft) this.stride += covered
    const sly = walker.crouching, keen = walker.sprint > 0 && !sly && this.pace > 2.9
    this.run = toward(this.run, keen && (!aloft || this.run > 0.5) ? 1 : 0, h / 0.2)
    const run = smooth(this.run)
    this.sly = toward(this.sly, sly ? 1 : 0, h / 0.25)
    const low = smooth(this.sly)
    this.breath += h
    const walk = smooth(this.pace / 2.2) * (1 - run) * (1 - low), stride = this.stride * 3.6
    const bob = vec(0.0085 * sin(stride), -0.0075 * cos(stride * 2), 0.006 * sin(stride)).multiplyScalar(walk * lively)
      .addScaledVector(vec(0.0015 * sin(this.breath * 0.9), 0.0036 * sin(this.breath * 1.7), 0), lively * (1 - run))
    // Looking about drags the paws a little; a jump leaves them behind, a landing drops them.
    const turn = clamp((walker.yaw - this.look[0]) / h * 0.007, -0.03, 0.03), nod = clamp((walker.pitch - this.look[1]) / h * 0.006, -0.02, 0.02)
    this.look = [walker.yaw, walker.pitch]
    this.sway[0] += (-turn * lively - this.sway[0]) * ease(9)
    this.sway[1] += (-nod * lively - this.sway[1]) * ease(9)
    for (let left = h; left > 1e-7; left -= 0.008) {
      const s = min(left, 0.008), goal = clamp(-walker.rise * 0.011, -0.045, 0.045) * lively
      this.springing += s * ((goal - this.spring) * 190 - this.springing * 15)
      this.spring += s * this.springing
    }

    // What the paw has been told to do since the last frame.
    const now = hand.held, was = this.held
    this.thrown += h; this.eating += h; this.gone.clock += h; this.reach += h
    if (now && now !== was) {
      this.corn = now.kind === CORN
      this.bites = now.bites
      this.eating = 9
      this.reach = 0
      this.goal.set(hand.start.x, hand.start.y, -hand.start.z)
      this.taken.copy(spin(Y, this.headings[items.indexOf(now)]).multiply(spin(X, now.turn)))
    }
    if (now) {
      if (now.bites > this.bites && this.eating > 0.6) this.eating = 0
      if (this.eating > 0.24) this.bites = now.bites
    }
    if (was && !now) {
      const thrown = was.state !== AWAY && was.speed.length() > 1.5
      if (thrown) this.thrown = 0
      else { this.reach = 0; this.goal.set(0.1, -0.16, -0.85) }
      this.headings[items.indexOf(was)] = thrown ? Math.atan2(was.speed.x, was.speed.z) : walker.yaw + 1.2
    }
    this.grip = toward(this.grip, now ? 1 : 0, h / (now ? 0.16 : 0.3))
    this.pull += ((now ? hand.charge : 0) - this.pull) * ease(now ? 18 : 30)

    // Lens: the same as the world's, but narrower when the screen is tall.
    const tall = clamp((1.1 - aspect) / 0.6, 0, 1), lens = 0.508 + 0.24 * tall
    this.lens = { half: lens, aspect }
    this.sun.set(0.86, 0.64, -0.42).applyQuaternion(unview).normalize().multiplyScalar(0.55).addScaledVector(vec(-0.45, 0.72, 0.52), 0.62).normalize()

    const buttons = edge < 1
    // Upright phones get a smaller swing, so the low paw stays off the buttons.
    const swing = sin(this.stride * 2.35) * lively * (buttons ? 1 - 0.55 * tall : 1)
    // Careful steps: one paw reaches while the other waits, and both rest when stopped.
    const sneak = sin(this.stride * 5.6) * smooth(this.pace / 0.7) * lively
    const rest = between(between(idle(), pump(swing), run), creep(max(0, sneak)), low)
    const corn = this.corn, held = grip(corn)
    // A held thing rides along with the pumping arm instead of leaving it.
    held.p.addScaledVector(pump(swing).p.sub(pump(0).p).add(vec(-0.035, 0, 0)), run * 0.75)
    held.q.premultiply(spin(X, -0.22 * swing * run))
    held.p.addScaledVector(vec(-0.03, 0.012, -0.02), low).addScaledVector(vec(0, 0.02, -0.02), low * max(0, sneak))
    let pose = between(rest, held, smooth(this.grip))
    // Wind up, then let fly with open toes.
    const c = smooth(this.pull)
    pose.p.addScaledVector(vec(0.02, 0.035, 0.07), c * (0.4 + 0.6 * lively))
    pose.q.premultiply(spin(X, 0.55 * c))
    const fling = smooth(this.thrown / 0.09) * (1 - smooth((this.thrown - 0.12) / 0.32))
    if (fling > 0) pose = between(pose, { p: vec(0.1, -0.075, -0.66), q: aim(vec(-0.46, 0.42, -0.78), vec(-0.05, 0.9, 0.45)), elbow: vec(0.34, -0.36, -0.32), bend: -0.15, fan: 0.14 }, fling)
    // Reach out for a thing, or towards where it goes.
    const r = sin(3.1416 * min(1, this.reach / 0.36))
    if (r > 0) {
      const far = this.goal.clone().multiplyScalar(min(1, 0.74 / max(0.1, this.goal.length())))
      pose.p.lerp(vec(far.x * 0.8 + 0.04, far.y * 0.7 - 0.02, far.z), 0.62 * r)
      pose.bend *= 1 - 0.5 * r
    }
    const e = smooth(this.eating / 0.16) * (1 - smooth((this.eating - 0.36) / 0.24))
    if (e > 0) {
      pose.p.lerp(vec(0.12, -0.13 + 0.006 * sin(this.eating * 34) * lively, -0.38), e)
      pose.q.slerp(spin(X, 0.8).multiply(spin(Z, 0.75)).multiply(pose.q), e)
      pose.elbow.lerp(vec(0.3, -0.42, -0.2), e)
    }
    const sway = vec(this.sway[0], this.sway[1] + this.spring, 0), shift = bob.clone().add(sway)
    pose.p.add(shift)
    pose.elbow.addScaledVector(shift, 0.5)
    const other = between(between(idle(), pump(-swing), run), creep(max(0, -sneak)), low)
    other.p.add(vec(-sway.x - bob.x, sway.y + bob.y, bob.z))

    // Paws come up only for a reason, and finish what they are doing before they go.
    const busy = now || this.thrown < 0.42 || this.reach < 0.36 || this.eating < 0.6, both = this.run > 0.5 || keen || sly
    this.shown[0] = toward(this.shown[0], busy || both ? 1 : 0, h / 0.24)
    this.shown[1] = toward(this.shown[1], both ? 1 : 0, h / 0.24)

    // Fit the screen: closer together when narrow, clear of the touch buttons.
    const wide = min(1, lens * aspect / 0.9), want = [0, 0]
    if (buttons) {
      if (aspect > 1) want[0] = min(0, (edge - 0.16) * lens * aspect * 0.5 - 0.265)
      else want[1] = max(0, (shelf + 0.14) * lens * 0.5 + 0.215)
    }
    // Buttons come and go; the paw makes room without a jump.
    this.room = this.room ? this.room.map((v, i) => v + (want[i] - v) * ease(7)) : want
    const [slide, lift] = this.room
    // On a tall screen with buttons, small paws come in from the sides above them.
    const size = 1 - tall * (0.3 + 0.12 * max(run, low)), sideways = buttons ? tall : 0, under = lens * 0.55 + 0.12 + lift
    ;[pose, other].forEach((s, one) => {
      const from = s.p.x
      s.p.x = from * (0.12 + 0.88 * wide) + slide * (one ? -0.35 : 1)
      s.p.y += lift
      s.elbow.x += (s.p.x - from) * 0.55 + (one ? 0 : slide * 1.2)
      s.elbow.y += lift * 0.3
      s.elbow.lerp(s.p.clone().add(vec(0.3, -0.07 + 0.05 * run, 0.1)), sideways)
      const sunk = under * (1 - smooth(this.shown[one]))
      s.p.y -= sunk
      s.elbow.y -= sunk
      const o = this.hands[one]
      o.frame.copy(frame(s.q, s.p, SPAN * size))
      // The arm swings about the middle of the ball, so no wrist ever shows.
      const d = s.elbow.clone().sub(s.p).applyQuaternion(s.q.clone().conjugate()).normalize()
      o.wrist.set(-d.y, d.x, 0).normalize().multiplyScalar(min(1.6, Math.acos(clamp(d.z, -1, 1))))
      o.shown = this.shown[one] > 1e-4
      o.bend = s.bend; o.fan = s.fan
      if (one) o.frame.premultiply(new Matrix4().makeScale(-1, 1, 1))
      o.at = vec(one ? -s.p.x : s.p.x, s.p.y, s.p.z)
    })

    this.list(walker, hand, eye, view, pose, size, lens, aspect)
    this.held = now
  }

  // Everything small in the world or in the hand: shape, glow, bites, in hand, frame.
  list(walker, hand, eye, view, pose, size, lens, aspect) {
    const { items, gone, corn } = this, now = hand.held, was = this.held
    const out = this.things = []
    const seatAt = pose.p.clone().add(seat(corn).multiplyScalar(SPAN * size).applyQuaternion(pose.q)), seatTurn = pose.q.clone().multiply(seated(corn))
    // The world is drawn through a wider lens on tall screens; land on the same spot.
    const k = (aspect < 1 ? 0.9131 : 0.508) / lens
    if (was && !now) {
      gone.item = was
      gone.clock = 0
      gone.offset.set(seatAt.x * k, seatAt.y * k, seatAt.z).applyQuaternion(view).add(eye).sub(was.state === AWAY ? was.from : was.at)
      gone.turn.copy(view).multiply(seatTurn)
      gone.size = k * small(corn) * size
    }
    // Soft shadows that lean with the slope, tight under what touches the ground.
    const dark = (x, y, z, wide) => {
      const g = ground(x, z), fade = 1 - smooth((y - g - 0.1) / 1.6), w = wide * (1.6 - 0.6 * fade) * 0.5
      const sx = (ground(x + 0.1, z) - ground(x - 0.1, z)) * 5, sz = (ground(x, z + 0.1) - ground(x, z - 0.1)) * 5
      out.push({ shape: PART.shadow, lit: fade, bites: 0, held: false, frame: new Matrix4().makeBasis(vec(w, w * sx, 0), Y, vec(0, w * sz, w)).setPosition(x, g + 0.012, z) })
    }
    for (let s = 0; s < 2; s++) {
      const p = socket(s)
      dark(p.x, p.y, p.z, 0.62)
      out.push({ shape: PART.basket + s, lit: hand.fits && hand.socket === s ? hand.fits + 1 : 0, bites: 0, held: false, frame: new Matrix4().makeTranslation(p) })
    }
    items.forEach((o, i) => {
      const shape = o.kind === CORN ? PART.corn : PART.rock
      if (o === now) {
        const f = smooth(hand.clock / 0.2), q = view.clone().conjugate().multiply(this.taken).slerp(seatTurn, f)
        const from = vec(this.goal.x / k, this.goal.y / k, this.goal.z)
        out.push({ shape, lit: 0, bites: this.bites, held: true, frame: frame(q, from.lerp(seatAt, f), ramp(1 / k, small(corn) * size, f)) })
        return
      }
      const place = o.at.clone(), q = lying(o, this.headings[i])
      if (o.state !== AWAY) place.y -= 0.009
      let big = 1
      if (gone.item === o && gone.clock < 0.5) {
        const w = 1 - smooth(gone.clock / 0.22)
        place.addScaledVector(gone.offset, w)
        q.slerp(gone.turn, w)
        big += (gone.size - 1) * w
      }
      if (o.state === REST || o.state === LOOSE) dark(o.at.x, o.at.y, o.at.z, 0.3)
      const d = place.distanceTo(eye)
      if (d > 70) return
      const lit = hand.near === o ? 1 : o.state === REST && !now ? 0.45 * (1 - smooth((d - 3) / 3)) : 0
      out.push({ shape, lit, bites: o.bites, held: false, frame: frame(q, place, big) })
    })
  }
}

import { nearest } from '../world/lands.js'
import { BOUND, clamp, ground, pool, shore, slope, snow } from '../world/terrain.js'
import { tilt, topAt, wayOut } from '../world/blocks.js'
import { below, roof, slick } from '../world/under.js'
import { vented } from '../world/air.js'
import { EXITS, burrow } from '../world/burrows.js'
import { SUMMIT, gust, sheer } from '../world/mountain.js'
import { KO, Ragdoll } from './ragdoll.js'
import { Dive, HARD } from './sky.js'

export const TICK = 1 / 60
const BODY = 0.27, STEP_UP = 0.045
// How much of the way to the wanted speed is made in a tick: setting off, stopping, in the air.
const PUSH = 0.15, BRAKE = 0.2, FLY = 0.05
const TALL = 0.95             // a Huahua, ears down
const STAIR = 0.34            // how high a step it takes in its stride, in houses
// Afloat: how deep the paws hang, how fast it paddles and dives, how long one breath lasts.
export const AFLOAT = 0.6
const FALLS = -12              // falling faster than this it lies on the wind: about six metres down
const PADDLE = 0.027, BREATH = 26
// What makes climbing about forgiving. All in ticks: a jump asked for a little before landing
// still counts, and one a little after running off an edge too.
const EARLY = 8, LATE = 7
// Edges it can pull itself up on, seen from its feet; and how long that takes, in seconds.
const PULL = [STAIR, 1.15]
export const HEAVE = 0.45
const GUSTY = 4.4             // metres a second a gust shoves whoever stands upright in it
const HELP = 0.18             // seconds against an edge before it climbs up by itself
const REST = 0.5              // seconds on its feet before the next dive
const BURIED = 6              // metres under the ground while it slides through a burrow
const HIGH = 2                // metres of air below it before a parachute opens
const FLAT = [0, 0], NONE = []
const hypot = (a, b) => Math.sqrt(a * a + b * b)
const PLACE = ['x', 'foot', 'z']

// Where along a wall segment a point sits: -1 at one end, 1 at the other.
export const along = (x, z, u, v) => clamp((x * u + z * v) / Math.max(0.00001, u * u + v * v), -1, 1)

export class Walker {
  constructor(walls = new Float32Array(0)) {
    this.walls = walls; this.nigh = { of: null, grown: 0, x: 0, z: 0, all: [] }
    this.x = 2.25; this.z = 0
    this.yaw = -0.38; this.pitch = -0.135
    this.foot = ground(this.x, this.z)
    this.rise = 0             // vertical speed
    this.go = [0, 0]          // metres moved per tick, along x and z
    this.momentum = true      // without it every step is at full speed at once, as in the first Sunvale
    this.grounded = true
    this.lift = 0             // height above whatever is underfoot
    this.immersion = 0
    this.crouching = false
    this.low = 0              // eased crouch, for the eye
    this.eye = this.foot + 0.82
    this.spare = 0
    this.was = PLACE.map(k => this[k]); this.true = [...this.was]; this.shown = null
    this.climb = null         // the rope being climbed, see rope.js
    this.ride = null          // the seat it sits in, see rides.js
    this.tumble = null        // while it is limp, see ragdoll.js
    this.dive = null          // while it falls from high up, see sky.js
    this.slip = null          // while it slides through a burrow: how far, 0 to 1, how many seconds in all, and out where
    this.vault = null         // the edge it pulls itself up on
    this.leap = 0             // a dive onto the belly: 1 in the air, then down to 0 along the ground
    this.leapt = false        // one leap to a jump: only the next one gives another
    this.rest = 0             // and not at once after the last
    this.wish = this.late = 0 // ticks left of a jump asked for early, or late
    this.g = 12               // how hard it is pulled down: less on the moon
    this.arena = false        // in the place of a mini game: no parachute there, and no sky dive
    this.chute = false        // is there a parachute on its back
    this.deck = null          // the block it stands on
    this.borne = [0, 0]       // how far it was ever carried, along x and z: no steps of its own
    this.drift = [0, 0]       // how fast what it jumped off was going, metres a tick
    this.now = 0              // the time by the clock, for the wind; 0 where none blows
    this.held = false         // is a friend near enough to hold on to
    this.mates = []           // friends who stand still next to it: { x, z, top }, see pair.js
    this.hits = []            // what it ran into meanwhile, for eyes and ears
    this.oofs = 0; this.oof = 0 // how often it hurt so much that it shows, and how, see KO
    this.movers = new Float32Array(0) // walls that move: cars and planes
    this.swimming = false; this.swim = 0   // afloat, and the same eased
    this.under = 0            // how far its head is under water
    this.air = 1              // breath left
    this.sliding = false; this.slide = 0   // down a snowy slope on its belly
    this.sunk = 0             // how deep the paws are in snow
    this.jerk = 0             // what a stair lifted it, taken out of the view again
    // What the player is asking for.
    this.sprint = 0; this.jump = false; this.crouch = false; this.up = false
    this.helps = false; this.stuck = 0 // climbs by itself what it is pushed against, after so many seconds
    // Six recent contacts, newest first: x, z, age, wet.
    this.tracks = new Float32Array(24)
    for (let j = 0; j < 6; j++) this.tracks[j * 4 + 2] = 2
    this.contactClock = 0
    this.snowed = 0; this.support = -100
  }

  // Advances by dt seconds in fixed 60 Hz ticks, so play does not depend on frame rate. Between two
  // ticks it is shown on the way from one to the next: a faster screen shows a smooth walk.
  update(dt, side, forward, turn = 0, nod = 0) {
    const { was, true: real, shown } = this
    // Whoever moved it meanwhile is right.
    if (shown) PLACE.forEach((k, i) => { if (this[k] === shown[i]) this[k] = real[i]; else was[i] = this[k] })
    this.shown = null
    this.carried()
    this.yaw += turn
    this.pitch = clamp(this.pitch - nod, -1.45, 1.45)
    if (this.tumble) {
      const t = this.tumble
      t.update(dt, this)
      for (const hit of t.hits.splice(0)) {
        this.hits.push(hit)
        // Once a fall: stars from far up, and strong words after leaving a car that would not stop.
        if (hit[0] === 'thud' && !t.told && (hit[1] > HARD || t.swears)) { t.told = true; this.oofs++; this.oof = hit[1] > HARD ? KO.stars : KO.swear }
      }
      this.low *= 0.9; this.slide *= 0.9; this.jerk *= 0.9; this.jump = false; this.lift = 0
      this.eye = this.foot + 0.6
      return
    }
    this.spare += Math.min(dt, 0.1)
    while (this.spare >= TICK && !this.tumble) {
      PLACE.forEach((k, i) => { was[i] = this[k] })
      this.beat(side, forward)
      this.spare -= TICK
    }
    if (this.momentum && !this.ride && !this.tumble && hypot(this.x - was[0], this.z - was[2]) + Math.abs(this.foot - was[1]) < 1.5) {
      const k = Math.min(1, this.spare / TICK + 1e-6)
      PLACE.forEach((p, i) => { real[i] = this[p]; this[p] = was[i] + (real[i] - was[i]) * k })
      this.shown = PLACE.map(p => this[p])
    }
    this.eye = this.foot + (this.ride ? 0.82 - (this.ride.car?.cab ? 0.07 : this.ride.car?.wings || this.ride.car?.mail ? 0.03 : 0.17) * (this.ride.sat ?? 1) : 0.82) - 0.27 * Math.max(this.low * (1 - this.swim), this.slide) - this.jerk
  }

  // One whole tick. The referee on a server does the very same, see server/judge.js.
  beat(side, forward) {
    this.tick(side, forward)
    this.low += ((this.crouching ? 1 : 0) - this.low) * 0.2
    this.swim += ((this.swimming ? 1 : 0) - this.swim) * 0.12
    this.slide += ((this.sliding || this.leap ? 1 : 0) - this.slide) * (this.leap ? 0.25 : 0.15)
    this.jerk *= 0.82
    if (this.rise < FALLS && !this.arena && this.momentum && !this.grounded && !this.swimming && !this.ride && !this.climb && !this.dive) this.dives(this.speeds())
  }

  speeds() { return [(this.go[0] + this.drift[0]) * 60, this.rise, (this.go[1] + this.drift[1]) * 60] }
  // From high up it lies on the wind, and goes limp when it lands.
  dives(v, swears = false) {
    if (this.tumble || this.dive) return
    this.climb = this.vault = null; this.leap = this.wish = 0; this.rise = v[1]; this.grounded = false; this.swimming = this.sliding = this.crouching = false; this.immersion = this.under = 0
    this.dive = new Dive(this, v, swears)
  }

  // Off it flies, limp. `swears`: out of a moving car, that is.
  thrown(v, swears = false, turn = null) {
    if (this.tumble) return
    this.drift[0] = this.drift[1] = 0
    this.climb = this.dive = this.vault = null; this.leap = this.wish = 0; this.rise = v[1]; this.grounded = false; this.swimming = this.sliding = this.crouching = false; this.immersion = this.under = 0
    this.tumble = new Ragdoll(this, v, swears, turn)
  }

  // What moves under its feet takes it along.
  carried() {
    const by = (this.vault?.b ?? (this.grounded && !this.ride && !this.climb && !this.tumble ? this.deck : null))?.went
    if (!by) return
    this.bears(by[0], by[2]); this.foot += by[1]
    // It is shown between two ticks, and both of them move along.
    by.forEach((v, i) => { this.was[i] += v })
    if (this.vault) for (const at of [this.vault.from, this.vault.to]) for (let i = 0; i < 3; i++) at[i] += by[i]
  }
  bears(x, z) { this.x += x; this.z += z; this.borne[0] += x; this.borne[1] += z }
  // Whoever jumps off something that moves keeps its speed in the air, so straight up comes down
  // on the same spot. Back on the ground the legs brake what is left of it.
  adrift() {
    const { drift, go } = this, by = this.grounded && this.deck?.speed
    if (by) { drift[0] = by[0] * TICK; drift[1] = by[2] * TICK; return }
    if (!drift[0] && !drift[1]) return
    if (this.grounded || this.swimming) { if (!this.deck?.speed) { go[0] += drift[0]; go[1] += drift[1] } drift[0] = drift[1] = 0; return }
    this.bears(drift[0], drift[1])
  }
  get fresh() { return !this.leapt && this.rest <= 0 }
  // Another jump while in the air: the parachute if there is one and room for it, or else once a
  // jump a dive forward, onto the belly, if it has got its breath back from the last. True when the parachute takes over from here.
  midair(side, forward, above) {
    const { go } = this
    if (this.chute && !this.arena && above > HIGH) { this.dives(this.speeds()); this.dive.open('chute', this); return true }
    if (!this.fresh || above < 0.35 && this.rise < 0) return false
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), v = hypot(go[0], go[1])
    let x = side * c + forward * s, z = side * s - forward * c
    if (!side && !forward) { x = v > 0.02 ? go[0] : s; z = v > 0.02 ? go[1] : -c }
    const quick = clamp(v * 60 + 1.6, 5.2, 6.4) / 60 / hypot(x, z)
    go[0] = x * quick; go[1] = z * quick
    this.rise = Math.max(this.rise, 2.4); this.leap = 1; this.leapt = true; this.wish = 0
    this.hits.push(['leap', 1])
    return false
  }
  // In the air against something just too high to step on: paws on the edge, and up.
  grab(side, forward) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), n = hypot(side, forward)
    const dx = (side * c + forward * s) / n, dz = (side * s - forward * c) / n, x = this.x + dx * (BODY + 0.22), z = this.z + dz * (BODY + 0.22)
    const near = this.walls.blocks?.near(x, z) ?? []
    for (const b of near) {
      if (b.bounce || b.rock || !wayOut(b, x, z, 0.05)) continue
      const top = topAt(b, x, z), up = top - this.foot
      if (up < PULL[0] || up > PULL[1] || b[4] > this.foot + TALL + 0.3 && b[4] < top - 0.6) continue
      // Room to stand up there, and nothing over its head here.
      const free = (px, pz, r, from) => near.every(o => o === b || !wayOut(o, px, pz, r) || o[4] >= top + TALL * 0.9 || topAt(o, px, pz) <= from)
      if (!free(x, z, BODY * 0.8, top + STAIR) || !free(this.x, this.z, 0.1, this.foot + STAIR)) continue
      this.vault = { b, t: 0, from: [this.x, this.foot, this.z], to: [x, top, z], dir: [dx, dz] }
      this.leap = this.wish = this.rise = 0; this.leapt = false; this.sliding = this.crouching = false; this.go[0] = this.go[1] = 0
      this.hits.push(['grab', 1])
      return true
    }
    return false
  }
  heave() {
    const w = this.vault, ease = t => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k) }
    w.t += TICK / HEAVE; this.jump = false
    const up = ease(w.t / 0.75), over = ease((w.t - 0.4) / 0.6)
    this.x = w.from[0] + (w.to[0] - w.from[0]) * over; this.z = w.from[2] + (w.to[2] - w.from[2]) * over
    this.foot = w.from[1] + (w.to[1] + 0.01 - w.from[1]) * up
    this.rise = 0; this.grounded = false; this.lift = this.foot - w.from[1]
    if (w.t < 1) return
    this.vault = null; this.deck = w.b; this.support = w.to[1]; this.grounded = true; this.lift = 0
    this.go[0] = w.dir[0] * 0.045; this.go[1] = w.dir[1] * 0.045
  }

  // Legs need a moment to push off and to brake, and in the air there is nothing to push on.
  step(side, forward) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw)
    if (this.sliding) { this.glide(side, forward); return }
    if (this.leap) {
      // On its belly it goes where it is thrown, and steers with its ears.
      const { go } = this, hold = this.grounded ? 0.93 : 1, u = side * c + forward * s, w = side * s - forward * c
      go[0] = go[0] * hold + u * 0.0009; go[1] = go[1] * hold + w * 0.0009
      this.x += go[0]; this.z += go[1]; this.fence()
      return
    }
    // Crouching creeps at 40% of walking pace and never sprints.
    const pace = this.crouching ? 0.4 : 1 + 0.78 * this.sprint
    const d = 0.042 * pace * (1 - 0.64 * this.immersion) / Math.max(1, hypot(side, forward))
    const { go } = this, afoot = this.grounded || this.immersion > 0.5
    let x = d * (side * c + forward * s), z = d * (side * s - forward * c), push = PUSH, brake = BRAKE
    if (this.swimming) {
      // Water gives way under the paws: slow to start, slow to stop. Under water one goes where one looks.
      const stroke = PADDLE * (1 + 0.75 * this.sprint) / Math.max(1, hypot(side, forward)) / d * (this.under > 0.5 ? Math.max(0.25, Math.cos(this.pitch)) : 1)
      x *= stroke; z *= stroke; push = 0.045; brake = 0.025
    } else if (this.momentum && this.grounded) {
      // The ground and the roofs lie as they lie; stairs and floors take no strength.
      const on = this.support < -50 ? slope(this.x, this.z, this.foot) : this.deck?.[8] ? tilt(this.deck, this.x, this.z) : FLAT
      const [u, w] = on, steep = hypot(u, w), deep = this.snowed, way = hypot(x, z)
      if (way > 0 && steep > 0) {
        // Uphill takes strength, and deep snow holds every paw.
        const uphill = (u * x + w * z) / way, slow = (1 - 0.5 * clamp(uphill - 0.12, -0.15, 1)) * (1 - 0.46 * deep)
        x *= slow; z *= slow
        // A cliff cannot be walked up at all.
        const wall = clamp((uphill - 1.05) * 3, 0, 1)
        if (wall > 0) { const off = (x * u + z * w) / (steep * steep) * wall; x -= off * u; z -= off * w }
      }
      push *= 1 - 0.5 * deep; brake *= 1 - 0.72 * deep
      if (steep > 1.15) { const slip = (Math.min(steep, 2.5) - 1.1) * 0.012 / steep; go[0] -= u * slip; go[1] -= w * slip }
    }
    const grip = !this.momentum ? 1 : afoot ? hypot(x, z) < hypot(go[0], go[1]) ? brake : push : FLY
    go[0] += (x - go[0]) * grip; go[1] += (z - go[1]) * grip
    if (!side && !forward && hypot(go[0], go[1]) < 0.002) go[0] = go[1] = 0
    this.x += go[0]; this.z += go[1]
    this.fence()
  }
  // The first valley had an edge. The world has none, see round.js.
  fence() { if (!this.momentum) { this.x = clamp(this.x, -BOUND, BOUND); this.z = clamp(this.z, -BOUND, BOUND) } }

  // The floor of a cave can be ice: there one lies down and slides, wanted or not.
  icy() { return this.support > -50 ? !!this.deck?.slick : this.grounded && (slick(this.x, this.z, this.foot) || this.skids()) }
  // The sides of the horn, see mountain.js: there it goes down on its belly, and all the way.
  skids() {
    return sheer(this.x, this.z, this.foot) && hypot(...slope(this.x, this.z, this.foot)) > (this.sliding ? 0.5 : 0.9)
  }
  // The gusts on the way up. Whoever lies low, hangs on a rope or stands by a friend stays where it is.
  blown() {
    if (!this.now || this.crouch || this.held || !sheer(this.x, this.z, this.foot)) return
    const g = gust(this.now), x = this.x - SUMMIT[0], z = this.z - SUMMIT[1], d = hypot(x, z)
    if (g <= 0 || d < 6) return
    const push = GUSTY * TICK * g * Math.min(1, (d - 6) / 6) / d
    this.bears(x * push, z * push)
  }
  // Down the snow on its belly: the slope pulls, the snow hardly brakes, and leaning steers.
  glide(side, forward) {
    const { go } = this, [u, w] = this.support > -50 && this.icy() ? tilt(this.deck, this.x, this.z) : slope(this.x, this.z, this.foot), g = 9.8 * 0.85 * TICK * TICK / (1 + u * u + w * w)
    if (this.grounded) { go[0] -= u * g; go[1] -= w * g }
    // No run-up carries anybody up the horn.
    const up = go[0] * u + go[1] * w
    if (up > 0 && this.grounded && this.support < -50 && this.skids()) { const off = 0.3 * up / (u * u + w * w); go[0] -= off * u; go[1] -= off * w }
    // On ice the paws can paddle a little, so that no hollow holds one.
    if (this.icy()) { go[0] += forward * 0.0006 * Math.sin(this.yaw); go[1] -= forward * 0.0006 * Math.cos(this.yaw) }
    const v = hypot(go[0], go[1]), drag = 0.003 + 0.05 * (1 - Math.min(1, this.snowed * 2)) + v * v * 0.13
    const turn = side * 0.022, c = Math.cos(turn), s = Math.sin(turn), a = go[0] * (1 - drag), b = go[1] * (1 - drag)
    go[0] = a * c - b * s; go[1] = a * s + b * c
    this.x += go[0]; this.z += go[1]
    this.fence()
  }

  // Up or down a rope, hand over hand. Jump lets go; a boulder's top is stepped onto.
  haul(forward) {
    const c = this.climb
    this.go[0] = this.go[1] = 0
    this.rise = 0; this.grounded = false; this.crouching = false; this.immersion = 0
    if (c.mount > 0) {
      c.mount += TICK / 0.4
      this.x += (c.over.x - this.x) * 0.16; this.z += (c.over.z - this.z) * 0.16
      this.foot += (c.ceiling + 0.02 - this.foot) * 0.2
      if (c.mount >= 1) { this.foot = c.ceiling; this.climb = null }
      return
    }
    this.x += (c.x - this.x) * 0.2; this.z += (c.z - this.z) * 0.2
    this.foot += clamp(forward, -1, 1) * (c.pace ?? 1.05) * TICK
    if (this.foot <= c.floor) { this.foot = c.floor; if (forward < 0) this.climb = null }
    if (this.foot >= c.ceiling) { this.foot = c.ceiling; if (c.over && forward > 0) c.mount = 0.01 }
    if (this.jump) this.climb = null
    this.jump = false
    this.lift = this.foot - c.floor
  }

  // Foot height, vertical speed and immersion for one tick.
  tick(side, forward) {
    if (this.ride || this.climb || this.vault || this.dive) this.drift[0] = this.drift[1] = 0
    if (this.ride) { this.grounded = true; this.crouching = this.swimming = this.sliding = false; this.immersion = this.rise = this.lift = this.sunk = 0; this.jump = false; return }
    if (this.climb) { this.haul(forward); return }
    if (this.vault) { this.heave(); return }
    if (this.slip) { this.slips(side); return }
    if (this.dive) {
      if (this.jump && this.chute && this.dive.kind === 1) this.dive.open('chute', this)
      this.jump = false; this.lift = 1; this.dive.tick(this, TICK, side, forward)
      return
    }
    this.adrift()
    this.blown()
    const oldX = this.x, oldZ = this.z
    if (this.momentum) {
      const icy = this.icy()
      this.snowed = icy ? 1 : this.support > -50 ? 0 : snow(oldX, oldZ)
      const [u, w] = icy ? this.support > -50 ? tilt(this.deck, oldX, oldZ) : slope(oldX, oldZ, this.foot) : this.snowed > 0.1 ? slope(oldX, oldZ, this.foot) : [0, 0], fast = hypot(...this.go) * 60
      // It lies down once it is quick enough or the hill steep enough, and gets up when it stands still.
      this.sliding = (this.crouch || icy) && !this.swimming && (this.sliding ? this.snowed > 0.02 && (fast > 0.5 || hypot(u, w) > 0.12) || !this.grounded : this.grounded && this.snowed > 0.1 && (fast > 2.2 || hypot(u, w) > 0.22))
    }
    this.rest = this.leap ? REST : Math.max(0, this.rest - TICK)
    if (this.sliding || this.swimming) this.leap = 0
    this.crouching = this.crouch && !this.swimming && !this.sliding && !this.leap
    this.step(side, forward)
    let support = this.resolve(oldX, oldZ)
    // Guard edges underfoot, but let a jump carry over them.
    if (this.crouching && !this.jump && this.rise <= 0 && (this.grounded || this.lift < 0.3)) {
      this.brink(oldX, oldZ)
      support = this.footing(this.x, this.z)
      if (support <= ground(this.x, this.z, this.foot)) support = -100
    }
    // What a wall or a brink took away is gone: no speed is saved up against it.
    const { go } = this, went = hypot(this.x - oldX, this.z - oldZ), meant = hypot(go[0], go[1])
    if (went < meant) { go[0] = this.x - oldX; go[1] = this.z - oldZ }
    // Pushed against something not too high for a moment, it climbs up without being told to jump.
    this.stuck = this.helps && this.momentum && this.grounded && hypot(side, forward) > 0.6 && !this.crouch && !this.leap && went < meant * 0.6 ? this.stuck + TICK : 0
    if (this.stuck > HELP) { this.stuck = 0; if (this.grab(side, forward)) { this.jump = false; return } }
    this.support = support
    if (this.momentum) this.sunk += ((support > -50 ? 0 : 0.16 * snow(this.x, this.z) * (this.sliding ? 0.4 : 1)) - this.sunk) * 0.3
    const floor = Math.max(support, ground(this.x, this.z, this.foot) - this.sunk), before = this.foot
    const wet = shore(this.x, this.z, this.foot) < 1.25, level = pool(this.x, this.z, this.foot + 0.5), depth = wet ? Math.max(0, level - this.foot) : 0
    if (this.momentum) this.swimming = wet && level - floor > (this.swimming ? 0.62 : 0.7) && depth > (this.swimming ? 0.12 : 0.33)
    this.immersion = Math.min(1, depth * 2)
    const foots = this.foot <= floor + 0.07
    if (!this.momentum) { if (this.jump && (foots || depth > 0.32)) this.rise = 4.6 - 1.6 * this.immersion }
    else {
      if (foots && this.rise <= 0) this.late = LATE
      if (this.jump) this.wish = EARLY
      if (foots && support < -50 && this.skids()) this.wish = this.late = 0   // nothing to push off from
      // Lying on its belly it has to get up first.
      if (this.wish > 0 && !this.leap && (this.late > 0 || depth > 0.32)) { this.rise = 4.6 - 1.6 * this.immersion + Math.max(0, this.grounded && this.deck?.speed?.[1] || 0); this.wish = this.late = 0; this.leapt = false }
      else if (this.jump && this.midair(side, forward, this.foot - floor)) { this.jump = false; return }
      if (this.wish > 0) this.wish--
      if (this.late > 0) this.late--
      if (!foots && !this.swimming && this.rise < 3.2 && (side || forward) && this.grab(side, forward)) { this.jump = false; return }
    }
    this.jump = false
    if (this.swimming) this.float(level, depth, forward)
    else {
      this.under = Math.max(0, this.under - TICK * 4); this.air = Math.min(1, this.air + TICK / 3)
      this.rise += (depth * 30 - this.g - this.rise * 6 * this.immersion) * TICK
      // Within the great bubbles of the sea one sinks softly.
      if (level < -50) this.rise = Math.max(this.rise, -3.5)
    }
    this.foot += this.rise * TICK
    if (this.rise > 0) this.bump()
    if (this.foot <= floor || (this.grounded && this.rise <= 0 && this.foot < floor + 0.09)) {
      const springy = support > -50 && !this.crouching && this.deck?.bounce
      if (this.leap === 1 && !springy) this.hits.push(['flop', clamp(-this.rise / 6, 0.2, 1)])
      this.foot = floor
      this.rise = 0
      this.grounded = true
      if (springy) { this.rise = springy; this.grounded = false; this.leap = this.late = 0; this.leapt = false; this.hits.push(['bounce', springy / 9]) }
      else if (this.leap) this.leap = Math.max(0, this.leap - TICK / 0.42)
      if (support > -50 && this.momentum) this.jerk += clamp(this.foot - before - 0.06, 0, STAIR)
    } else this.grounded = false
    if (this.grounded && this.momentum && !this.arena && support < -50) { const hole = burrow(this.x, this.z, this.foot); if (hole) { this.falls(hole); return } }
    for (let j = 0; j < 6; j++) this.tracks[j * 4 + 2] += TICK
    if (this.grounded || depth > 0) this.contact()
    this.lift = this.foot - floor
  }

  // Into a burrow. It is at the other end at once, only deep in the ground, so that the land there is
  // ready when it comes out and nobody sees it lie about meanwhile.
  falls([x, z, to, seconds]) {
    const [, a, b, yaw, deep] = EXITS[to], far = nearest(a, x) - x, wide = nearest(b, z) - z
    this.slip = { t: 0, seconds, yaw, lean: 0, from: [x, z], deep }
    this.hits.push(['burrow', 1])
    this.bears(far, wide); this.x = x + far; this.z = z + wide
    this.foot = ground(this.x, this.z, deep) - BURIED
    this.leap = this.wish = this.late = this.rise = this.lift = 0; this.grounded = this.sliding = this.crouching = this.jump = false
    this.go[0] = this.go[1] = this.drift[0] = this.drift[1] = 0; this.deck = null; this.support = -100
  }
  slips(side) {
    const s = this.slip
    s.t += TICK / s.seconds; s.lean += (clamp(side, -1, 1) - s.lean) * 0.06; this.jump = false
    if (s.t < 1) return
    this.slip = null
    this.foot = ground(this.x, this.z, s.deep) + 0.1; this.rise = 5.4; this.yaw = s.yaw; this.pitch = 0
    this.drift[0] = Math.sin(s.yaw) * 0.045; this.drift[1] = -Math.cos(s.yaw) * 0.045   // thrown: that lasts until it lands
    this.hits.push(['out', 1])
  }

  // Water carries the body. At the top it bobs with the head out; C or a look down goes under.
  float(level, depth, forward) {
    const sunk = depth - AFLOAT, look = forward > 0 ? Math.sin(this.pitch) : 0
    const dive = this.crouch || forward > 0 && this.pitch < -0.5 && this.under < 0.5
    this.under = clamp(this.under + (sunk > 0.24 ? 1 : -1) * TICK * 5, 0, 1)
    this.air = clamp(this.air + (sunk > 0.24 && !vented(this.x, this.z) ? -TICK / BREATH : TICK / 3), 0, 1)
    // Out of breath it swims up whatever is asked, until it has caught some again.
    if (this.air === 0) this.gasp = true
    if (this.air > 0.35) this.gasp = false
    if (!this.gasp && (dive || sunk > 0.3 && !this.up)) {
      const wish = (this.crouch ? -1.25 : 0) + look * (1.6 + 1.2 * this.sprint) + 0.12
      this.rise += (wish - this.rise) * 0.07
    } else if (sunk > 0.3) this.rise += (2.1 - this.rise) * 0.07
    else {
      this.bob = (this.bob ?? 0) + TICK
      this.rise += ((sunk + 0.02 * Math.sin(this.bob * 2.1)) * 34 - this.rise * 5.5) * TICK
    }
  }
  // A head under a ceiling.
  bump() {
    const c = roof(this.x, this.z, this.foot) - TALL
    if (this.foot > c) { this.foot = c; this.rise = 0 }
    for (const b of this.walls.blocks?.near(this.x, this.z) ?? []) {
      if (b[4] < this.foot + TALL * 0.6 || b[4] > this.foot + TALL || !wayOut(b, this.x, this.z, BODY * 0.7)) continue
      this.foot = b[4] - TALL; this.rise = 0
    }
  }

  // A footstep every nine ticks, for sounds, dust and rings on the water.
  contact() {
    const t = this.tracks
    if (++this.contactClock < 9) return
    this.contactClock = 0
    if (Math.abs(this.x - t[0]) < 1e-6 && Math.abs(this.z - t[1]) < 1e-6 && t[3] > 0) return
    t.copyWithin(4, 0, 20)
    t[0] = this.x; t[1] = this.z; t[2] = 0
    t[3] = shore(this.x, this.z, this.foot) < 1 && pool(this.x, this.z, this.foot + 0.5) > this.foot ? 1 : 0
  }

  // Of all the walls those a few steps away, in the order of the list. They are looked for again a metre and a
  // half further on, or when others have taken their places (see Thicket).
  beside() {
    const { walls: w, nigh } = this
    if (nigh.of !== w || nigh.grown !== w.grown || Math.abs(this.x - nigh.x) > 1.5 || Math.abs(this.z - nigh.z) > 1.5) {
      Object.assign(nigh, { of: w, grown: w.grown, x: this.x, z: this.z }); nigh.all.length = 0
      for (let a = 0; a < w.length; a += 7) if (Math.abs(this.x - w[a]) < 6 && Math.abs(this.z - w[a + 1]) < 6) nigh.all.push(a)
    }
    return nigh.all
  }

  // The height that would carry the feet at a spot, without moving the walker.
  footing(px, pz) {
    const w = this.walls
    let floor = ground(px, pz, this.foot) - this.sunk
    // What grows on the hill has no trunk in the cave under it.
    if (!below(px, pz, this.foot)) for (const a of this.beside()) {
      const x = px - w[a], z = pz - w[a + 1]
      if (Math.abs(x) > 4 || Math.abs(z) > 4) continue
      const t = along(x, z, w[a + 2], w[a + 3]), top = w[a + 5] + t * w[a + 6]
      if (hypot(x - w[a + 2] * t, z - w[a + 3] * t) < Math.abs(w[a + 4]) + BODY && this.foot + STEP_UP >= top) floor = Math.max(floor, top)
    }
    for (const b of w.blocks?.near(px, pz) ?? []) if (!b.rock && wayOut(b, px, pz, BODY)) { const top = topAt(b, px, pz); if (this.foot + STAIR >= top && this.foot + TALL > b[4]) floor = Math.max(floor, top) }
    return Math.max(floor, this.heads(px, pz))
  }

  // A crouched walker never steps off a drop over 0.3 m. Turn the step along the edge
  // as far as it takes, or stay put.
  brink(oldX, oldZ) {
    const low = this.foot - 0.3, dx = this.x - oldX, dz = this.z - oldZ
    if (this.footing(this.x, this.z) >= low) return
    for (const turn of [0.52, -0.52, 1.05, -1.05, 1.4, -1.4]) {
      const s = Math.sin(turn), c = Math.cos(turn)
      const x = oldX + (dx * c - dz * s) * c, z = oldZ + (dx * s + dz * c) * c
      if (this.footing(x, z) >= low) { this.x = x; this.z = z; return }
    }
    this.x = oldX; this.z = oldZ
  }

  // At full sprint a tick moves less than 8 cm, well inside a 27 cm body. Push out only
  // along the contact normal, so sliding along a wall keeps its speed.
  resolve(oldX, oldZ) {
    const w = this.walls, deep = below(this.x, this.z, this.foot)
    let support = -100
    for (let pass = 0; pass < 5; pass++) {
      support = -100; this.deck = null
      let moved = false
      const close = deep ? NONE : this.beside(), still = close.length, all = still + this.movers.length / 7
      for (let b = 0; b < all; b++) {
        const w = b < still ? this.walls : this.movers, a = b < still ? close[b] : (b - still) * 7, x = this.x - w[a], z = this.z - w[a + 1]
        if (Math.abs(x) > 3 || Math.abs(z) > 3) continue
        const t = along(x, z, w[a + 2], w[a + 3]), dx = x - w[a + 2] * t, dz = z - w[a + 3] * t
        const r = w[a + 4] + BODY
        if (dx * dx + dz * dz >= r * r) continue
        const top = w[a + 5] + t * w[a + 6]
        if (this.foot + STEP_UP >= top) { support = Math.max(support, top); continue }
        if (pass === 4 || deep && top > this.foot + 5) continue
        const d = hypot(dx, dz)
        moved = true
        if (d < 0.00001) continue
        const push = (r + 0.00001 - d) / d
        this.x += dx * push; this.z += dz * push
        this.fence()
      }
      for (const b of w.blocks?.near(this.x, this.z) ?? []) {
        const out = wayOut(b, this.x, this.z, BODY)
        if (!out || this.foot + TALL * (1 - 0.35 * this.low) <= b[4]) continue
        const top = topAt(b, this.x, this.z)
        if (b.rock && this.foot + STAIR >= top) continue
        if (this.foot + STAIR >= top) { if ((this.grounded || this.rise <= Math.max(0, b.speed?.[1] ?? 0)) && top > support) { support = top; this.deck = b } continue }
        if (pass === 4) continue
        moved = true
        this.x += out[0] * (out[2] + 0.00001); this.z += out[1] * (out[2] + 0.00001)
      }
      if (!moved) break
      if (pass === 3) { this.x = oldX; this.z = oldZ }
    }
    const head = this.mates.length && (this.grounded || this.rise <= 0) ? this.heads(this.x, this.z) : -100
    if (head > support) { support = head; this.deck = null }
    return support
  }
  // The highest head of a friend under these paws, or -100: one dog is another one's step.
  heads(x, z) {
    let top = -100
    for (const m of this.mates) if (hypot(x - m.x, z - m.z) < 0.42 && this.foot + 0.12 >= m.top && m.top > top) top = m.top
    return top
  }
}

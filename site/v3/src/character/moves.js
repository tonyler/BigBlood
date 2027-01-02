import { Matrix4, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { AWAY, CUE, STOWED, slot } from '../game/items.js'
import { CORN, KINDS, RADIO, ROCK } from '../game/kinds.js'
import { CARRY, carried } from './carry.js'
import { BONE } from './huahua.js'
import { Pose, SIDES, Skeleton, chase, clamp, ease, girth, mix, turned } from './limbs.js'
import { STROKE } from './paws.js'
import { slope } from '../world/terrain.js'
import { limply } from '../game/ragdoll.js'
import { airily } from '../game/sky.js'
import { HEAVE } from '../game/walker.js'

// How a Huahua moves. `Doing` puts what a walker does into plain numbers and words; `Body`
// acts them out. Nothing here knows who the walker is, so a friend's dog can be sent as a
// small list and drawn the same way.
const { sin, cos, abs, max, min, exp, sqrt, hypot, floor, round, atan2, acos, sign, PI } = Math
const TAU = PI * 2
const hash = n => { const v = sin(n * 127.1 + 3.7) * 43758.5453; return v - floor(v) }
const part = v => v - floor(v)
const near = a => a - TAU * round(a / TAU)
// Up quickly at 0, down again from `hold` on for `out` seconds.
const swell = (t, rise, hold, out) => ease(t / rise) * (1 - ease((t - hold) / out))

// ---- What a walker does ---------------------------------------------------------------
// The dog's own frame: left, up from its feet, ahead; metres and radians.
// yaw         the way it faces, so its body can follow its head
// nod, look   where it looks: down and to its left; `gaze` [x, y] -1..1 for the eyes alone
// pace, way   speed over the ground, and how far to the left of its nose it goes
// low, wet    0..1 crouching and deep in water; aloft, high, rise: in the air, how far above
//             the ground, and its speed up
// climb       1 on a rope, 2 stepping off its top, 3 pulling itself up on an edge that is `top`
//             above its feet; rope [left, ahead] of the rope's top, lean
//             [left, ahead] how much further its foot is, span its length, top how high it ends
//             above the feet, up how far the dog has climbed
// held        what the paw holds: a place in KINDS, -1 for nothing; on in use, bites eaten,
//             charge 0..1 of a throw, out: a rope is thrown, hauled: metres of it pulled in
// act, acts   the last short deed and a count of them, so the same one can come twice; goal where
// pack        what it wears on its back: '', 'pack' or 'chute'
// talk        0..1 how loud it talks; listen 0..1 to someone at hear [left, down]
// swim, under 0..1 afloat, and with the head below; slide 0..1 down the snow on its belly, tip
//             how the ground falls away ahead of it, in radians; sit 0..1, wheel -1..1 or null:
//             how far the wheel in its paws is turned to the left
// sky: 1 on the wind with all fours out, 2 hanging from its straps, see sky.js
// down: it lies about limp or is getting up, see ragdoll.js; limp 0..1 how far its limbs are where
//             the fall left them, `limbs` says where: both paws, then both feet, from the feet
// wave, dance 0..1; calm: hardly any swinging and bobbing
const STILL = {
  nod: 0, look: 0, gaze: [0, 0], pace: 0, way: 0, low: 0, wet: 0, aloft: false, high: 0, rise: 0, climb: 0, rope: [0, 0], lean: [0, 0], span: 1, top: 1, up: 0,
  held: -1, hue: 0xffffff, on: false, bites: 0, charge: 0, out: false, hauled: 0, act: '', acts: 0, goal: [0, 0, 0], pack: '', talk: 0, listen: 0, hear: [0, 0], wave: 0, dance: 0, calm: false, hop: 0, loop: '',
  swim: 0, under: 0, slide: 0, tip: 0, sit: 0, wheel: null, cab: 0, astride: 0, bars: null, sky: 0, down: false, limp: 0, limbs: null
}

export class Doing {
  constructor() {
    this.was = null; this.go = [0, 0]
    this.act = ''; this.acts = 0; this.goal = [0, 0, 0]
    this.held = null; this.cues = 0; this.bites = 0; this.pack = null; this.out = false
    // For voices: how loud this player talks, how much it listens, and to where.
    this.talk = 0; this.listen = 0; this.hear = [0, 0]
  }
  read(walker, hand, dt) {
    // Climbing into a ride or out of it, `move` says what the body does, see mount.js.
    const move = walker.ride?.way ? walker.ride.move : null, facing = move ? walker.ride.yaw : walker.yaw
    const h = max(dt, 0.001), s = sin(facing), c = cos(facing), { climb } = walker, { held } = hand
    // From the valley to the dog's own frame.
    const seen = (x, z) => [-(x * c + z * s), x * s - z * c], from = (x, y, z) => { const [a, b] = seen(x - walker.x, z - walker.z); return [a, y - walker.foot, b] }
    // The game moves in steps of its own, so speed is evened out.
    // What carries it does not make it walk.
    const own = [walker.x - walker.borne[0], walker.z - walker.borne[1]], [x, z] = this.was ?? own, [a, b] = seen(own[0] - x, own[1] - z), k = (1 - exp(-h * 16)) * min(1, 6 * h / max(1e-6, hypot(a, b)))
    this.was = own
    this.go[0] += a / h * k - this.go[0] * (1 - exp(-h * 16)); this.go[1] += b / h * k - this.go[1] * (1 - exp(-h * 16))
    const pace = hypot(...this.go), kind = KINDS[held?.kind]
    this.watch(walker, hand, from)
    if (walker.tumble) { this.go[0] = this.go[1] = 0; return { ...limply(walker.tumble), yaw: walker.yaw, wet: walker.immersion, held: held ? held.kind : -1, hue: held?.hue ?? 0xffffff, on: !!held?.on, bites: held?.bites ?? 0, act: this.act, acts: this.acts, goal: this.goal, pack: hand.wears, talk: this.talk } }
    if (walker.dive) { this.go[0] = this.go[1] = 0; return { ...airily(walker.dive), yaw: walker.yaw, held: held ? held.kind : -1, hue: held?.hue ?? 0xffffff, on: !!held?.on, bites: held?.bites ?? 0, act: this.act, acts: this.acts, goal: this.goal, pack: hand.wears, talk: this.talk } }
    const { ride, swimming, sliding, vault, leap } = walker, [u, w] = sliding ? slope(walker.x, walker.z, walker.foot) : [0, 0]
    return {
      swim: swimming ? 1 : 0, under: walker.under, slide: sliding || leap ? 1 : 0, tip: leap ? walker.grounded ? 0 : clamp(-walker.rise * 0.1, -0.3, 0.4) : sliding && walker.grounded ? -atan2(u * s - w * c, 1) : 0, sit: move ? move.sit : ride ? 1 : 0, wheel: ride?.seat === 0 && !move ? -(ride.car.wheel ?? 0) : null, cab: move ? move.cab : ride?.car && ride.seat < ride.car.cab ? 1 : 0, astride: ride?.car?.astride && !move ? 1 : 0, bars: ride?.car?.make?.bars ?? null,
      yaw: ride ? ride.yaw : walker.yaw, nod: ride ? clamp(-walker.pitch, -0.7, 0.7) : -walker.pitch, look: ride ? clamp(near(ride.yaw - walker.yaw), -1.25, 1.25) : 0, gaze: [0, 0], pace: move ? move.pace : pace < 0.05 ? 0 : pace, way: move || pace < 0.05 ? 0 : atan2(this.go[0], this.go[1]),
      low: walker.crouching ? 1 : 0, wet: walker.immersion, aloft: move ? move.aloft : !walker.grounded && walker.lift > 0.06 && !swimming, high: move?.aloft ? 0.3 : walker.climb || swimming || ride ? 0 : walker.lift, rise: move ? move.rise : walker.rise,
      climb: move ? move.climb : climb ? climb.mount > 0 ? 2 : 1 : vault ? 3 : 0,
      ...vault && { top: vault.to[1] - walker.foot, aloft: true, rise: 0, high: 0 },
      ...climb && { rope: seen(climb.rope.x - walker.x, climb.rope.z - walker.z), lean: seen(climb.rope.lean.x, climb.rope.lean.z), span: climb.top - climb.floor, top: climb.top - walker.foot, up: walker.foot - climb.floor },
      held: held ? held.kind : -1, hue: held?.hue ?? 0xffffff, on: !!held?.on, bites: held?.bites ?? 0, charge: hand.charge, out: !!held?.line?.out, line: held?.line?.out ? held.line : null, hauled: held?.line?.hauled ?? 0,
      act: this.act, acts: this.acts, goal: this.goal, pack: hand.wears,
      talk: max(this.talk, held?.on && held.kind === RADIO ? 1 : 0), listen: this.listen, hear: this.hear, wave: 0, dance: 0, spot: !!ride && !move
    }
  }
  // What the paw did since last time, told from what changed.
  watch(walker, hand, from) {
    const now = hand.held, { held: was } = this, told = hand.cues !== this.cues && hand.cue
    const act = (name, goal = [0, 0.3, 0.3]) => { this.act = name; this.acts++; this.goal = goal }
    // `start` is where a thing was, seen from the eye.
    const start = () => {
      const { x, y, z } = hand.start, s = sin(walker.pitch), c = cos(walker.pitch)
      return [-x, walker.eye - walker.foot + y * c + z * s, z * c - y * s]
    }
    if (hand.pack !== this.pack) act('strap')
    else if (now !== was) {
      if (now) act(was || (hand.pack && hand.cue === CUE.swap) ? 'swap' : 'take', start())
      else if (was.state === AWAY) act('store', from(...slot(was.socket, was.slot)))
      else if (was.state === STOWED) act('swap')
      else act(was.speed.length() > 1.5 ? 'throw' : 'drop')
    } else if (now && now.bites > this.bites) act('bite')
    else if (now?.line?.out && !this.out) act('throw')
    else if (told === CUE.take) act('stow', [0.1, 0.2, 0.4])
    else if ([CUE.refuse, CUE.dull, CUE.full, CUE.busy].includes(told)) act('refuse')
    else if (walker.ride?.reach && !now) act('take', from(...walker.ride.reach))
    if (walker.ride) walker.ride.reach = null
    this.held = now; this.pack = hand.pack; this.cues = hand.cues; this.bites = now?.bites ?? 0; this.out = !!now?.line?.out
  }
}

// ---- Moves to try on ---------------------------------------------------------------------
// Things a body does by itself in the wardrobe, by the clock.
const LOOPS = {
  // Up and down like a real jump, twice in three seconds.
  jump(t, d) {
    const u = t % 1.5 - 0.35, up = 4.2 * u - 6 * u * u
    d.low = u < 0 && u > -0.22 ? 0.8 : 0
    if (u > 0 && up > 0) { d.hop = up; d.aloft = true; d.rise = 4.2 - 12 * u }
  },
  look(t, d) {
    const spots = [[0.75, 0], [-0.75, 0.05], [0, -0.95], [0.1, 0.85], [0, 0]], n = floor(t / 1.1), a = spots[(n + 4) % 5], b = spots[n % 5], k = ease((t / 1.1 - n) * 3.2)
    d.look = mix(a[0], b[0], k); d.nod = mix(a[1], b[1], k)
  },
  listen(t, d) { d.hear = [floor(t / 4) % 2 ? -0.7 : 0.7, -0.1] },
  talk(t, d) { d.talk = 0.35 + 0.65 * abs(sin(t * 1.3) * cos(t * 0.47)) },
  eat(t, d) { const n = floor(t / 1.7); d.held = CORN; d.out = false; d.act = 'bite'; d.acts = n; d.bites = (n + 1) % 4 },
  throw(t, d) {
    const u = t % 2.6
    d.out = d.on = false
    d.charge = u < 1.1 ? ease((u - 0.25) / 0.6) : 0
    d.held = u < 1.1 || u > 1.95 ? ROCK : -1
    d.acts = 1 + 2 * floor(t / 2.6) + (u > 1.1) + (u > 1.95); d.act = u > 1.1 && u < 1.95 ? 'throw' : 'take'; d.goal = [-0.25, 0.05, 0.3]
  },
  climb(t, d) {
    const u = 0.5 - 0.5 * cos(min(PI, max(0, t % 6 - 0.4) * 1.2)) * (t % 6 < 3.2 ? 1 : cos(min(PI, (t % 6 - 3.2) * 1.4)))
    d.up = d.hop = 0.12 + 0.75 * u; d.span = 2.3; d.top = d.span - d.hop
  }
}
// What it does when it is left alone, and for how many seconds.
const FIDGETS = { shake: 0.7, sniff: 1.3, scratch: 1.7, stretch: 1.6 }
// What the button says and what the body does. `spot`: it goes nowhere, as on a treadmill.
export const MOVES = {
  stand: ['Stand', {}], walk: ['Walk', { pace: 2.5, way: 0, spot: true }], run: ['Run', { pace: 4.5, way: 0, spot: true }],
  crouch: ['Crouch', { low: 1 }], sneak: ['Sneak', { low: 1, pace: 1, way: 0, spot: true }], jump: ['Jump', { loop: 'jump' }], look: ['Look', { loop: 'look' }],
  talk: ['Talk', { talk: 1, loop: 'talk' }], listen: ['Listen', { listen: 1, loop: 'listen' }], wave: ['Wave', { wave: 1 }], dance: ['Dance', { dance: 1 }],
  eat: ['Eat', { loop: 'eat' }], throw: ['Throw', { loop: 'throw' }], climb: ['Climb', { climb: 1, rope: [0, 0.44], lean: [0, 0], held: -1, out: false, loop: 'climb' }]
}

// ---- Poses -----------------------------------------------------------------------------
const pair = p => [0, 1].map(k => new Pose().read(p, k))
const WIND = pair({ at: [0.27, 0.66, -0.13], toes: [0.1, 0.95, -0.35], palm: [-0.2, 0.35, 0.9], elbow: [0.9, 0.1, -0.5], curl: 0.75 })
const SWEEP = pair({ at: [0.09, 0.6, 0.35], toes: [-0.25, 0.2, 0.95], palm: [-0.2, -0.95, 0.2], elbow: [0.8, 0, -0.4], curl: -0.15 })
const FOLLOW = pair({ at: [-0.05, 0.36, 0.28], toes: [-0.5, -0.6, 0.6], palm: [-0.6, -0.2, -0.75], elbow: [0.9, 0.1, -0.2], curl: 0.1 })
const AIM = pair({ at: [0.16, 0.58, 0.3], toes: [-0.1, 0.3, 0.95], palm: [-0.5, -0.8, 0.2], curl: 0.1 })
const BEHIND = pair({ at: [0.14, 0.62, -0.13], toes: [-0.2, -0.55, -0.8], palm: [-0.75, 0, -0.5], elbow: [0.8, 0.5, 0.55], curl: 0.3 })
const STRAP = pair({ at: [0.115, 0.475, 0.165], toes: [-0.35, 0.85, 0.1], palm: [-0.2, 0, -1], elbow: [0.8, -0.6, 0.1], curl: 1 })
const HAIL = pair({ at: [0.355, 0.73, 0.07], toes: [0.1, 1, 0], palm: [0, 0, 1], elbow: [0.8, -0.6, -0.2], curl: -0.1 })
const OFFER = pair({ at: [0.225, 0.47, 0.19], toes: [0.35, 0.25, 0.9], palm: [-0.35, 0.93, 0.1], elbow: [0.5, -0.7, -0.5], curl: 0.15 })
const POINT = pair({ at: [0.19, 0.59, 0.22], toes: [0.15, 0.95, 0.35], palm: [-0.5, -0.1, 0.85], elbow: [0.7, -0.7, -0.2], curl: 0.15 })
const SCRATCH = pair({ at: [0.185, 0.74, 0.03], toes: [-0.45, 0.85, 0.1], palm: [-0.95, -0.2, 0.1], elbow: [0.9, -0.3, 0.2], curl: 0.5 })
const YAWN = pair({ at: [0.31, 0.68, -0.02], toes: [0.55, 0.8, -0.1], palm: [0.1, 0.2, 1], elbow: [0.6, -0.7, -0.3], curl: 0.7 })
const EDGE = pair({ at: [0.15, 0.36, 0.2], toes: [-0.3, 0.1, 0.95], palm: [0, -1, 0.1], elbow: [0.8, -0.2, -0.6], curl: 0 })

// Afloat, and sitting: paws that paddle, tread water, lie in the lap.
const TREAD = pair({ at: [0.25, 0.43, 0.15], toes: [0.8, 0.05, 0.6], palm: [0, -1, 0.1], elbow: [0.5, -0.6, -0.6], curl: 0.05 })
const LAP = pair({ at: [0.115, 0.335, 0.185], toes: [-0.25, -0.35, 0.9], palm: [-0.1, -0.93, -0.35], elbow: [0.85, -0.2, -0.5], curl: 0.3 })
const GLIDE = pair({ at: [0.20, 0.74, 0.10], toes: [0.30, 0.95, 0.05], palm: [0.05, 0, 1], elbow: [0.9, 0, -0.3], curl: 0 })
const SOAR = pair({ at: [0.33, 0.70, -0.03], toes: [0.65, 0.7, -0.2], palm: [0, -0.1, 1], elbow: [0.6, -0.8, -0.1], curl: -0.05 })
const STRAPS = pair({ at: [0.33, 0.84, 0.08], toes: [-0.15, 0.95, 0.15], palm: [-0.35, -0.2, 0.9], elbow: [0.9, -0.3, 0.1], curl: 1 })
const GRIP = pair({ at: [0.12, 0.44, 0.27], toes: [-0.35, 0.75, 0.55], palm: [-0.55, -0.5, 0.65], elbow: [0.75, -0.75, -0.1], curl: 1.05 })

// The skull and the snout, see huahua.js: the middle of each and half its size.
const FACE = [[[0, 0.845, 0], [0.25, 0.2375, 0.215]], [[0, 0.678, 0.155], [0.102, 0.078, 0.108]]]
const EYES = [0, 0.80, 0.25], MOUTH = [0, 0.655, 0.25], SHIN = 0.075
// Full strides a second at a speed: who goes faster takes longer steps, hardly quicker ones.
// The walker's own paws and footsteps keep the same beat.
export const strides = speed => speed / (2 * (0.28 + 0.195 * speed))
// How much of a stride lies before the hips, the way it goes; backwards it reaches further.
const AHEAD = 0.43, BACKING = 0.55
// The tail's joints from the root: how much each stays behind when its parent turns, how far
// it wags, how stiff and how slow it is, and how it is held in a run, a sneak and under a
// backpack; `float` is how far it lifts in a fall, straightening.
const TAILED = ['tail', 'tailTip', 'tailEnd'], TAILS = [
  { stay: 0.75, wag: 0.50, stiff: 190, slow: 17, trail: -0.05, sneak: -1.0, carry: -0.98, float: 0.45 },
  { stay: 0.45, wag: 0.50, stiff: 130, slow: 13, trail: -0.55, sneak: -0.45, carry: 0.42, float: -0.22 },
  { stay: 0.40, wag: 0.60, stiff: 95, slow: 10.5, trail: -0.65, sneak: 0.10, carry: 0.35, float: -0.30 }]
// The four sides of a skirt and where each looks.
const HEMS = [['hemF', 0, 1], ['hemB', 0, -1], ['hemL', 1, 0], ['hemR', -1, 0]]
const jolt = [0, 0, 0], q = new Quaternion(), v = new Vector3(), w = new Vector3(), knee = new Vector3(), dangle = new Quaternion(), SOLE = new Vector3(0, -1, 0)

export class Body {
  // `seed` makes two dogs side by side blink, wag and fidget each in its own time.
  constructor(seed = Math.random()) {
    this.skeleton = new Skeleton()
    this.matrices = this.skeleton.matrices
    this.clock = seed * 1000; this.weight = 0; this.ears = [0, 0]
    this.doing = {}; this.loop = ''; this.since = 0
    // How much of each state it is in, all eased.
    this.go = [0, 0]; this.speed = 0; this.walk = 0; this.run = 0; this.push = [0, 0]; this.low = 0; this.air = 0; this.wet = 0; this.rise = 0; this.fell = 0; this.climbing = 0; this.pack = 0; this.talking = 0; this.listening = 0; this.hearing = 0; this.waving = 0; this.dancing = 0; this.raise = 0; this.charge = 0; this.climbed = 0; this.hauling = 0; this.pull = 0; this.tug = 0; this.stoop = 0; this.down = 0; this.aside = 0; this.coil = 0; this.puff = 0; this.glad = 0.5; this.lively = 1
    this.yaw = null; this.twist = 0; this.turning = false; this.lag = 0; this.hipTurn = 0; this.back = false; this.onward = 1; this.spun = 0; this.idling = 0
    this.face = [0, 0]; this.gaze = [0, 0]; this.blink = 0; this.open = 0; this.wide = 0; this.chew = 0
    // Springs: [place, speed].
    this.squash = [1, 0]; this.dip = [0, 0]; this.heavy = [0, 0]; this.whip = [0, 0]; this.lean = [[0, 0], [0, 0]]; this.trail = [[0, 0], [0, 0]]; this.tail = [0, 1, 2].map(() => [[0, 0], [0, 0]]); this.sway = [[0, 0], [0, 0]]
    this.flaps = SIDES.map(() => [[0, 0], [0, 0], [0, 0], [0, 0]])
    this.headAt = new Vector3(0, 0.62, 0.01); this.handAt = new Vector3(-0.2, 0.3, 0); this.headYaw = this.spunHead = 0; this.drift = [0, 0, 0]
    this.hipsAt = new Vector3(0, 0.3, 0); this.drag = [0, 0]; this.hipYaw = this.hipNod = this.wasYaw = this.wasNod = 0
    this.hems = [0, 1, 2, 3, 4].map(() => [0, 0])
    this.bag = [[0, 0], [0, 0], [0, 0]]; this.tilt = this.wasTilt = this.chestYaw = this.wasChest = 0
    this.phase = 0; this.pacing = false; this.steps = 0; this.duty = 0.5; this.cadence = 1; this.hang = [0, 0]
    // Standing about: which leg bears the weight, for how long, and what it does meanwhile.
    this.still = 0; this.side = 0; this.shift = 0; this.settled = 0; this.turns = 0; this.fidget = { name: '', t: 0, on: 0 }
    this.breathing = 0; this.breath = 0; this.wagged = 0; this.voice = 0; this.beat = 0
    this.load = 0; this.gap = 0; this.bob = 0; this.rose = false
    this.feet = [1, -1].map(s => ({ s, x: s * 0.089, y: 0, z: 0, yaw: 0, tilt: 0, roll: 0, swing: false, ready: true, u: 0, u0: 0, time: 0, from: [0, 0, 0, 0], lift: 0, out: 0, on: 0, turn: 0 }))
    this.arms = SIDES.map(() => ({ key: 'free', t: 9, time: 0.2, want: new Pose(), last: new Pose(), off: new Pose(), use: new Pose(), set: false, swing: [0, 0], bend: [0.3, 0], flop: 0 }))
    this.oar = new Pose(); this.crawl = new Pose()
    this.slack = new Pose()
    this.act = { name: '', t: 9, goal: new Vector3() }; this.acts = null; this.held = this.kept = -1; this.bites = 0; this.wasUp = null; this.wasHauled = null
    this.soar = this.dangle = this.swim = this.paddle = this.under = this.slide = this.sit = this.astride = this.cab = this.flat = this.stroke = this.wheel = 0
    this.heave = 0; this.heaving = 0; this.higher = 0; this.onUp = 0
    this.hue = 0xffffff
    this.bears = ''; this.flap = 0    // what its look has on its back: 'cape', 'satchel', 'wings'
    this.item = { kind: -1, hue: 0xffffff, on: false, bites: 0, frame: new Matrix4() }
    this.hop = 0
  }
  // Fatter dogs have their joints further out.
  fit(weight, ears) { this.weight = weight; this.ears = ears; this.skeleton.fit(weight) }

  // `moved` is how far the dog has really gone since last time [left, ahead]; without it
  // the pace says so.
  update(dt, doing = {}, moved = null) {
    const h = clamp(dt, 0, 0.1), d = Object.assign(this.doing, STILL, doing), soft = rate => 1 - exp(-h * rate)
    this.clock += h; this.since = d.loop === this.loop ? this.since + h : 0; this.loop = d.loop
    LOOPS[d.loop]?.(this.since, d)
    const toward = (name, goal, rate) => { this[name] += (goal - this[name]) * soft(rate) }
    toward('lively', d.calm ? 0.25 : 1, 6)

    // A jump begins on the ground: it coils up for a moment, then catches up with the walker.
    if (d.aloft && !this.rose && d.rise > 2) { this.load = 0.075; this.dip[1] += 0.9 }
    this.rose = d.aloft
    this.load = d.aloft ? max(0, this.load - h) : 0
    if (this.load) { this.gap = d.high; d.aloft = false; d.low = 1 }
    else if (this.gap) { if (this.coil > 0.5) this.squash[1] += 1.9 * this.lively; this.gap = min(this.gap * (1 - soft(24)), d.high) }
    this.hop = d.hop - this.gap
    toward('coil', this.load ? 1 : 0, 45)

    // ---- Where it goes
    const go = [d.pace * sin(d.way), d.pace * cos(d.way)]
    for (let i = 0; i < 2; i++) {
      const was = this.go[i]
      this.go[i] += (go[i] - was) * soft(18)
      const gain = this.go[i] - was
      this.push[i] += ((h ? clamp(gain / h, -14, 14) : this.push[i]) - this.push[i]) * soft(9)
      // The body stays behind at a start and runs on a little at a stop. Muscles catch it:
      // it comes back once and stands, it does not swing.
      this.trail[i][1] -= 0.17 * gain * this.lively
      chase(this.trail[i], 0, 170, 25, h)
      chase(this.lean[i], clamp(this.push[i] * 0.015, -0.15, 0.15), 210, 26, h)
    }
    const speed = this.speed = hypot(...this.go), grounded = !d.aloft && !d.climb && !d.swim && !d.slide && !d.sit
    toward('swim', d.swim, 5); toward('paddle', d.swim * ease(speed / 1.2), 5); toward('under', d.under, 6); toward('slide', d.slide, 8); toward('sit', d.sit, 9); toward('astride', d.astride ?? 0, 9); toward('cab', d.cab ?? 0, d.cab ? 14 : 5)
    toward('soar', d.sky === 1 ? 1 : 0, d.down ? 30 : 7); toward('dangle', d.sky === 2 ? 1 : 0, d.down ? 30 : 6)
    toward('wheel', d.wheel ?? 0, 14)
    this.flat = max(this.swim, this.slide, this.sit)
    this.stroke += h * (2.6 + 3.6 * min(speed, 2.2))
    toward('low', d.low, 12); toward('wet', d.wet, 6)
    toward('air', d.aloft || d.climb > 1 ? 1 : 0, 16); toward('climbing', d.climb === 1 ? 1 : 0, 9)
    toward('pack', d.pack || this.bears ? 1 : 0, 9); toward('onward', this.back ? -0.6 : 1, 8)
    toward('talking', d.talk > 0.04 ? 1 : 0, 7); toward('listening', d.listen, 6); toward('hearing', clamp(d.hear[0] * 3, -1, 1), 7)
    toward('waving', d.wave, 9); toward('dancing', d.dance, 7)
    toward('charge', d.charge, 14)
    // Climbing, the shoulder of the higher paw goes up: 1 is the left one. Pulling a rope in, it leans back.
    toward('higher', d.climb === 1 ? cos(d.up / STROKE * PI) : 0, 18)
    // How far it is with pulling itself up on an edge, 0..1.
    this.heave = d.climb !== 3 ? this.heave : this.heaving < 0.02 ? 0.01 : min(1, this.heave + h / HEAVE); toward('heaving', d.climb === 3 ? 1 : 0, d.climb === 3 ? 26 : 13)
    toward('pull', d.out ? sin(d.hauled / STROKE * PI) * this.hauling : 0, 18); toward('tug', d.out ? 0.3 + 0.7 * this.hauling : 0, 7)
    toward('walk', ease(speed / 1.1), 20); toward('run', ease((speed - 1.2) / 3) * (1 - this.low), 14)
    if (d.aloft) { this.rise = d.rise; this.fell = min(this.fell, d.rise) } else {
      if (this.fell < -0.8) {
        // The harder it lands, the deeper its knees give way; a small hop is taken lightly.
        const hard = clamp(-this.fell, 0, 6.5), deep = hard * hard * (1 - 0.35 * this.run) * mix(0.5, 1, this.lively)
        this.squash[1] -= 0.4 * hard * this.lively; this.dip[1] += 0.225 * deep
        // The tail whips down and the ears slap after it.
        for (const [i, [, lift]] of this.tail.entries()) lift[1] -= (1.15 - 0.2 * i) * min(deep, 24) * this.lively
      }
      this.fell = 0; this.rise *= 1 - soft(14)
    }
    chase(this.squash, 1 + (clamp(this.rise * 0.018, -0.05, 0.09) * this.air + 0.035 * this.bob * this.run - 0.07 * this.coil) * this.lively, 330, 29, h)
    this.squash[0] = mix(clamp(this.squash[0], 0.74, 1.24), 1, this.climbing)
    chase(this.dip, 0, 200, 22, h); this.dip[0] = clamp(this.dip[0], -0.03, 0.17)
    // The head goes on down when the hips are already coming up.
    chase(this.heavy, this.dip[0], 170, 21, h)

    this.deed(h, d)
    this.rest(h, d, soft)
    this.head(h, d, soft)
    this.feetUnder(h, d, moved, grounded, soft)
    this.torso(d)
    this.legs(h)
    this.reach(h, d, soft)
    this.follow(h, d)
    this.speak(h, d, soft)
    this.skeleton.settle(this.squash[0])
    this.show(d)
  }

  // Short deeds have a clock of their own.
  deed(h, d) {
    const { act } = this
    act.t += h
    if (this.acts !== null && d.acts !== this.acts && d.act) {
      act.name = d.act; act.t = 0; act.goal.fromArray(d.goal)
      if (act.name === 'throw') this.whip[1] += 9
      if (act.name === 'strap') this.dip[1] += 0.9
    }
    this.acts = d.acts
    // Changing slots, the old thing goes over the shoulder before the new one comes.
    if (!(act.name === 'swap' && act.t < 0.16)) { this.held = d.held; this.hue = d.hue ?? 0xffffff; this.bites = d.bites }
    const use = this.held >= 0 && this.held === d.held && d.on && CARRY[this.held].use ? 1 : 0
    this.raise = clamp(this.raise + (use ? 1 : -1) * h / 0.24, 0, 1)
    if (this.held !== this.kept) { this.raise = 0; this.kept = this.held }
    const reaching = ['take', 'store', 'drop', 'stow'].includes(act.name)
    this.stoop = reaching ? swell(act.t, 0.13, 0.17, 0.27) : 0
    // The body bends down and turns to what the paw reaches for.
    const soon = 1 - exp(-h * 32)
    this.down += (this.stoop * clamp((0.66 - act.goal.y) / 0.5, 0, 1) - this.down) * soon
    this.aside += (this.stoop * clamp(atan2(act.goal.x, max(0.05, act.goal.z)), -0.9, 0.9) - this.aside) * soon
    chase(this.whip, -0.55 * this.charge, 210, 17, h)
  }

  // ---- Standing about is never quite still.
  rest(h, d, soft) {
    const quiet = this.speed < 0.15 && !d.aloft && !d.climb && !d.swim && !d.slide && !d.sit && !this.load, { fidget } = this
    this.still = quiet ? this.still + h : 0
    // The weight goes from leg to leg, now sooner, now later, and a foot finds a new place.
    this.settled -= h
    if (!quiet) { this.side = 0; this.settled = 0.7; for (const f of this.feet) f.out = f.on = f.turn = 0 }
    else if (this.settled < 0) {
      const n = ++this.turns, side = hash(n + 0.3)
      this.side = side < 0.4 ? 1 : side < 0.8 ? -1 : 0
      this.settled = 2.2 + 4.5 * hash(n + 0.6)
      const f = this.feet[this.side > 0 ? 1 : 0]
      if (!d.calm) { f.out = 0.028 * hash(n + 1.1); f.on = 0.07 * hash(n + 1.7) - 0.035; f.turn = 0.42 * hash(n + 2.2) - 0.06 }
    }
    this.shift += (this.side - this.shift) * soft(3.2)
    // Breath comes fast after a run.
    this.puff += ((this.run > 0.5 ? 1 : 0) - this.puff) * soft(this.run > 0.5 ? 0.35 : 0.22)
    this.breathing += h * (1.9 + 7 * this.puff)
    this.breath = (sin(this.breathing) + 0.25 * sin(this.breathing * 2 + 0.8)) * (1 + 1.6 * this.puff) * this.lively
    // Left alone for a while it finds something to do.
    fidget.t += h
    const free = quiet && this.still > 3 && !d.calm && !d.low && !d.loop && !d.dance && !d.wave && !d.on && !d.out && !d.charge && this.talking + this.listening < 0.1 && this.act.t > 1.5
    const busy = free && fidget.t < FIDGETS[fidget.name]
    fidget.on += ((busy ? 1 : 0) - fidget.on) * soft(9)
    if (free && !busy && fidget.t > 5 + 6 * hash(this.turns + 5)) {
      const names = Object.keys(FIDGETS), name = names[floor(hash(floor(this.clock) + 0.5) * names.length)]
      fidget.name = name === fidget.name || (name === 'scratch' && CARRY[this.held]?.pair) ? 'sniff' : name
      fidget.t = 0
    }
  }
  fidgeting(name) { return this.fidget.name === name ? this.fidget.on : 0 }

  // ---- Eyes first, then the head, then the body.
  head(h, d, soft) {
    if (d.down) { this.yaw = null; this.twist *= 1 - soft(14) }
    const yaw = d.yaw ?? this.yaw ?? 0, dyaw = this.yaw === null || abs(near(yaw - this.yaw)) > 1.5 ? 0 : near(yaw - this.yaw)
    this.yaw = yaw; this.dyaw = dyaw
    this.spun = mix(this.spun, h ? dyaw / h : 0, soft(12))
    const moving = this.speed > 0.25 || !!d.climb || d.aloft
    // The frame turns with the walker, so what stays behind turns the other way in it.
    this.twist = clamp(near(this.twist + dyaw), -1.35, 1.35)
    const goal = d.climb === 1 ? atan2(...d.rope) : 0, left = near(this.twist - goal)
    // Standing, only the head follows the view, until the neck has had enough; then the feet step round.
    if (abs(left) > 1.15) this.turning = true
    else if (abs(left) < 0.03) this.turning = false
    if (d.sit) this.twist *= 1 - soft(6)
    else if (moving || this.turning || this.idling > 4) this.twist -= left * soft(moving ? 6.5 : 6)
    this.idling = abs(left) > 0.7 && !moving ? this.idling + h : 0
    this.lag = clamp(this.lag + dyaw * 0.55, -0.5, 0.5) * (1 - soft(13))
    // Legs turn towards where they go; going back they walk backwards.
    const way = abs(d.way)
    if (way > 1.85) this.back = true; else if (way < 1.3) this.back = false
    const side = this.speed > 0.25 ? clamp(near(d.way - (this.back ? PI : 0)), -1.05, 1.05) * this.walk : 0
    this.hipTurn += (side - this.hipTurn) * soft(10)

    // Now and then it glances at something.
    const slot = floor(this.clock / 2.3), at = this.clock / 2.3 - slot, quiet = (1 - this.walk) * (1 - this.climbing) * (1 - this.listening) * (d.calm || d.loop === 'look' ? 0 : 1) * (d.gaze[0] || d.gaze[1] ? 0 : 1)
    const peek = hash(slot) < 0.4 ? quiet * ease(at * 9) * (1 - ease((at - 0.4 - 0.35 * hash(slot + 3)) * 5)) * (hash(slot + 9) < 0.5 ? -1 : 1) * (0.5 + 0.5 * hash(slot + 5)) : 0
    const { listening: ear } = this, look = d.look + ear * d.hear[0] + 0.24 * d.gaze[0], nod = d.nod + ear * d.hear[1] - 0.16 * d.gaze[1]
    const wantYaw = look + peek * 0.5, wantNod = nod + peek * (hash(slot + 7) - 0.4) * 0.3
    // A head has its weight: it never turns faster than so.
    const fast = 9 * h
    this.face[0] += clamp((wantYaw - this.face[0]) * soft(11), -fast, fast); this.face[1] += clamp((wantNod - this.face[1]) * soft(18), -fast, fast)
    const ex = clamp(d.gaze[0] + peek * 0.9 + (wantYaw - this.face[0]) * 1.8 - this.lag * 2.2 + look * 0.35, -1, 1), ey = clamp(d.gaze[1] - (wantNod - this.face[1]) * 1.6 - nod * 0.5, -1, 1)
    this.gaze[0] += (ex - this.gaze[0]) * soft(20); this.gaze[1] += (ey - this.gaze[1]) * soft(20)
  }

  // ---- Feet stay where they are put until they are lifted.
  feetUnder(h, d, moved, grounded, soft) {
    const { feet, speed, low, run, walk } = this, fat = this.weight, [vx, vz] = this.go, ux = vx / max(speed, 0.01), uz = vz / max(speed, 0.01)
    const yaw = this.facing = this.twist + this.hipTurn, wade = 1 - 0.35 * this.wet
    const cadence = this.cadence = strides(max(speed, 0.2)) * wade
    // A sole stays down as long as its short leg can reach; the rest of the way the dog flies.
    const whole = speed / cadence, duty = this.duty = min(mix(0.52, 0.55, low), mix(0.5, 0.4, ease((speed - 1) / 1.5)) / max(whole, 0.01)), step = whole * duty
    const front = this.back ? BACKING : AHEAD, width = 0.089 + 0.026 * fat + 0.018 * low - 0.028 * run
    const gx = moved ? moved[0] : vx * h, gz = moved ? moved[1] : vz * h, c = cos(this.dyaw), s = sin(this.dyaw)
    const pacing = grounded && speed > 0.25
    if (pacing && !this.pacing) {
      // Start with the foot that is further behind.
      const lead = feet[0].x * ux + feet[0].z * uz < feet[1].x * ux + feet[1].z * uz ? 0 : 1
      this.phase = duty - lead * 0.5
      for (const f of feet) f.ready = true
    }
    this.pacing = pacing
    if (pacing) { this.phase += h * cadence; if (this.phase >= 1) { this.phase -= 1; this.steps++ } }
    // On the rope the dog hangs close to it.
    const [rx, rz] = d.climb === 1 ? this.rope(d, 0.3) : [0, 0], far = hypot(rx, rz) || 1, close = max(0, far - 0.205) / far
    this.hang[0] += (rx * close - this.hang[0]) * soft(9); this.hang[1] += (rz * close - this.hang[1]) * soft(9)

    for (const [k, f] of feet.entries()) {
      const wide = f.s * (width + f.out), nx = cos(yaw) * wide + sin(yaw) * f.on, nz = -sin(yaw) * wide + cos(yaw) * f.on - 0.012, u = part(this.phase + k * 0.5), toe = yaw + f.s * (0.07 + f.turn)
      if (!grounded) {
        f.swing = false; f.ready = true
        let x, y, z, turn = toe, tilt, roll = 0, rate = 20
        if (d.climb === 1) {
          // The rope between both soles: they stay on it while the legs push, then the knees come up.
          const tuck = this.tuck(d), loose = sin(PI * min(1, part(d.up / STROKE) / 0.45)) * this.climbed, up = 0.05 + 0.16 * tuck + 0.012 * k, [ax, az] = this.rope(d, up), away = 0.05 + 0.03 * loose
          x = ax + cos(yaw) * f.s * away - sin(yaw) * 0.05; z = az - sin(yaw) * f.s * away - cos(yaw) * 0.05; y = up; tilt = 0.35 - 0.5 * tuck; roll = -0.8 * f.s; turn = yaw + f.s * 0.12; rate = mix(9, 45, this.climbing)
        } else if (d.climb === 3) {
          // Up on an edge: one foot on the wall, then its knee over the edge and it stands there; the other hangs, and follows.
          const t = this.heave, [edge, high] = this.brink(d), lead = !k, over = ease((t - (lead ? 0.42 : 0.6)) / 0.3), hop = sin(PI * over) * 0.07
          x = nx * 1.1 + f.s * 0.13 * sin(PI * over)
          y = mix(lead ? 0.10 : 0.01, lead ? high : 0, over) + hop; z = mix(lead ? min(0.15, edge - 0.08) : -0.02 - 0.07 * ease(t / 0.5), lead ? max(edge + 0.09, -0.1) : 0, over)
          tilt = mix(lead ? -0.6 : 0.6, 0, over) + 0.5 * sin(PI * over); rate = 30
        } else if (d.swim || d.slide || d.sit) {
          // Behind a body that lies flat, kicking; or ahead of one that sits.
          const flutter = sin(this.stroke * 2.1 + k * PI) * (0.03 + 0.055 * this.paddle), round = this.stroke * 0.9 + k * PI, [hip] = this.skeleton.at, bow = this.hipNod
          let ax = f.s * 0.085, ay, az
          if (d.sit) { ax = f.s * (0.10 + 0.03 * max(0, fat)); ay = hip.y - 0.015; az = hip.z + 0.225; tilt = -0.25 + 0.05 * sin(this.clock * 1.3 + k * 2)
            // Over a saddle the knees are out to the sides and the paws stand on the deck.
            const a = this.astride; ax = mix(ax, f.s * 0.175, a); ay = mix(ay, hip.y - 0.235, a); az = mix(az, hip.z + 0.08, a); tilt = mix(tilt, 0.05, a)
          }
          else if (d.slide) { const back = 0.225, lift = 0.05 + 0.03 * sin(this.clock * 9 + k * PI); ax *= 1.25; ay = hip.y - cos(bow) * back + sin(bow) * lift; az = hip.z - sin(bow) * back - cos(bow) * lift; tilt = bow + 0.85 }
          else {
            const p = this.paddle, long = mix(0.19 + 0.03 * cos(round), 0.235, p), off = mix(0.05 + 0.07 * sin(round), flutter, p)
            ax *= mix(1.5, 0.9, p); ay = hip.y - cos(bow) * long + sin(bow) * -off; az = hip.z - sin(bow) * long + cos(bow) * off; tilt = bow + mix(0.35, 0.95, p) + 3 * flutter * p
          }
          const up = SHIN - 0.034, toeAt = tilt > 0 ? 0.10 : -0.01, lx = ax, lz = az - toeAt - up * sin(tilt) + toeAt * cos(tilt)
          x = lx * cos(yaw) + lz * sin(yaw); z = lz * cos(yaw) - lx * sin(yaw); y = ay - 0.034 - up * cos(tilt) - toeAt * sin(tilt); turn = yaw + f.s * (d.sit ? 0.12 : 0.05); rate = 26
        } else if (this.wet > 0.25) {
          const t = this.clock * 5 + k * PI
          x = nx; y = 0.06 + 0.035 * cos(t); z = nz + 0.08 * sin(t); tilt = 0.5
        } else if (d.sky === 1) {
          // Out to the sides, and the wind shakes them.
          const u = this.clock * 13 + k * 2.2
          x = f.s * (0.165 + 0.012 * sin(u)); z = -0.07 + 0.02 * sin(u * 1.3 + 1); y = 0.125 + 0.012 * cos(u * 0.9); tilt = 0.95
        } else if (d.sky === 2) {
          const u = this.clock * 1.9 + k * 0.9
          x = nx * 1.05; z = 0.02 + 0.05 * sin(u); y = 0.012 + 0.01 * k; tilt = 0.5 + 0.15 * sin(u + 0.5)
        } else {
          // Legs trail on the way up and reach for the ground on the way down.
          const up = clamp(this.rise / 3, -1, 1), tuck = 1 - min(1, abs(this.rise + 0.4) / 4.4), split = (part(this.phase + 0.1) < 0.5 ? f.s : -f.s) * 0.12 * ease(speed / 3.4)
          const ahead = split - 0.05 * up
          x = nx * 1.05 + ux * ahead * (speed > 0.5 ? 1 : 0); z = nz + (speed > 0.5 ? uz : 1) * ahead; y = 0.015 + 0.12 * tuck + (split < 0 ? 0.04 * tuck : 0); tilt = 0.25 + 0.55 * up + (split < 0 ? 0.35 : 0)
        }
        f.x += (x - f.x) * soft(rate); f.y += (y - f.y) * soft(rate); f.z += (z - f.z) * soft(rate); f.yaw += near(turn - f.yaw) * soft(rate); f.tilt += (tilt - f.tilt) * soft(rate); f.roll += (roll - f.roll) * soft(rate)
        f.lift = 0
        continue
      }
      f.roll *= 1 - soft(30)
      if (!f.swing) {
        // The ground goes by underneath.
        const { x, z } = f
        f.x = x * c + z * s - gx; f.z = z * c - x * s - gz; f.yaw += this.dyaw
        f.y *= 1 - soft(55)
      } else { const [x, z] = f.from; f.from[0] = x * c + z * s; f.from[1] = z * c - x * s; f.from[2] += this.dyaw }
      const off = hypot(f.x - nx, f.z - nz)
      const begin = (u0, time) => { f.swing = true; f.u = f.u0 = u0; f.time = time; f.from = [f.x, f.z, f.yaw, f.y]; f.ready = false }
      if (pacing) {
        if (u < duty) {
          f.ready = true
          // It lands where the ground is by now, so it does not slide.
          if (f.swing) {
            const x = nx + ux * step * front - vx * u / cadence, z = nz + uz * step * front - vz * u / cadence
            f.swing = false; f.y *= 0.3
            if (!f.time && f.u0 < 0.6 && hypot(x - f.x, z - f.z) < 0.14) { f.x = x; f.z = z }
          }
        }
        else if (!f.swing && f.ready && (u - duty) / (1 - duty) < 0.6) begin((u - duty) / (1 - duty), 0)
        else if (f.swing && f.time) { f.time = 0; f.u0 = min(f.u0, (u - duty) / (1 - duty)) }
      } else if (f.swing && !f.time) { f.time = 0.16; f.from = [f.x, f.z, f.yaw, f.y]; f.u = f.u0 = 0 }
      else if (!f.swing && !feet[1 - k].swing && (off > 0.036 || abs(near(toe - f.yaw)) > 0.32) && off >= hypot(feet[1 - k].x + nx, feet[1 - k].z + nz + 0.024) - 0.02) begin(0, 0.17)
      if (f.swing) {
        if (f.time) f.u += h / f.time
        else f.u = (u - duty) / (1 - duty)
        const t = clamp((f.u - f.u0) / max(0.05, 1 - f.u0), 0, 1), e = f.time ? ease(t) : t, long = f.time ? 0 : (1 - f.u0) * (1 - duty) / cadence, o = f.from
        // It leaves and meets the ground at the ground's own speed.
        const a = 2 * e * e * e - 3 * e * e + 1, b = e * e * e - 2 * e * e + e, g = e * e * e - e * e, m = -min(long, 0.4 / max(speed, 0.1)), n = e < 0.2 ? -(long + m) * e * (1 - e / 0.2) ** 2 : 0, tx = nx + ux * step * front, tz = nz + uz * step * front
        const lift = f.time ? 0.035 : mix(mix(0.05, 0.21, run), 0.05, low) * (0.55 + 0.45 * walk) * (1 + this.wet) * (0.9 + 0.2 * hash(this.count(k)))
        const x = f.time ? mix(o[0], tx, e) : a * o[0] + (b * m + n) * vx + (1 - a) * tx + g * m * vx * 0.5, z = f.time ? mix(o[1], tz, e) : a * o[1] + (b * m + n) * vz + (1 - a) * tz + g * m * vz * 0.5
        // Turning round in mid-step it needs a moment to get to the other side.
        const quick = min(1, 7 * h / max(1e-6, hypot(x - f.x, z - f.z)))
        f.x += (x - f.x) * quick; f.z += (z - f.z) * quick
        // In a run the knee is still high when the leg reaches out in front.
        f.y = o[3] * (1 - e) + lift * sin(PI * t ** mix(0.8, 1.15, run))
        f.yaw = o[2] + near(toe - o[2]) * ease(t); f.lift = sin(PI * t)
        if (f.time && f.u >= 1) f.swing = false
      } else f.lift = 0
      // Nothing lets a leg get longer than it can be.
      if (!f.swing && off > 0.3) { const pull = 0.3 / off; f.x = nx + (f.x - nx) * pull; f.z = nz + (f.z - nz) * pull }
      // Heel up behind the body, toes up in front of it.
      const ahead = (f.x - this.hang[0]) * sin(f.yaw) + (f.z - this.hang[1]) * cos(f.yaw), flat = 1 - 0.5 * low
      const roll = flat * (clamp((-ahead - 0.045) / 0.12, 0, 1) * 0.85 - clamp((ahead - 0.06) / 0.09, 0, 1) * 0.32), kick = f.swing && !f.time ? f.lift * (1 - f.u) * mix(0.7, 1.5, run) * flat * (this.back ? 0.2 : 1) : 0
      f.tilt += (roll + kick - f.tilt) * soft(45)
    }
  }
  // Which step of its own a leg is taking.
  count(k) { return this.steps + floor(this.phase + k * 0.5) + k * 0.5 }
  // Where a leg is in its swing, however short its time on the ground: 0 is furthest ahead.
  stride(k = 0) { return TAU * (this.phase + k * 0.5 - this.duty / 2 + 0.25) }
  // Where the rope is at a height above the feet: [left, ahead].
  rope(d, y) { const down = (d.top - y) / d.span; return [d.rope[0] + d.lean[0] * down, d.rope[1] + d.lean[1] * down] }

  // How far the knees are drawn up on a rope: once for every pull of a paw, 0 is stretched.
  tuck(d) { const u = part(d.up / STROKE); return mix(0.55, u < 0.45 ? ease(u / 0.45) : (1 - u) / 0.55, this.climbed) }
  // The edge it pulls itself up on: how far ahead, and how high above the feet. The walker goes
  // up first and over it later, see `heave` there.
  brink(d) { return [0.27 - 0.49 * ease((this.heave - 0.4) / 0.6), max(0, d.top)] }

  // ---- Hips, chest and head, from the bottom up.
  torso(d) {
    const { skeleton: b, clock: t, air, lively, phase, duty, act, face, flat } = this, up = 1 - flat, walk = this.walk * up, run = this.run * up, low = this.low * up, still = (1 - walk) * (1 - air) * (1 - this.climbing), step = walk * (1 - air) * (1 - this.climbing)
    // A walk is lowest just after a foot comes down and highest as the other one passes; a run
    // gives way on the standing leg and is highest in the air.
    const turn = this.stride(), beat = TAU * 2 * (phase - mix(0.055, duty / 2 + 0.01, ease((0.5 - duty) / 0.2))), wave = this.bob = -cos(beat) * step, bob = wave * mix(mix(0.014, 0.056, run), 0.007, low) * (0.6 + 0.4 * lively)
    const breath = this.breath * still, shift = this.shift * still, groove = this.dancing, beatD = t * TAU * 1.05
    const over = step * sin(turn), trails = step * sin(turn - 0.25), { fidget } = this, shudder = this.fidgeting('shake') * sin(fidget.t * 27), sniff = this.fidgeting('sniff'), yawn = this.fidgeting('stretch'), itch = this.fidgeting('scratch')
    const back = this.onward, { down, aside } = this, sunk = this.sunk = max(-0.02, this.dip[0]) * (1 - 0.6 * low)
    const c = cos(this.facing), s = sin(this.facing), lean = this.lean[1][0] * c + this.lean[0][0] * s, aslant = this.lean[1][0] * s - this.lean[0][0] * c, bank = clamp(-this.spun * this.speed * 0.016, -0.22, 0.22), climb = this.climbing
    // Look far down and the back bends too; far up and it arches.
    const nod = clamp(face[1], -1.45, 1.45), help = sign(nod) * max(0, abs(nod) - 0.25)
    // On a rope the body rises when the legs push, hips to the rope, and folds when the knees come up.
    const rise = climb * cos(TAU * (part(d.up / STROKE) + 0.05)) * this.climbed, { higher, heave } = this
    // On an edge it hangs, bows over it as that comes down to its chest, and stands up.
    const above = ease((0.8 - this.brink(d)[1]) / 0.7), heap = above * (1 - ease((heave - 0.55) / 0.4)), hung = 1 - above
    const y = 0.30 - 0.088 * low - 0.014 * walk * (1 - low) - sunk - 0.085 * down + bob + 0.003 * breath - 0.006 * abs(shift) + 0.022 * yawn - 0.012 * groove * (1 - cos(beatD * 2)) - 0.012 * this.waving * still + climb * 0.03 * rise - this.heaving * 0.05 * heap
    b.at[0].copy(b.joints[0]); b.at[0].y += y - 0.30
    const sway = 0.024 * shift + groove * 0.03 * sin(beatD) + mix(0.022, 0.010, run) * over + 0.03 * itch + 0.014 * this.pull - 0.012 * higher, ahead = 0.018 * run - 0.02 * low - 0.05 * down - 0.02 * this.tug - 0.28 * sunk + 0.018 * rise + (0.03 * heap - 0.03 * hung) * this.heaving
    b.at[0].x += this.hang[0] + c * sway + s * ahead + this.trail[0][0]; b.at[0].z += this.hang[1] - s * sway + c * ahead + this.trail[1][0]
    const hipYaw = this.facing - mix(0.19, 0.24, run) * cos(turn) * step * lively + 0.10 * shift + groove * 0.22 * sin(beatD)
    const hipNod = (0.03 * walk + 0.17 * run + lean) * back + 0.30 * low + 0.42 * down + 0.10 * help - 0.22 * climb - 0.05 * rise + (1.0 * heap - 0.12 * hung) * this.heaving - 0.13 * this.tug - 0.10 * air * clamp(this.rise / 3, -1, 1) + 1.9 * sunk
    // The hip of the lifted leg drops; the shoulders tip the other way.
    const hipTilt = 0.075 * shift + bank * 0.6 + aslant * 0.7 + mix(0.19, 0.11, run) * (1 - 0.4 * low) * over + groove * 0.10 * sin(beatD)
    const chestTilt = -0.11 * shift - 0.05 * this.waving - bank * 0.25 - mix(0.30, 0.17, run) * (1 - 0.4 * low) * trails + 0.07 * this.pull + 0.15 * higher - groove * 0.12 * sin(beatD)
    const lying = this.lying(d), bow = mix(hipNod, lying.nod, flat), roll = lying.roll * flat
    if (flat > 0.001) { b.at[0].y += (lying.y - b.at[0].y) * flat; b.at[0].z += (lying.z * c - b.at[0].z) * flat; b.at[0].x += (lying.z * s - b.at[0].x) * flat }
    this.hipYaw = hipYaw; this.hipNod = bow; this.tilt = hipTilt + chestTilt + roll
    turned(b.turn[0], bow, hipYaw, hipTilt * up + roll)
    // Afloat it rolls about its own length as well.
    if (this.swim > 0.001) b.turn[0].multiply(turned(q, 0, lying.long))
    // The shoulders counter the hips and look where the head looks.
    const chestYaw = this.chestYaw = mix(this.facing, 0, mix(0.3, 0.6, max(climb, walk))) + 0.22 * clamp(face[0], -1, 1) + mix(0.13, 0.22, run) * cos(turn - 0.25) * step * lively + this.whip[0] - 0.06 * shift - 0.12 * shudder + 0.45 * aside - groove * 0.12 * sin(beatD) + 0.13 * this.pull - 0.2 * higher
    b.own('chest', (0.05 * walk + 0.16 * run + lean) * back + 0.24 * low + 0.012 * breath + 0.03 * wave * run - 0.15 * yawn + 0.24 * down + 0.24 * help - 0.06 * climb - 0.07 * rise + 0.2 * heap * this.heaving - 0.08 * this.tug + 0.03 * this.listening - 0.10 * this.charge + clamp(this.whip[0], 0, 0.6) * 0.45 - 0.05 * this.raise + 1.6 * sunk - 0.22 * this.soar + lying.arch * flat,
      (chestYaw - hipYaw) * (1 - 0.6 * max(this.paddle, this.slide)), chestTilt * up + 0.6 * roll)
    // The head holds itself still against the world, more or less.
    const talk = this.talking * lively, { eyes = 0, bite = 0 } = this.close(d), shake = act.name === 'refuse' ? sin(act.t * 19) * 0.32 * (1 - ease(act.t / 0.6)) : 0
    // It comes behind a little, up and down as well as sideways.
    const headYaw = clamp(face[0] + this.lag + 0.45 * aside + 0.10 * talk * sin(t * 1.9) * (0.5 + 0.5 * sin(t * 0.83)) + groove * 0.12 * sin(beatD) + shake + this.whip[0] * 0.25 + 0.34 * shudder + 0.16 * sniff * sin(fidget.t * 2.6), chestYaw - 1.1, chestYaw + 1.1) - 0.3 * climb * max(0, -this.onUp)
    const headNod = clamp(nod, -1.05, 1.0) * 0.72 + 0.035 * sin(beat - 0.5) * step * lively - 0.5 * lean + 0.05 * run + 0.10 * talk * this.beat - sniff * (0.17 - 0.05 * sin(fidget.t * 23)) - 0.30 * yawn + 0.35 * down + 0.06 * eyes + 0.05 * bite + 0.10 * groove * cos(beatD * 2) + 0.05 * this.listening * max(0, sin(t * 2.3)) * lively + 3.2 * (this.heavy[0] - 0.55 * sunk)
      + climb * (-0.2 - 0.18 * max(0, this.onUp) - 0.05 * rise) + this.heaving * (0.2 * heap - 0.35 * hung)
    const tilt = (0.03 * sin(t * 0.9) + 0.02 * sin(t * 0.37)) * still * lively + 0.035 * shift - 0.03 * over - 0.3 * aslant - 0.14 * shudder + 0.22 * itch - 0.09 * this.waving - bank * 0.4 + 0.16 * this.listening * this.hearing + 0.06 * talk * sin(t * 2.7) - groove * 0.10 * sin(beatD) - 0.04 * this.lag
    const head = b.set('head', turned(q, headNod, headYaw, tilt)), at = b.at[head]
    // The neck brings the head forward to look down, so the chin clears the chest.
    v.set(0, 0.022 * max(0, nod), 0.050 * max(0, nod) + 0.014 * min(0, nod) - 0.012 * low + 0.02 * this.listening + 0.03 * eyes + 0.025 * sniff).applyQuaternion(b.turn[BONE.chest])
    // The neck takes up some of the bobbing.
    at.add(v); at.y -= mix(0.45, 0.2, run) * bob; at.x -= 0.5 * c * mix(0.022, 0.010, run) * over
    b.puff = 0.014 * breath
    this.headYaw = headYaw
  }
  // A body that floats, slides or sits: its hips' place and how far it leans over.
  lying(d) {
    const { swim, paddle, under, slide, sit, face, stroke, lively } = this, sum = max(0.001, swim + slide + sit), w = [swim / sum, slide / sum, sit / sum]
    const dive = under * clamp(face[1], -1.2, 1.2) * 0.9, bob = 0.012 * sin(stroke * 2) * paddle, reach = cos(stroke) * paddle * lively, bend = clamp(this.spun * 0.12, -0.4, 0.4)
    return {
      y: w[0] * (mix(0.285, 0.43, paddle) + bob) + w[1] * 0.17 + w[2] * 0.125,
      z: w[0] * mix(0, -0.17, paddle) + w[1] * -0.16 + w[2] * -0.02,
      nod: w[0] * (mix(0.16, 1.12, paddle) + dive * (0.4 + 0.6 * paddle)) + w[1] * (1.36 + d.tip) + w[2] * -0.10,
      arch: w[0] * -0.16 * paddle + w[1] * -0.34 + w[2] * 0.10, long: w[0] * (bend * paddle - reach * (0.07 + 0.2 * this.dash)), roll: w[0] * (0.4 * bend * paddle + reach * (0.08 + 0.10 * this.dash)) - w[1] * clamp(this.spun * 0.12 + d.way * 0.2 * (this.speed > 1 ? 1 : 0), -0.35, 0.35)
    }
  }
  get dash() { return ease((this.speed - 1.9) / 0.6) * this.swim }
  // How near the face things are: binoculars at the eyes, food at the mouth.
  close(d) {
    const grip = CARRY[this.held], up = ease(this.raise)
    return { eyes: grip?.use?.by === 'eyes' ? up : 0, bite: this.act.name === 'bite' ? swell(this.act.t, 0.15, 0.4, 0.25) : 0 }
  }

  // ---- Legs reach from the hips to the feet.
  legs(h) {
    const { skeleton: b, low } = this
    for (const [k, f] of this.feet.entries()) {
      const hop = this.dancing * max(0, sin(this.clock * TAU * 1.05 + (k ? PI : 0))) * 0.05
      turned(q, f.tilt, f.yaw, f.roll)
      // Up on the toes it turns about them, up on the heel about that.
      const py = 0.034, pz = f.tilt > 0 ? 0.10 : -0.01
      v.set(f.x + pz * sin(f.yaw), f.y + hop + py, f.z + pz * cos(f.yaw)).add(w.set(0, SHIN - py, -pz).applyQuaternion(q))
      const out = 0.16 + 0.3 * low + 1.1 * this.climbing, limp = this.doing.limp
      if (limp) {
        // Limp, the foot goes on where the leg points.
        w.fromArray(this.doing.limbs, 6 + 3 * k)
        v.lerp(w, limp); w.sub(b.at[BONE['thigh' + SIDES[k]]])
        q.slerp(dangle.setFromUnitVectors(SOLE, w.normalize()), limp)
      }
      knee.set(sin(f.yaw) + f.s * out * cos(f.yaw), 0.4, cos(f.yaw) - f.s * out * sin(f.yaw))
      const side = SIDES[k]
      b.reach('thigh' + side, v, knee, 1.32 + 0.08 * low, 24 * h)
      b.turn[BONE['foot' + side]].copy(q)
    }
  }

  // ---- Arms: hanging and swinging, holding, using, reaching, on a rope.
  reach(h, d, soft) {
    const { skeleton: b, act, arms, held } = this, grip = CARRY[held] ?? null, up = d.climb === 1
    const climbs = up && h ? (d.up - (this.wasUp ?? d.up)) / h : 0, speed = abs(climbs), pulled = h ? abs(d.hauled - (this.wasHauled ?? d.hauled)) / h : 0
    this.wasUp = d.up; this.wasHauled = d.hauled
    this.climbed += (min(1, speed / 0.5) - this.climbed) * soft(10); this.onUp += (clamp(climbs / 0.5, -1, 1) - this.onUp) * soft(8); this.hauling += (min(1, pulled / 0.3) - this.hauling) * soft(10)
    const bite = this.close(d).bite
    for (const [k, arm] of arms.entries()) {
      const p = arm.want, holds = grip && (k || grip.pair), on = up ? 'climb' : d.out ? 'line' : holds ? 'hold' + held : 'free'
      if (up) this.climb(p, k, d)
      else if (d.out) this.haul(p, k, d)
      else {
        this.swing(h, arm, p, k)
        this.float(p, k, d)
        if (holds) {
          this.pump(p.copy(grip.hold.pose[k]), k, grip.pair ? 0.5 : 1)
          const use = grip.use ? KINDS[held].use.does === 'eat' ? bite : ease(this.raise) : 0
          if (use > 0) p.mix(this.used(arm.use, grip.use, k), use)
          if (grip.hangs && d.pace > 3) p.at.y += 0.02 * this.run
        } else this.gesture(p, k, d)
        const c = ease(this.charge)
        if (c > 0) p.mix(holds ? WIND[k] : AIM[k], c * (holds ? 1 : 0.8))
        if (this.soar > 0.001) { const u = this.clock * 14 + k * 2.6, o = this.oar.copy(SOAR[k]); o.at.x += 0.012 * sin(u); o.at.y += 0.014 * cos(u * 0.8); o.at.z += 0.022 * sin(u * 1.2 + 1); o.toes.z += 0.25 * sin(u + 0.6); p.mix(o, this.soar) }
        if (this.dangle > 0.001) p.mix(STRAPS[k], this.dangle)
      }
      this.perform(p, k, act, holds, grip)
      if (on !== 'climb' && on !== 'line') this.clear(p, k)
      if (arm.key !== on || act.t === 0) {
        // From one job or deed to the next the paw keeps going from where it is.
        if (arm.set) { arm.off.minus(arm.last, p); arm.t = 0; arm.time = on === 'climb' || arm.key === 'climb' ? 0.26 : act.name === 'throw' && act.t < 0.1 ? 0.10 : 0.24 }
        arm.key = on
      }
      const going = arm.set
      arm.t += h; arm.set = true
      const rest = 1 - ease(arm.t / arm.time)
      if (rest > 0) p.add(arm.off, rest)
      // No paw is quicker than so.
      const way = p.at.distanceTo(arm.last.at), far = 6.5 * h
      if (going && way > far) p.at.lerpVectors(arm.last.at, p.at, far / way)
      arm.last.copy(p)
      if (d.limp) p.mix(this.loose(k, d.limbs), d.limp)
      b.arm(k, p, up || d.out ? 1.45 : 1.32, d.limp ? 9 : 18 * h)
    }
  }
  // A limp arm, seen from the chest.
  loose(k, limbs) {
    const p = this.slack, s = k ? -1 : 1
    this.skeleton.in(BONE.chest, p.at.fromArray(limbs, 3 * k))
    p.toes.copy(p.at).sub(w.set(0.1 * s, 0.53, 0)).normalize(); p.palm.set(-s * 0.7, -0.5, 0.4).normalize(); p.elbow.set(s * 0.7, -0.3, -0.7); p.curl = 0.25
    return p
  }
  // Free arms swing against the legs.
  swing(h, arm, p, k) {
    const { walk, run, low, air, lively, clock: t, coil } = this, pulse = TAU * this.cadence, late = atan2(33 * pulse, 750 - pulse * pulse), fat = max(0, this.weight), s = k ? -1 : 1, step = walk * (1 - air), falling = air * clamp(-this.rise / 3, 0, 1), rising = air * clamp(this.rise / 3, 0, 1)
    // Out of a run it leaps with one arm ahead, against the legs; a long fall makes both row.
    const leap = air * ease(this.speed / 3.4) * (part(this.phase + 0.1) < 0.5 ? -s : s), row = air * clamp((-this.rise - 5) / 3, 0, 1) * lively
    const some = 0.88 + 0.24 * hash(this.count(1 - k) + 0.37), runs = run * (1 - air), much = step * (0.75 + 0.25 * this.onward) * (1 - 0.45 * min(1, abs(this.hipTurn))) * some, beat = -cos(this.stride(k) + late - 0.2) * much, shudder = this.fidgeting('shake') * sin(this.fidget.t * 27 - 1)
    let swing = beat * mix(mix(0.55, 0.68, run), 0.25, low) * lively + 0.05 + 0.45 * low - 0.4 * this.stoop - 1.1 * coil - 7.5 * max(0, this.dip[0]) + 0.75 * rising + 0.5 * falling + 0.45 * leap + 0.35 * row * sin(t * 11 + k * PI) - 0.05 * s * this.shift
    if (this.pack) swing = mix(swing, max(swing, mix(-0.28, -0.75, runs)), this.pack)
    // The elbow follows the shoulder and the paw follows the elbow, each a little later.
    const was = arm.swing[0], bend = 0.26 + 0.24 * step + 0.95 * run * (1 - 0.5 * air) + 0.75 * low + (0.45 - 0.25 * run) * max(-0.3, beat) + 0.5 * this.wet + 0.9 * this.dancing + 0.35 * rising + 0.85 * falling - 0.02 * this.push[1]
    chase(arm.swing, swing, 750, 33, h); chase(arm.bend, bend, 330, 21, h)
    arm.flop += (clamp((arm.swing[0] - was) / max(h, 0.001) * 0.04 + arm.bend[1] * 0.025, -0.55, 0.55) * lively - arm.flop) * (1 - exp(-h * 22))
    const off = 0.40 + 0.2 * fat + 0.012 * this.breath * (1 - step) - 0.04 * walk + 0.09 * run + 0.08 * low + rising * 0.15 + falling * 0.3 + 0.1 * row * cos(t * 11 + k * PI) + 0.8 * this.wet + this.dancing * (0.8 + 0.5 * sin(t * TAU * 1.05 + k * PI)) + 0.05 * s * this.shift + 0.15 * abs(shudder)
    // A runner's arm: the elbow stays near a right angle and drives back, never as high as the
    // shoulder since the chest leans ahead as well; a loose fist goes from the hip up to the chest.
    p.hang(this.skeleton, k, arm.swing[0], off, max(0.05, mix(arm.bend[0], 1.5 + 0.45 * arm.swing[0], runs)), 0.25 + 0.10 * runs + 0.35 * low - 0.35 * this.dancing, 0.35 + 0.75 * runs - 0.25 * falling, arm.flop * (1 - 0.8 * runs))
  }
  // Toes go on where the forearm points, give or take `most` radians: a wrist bent further looks broken.
  wrist(p, k, most) {
    const { i, a, b } = this.skeleton.limbs['arm' + SIDES[k]], root = this.skeleton.joints[i], palm = 0.044
    for (const [long, off] of [[b + palm, 0], [b, palm]]) {
      // The elbow, as `Skeleton.reach` will find it.
      v.copy(p.at).addScaledVector(p.toes, -off / max(0.01, p.toes.length())).sub(root)
      const far = v.length(), d = clamp(far, abs(a - long) + 0.02, a + long), near = clamp((a * a + d * d - long * long) / (2 * a * d), -1, 1)
      v.divideScalar(far); w.copy(p.elbow).addScaledVector(v, -p.elbow.dot(v)).normalize()
      knee.copy(v).multiplyScalar(d - a * near).addScaledVector(w, -a * sqrt(1 - near * near)).normalize()
      const bent = knee.angleTo(p.toes.normalize())
      if (bent > most) p.toes.copy(v.copy(knee).applyAxisAngle(w.crossVectors(knee, p.toes).normalize(), most))
    }
  }
  // Paws go round the head, however it is held.
  dodge(p) {
    const { skeleton: b } = this
    b.in(BONE.head, b.out(BONE.chest, v.copy(p.at)))
    for (const [at, size] of FACE) {
      const [x, y, z] = [0, 1, 2].map(i => (v.getComponent(i) - at[i]) / (size[i] + 0.055)), far = hypot(x, y, z)
      if (far < 1) v.set(at[0], at[1], at[2]).add(w.set(x * (size[0] + 0.055), y * (size[1] + 0.055), z * (size[2] + 0.055)).divideScalar(max(far, 0.1)))
    }
    p.at.copy(b.in(BONE.chest, b.out(BONE.head, v)))
  }
  // Paws in the water, on the snow, in the lap or on a wheel.
  float(p, k, d) {
    const { swim, paddle, slide, sit, stroke, dash, wheel, lively } = this, s = k ? -1 : 1
    if (swim > 0.001) {
      const slow = stroke * 0.8 + k * 0.5, sweep = sin(slow), o = this.oar
      // Treading water: forearms out to the sides, to and fro like flat blades.
      o.copy(TREAD[k]); o.at.x += s * 0.04 * sweep; o.at.y += 0.015 * cos(slow * 2); o.at.z -= 0.05 * sweep; o.palm.x = s * 0.45 * cos(slow)
      if (paddle > 0) {
        // A dog's paddle: out ahead under the chin, down and back under the chest, and close to the
        // body ahead again. In a hurry it reaches further.
        const turn = stroke + k * PI, a = sin(turn), b = cos(turn), c = this.crawl
        c.at.set(s * (0.125 + 0.02 * b), mix(0.55 + 0.14 * b, 0.57 + 0.165 * b, dash), 0.195 + mix(0.07, 0.085, dash) * a)
        c.toes.set(0, b, a + 0.6); c.elbow.set(s * 0.8, -0.6, -0.15); c.curl = 0.15 - 0.15 * a
        this.wrist(c, k, 0.3)
        // The palm looks where the paw pushes: down when it is ahead, back when it is below.
        c.palm.set(-0.15 * s, -c.toes.z, c.toes.y)
        o.mix(c, paddle)
      }
      this.dodge(o); this.wrist(o, k, 0.4)
      p.mix(o, swim)
    }
    p.mix(GLIDE[k], slide)
    if (slide > 0.001) p.at.z += 0.02 * sin(this.clock * 8 + k * 2) * slide * lively
    if (sit > 0.001) {
      if (d.wheel === null) {
        p.mix(LAP[k], sit)
        // The second one on a saddle holds on to the first.
        if (this.astride > 0.001) { const o = this.oar.copy(GRIP[k]); this.skeleton.in(BONE.chest, o.at.set(s * 0.13, 0.27, 0.27)); p.mix(o, sit * this.astride) }
        return
      }
      const o = this.oar.copy(GRIP[k]), a = (k ? PI : 0) + wheel * 1.2 * 1
      if (d.bars) {
        // Handlebars: straight out to both sides, and they turn flat.
        const t = -wheel * d.bars.turns, r = d.bars.at[2]
        o.at.set(s * r * cos(t), 0.42, 0.265 + s * r * sin(t))
      } else { o.at.x = 0.125 * cos(a); o.at.y = 0.44 + 0.125 * sin(a) * 0.85; o.at.z = 0.275 - 0.05 * sin(a) }
      // The wheel stays where it is, whatever the chest does.
      this.skeleton.in(BONE.chest, o.at)
      p.mix(o, sit)
    }
  }
  // A held thing rides along, steadier than a free paw; one paw alone still swings half as far.
  pump(p, k, much) {
    const { run, walk, air, lively } = this, step = walk * (1 - air) * lively * much, beat = -cos(this.stride(k) - 0.35) * step, single = much === 1 ? run * step : 0
    p.at.z += beat * mix(0.012, 0.035, run) - 0.03 * single; p.at.y += beat * mix(0.008, 0.045, run) + 0.03 * air + 0.002 * this.breath + 0.03 * this.wet - 0.6 * this.dip[0]
  }
  // Near the eyes or the mouth, however the head is held.
  used(p, use, k) {
    p.copy(use.pose[k])
    if (use.by) {
      const { skeleton: b } = this, from = use.by === 'eyes' ? EYES : MOUTH
      b.out(BONE.head, p.at.add(v.fromArray(from)))
      b.in(BONE.chest, p.at)
      q.copy(b.turn[BONE.chest]).conjugate().multiply(b.turn[BONE.head])
      p.toes.applyQuaternion(q); p.palm.applyQuaternion(q)
    }
    return p
  }
  // Free paws help to talk, and wave.
  gesture(p, k, d) {
    const { clock: t, lively } = this, turn = floor(t / 1.9), u = part(t / 1.9), who = hash(turn + 2), mine = who < 0.38 ? !k : who < 0.62 ? k : who < 0.86 ? 1 : 0
    const say = this.talking * lively * mine * swell(u, 0.16, 0.72, 0.26) * (1 - 0.6 * this.run)
    if (say > 0) {
      p.mix(hash(turn + 7) < 0.55 ? OFFER[k] : POINT[k], say)
      p.at.y += say * 0.035 * this.beat; p.at.x += say * 0.012 * sin(t * 6.1) * (k ? -1 : 1)
    }
    if (!k) {
      const itch = this.fidgeting('scratch')
      p.mix(SCRATCH[0], itch); p.at.y += 0.022 * itch * sin(this.fidget.t * 34)
    }
    p.mix(YAWN[k], this.fidgeting('stretch'))
    if (!k && this.waving > 0.001) {
      p.mix(HAIL[0], this.waving)
      const rock = sin(t * 11) * this.waving
      p.toes.x += rock * 0.55; p.at.x += rock * 0.045; p.at.y -= abs(rock) * 0.008
    }
  }
  // Short deeds bend the paw off its way and let it come back.
  perform(p, k, act, holds, grip) {
    const { t, name, goal } = act, { skeleton: b } = this, both = grip?.pair, at = (x, y, z) => b.in(BONE.chest, v.set(x, y, z))
    const reach = (r, open) => { p.at.lerp(at(goal.x + (both ? (k ? -0.09 : 0.09) : 0), goal.y + 0.05, goal.z), r); p.palm.lerp(w.set(k ? 0.2 : -0.2, -0.9, 0.3), 0.8 * r); p.toes.lerp(w.set(0, -0.35, 1), 0.7 * r); p.curl = mix(p.curl, open, r) }
    if (name === 'take' && (k || both)) reach(this.stoop, 0.1 + 0.9 * ease((t - 0.1) / 0.08))
    if (name === 'stow' && (!k || both)) { reach(this.stoop, 0.9); p.mix(BEHIND[k], swell(t - 0.2, 0.2, 0.3, 0.24)) }
    if ((name === 'store' || name === 'drop') && k) reach(this.stoop, 0.9 - 1.1 * ease(t / 0.12))
    if (name === 'swap' && k) p.mix(BEHIND[1], swell(t, 0.13, 0.19, 0.26))
    if (name === 'strap') p.mix(STRAP[k], swell(t, 0.14, 0.38, 0.28))
    if (name === 'refuse' && holds) p.at.z += 0.05 * swell(t, 0.1, 0.25, 0.3)
    if (name === 'throw' && k && t < 0.6) { p.mix(SWEEP[1], 1 - ease((t - 0.07) / 0.13)); p.mix(FOLLOW[1], ease((t - 0.06) / 0.13) * (1 - ease((t - 0.24) / 0.32))) }
    if (this.air > 0.01 && this.doing.climb === 2) p.mix(EDGE[k], this.air)
    // Paws on the edge, wherever that is by now: it hangs from them, then pushes itself up on them.
    if (this.heaving > 0.01) {
      const [edge, high] = this.brink(this.doing), s = k ? -1 : 1, o = this.oar.copy(EDGE[k]), much = this.heaving * (1 - ease((this.heave - 0.72) / 0.28))
      b.in(BONE.chest, o.at.set(s * (0.15 + 0.03 * ease(this.heave / 0.5)), min(high + 0.045, 0.80), max(edge, -0.05) + 0.05))
      q.copy(b.turn[BONE.chest]).conjugate(); o.toes.set(-0.25 * s, 0.1, 1).applyQuaternion(q); o.palm.set(0, -1, 0.1).applyQuaternion(q); o.elbow.set(0.8 * s, -0.1, -0.6).applyQuaternion(q)
      this.dodge(o); this.wrist(o, k, 1); p.mix(o, much)
    }
  }
  // Paws stay outside a round belly.
  clear(p, k) {
    const fat = this.weight, r = girth(p.at.y, fat) + 0.052, z = p.at.z - 0.012 - 0.022 * fat, s = k ? -1 : 1
    // On its way behind the back it goes round the side, not through.
    const x = s * mix(s * p.at.x, max(s * p.at.x, 0.09), ease((0.13 - z) / 0.12)), far = hypot(x, z)
    if (far < r) { const push = r / max(far, 0.02); p.at.x = x * push; p.at.z = z * push + 0.012 + 0.022 * fat }
    // And out of the backpack.
    if (this.pack > 0.01) p.at.x += s * max(0, 0.19 - s * p.at.x) * this.pack * ease((p.at.y - 0.33) / 0.07) * ease((0.65 - p.at.y) / 0.07) * ease((-0.03 - p.at.z) / 0.06)
  }
  // A paw round a rope that runs along `along`, both in the dog's space; the palm looks `palm`.
  fist(p, at, palm, toes, k, off) {
    const { skeleton: b } = this
    p.palm.copy(palm).normalize(); p.toes.copy(toes)
    p.at.copy(at).addScaledVector(p.palm, -0.052 - 0.05 * off)
    b.in(BONE.chest, p.at)
    q.copy(b.turn[BONE.chest]).conjugate()
    p.palm.applyQuaternion(q); p.toes.applyQuaternion(q)
    p.elbow.set(k ? -0.75 : 0.75, -0.85, -0.25); p.curl = 1.25 - 1.1 * off
  }
  // Hand over hand: 0 to 1 a paw holds on, 1 to 2 it reaches out again.
  climb(p, k, d) {
    const t = ((d.up / STROKE + k) % 2 + 2) % 2, free = t < 1 ? 0 : sin((t - 1) * PI) * this.climbed, y = min(d.top - 0.05, 0.48 + STROKE * (t < 1 ? 1 - t : ease(t - 1))), [x, z] = this.rope(d, y)
    const s = k ? -1 : 1, c = cos(this.facing), n = sin(this.facing)
    // From the right the right palm looks left, a little towards the dog.
    this.fist(p, w.set(x, y, z), knee.set(-s * c - 0.35 * n, 0, s * n - 0.35 * c), v.set(n - 0.35 * s * c, 0.25, c + 0.35 * s * n), k, free)
  }
  haul(p, k, d) {
    const t = ((d.hauled / STROKE + (k ? 0 : 1)) % 2 + 2) % 2, far = t < 1 ? 1 - t : ease(t - 1), free = t < 1 ? 0 : sin((t - 1) * PI) * this.hauling, s = k ? -1 : 1, { skeleton: b } = this
    // The rope lies between both fists, from the hip to far ahead.
    w.set(s * -0.012 - 0.035, 0.36 + 0.09 * far + 0.03 * free, 0.225 + 0.18 * far)
    b.out(BONE.chest, w)
    this.fist(p, w, knee.set(-s * 0.62, -0.75, 0.15), v.set(-s * 0.75, 0.62, 0.1), k, free)
  }

  // ---- A tail of three joints, each on a spring of its own: what one does, the next does a moment later.
  follows(h, free) {
    const { skeleton: b, tail, clock: t, lively, run, walk, low, air, pack, hipsAt, drag, phase } = this, hips = b.at[0]
    // The hips turn and tip away under it.
    const turned = h ? near(this.hipYaw - this.wasYaw) + this.dyaw : 0, tipped = h ? this.hipNod - this.wasNod : 0, k = 1 - exp(-h * 30)
    this.wasYaw = this.hipYaw; this.wasNod = this.hipNod
    if (h) {
      drag[0] += (clamp((hips.x - hipsAt.x) / h, -2, 2) - drag[0]) * k
      drag[1] += (clamp((hips.y - hipsAt.y) / h, -3, 3) + this.rise * air - drag[1]) * k
    }
    hipsAt.copy(hips)
    // It wags when the dog is happy.
    const mood = floor(t / 3.4), glad = max(hash(mood + 31) < 0.6 ? 0.9 : 0.3, this.talking * 0.7, this.waving * 1.5, this.dancing * 1.6, this.act.name === 'bite' ? 1.2 * (1 - ease((this.act.t - 0.9) / 0.4)) : 0)
    this.glad = mix(this.glad, glad * (1 - 0.6 * low) * (1 - 0.5 * this.climbing) * (1 - 0.6 * walk), 1 - exp(-h * 3))
    this.wagged += h * (5.5 + 6 * this.glad)
    const quick = 1 + 1.5 * (1 - lively), stream = run * (1 - air), stride = this.stride(), stepping = walk * (1 - air) * (1 - this.climbing) * lively * (1 - 0.3 * pack)
    for (const [i, [side, lift]] of tail.entries()) {
      const { stay, wag, stiff, slow, trail, sneak, carry, float } = TAILS[i]
      side[0] = clamp(side[0] - turned * stay * free, -1.2, 1.2); lift[0] = clamp(lift[0] - tipped * stay * free, -1.4, 1.3)
      const over = wag * this.glad * lively * sin(this.wagged - i * 1.05) * (1 - 0.6 * pack) + (0.30 * drag[0] + 0.13 * this.spun) * free - (0.45 + 0.1 * i) * this.higher * this.climbing * lively
      const up = trail * stream + 0.4 * trail * walk * (1 - run) * (1 - low) + sneak * low * (1 - stream) - float * clamp(drag[1] / 3, -1.2, 1) * free
      chase(side, over, stiff, slow * quick, h); chase(lift, mix(up, carry, pack), stiff, slow * quick, h)
      // Every step throws it to and fro, every bound up and down, and the wave runs on to its tip.
      const throes = stepping * (0.20 + 0.09 * i) * sin(stride - 0.7 - i * 0.8), bounce = stepping * mix(0.05, 0.13, run) * (1 + 0.45 * i) * sin(2 * TAU * phase - 0.6 - i * 0.9)
      // The root points back and turns; what stands up leans over.
      const across = side[0] - throes
      b.own(TAILED[i], lift[0] + bounce, across * (i ? 0.35 : 1), across * (i ? 1 : 0.35))
    }
    // A backpack swings on its straps, a moment after the shoulders.
    const [roll, spin, hop] = this.bag
    if (h) { roll[0] -= 0.7 * (this.tilt - this.wasTilt) * free; spin[0] -= 0.5 * (near(this.chestYaw - this.wasChest) + this.dyaw) * free }
    this.wasTilt = this.tilt; this.wasChest = this.chestYaw
    chase(roll, -0.10 * drag[0] * free, 150, 17, h); chase(spin, 0, 170, 18, h); chase(hop, clamp(-0.022 * drag[1], -0.02, 0.05) * free, 210, 20, h)
    b.own('pack', -2.2 * max(0, hop[0]), clamp(spin[0], -0.16, 0.16), clamp(roll[0], -0.16, 0.16))
    b.at[BONE.pack].y += hop[0]
    this.cloth(h, free)
  }

  // ---- What hangs: a skirt, the end of a scarf, a knot. It stays behind for a moment, lifts in
  // a fall and comes to rest without swinging on.
  cloth(h, free) {
    const { skeleton: b, drag, push, run, air, weight, lively } = this, [aside, ahead, flare, bib, knot] = this.hems, hips = b.turn[0]
    chase(aside, clamp(-0.022 * push[0] - 0.10 * drag[0], -0.3, 0.3) * free, 120, 16, h); chase(ahead, clamp(-0.022 * push[1], -0.3, 0.3) * free - 0.14 * run, 120, 16, h)
    chase(flare, clamp(-0.20 * drag[1] * max(air, 0.4), -0.08, 0.55) * free + min(0.25, 0.04 * abs(this.spun)), 110, 16, h)
    // The legs push it out before them, seen from the hips.
    q.copy(hips).conjugate()
    let front = 0, back = 0
    const sides = SIDES.map((side, k) => {
      v.copy(b.at[BONE['shin' + side]]).sub(b.at[BONE['thigh' + side]]).applyQuaternion(q)
      const room = 0.45 - 0.12 * max(0, weight), down = max(0.001, -v.y), swing = atan2(v.z, down)
      front = max(front, 0.85 * (swing - room)); back = max(back, 0.7 * (-swing - room))
      return max(0, atan2(v.x * (k ? -1 : 1), down) - room)
    })
    const outs = HEMS.map(([name, x, z], i) => {
      const out = max([front, back, ...sides][i], flare[0] + ahead[0] * z + aside[0] * x, -0.05)
      if (air > 0.5 || this.swim > 0.5) return out
      // Near the ground it spreads instead of dipping in: the hem is 0.19 m from the waist.
      const waist = b.at[0].y + w.copy(b.joints[BONE[name]]).sub(b.joints[0]).applyQuaternion(hips).y, down = -v.set(0, 1, 0).applyQuaternion(hips).y, wide = w.set(x, 0, z).applyQuaternion(hips).y
      const turn = (atan2(wide, down) + TAU) % TAU - acos(clamp((0.025 - waist) / (0.19 * hypot(down, wide)), -1, 1)) - 0.63
      return max(out, min(1.2, turn))
    })
    // One cloth all round: where one side goes up, its neighbours follow.
    HEMS.forEach(([name, x, z], i) => {
      const beside = i < 2 ? max(outs[2], outs[3]) : max(outs[0], outs[1]), out = max(outs[i], 0.5 * beside)
      b.own(name, -z * out, 0, x * out)
    })
    // From the neck it hangs straight down, but never into the chest.
    v.set(0, -1, 0).applyQuaternion(q.copy(b.turn[BONE.chest]).conjugate())
    const plumb = atan2(v.z, max(0.2, -v.y)), lift = clamp(-0.16 * drag[1] * air, 0, 0.8) * free
    chase(bib, max(0, plumb * 0.8 + ahead[0] + lift), 130, 17, h)
    let behind = -plumb * 0.8 - ahead[0] + lift
    if (this.bears === 'cape') {
      // A cape streams behind a runner and ripples. Who sits has it lie on the ground, not in it.
      const neck = w.copy(b.joints[BONE.knot]); b.out(BONE.chest, neck)
      behind += free * (0.12 * this.walk + 0.34 * run + (0.02 + 0.05 * run + 0.05 * air) * sin(this.clock * 9))
      if (air < 0.5 && this.swim < 0.5) behind = max(behind, acos(clamp((neck.y - 0.03) / 0.34, -1, 1)) - plumb)
      behind = min(behind, 1.5)
    }
    chase(knot, max(0, behind), this.bears === 'cape' ? 90 : 130, 17, h)
    b.own('bib', -max(0, bib[0]), 0, 0.6 * aside[0]); b.own('knot', max(0, knot[0]), 0, 0.6 * aside[0])
    // Wings breathe at rest, tremble in a run and beat as long as there is no ground.
    if (h) this.flap += h * mix(1.9, 21, max(air, 0.45 * run))
    const beat = sin(this.flap) * mix(0.07, mix(0.16, 0.55, air), max(air, run)) * lively, open = 0.30 * air * lively
    for (const [name, s] of [['wingL', 1], ['wingR', -1]]) b.own(name, 0, s * (beat + 0.5 * open), s * (open - 0.25 * beat))
  }

  // ---- What follows by itself: ears, tail and backpack.
  follow(h, d) {
    const { skeleton: b, clock: t, lively, run, air, low, headAt } = this, at = b.at[BONE.head], free = lively * (1 - 0.5 * this.wet)
    if (h) {
      // How the head moves, so the ears can stay behind.
      const speed = [(at.x - headAt.x) / h, (at.y - headAt.y) / h + this.rise * 0.5 * air, (this.headYaw - this.spunHead) / h + this.spun]
      for (let i = 0; i < 3; i++) this.drift[i] += jolt[i] = (clamp(speed[i] || 0, -8, 8) - this.drift[i]) * (1 - exp(-h * 26))
    } else jolt.fill(0)
    headAt.copy(at); this.spunHead = this.headYaw
    const [, vy, turn] = this.drift, wind = clamp(this.go[1], -2, 5) * (0.3 + 0.7 * run), perk = 0.10 * this.listening + 0.06 * this.talking, beat = 2 * TAU * this.phase, bounce = run * (1 - air) * free
    for (const [k, flap] of this.flaps.entries()) {
      const s = k ? -1 : 1, fold = this.ears[k], loose = 1 + 0.8 * fold, u = (t + k * 2.6 + hash(floor(t / 5.3)) * 2) % 5.3, flick = u < 0.5 ? sin(u * 25) * (1 - u * 2) * 0.22 * lively : 0
      const hear = 0.16 * this.listening * max(0, this.hearing * s)
      // A head that starts up leaves its ears below, one that drops leaves them above.
      flap[0][1] -= 0.8 * jolt[1] * free; flap[2][1] -= 1.6 * jolt[1] * free * loose; flap[1][1] -= 1.5 * jolt[1] * free; flap[3][1] -= 2.6 * jolt[1] * free * loose
      const nodded = clamp(-0.06 * wind - 0.05 * vy - 0.05 * low, -0.55, 0.4) * free, wide = clamp(-0.10 * vy, -0.45, 0.4) * free * loose - 0.10 * run - 0.12 * low - 0.10 * abs(this.charge) + perk + hear
      const p = chase(flap[0], nodded, 170, 16, h), r = chase(flap[1], wide + 0.07 * turn * s * free, 150, 15, h), p2 = chase(flap[2], nodded * 1.7 * loose, 95, 11.5, h), r2 = chase(flap[3], wide * 1.9 + 0.12 * turn * s * free, 90, 11, h)
      // In a run they beat with every bound, the tips behind the roots.
      const flop = 0.13 * bounce * sin(beat - 0.6 - 0.4 * k), flop2 = 0.30 * bounce * sin(beat - 2.1 - 0.4 * k)
      // Under a low roof it lays them back.
      const { cab } = this
      b.own('ear' + SIDES[k], clamp(p, -0.8, 0.5 - 0.5 * cab) - 1.05 * cab * (1 - fold) + 0.35 * fold + 0.6 * flop, 0.12 * hear * s, s * (flick + clamp(r, -0.75, 0.4) + flop - 0.18 * fold - 0.4 * cab * (1 - fold)))
      b.own('tip' + SIDES[k], clamp(p2, -1, 0.9 - 0.8 * cab) - 0.35 * cab * (1 - fold) + 1.75 * fold + 0.7 * flop2, 0, s * (flick * 1.3 + clamp(r2, -1.1, 0.7) + flop2 - 0.75 * fold))
    }
    this.follows(h, free)
    // What hangs from a paw stays behind when the paw moves.
    const hand = b.at[BONE.handR], move = this.handAt, ax = h ? clamp((hand.z - move.z) / h, -3, 3) : 0, az = h ? clamp((hand.x - move.x) / h, -3, 3) : 0
    chase(this.sway[0], (0.16 * ax + 0.03 * this.push[1] + 0.05 * this.speed * run) * lively, 70, 10, h); chase(this.sway[1], (-0.16 * az - 0.05 * this.spun) * lively, 70, 10, h)
    move.copy(hand)
  }

  // ---- Mouth and lids.
  speak(h, d, soft) {
    // About six syllables a second, each with a mouth of its own; louder is wider.
    this.voice += h * 6.2
    const n = floor(this.voice), u = part(this.voice), shape = hash(n), next = hash(n * 1.7 + 4), beat = sin(PI * min(1, u * 1.25)), loud = d.talk > 0.04 ? 0.35 + 0.65 * min(1, d.talk) : 0
    this.beat += (beat * loud - this.beat) * soft(18)
    const bite = this.act.name === 'bite' ? this.act.t : 9, gape = swell(bite, 0.12, 0.17, 0.06), chew = bite > 0.3 && bite < 1.5 ? (0.5 + 0.5 * sin(bite * 21)) * 0.3 * (1 - ease((bite - 1.2) / 0.3)) : 0
    const pant = max(this.run, 0.8 * ease(this.puff * 2 - 0.3)) * (1 - this.talking) * (0.30 + 0.09 * sin(this.breathing * 1.0 + this.clock * 6 * this.run)) * this.lively, yell = this.act.name === 'throw' ? swell(this.act.t, 0.05, 0.15, 0.2) * 0.6 : 0
    const open = max(loud * (0.12 + beat * (0.35 + 0.65 * shape)), gape, chew, pant, yell, this.air * clamp(-this.rise / 5, 0, 0.7) * (1 - this.climbing), 0.35 * this.dancing, 0.85 * this.fidgeting('stretch'))
    this.open += (open - this.open) * soft(26)
    this.wide += ((loud ? next * 2 - 1 : pant ? 0.3 : 0) - this.wide) * soft(20)
    this.skeleton.own('jaw', 0.34 * this.open)
    const turn = floor(this.clock / 3.3), slow = part(this.clock / 3.3) * 3.3 - 2.5 * hash(turn + 0.2), twice = hash(turn) < 0.25 ? 0.24 : 9
    this.blink = d.limp ? d.limp * 0.9 : d.calm ? 0 : max(0, 1 - abs(slow - 0.09) / 0.09, 1 - abs(slow - 0.09 - twice) / 0.09, 0.25 * swell(bite, 0.1, 0.3, 0.2), 0.5 * this.close(d).eyes, this.fidgeting('stretch'), 0.6 * this.fidgeting('scratch'))
  }

  // ---- The thing in its paw, for whoever draws it.
  show(d) {
    const { item, skeleton: b, act, held } = this, grip = CARRY[held]
    item.kind = grip && !d.out && !d.climb ? held : -1; item.on = d.on; item.hue = this.hue; item.bites = act.name === 'bite' && act.t < 0.2 ? d.bites - 1 : this.bites
    if (item.kind < 0) return
    const does = KINDS[held].use?.does, up = grip.use && does !== 'eat' ? ease(this.raise) : 0
    carried(item.frame, b, grip, up, [this.sway[0][0], this.sway[1][0]])
    const e = item.frame.elements, wide = 1 / sqrt(this.squash[0])
    // It comes from where it lay.
    if (act.name === 'take' && act.t < 0.17) { const k = 1 - ease(act.t / 0.17); e[12] += (act.goal.x - e[12]) * k; e[13] += (act.goal.y - e[13]) * k; e[14] += (act.goal.z - e[14]) * k }
    e[12] *= wide; e[13] *= this.squash[0]; e[14] *= wide
  }
  // Where a rope runs through a fist, in the dog's space.
  grasp(k, out) {
    const { skeleton: b } = this, i = BONE['hand' + SIDES[k]]
    b.out(i, out.copy(b.palms[k]))
    return out.addScaledVector(w.copy(b.paws[k].palm).applyQuaternion(b.turn[i]), 0.052)
  }
}

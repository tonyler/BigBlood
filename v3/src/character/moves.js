import { Matrix4, Quaternion, Vector3 } from 'three'
import { BONES, swell } from './huahua.js'

const { sin, cos, abs, max, min, exp, PI } = Math
const clamp = (v, a, b) => min(b, max(a, v))
// ---- Moves --------------------------------------------------------------------------------
const AX = new Vector3(1, 0, 0), AY = new Vector3(0, 1, 0), AZ = new Vector3(0, 0, 1)
const turnOf = (x = 0, y = 0, z = 0) => new Quaternion().setFromAxisAngle(AY, y).multiply(new Quaternion().setFromAxisAngle(AX, x)).multiply(new Quaternion().setFromAxisAngle(AZ, z))

// A dog's body in motion. `update` takes what a walker does, so it will do for other
// players as well: pace in metres a second, low from 0 to 1 when crouching, aloft in the air.
export class Body {
  constructor() {
    this.matrices = BONES.map(() => new Matrix4())
    this.joints = BONES.map(([, , p]) => new Vector3(...p))
    this.ears = [0, 0]
    this.clock = 0; this.stride = 0
    this.walk = 0; this.run = 0; this.low = 0; this.air = 0; this.wag = 0
    this.blink = 0
    this.gaze = [0, 0]
  }
  // Fatter dogs have their joints further out.
  fit(weight, ears) {
    this.weight = weight; this.ears = ears
    BONES.forEach(([, , p], i) => swell(p[0], p[1], p[2], weight, [[i, 1]], this.joints[i]))
  }
  update(dt, { pace = 0, low = 0, aloft = false, nod = 0, look = 0, wave = 0, talk = 0, gaze = [0, 0], calm = false } = {}) {
    const h = min(dt, 0.1), soft = k => 1 - exp(-h * k), lively = calm ? 0.25 : 1
    this.clock += h
    this.walk += (clamp(pace / 1.6, 0, 1) - this.walk) * soft(9)
    this.run += (clamp((pace - 2.6) / 1.4, 0, 1) - this.run) * soft(7)
    this.low += (low - this.low) * soft(11)
    this.air += ((aloft ? 1 : 0) - this.air) * soft(14)
    this.gaze[0] += (gaze[0] - this.gaze[0]) * soft(8); this.gaze[1] += (gaze[1] - this.gaze[1]) * soft(8)
    this.talk = talk * (0.35 + 0.65 * abs(sin(this.clock * 9) * cos(this.clock * 5.3)))
    // Faster means longer steps rather than quicker ones: 1.6 full strides a second at a walk,
    // 1.9 in a sprint, the beat of the paws the walker sees.
    this.stride += pace * h * PI / (0.28 + 0.195 * pace)
    const t = this.clock, { walk, run, air, stride } = this, still = 1 - walk, s = sin(stride), c2 = cos(stride * 2), step = walk * (1 - air)
    const breath = sin(t * 2.1) * lively, wag = sin(t * (7 + 5 * walk)) * (0.32 + 0.2 * still * (0.5 + 0.5 * sin(t * 0.7))) * lively
    this.blink = calm ? 0 : max(0, 1 - abs(((t + 1.4) % 3.7) - 0.09) / 0.09)
    // An ear flicks now and then.
    const flick = at => { const u = (t + at) % 5.3; return u < 0.5 ? sin(u * 25) * (1 - u * 2) * 0.22 * lively : 0 }
    const low1 = this.low, bounce = step * (0.014 + 0.042 * run) * -c2 * lively
    const turns = {
      hips: turnOf(0.10 * run + 0.22 * low1, s * 0.10 * step, s * 0.035 * step),
      chest: turnOf(0.10 * run + 0.018 * breath + 0.25 * low1, -s * 0.20 * step, -s * 0.03 * step + 0.05 * wave),
      head: turnOf(nod - 0.14 * run - 0.36 * low1 + 0.05 * step * c2, look + s * 0.07 * step, 0.03 * sin(t * 0.9) * still * lively - 0.08 * wave),
      tail: turnOf(-0.25 * run + 0.5 * air, wag * 0.8, 0), tailTip: turnOf(0, wag, 0)
    }
    for (const [k, side, L] of [[0, 1, 'L'], [1, -1, 'R']]) {
      const p = s * side, fold = this.ears[k], lag = 0.10 * step * c2 + 0.35 * air
      turns['ear' + L] = turnOf(-0.22 * run + lag * 0.6 + 0.35 * fold, 0, side * (flick(k * 2.6) - 0.10 * run - 0.18 * fold))
      turns['tip' + L] = turnOf(lag + 1.75 * fold, 0, side * (flick(k * 2.6) * 1.3 - 0.75 * fold))
      const hail = k ? 0 : wave, rest = 1 - hail
      // Arms hang a little closer than they were modelled, swing opposite to the legs, bend to run.
      turns['arm' + L] = turnOf((p * (0.55 + 0.45 * run) * step + 0.12 * run - 0.3 * low1) * rest, 0, side * (-0.30 * rest * (1 - 0.7 * air) + 0.018 * breath + 0.55 * air + 2.0 * hail))
      turns['fore' + L] = turnOf((-0.25 - (0.25 + 1.05 * run) * step - 0.7 * low1) * rest, 0, side * (0.45 + 0.32 * sin(t * 9)) * hail)
      const lift = max(0, cos(stride) * side)
      turns['thigh' + L] = turnOf(-p * (0.52 + 0.33 * run) * step - 0.95 * low1 - 0.55 * air, 0, side * 0.12 * low1)
      turns['shin' + L] = turnOf((lift * (0.75 + 0.75 * run)) * step + 1.35 * low1 + 0.8 * air, 0, 0)
    }
    BONES.forEach(([name, up, joint], i) => {
      const m = this.matrices[i], j = this.joints[i], q = turns[name]
      m.makeRotationFromQuaternion(q)
      const back = j.clone().applyQuaternion(q)
      m.setPosition(j.x - back.x, j.y - back.y, j.z - back.z)
      if (up < 0) m.premultiply(new Matrix4().makeTranslation(0, bounce - 0.075 * low1 - 0.012 * run * step, 0))
      else m.premultiply(this.matrices[up])
    })
  }
}

// What a walker does, as numbers a body can act out. Whoever draws another player fills in the same list.
export class Doing {
  constructor() { this.was = null; this.pace = 0 }
  read(walker, hand, dt) {
    const h = max(dt, 0.001), [x, z] = this.was ?? [walker.x, walker.z]
    // The game moves in steps of its own, so speed is evened out.
    const speed = min(6, Math.hypot(walker.x - x, walker.z - z) / h)
    this.was = [walker.x, walker.z]
    this.pace += (speed - this.pace) * (1 - exp(-h * 12))
    return { pace: this.pace < 0.05 ? 0 : this.pace, low: walker.crouching ? 1 : 0, aloft: !walker.grounded && walker.lift > 0.06, nod: -walker.pitch * 0.5, talk: hand.held?.on && hand.held.kind === 3 ? 1 : 0 }
  }
}
// The same moves to try on in the wardrobe: what the button says and what the body does.
export const MOVES = { stand: ['Stand', {}], walk: ['Walk', { pace: 2.5 }], run: ['Run', { pace: 4.5 }], crouch: ['Crouch', { low: 1 }], sneak: ['Sneak', { low: 1, pace: 1 }], talk: ['Talk', { talk: 1 }], wave: ['Wave', { wave: 1 }] }

import { Euler, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { KINDS } from '../game/kinds.js'
import { BONE } from './huahua.js'
import { Pose } from './limbs.js'
import { SPAN, wrap } from './paws.js'

// How the Huahua holds each thing, seen from outside. Every kind already says how the
// walker's own paw grips it (`hold`, `use.pose`, `seat` and `turn` in game/kinds.js), and the
// dog does the same: the thing lies against its palm with the toes round it. So a new
// kind needs nothing here. This table is only for what looks better another way.
//
// hold     the paw: `at` [out, up, ahead] from between the feet, in metres; where its `toes` point
//          and its `palm` looks; `elbow`: where that goes; `curl`: how far the toes close, 0 to 1.3
// use      the same while in use. `by` 'mouth' or 'eyes' measures `at` from there, however the head is held
// seat     from the middle of the palm: towards the thumb, out of the palm, along the toes, in metres
// turn     round x, y and z; the paw's -z is along the toes, its -y out of the palm, its -x to the thumb
// swell    how much bigger it gets in use, as things do in cartoons
const GRIPS = {
  Rock: { hold: { at: [0.195, 0.435, 0.19], toes: [-0.45, 0.25, 0.86], palm: [-0.25, 0.9, -0.2], curl: 0.75 } },
  Corn: {
    hold: { at: [0.215, 0.43, 0.185], toes: [-0.45, 0, 0.9], palm: [-0.9, 0, -0.45], curl: 1 },
    use: { by: 'mouth', at: [0.088, -0.092, 0.035], toes: [-0.75, 0.05, -0.62], palm: [-0.35, 0.55, -0.6], curl: 1 }
  },
  Binoculars: { use: { by: 'eyes', at: [0.098, 0, 0.055], toes: [-0.2, 0.35, 0.9], palm: [-0.95, -0.1, 0.1], elbow: [0.9, -0.4, -0.1], curl: 0.8 }, swell: 1.35 },
  Radio: {
    hold: { at: [0.205, 0.44, 0.19], toes: [-0.5, 0.05, 0.85], palm: [-0.85, 0, -0.5], curl: 0.9 },
    use: { by: 'mouth', at: [0.12, -0.03, 0.135], toes: [-0.9, 0.12, -0.2], palm: [-0.35, 0.1, -0.95], elbow: [0.8, -0.6, 0], curl: 0.9 },
    seat: [0.015, 0.066, 0.012], turn: [Math.PI / 2, -Math.PI / 2, 0]
  },
  Lighter: { use: { at: [0.17, 0.53, 0.30], toes: [-0.5, 0, 0.87], palm: [-0.87, 0, -0.5], curl: 1.15 } },
  // Out to its side, so that whoever stands behind it sees the rod and the line.
  'Fishing rod': {
    hold: { at: [0.23, 0.42, 0.2], toes: [-0.22, -0.71, 0.66], palm: [-0.84, 0.49, 0.25], curl: 1.2 },
    use: { at: [0.23, 0.47, 0.17], toes: [-0.23, -0.04, 0.97], palm: [-0.83, 0.53, -0.17], curl: 1.2 }
  },
  Rope: { hold: { at: [0.215, 0.46, 0.17], toes: [-0.75, 0.15, 0.65], palm: [-0.65, 0, -0.75], curl: 1.1 } },
  // Out in front of the eyes, so that it points where the dog looks.
  'Paint marker': {
    hold: { at: [0.19, 0.47, 0.22], toes: [-0.2, 0.05, 0.98], palm: [-0.96, -0.1, -0.2], elbow: [0.6, -0.7, -0.2], curl: 1 },
    use: { by: 'eyes', at: [0.1, -0.13, 0.2], toes: [-0.2, 0.05, 0.98], palm: [-0.96, -0.1, -0.2], elbow: [0.6, -0.8, 0], curl: 1 }
  }
}

// The eye's space is [right, up, back]; the dog's chest is lower than its eyes and its arms are shorter.
const chest = ({ at: [x, y, z], toes, back, elbow, bend, thick }) => ({
  at: [x, Math.min(0.55, 0.6 + y), z * -0.38], toes: [toes[0], toes[1], -toes[2]], palm: [-back[0], -back[1], back[2]],
  elbow: [elbow[0], elbow[1], -0.4], curl: thick ? 1.4 - 0.65 * thick : 0.35 + bend * 0.6
})
const PALM_DEEP = 0.04
function grip(kind) {
  if (kind.worn) return null
  const own = GRIPS[kind.name] ?? {}, { thick } = kind.hold, pair = kind.paws === 2
  const middle = thick ? [0, PALM_DEEP + thick * SPAN * 0.92, 0.024] : [0, -0.016, 0]
  const [x, y, z] = pair ? [0, 0, 0] : kind.seat.map(v => v * SPAN), hold = own.hold ?? chest(kind.hold), use = own.use ?? (kind.use?.pose && !kind.use.pose.by && chest(kind.use.pose))
  const pose = p => p && { ...p, pose: [0, 1].map(k => new Pose().read(p, k)) }
  return {
    pair, hold: pose(hold), use: pose(use), size: kind.size, swell: own.swell ?? 1, hangs: !!kind.hangs,
    // Between two paws it keeps the place it has between the walker's.
    seat: own.seat ? new Vector3(...own.seat) : pair ? new Vector3(0, kind.seat[1] - kind.hold.at[1], kind.hold.at[2] - kind.seat[2]) : new Vector3(-x + middle[0], -y + middle[1], -z + middle[2]),
    turn: new Quaternion().setFromEuler(new Euler(...own.turn ?? kind.turn, 'ZYX'))
  }
}
export const CARRY = KINDS.map(grip)

const hand = new Quaternion(), euler = new Euler(), size = new Vector3(), at = new Vector3(), other = new Vector3(), HALF = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI)
// Where a held thing is, in the dog's own space. `up` is how far it is in use, `sway` how
// far a hanging thing swings [ahead, aside].
export function carried(out, skeleton, grip, up, sway) {
  const big = grip.size * (1 + (grip.swell - 1) * up), i = BONE.handR
  skeleton.out(i, at.copy(skeleton.palms[1]))
  if (grip.pair) {
    skeleton.out(BONE.handL, other.copy(skeleton.palms[0]))
    at.add(other).multiplyScalar(0.5)
    hand.copy(skeleton.turn[BONE.chest]).slerp(skeleton.turn[BONE.head], up)
    at.add(other.copy(grip.seat).multiplyScalar(1 - up).applyQuaternion(hand))
    // Its near side, +z, looks back at the dog.
    hand.multiply(HALF).multiply(grip.turn)
  } else {
    hand.copy(skeleton.turn[i]).multiply(skeleton.paws[1].lie)
    at.add(other.set(-grip.seat.x, -grip.seat.y, -grip.seat.z).applyQuaternion(hand))
    if (grip.hangs) hand.setFromEuler(euler.set(sway[0], 0.9, sway[1], 'XZY'))
    hand.multiply(grip.turn)
  }
  return out.compose(at, hand, size.setScalar(big))
}

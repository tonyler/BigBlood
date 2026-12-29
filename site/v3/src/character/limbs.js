import { Euler, Matrix4, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { BONE, BONES, PALM, PAW, swell } from './huahua.js'

// The Huahua's skeleton in motion: where every bone is, which way it is turned, and arms
// and legs that find their own way to a place. The dog's own space: feet at y = 0, ahead
// is +z, its left +x.
const { sin, cos, abs, max, min, sqrt, exp } = Math
export const clamp = (v, a, b) => min(b, max(a, v))
export const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
export const mix = (a, b, t) => a + (b - a) * t
const vec = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const euler = new Euler(), basis = new Matrix4(), spin = new Quaternion()
const A = vec(), B = vec(), C = vec(), D = vec(), E = vec(), F = vec()

// Turned by y first, then x, then z.
export const turned = (q, x, y = 0, z = 0) => q.setFromEuler(euler.set(x, y, z, 'YXZ'))
// The turn that lays the first axis along `a` and the second as near to `b` as it can be.
export function facing(q, a, b) {
  A.copy(a).normalize(); C.crossVectors(A, b).normalize(); B.crossVectors(C, A)
  return q.setFromRotationMatrix(basis.makeBasis(A, B, C))
}
// The left limbs; the right ones mirror them. `front` is where the lower half folds to.
const LIMBS = [['arm', 'fore', 'hand', 1], ['thigh', 'shin', 'foot', -1]]
export const SIDES = ['L', 'R']

export class Skeleton {
  constructor() {
    this.matrices = BONES.map(() => new Matrix4())
    this.joints = BONES.map(([, , p]) => vec(...p))
    this.turn = BONES.map(() => new Quaternion())
    this.at = BONES.map(() => vec())
    this.long = BONES.map(() => 1)
    this.limbs = {}
    this.palms = [vec(), vec()]
    this.paws = [1, -1].map(s => {
      const toes = vec(PAW.toes[0] * s, PAW.toes[1], PAW.toes[2]), palm = vec(PAW.palm[0] * s, PAW.palm[1], PAW.palm[2])
      // `lie` is the paw as the first-person ones are drawn: -x its thumb, -y its palm, -z its toes.
      return { rest: facing(new Quaternion(), toes, palm).conjugate(), palm, fold: toes.clone().cross(palm).normalize(), lie: facing(new Quaternion(), palm.clone().cross(toes), palm.clone().negate()) }
    })
    this.puff = 0          // how much the chest is blown up
    this.fit(0)
  }
  // Fatter dogs have their joints further out.
  fit(weight) {
    this.weight = weight
    const { joints } = this
    BONES.forEach(([, , p], i) => swell(p[0], p[1], p[2], weight, [[i, 1]], joints[i]))
    for (const [k, side] of SIDES.entries()) {
      swell(PALM[0] * (k ? -1 : 1), PALM[1], PALM[2], weight, [[BONE['hand' + side], 1]], this.palms[k])
      for (const [a, b, c, front] of LIMBS) {
        const i = BONE[a + side], j = BONE[b + side], e = BONE[c + side], u = joints[j].clone().sub(joints[i]), v = joints[e].clone().sub(joints[j]), fold = vec(0, 0, front)
        this.limbs[a + side] = { last: vec(), i, j, e, a: u.length(), b: v.length(), along: u.clone().normalize(), on: v.clone().normalize(), up: facing(new Quaternion(), u, fold).conjugate(), low: facing(new Quaternion(), v, fold).conjugate() }
      }
    }
  }
  // Hang a bone on its parent, turned like `q` in the dog's space, or `own` as seen from the parent.
  set(name, q) {
    const i = BONE[name], up = BONES[i][1]
    if (up >= 0) this.at[i].copy(this.joints[i]).sub(this.joints[up]).applyQuaternion(this.turn[up]).add(this.at[up])
    this.turn[i].copy(q)
    return i
  }
  own(name, x, y = 0, z = 0) { return this.set(name, turned(spin, x, y, z).premultiply(this.turn[BONES[BONE[name]][1]])) }
  // A place near the dog at rest, after a bone has moved; and back again.
  out(i, p) { return p.sub(this.joints[i]).applyQuaternion(this.turn[i]).add(this.at[i]) }
  in(i, p) { spin.copy(this.turn[i]).conjugate(); return p.sub(this.at[i]).applyQuaternion(spin).add(this.joints[i]) }

  // Two bones from their root to a goal; the elbow or knee points to `pole`. Beyond their
  // reach they stretch like rubber, up to `most` times, and then stop short. However the
  // pole jumps, the joint goes round by `quick` radians at most.
  reach(limb, goal, pole, most, quick) {
    const { i, j, e, a, b, up, low, last } = this.limbs[limb], root = this.at[i], full = (a + b) * 0.995
    this.set(limb, spin)
    D.copy(goal).sub(root)
    const far = max(D.length(), 1e-4), long = clamp(far / full, 1, most), la = a * long, lb = b * long, d = clamp(far, abs(la - lb) + 0.02, full * long)
    D.divideScalar(far)
    const near = (la * la + d * d - lb * lb) / (2 * la * d), high = sqrt(max(0, 1 - near * near))
    E.copy(pole).addScaledVector(D, -pole.dot(D)).normalize()
    B.copy(last).addScaledVector(D, -last.dot(D))
    if (B.lengthSq() > 0.001 && B.normalize().angleTo(E) > quick) E.copy(B.applyAxisAngle(D, C.crossVectors(B, E).dot(D) < 0 ? -quick : quick))
    last.copy(E)
    const elbow = this.at[j].copy(root).addScaledVector(D, la * near).addScaledVector(E, la * high)
    const end = this.at[e].copy(root).addScaledVector(D, d)
    E.negate()
    // Both halves share one plane, so nothing twists at the elbow.
    const hinge = F.crossVectors(D, E)
    facing(this.turn[i], B.copy(elbow).sub(root), E.crossVectors(hinge, B)).multiply(up)
    facing(this.turn[j], B.copy(end).sub(elbow), E.crossVectors(hinge, B)).multiply(low)
    this.long[i] = this.long[j] = long
  }
  // An arm in a pose of its own, measured from the chest.
  arm(k, pose, most, quick) {
    const side = SIDES[k], chest = BONE.chest, hand = BONE['hand' + side], { rest, fold } = this.paws[k]
    const at = this.out(chest, this.goal.copy(pose.at)), toes = this.along.copy(pose.toes).applyQuaternion(this.turn[chest]), palm = this.inward.copy(pose.palm).applyQuaternion(this.turn[chest])
    facing(this.turn[hand], toes, palm).multiply(rest)
    at.sub(this.along.copy(this.palms[k]).sub(this.joints[hand]).applyQuaternion(this.turn[hand]))
    this.reach('arm' + side, at, this.along.copy(pose.elbow).applyQuaternion(this.turn[chest]), most, quick)
    this.set('toes' + side, spin.setFromAxisAngle(fold, 0.75 * pose.curl).premultiply(this.turn[hand]))
    this.set('tips' + side, spin.setFromAxisAngle(fold, 0.95 * pose.curl).premultiply(this.turn[BONE['toes' + side]]))
  }
  // What the picture needs: one matrix a bone. The whole dog is squashed `s` high.
  settle(s) {
    const wide = 1 / sqrt(s)
    BONES.forEach((_, i) => {
      const m = this.matrices[i], e = m.elements, j = this.joints[i], l = this.long[i]
      m.makeRotationFromQuaternion(this.turn[i])
      if (l > 1.0001) {
        // Longer along the bone only.
        const { along, on, i: first } = this.limbs[BONES[i][0].replace('fore', 'arm').replace('shin', 'thigh')], d = i === first ? along : on
        for (let r = 0; r < 3; r++) {
          const w = (l - 1) * (e[r] * d.x + e[4 + r] * d.y + e[8 + r] * d.z)
          e[r] += w * d.x; e[4 + r] += w * d.y; e[8 + r] += w * d.z
        }
      }
      if (i === BONE.chest) for (let r = 0; r < 3; r++) { e[r] *= 1 + this.puff; e[8 + r] *= 1 + 1.6 * this.puff }
      const { x, y, z } = this.at[i]
      e[12] = x - e[0] * j.x - e[4] * j.y - e[8] * j.z
      e[13] = y - e[1] * j.x - e[5] * j.y - e[9] * j.z
      e[14] = z - e[2] * j.x - e[6] * j.y - e[10] * j.z
      for (let c = 0; c < 16; c += 4) { e[c] *= wide; e[c + 1] *= s; e[c + 2] *= wide }
    })
  }
}
Object.assign(Skeleton.prototype, { goal: vec(), along: vec(), inward: vec() })

// How an arm is held, from the chest of the dog at rest: the middle of the palm, where the
// toes point, where the palm looks, where the elbow goes and how far the toes close.
const PARTS = ['at', 'toes', 'palm', 'elbow']
export class Pose {
  constructor() { this.at = vec(); this.toes = vec(0, -1, 0); this.palm = vec(1, 0, 0); this.elbow = vec(0, 0, -1); this.curl = 0 }
  copy(o) { return this.mix(o, 1) }
  mix(o, t) {
    if (t <= 0) return this
    for (const p of PARTS) this[p].lerp(o[p], t)
    this.curl += (o.curl - this.curl) * t
    return this
  }
  add(o, t) { for (const p of PARTS) this[p].addScaledVector(o[p], t); this.curl += o.curl * t; return this }
  minus(a, b) { for (const p of PARTS) this[p].subVectors(a[p], b[p]); this.curl = a.curl - b.curl; return this }
  // Written as [out, up, ahead]; the right paw mirrors it.
  read({ at, toes, palm, elbow = [0.6, -0.6, -0.5], curl = 0.3 }, k) {
    this.at.fromArray(at); this.toes.fromArray(toes); this.palm.fromArray(palm); this.elbow.fromArray(elbow)
    this.curl = curl
    return k ? this.flip() : this
  }
  flip() { for (const p of PARTS) this[p].x *= -1; return this }
  // A loose arm: how far it swings ahead, stands off the body and bends, in radians.
  hang(skeleton, k, swing, off, bend, inward = 0.3, curl = 0.35, flop = 0) {
    const s = k ? -1 : 1, { a, b } = skeleton.limbs['arm' + SIDES[k]], so = sin(off), co = cos(off), sa = sin(swing), ca = cos(swing), sb = sin(bend), cb = cos(bend)
    this.toes.set(s * so * cb - s * inward * sb, -co * ca * cb + sa * sb, co * sa * cb + ca * sb).normalize()
    this.at.copy(skeleton.joints[BONE['arm' + SIDES[k]]])
    this.at.x += s * so * a; this.at.y -= co * ca * a; this.at.z += co * sa * a
    this.at.addScaledVector(this.toes, b + 0.044)
    // A slack paw hangs behind its arm.
    if (flop) { const { x, y, z } = this.toes; this.toes.set(x, y * cos(flop) - z * sin(flop), z * cos(flop) + y * sin(flop)) }
    this.palm.set(-s, 0, 0.25); this.elbow.set(s * 0.35, -sa, -ca)
    this.curl = curl
    return this
  }
}

// A soft spring: [place, speed].
export function chase(s, goal, stiff, drag, h) {
  for (let left = h; left > 1e-6; left -= 0.0084) {
    const t = min(left, 0.0084)
    s[1] += t * ((goal - s[0]) * stiff - s[1] * drag)
    s[0] += t * s[1]
  }
  return s[0]
}
// How round the dog is at a height: half its width there.
const hill = (y, at, wide) => exp(-(((y - at) / wide) ** 2))
export function girth(y, weight) {
  const fat = weight > 0 ? weight : weight * 0.5, r = y > 0.365 ? mix(0.142, 0.1, clamp((y - 0.365) / 0.155, 0, 1)) : sqrt(max(0, 0.0202 - (0.365 - y) ** 2))
  return r * (1 + fat * (0.86 * hill(y, 0.365, 0.12) + 0.34 * hill(y, 0.52, 0.09)))
}

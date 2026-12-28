import test from 'node:test'
import assert from 'node:assert/strict'
import { deepEqual } from 'node:assert'
import { Vector3 } from 'three'
import { CARRY } from '../src/character/carry.js'
import { ANKLE, BONE, BONES, PAW as HAND, TAIL, head } from '../src/character/huahua.js'
import { Body, Doing, MOVES, strides } from '../src/character/moves.js'
import { STROKE } from '../src/character/paws.js'
import { Hand, socketWalls, stock } from '../src/game/items.js'
import { CORN, KINDS, LIGHTER, ROCK, ROPE } from '../src/game/kinds.js'
import { HEAVE, Walker } from '../src/game/walker.js'
import { PAW } from '../src/game/sky.js'

const { sin, cos, abs, max, min, hypot, PI } = Math
const DT = 1 / 60, WALK = 2.52, RUN = 4.48, SNEAK = 1.008
const dog = (weight = 0, seed = 0.37) => { const b = new Body(seed); b.fit(weight, [0, 0]); return b }
const spot = (body, bone, x, y, z) => new Vector3(x, y, z).applyMatrix4(body.matrices[BONE[bone]])
// Never the same twice, but the same in every run.
const dice = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }

// A dog on a flat floor that goes where `doing` says and turns when `spin` says.
class Trip {
  constructor(weight, seed) { this.body = dog(weight, seed); this.x = this.z = this.yaw = 0 }
  step(doing, spin = 0) {
    const { pace = 0, way = 0 } = doing, d = pace * DT, moved = [d * sin(way), d * cos(way)], [left, ahead] = moved
    this.yaw += spin * DT
    const s = sin(this.yaw), c = cos(this.yaw)
    this.x += -left * c + ahead * s; this.z += -left * s - ahead * c
    this.body.update(DT, { ...doing, yaw: this.yaw }, moved)
  }
  world(p) { const s = sin(this.yaw), c = cos(this.yaw); return [this.x - p.x * c + p.z * s, p.y, this.z - p.x * s - p.z * c] }
  // The two places a sole rolls over: the heel and the ball of the toes.
  soles() { return [0, 1].map(k => [0.1, -0.01].map(z => this.world(spot(this.body, 'foot' + 'LR'[k], ANKLE[0] * (k ? -1 : 1), 0.034, z)))) }
}
// How far soles slide over the floor while they carry the dog, in metres, and how far it went.
function slide(doing, { spin = 0, seconds = 6, weight = 0 } = {}) {
  const t = new Trip(weight)
  let slid = 0, worst = 0, high = 0, deep = 0, planted = 0
  for (let i = 0; i < 60; i++) t.step(doing, spin)
  let was = t.soles(), before = t.body.feet.map(f => f.swing)
  for (let i = 0; i < seconds * 60; i++) {
    t.step(doing, spin)
    const now = t.soles()
    for (const [k, f] of t.body.feet.entries()) {
      deep = min(deep, ...now[k].map(p => p[1] - 0.034))
      if (!f.swing && !before[k]) {
        const d = min(...now[k].map((p, j) => hypot(p[0] - was[k][j][0], p[2] - was[k][j][2])))
        slid += d; worst = max(worst, d); planted++
        high = max(high, min(...now[k].map(p => p[1] - 0.034)))
      }
      before[k] = f.swing
    }
    was = now
  }
  return { share: slid / 2 / max(0.01, (doing.pace ?? 0) * seconds), slid, worst, high, deep, planted }
}

test('feet stay where they are put: no sliding, floating or sinking in', t => {
  const ways = {
    walk: [{ pace: WALK }], run: [{ pace: RUN }], sneak: [{ pace: SNEAK, low: 1 }], stroll: [{ pace: 1.3 }],
    backward: [{ pace: WALK, way: PI }], left: [{ pace: WALK, way: PI / 2 }], right: [{ pace: WALK, way: -PI / 2 }], aslant: [{ pace: WALK, way: PI / 4 }],
    curve: [{ pace: WALK }, 1.2], 'fast turn': [{ pace: RUN }, 1.6], 'on the spot': [{}, 1.5], stand: [{}]
  }
  for (const [name, [doing, spin = 0]] of Object.entries(ways)) for (const weight of [-1, 0, 1]) {
    const { share, slid, worst, high, deep, planted } = slide(doing, { spin, weight })
    if (!weight) t.diagnostic(`${name}: ${(slid * 1000).toFixed(0)} mm in 6 s, ${(share * 100).toFixed(2)}% of the way, at most ${(worst * 1000).toFixed(1)} mm a frame, ${(high * 1000).toFixed(1)} mm above and ${(-deep * 1000).toFixed(1)} mm below the floor`)
    const what = `${name} at ${weight}`
    assert.ok(planted > 60, what + ' never stands')
    assert.ok(worst < 0.006, `${what} slides ${worst} in a frame`)
    if (doing.pace) assert.ok(share < 0.02, `${what} slides ${share} of the way`)
    assert.ok(high < 0.012 && deep > -0.012, `${what} is ${high} above or ${deep} below the floor`)
  }
})

test('faster means longer steps, not quicker legs', t => {
  for (const [pace, low, want] of [[1, 0, 1.05], [1, 1, 1.05], [2.5, 0, 1.63], [RUN, 0, 1.94]]) {
    const trip = new Trip(0), landed = [0, 0], were = [false, false]
    let flight = 0
    for (let i = 0; i < 60 * 21; i++) {
      trip.step({ pace, low })
      const swing = trip.body.feet.map(f => f.swing)
      if (i >= 60) { swing.forEach((s, k) => { if (were[k] && !s) landed[k]++ }); flight += swing[0] && swing[1] ? 1 / 1200 : 0 }
      swing.forEach((s, k) => { were[k] = s })
    }
    t.diagnostic(`${pace} m/s${low ? ' low' : ''}: ${landed.map(n => (n / 20).toFixed(2)).join(' and ')} strides a second, ${(flight * 100).toFixed(0)}% of the time in the air`)
    assert.ok(abs(strides(pace) - want) < 0.02 && landed.every(n => abs(n / 20 - want) < 0.07), `${landed} landings in 20 s at ${pace} m/s`)
    assert.ok(pace === 1 ? flight < 0.01 : pace === RUN ? flight > 0.6 : flight > 0.3 && flight < 0.55, `${flight} in the air at ${pace} m/s`)
  }
})

test('a run is not a fast walk', () => {
  const look = doing => {
    const t = new Trip(0), seen = { flight: 0, both: 0, bend: 0, lean: 0, hips: [] }
    for (let i = 0; i < 60; i++) t.step(doing)
    for (let i = 0; i < 240; i++) {
      t.step(doing)
      const down = t.body.feet.filter(f => !f.swing).length
      if (!down) seen.flight++
      if (down === 2) seen.both++
      seen.bend += t.body.arms[0].bend[0] / 240
      seen.lean += (t.body.skeleton.at[BONE.head].z - t.body.skeleton.at[0].z) / 240
      seen.hips.push(t.body.skeleton.at[0].y)
    }
    seen.bounce = max(...seen.hips) - min(...seen.hips)
    return seen
  }
  const walk = look({ pace: 1 }), run = look({ pace: RUN })
  assert.equal(walk.flight, 0)
  assert.ok(run.flight > 140 && !run.both, `${run.flight} of 240 frames in the air`)
  assert.ok(run.bend > walk.bend + 0.6 && run.lean > walk.lean + 0.03 && run.bounce > 1.5 * walk.bounce, JSON.stringify([walk, run].map(({ hips, ...o }) => o)))
  assert.ok(walk.bounce > 0.015, 'a walk goes up and down')
})

test('a sprinter swings bent arms from the shoulder, against the legs', () => {
  const swing = held => {
    const t = new Trip(0), seen = { bend: [9, 0], elbow: [9, -9], paw: [9, -9], high: -9, against: 0, turned: 0 }, at = name => t.body.skeleton.at[BONE[name]]
    for (let i = 0; i < 180; i++) {
      t.step({ pace: RUN, held })
      if (i < 60) continue
      const s = at('armR'), e = at('foreR'), p = at('handR'), chest = at('chest'), bend = e.clone().sub(s).angleTo(p.clone().sub(e))
      seen.bend = [min(seen.bend[0], bend), max(seen.bend[1], bend)]
      seen.elbow = [min(seen.elbow[0], e.z - s.z), max(seen.elbow[1], e.z - s.z)]
      seen.paw = [min(seen.paw[0], p.z - chest.z), max(seen.paw[1], p.z - chest.z)]
      seen.high = max(seen.high, p.y - at('jaw').y)
      seen.against += (at('handL').z - p.z) * (at('footR').z - at('footL').z)
      seen.turned += t.body.chestYaw * t.body.hipYaw
    }
    return seen
  }
  const free = swing(-1), corn = swing(CORN), span = o => o.paw[1] - o.paw[0]
  assert.ok(free.bend[0] > 0.9 && free.bend[1] < 2.1, `the elbow bends ${free.bend}`)
  assert.ok(free.elbow[0] < -0.07 && free.paw[0] < -0.02 && free.paw[1] > 0.14, JSON.stringify(free))
  assert.ok(free.high < -0.1, 'a paw covers the mouth')
  assert.ok(free.against > 0 && free.turned < 0, 'arms go against legs and shoulders against hips')
  assert.ok(span(corn) > 0.3 * span(free) && span(corn) < 0.75 * span(free), `${span(corn)} of ${span(free)}`)
})

// Every joint, and how fast it goes from one frame to the next.
const joints = body => body.skeleton.at.flatMap(p => [p.x, p.y, p.z])
// Paws, soles and tips are quick; what they hang from is not. The first word that fits counts.
// An elbow may snap over for one frame when its paw passes the shoulder: rare, up to 0.239 over many dice.
const LIMIT = { foot: 0.23, shin: 0.23, hand: 0.19, toes: 0.21, tips: 0.23, fore: 0.24, arm: 0.12, ear: 0.16, tailEnd: 0.21, tailTip: 0.13, tail: 0.10, tip: 0.20, head: 0.13, jaw: 0.13, pack: 0.13, hem: 0.13, bib: 0.13, knot: 0.13 }
const limit = name => Object.entries(LIMIT).find(([word]) => name.startsWith(word))?.[1] ?? 0.09

test('whatever comes next, no joint jumps and nothing breaks', t => {
  let worst = {}
  for (const weight of [-1, 0, 1]) {
    const roll = dice(41 + weight), pick = list => list[Math.floor(roll() * list.length)], trip = new Trip(weight, 0.2)
    const last = {}
    let doing = {}, was = null, acts = 0, spin = 0, height = 0, rise = 0, air = false
    for (let i = 0; i < 60 * 240; i++) {
      if (i % 37 === 0) {
        const kind = pick([-1, ...KINDS.map((k, n) => k.worn ? -1 : n)]), pace = pick([0, 0, SNEAK, WALK, RUN])
        doing = {
          pace, way: pick([0, 0, PI, PI / 2, -PI / 2, 2.4]), low: pick([0, 0, 1]), wet: pick([0, 0, 0, 0.7]), look: pick([0, 0.6, -0.6]), nod: pick([0, 1.3, -1.3]), pack: pick(['', 'pack', 'chute']),
          held: kind, on: pick([true, false]), charge: pick([0, 0, 1]), out: kind === ROPE && pick([true, false]), talk: pick([0, 0, 1]), listen: pick([0, 0, 1]), hear: [pick([-0.7, 0.7]), 0],
          wave: pick([0, 0, 0, 1]), dance: pick([0, 0, 0, 1]), calm: pick([false, false, true]),
          act: pick(['throw', 'take', 'drop', 'bite', 'store', 'stow', 'swap', 'strap', 'refuse']), acts: acts += pick([0, 1]), goal: [0.1, pick([0.05, 0.6]), 0.4], climb: 0
        }
        spin = pick([0, 0, 0, 2, -2])
        if (!air && pick([0, 0, 1])) { air = true; rise = 4.6; height = 0 }
        else if (!air && pick([0, 0, 0, 1])) Object.assign(doing, { climb: 1, pace: 0, out: false, rope: [0.1, 0.4], lean: [0, 0.05], span: 2.4, top: 2.2, up: 0.2, hauled: 0 })
      }
      if (doing.climb) { doing.up += DT; doing.top -= DT }
      if (doing.out) doing.hauled = (doing.hauled ?? 0) + DT
      if (air) { height += rise * DT; rise -= 12 * DT; if (height <= 0) { height = rise = 0; air = false } }
      trip.step({ ...doing, aloft: air && height > 0.06, high: height, rise }, spin)
      const now = joints(trip.body)
      assert.ok(now.every(Number.isFinite) && trip.body.matrices.every(m => m.elements.every(Number.isFinite)), 'not a number at ' + i)
      if (was) for (let b = 0; b < BONES.length; b++) {
        const d = hypot(now[b * 3] - was[b * 3], now[b * 3 + 1] - was[b * 3 + 1], now[b * 3 + 2] - was[b * 3 + 2]), name = BONES[b][0]
        if (d > (worst[name] ?? 0)) { worst[name] = d; last[name] = `${i} ${JSON.stringify(doing)}` }
        assert.ok(d < limit(name), `${name} jumps ${d.toFixed(3)} at ${i}, weight ${weight}, ${JSON.stringify(doing)}`)
      }
      was = now
    }
  }
  t.diagnostic('most in a frame, mm: ' + Object.entries(worst).map(([name, d]) => name + ' ' + (d * 1000).toFixed(0)).join(', '))
})

test('every move of the wardrobe runs without a jump', () => {
  assert.ok(Object.keys(MOVES).length <= 14)
  for (const weight of [-1, 0, 1]) for (const [name, [, doing]] of Object.entries(MOVES)) {
    const body = dog(weight)
    let was = null
    for (let i = 0; i < 700; i++) {
      body.update(DT, doing)
      const now = joints(body)
      if (was) now.forEach((v, j) => assert.ok(abs(v - was[j]) < limit(BONES[Math.floor(j / 3)][0]), `${name}: ${BONES[Math.floor(j / 3)][0]} at ${i}`))
      was = now
    }
  }
})

test('both paws are on the rope that is climbed', () => {
  for (const weight of [-1, 0, 1]) {
    const body = dog(weight), p = new Vector3(), doing = { climb: 1, rope: [0.03, 0.44], lean: [0.01, 0.06], span: 2.6, top: 2.6, up: 0 }
    let worst = 0, free = 0
    for (let i = 0; i < 300; i++) {
      const v = i < 40 ? 0 : i < 140 ? 1.05 : i < 200 ? 0 : -1.05
      doing.up += v * DT; doing.top = doing.span - doing.up
      body.update(DT, doing)
      if (i < 40) continue
      let on = 0
      for (const k of [0, 1]) {
        const reaching = ((doing.up / STROKE + k) % 2 + 2) % 2 > 1 && body.climbed > 0.05
        body.grasp(k, p)
        const down = (doing.top - p.y) / doing.span, off = hypot(p.x - doing.rope[0] - doing.lean[0] * down, p.z - doing.rope[1] - doing.lean[1] * down)
        if (reaching) continue
        on++; worst = max(worst, off)
      }
      if (!on) free++
    }
    assert.equal(free, 0, 'at least one paw always holds on')
    assert.ok(worst < 0.012, `a paw is ${worst} beside the rope at weight ${weight}`)
  }
})

test('everything that can be held has a grip and lies against the palm', () => {
  KINDS.forEach((kind, n) => {
    if (kind.worn) return assert.equal(CARRY[n], null)
    assert.ok(CARRY[n], kind.name)
    for (const weight of [-1, 0, 1]) for (const on of [false, true]) {
      const body = dog(weight)
      for (let i = 0; i < 90; i++) body.update(DT, { held: n, on })
      const { elements: e } = body.item.frame, palm = body.skeleton.out(BONE.handR, new Vector3().copy(body.skeleton.palms[1])), what = `${kind.name} ${on ? 'in use' : 'held'} at ${weight}`
      assert.equal(body.item.kind, n, what)
      assert.ok([...e].every(Number.isFinite), what)
      assert.ok(hypot(e[12] - palm.x, e[13] - palm.y, e[14] - palm.z) < 0.26, what + ' is out of the paw')
      assert.ok(e[13] > 0.2 && e[14] > 0, what + ' is behind the dog')
    }
  })
})

test('a jump coils up first and a harder landing squashes more', () => {
  const land = speed => {
    const t = new Trip(0)
    let height = 0, rise = speed, low = 1, coiled = false, most = 0, hips = 1
    for (let i = 0; i < 30; i++) t.step({})
    for (let i = 0; i < 90; i++) {
      height = max(0, height + rise * DT); rise = height ? rise - 12 * DT : 0
      t.step({ aloft: height > 0.06, high: height, rise })
      if (t.body.load) coiled ||= t.body.hop < 0
      if (!height) { low = min(low, t.body.squash[0]); hips = min(hips, t.body.skeleton.at[0].y) }
      most = max(most, height + t.body.hop)
    }
    return { low, coiled, most, hips }
  }
  const small = land(2.5), big = land(4.6)
  assert.ok(small.coiled && big.coiled)
  assert.ok(big.low < small.low - 0.02 && big.low > 0.7, `${small.low} ${big.low}`)
  assert.ok(small.hips > 0.24 && big.hips < small.hips - 0.03 && big.hips > 0.12, `hips at ${small.hips} and ${big.hips}`)
  assert.ok(big.most > 0.8, 'it still jumps as high as the walker')
})

test('the tail runs in a wave, each joint after the one before, and never through the floor', t => {
  const parts = ['tail', 'tailTip', 'tailEnd'], along = parts.map((_, k) => new Vector3(...TAIL[k + 1]).sub(new Vector3(...TAIL[k])).normalize())
  for (const [name, doing] of Object.entries({ walk: { pace: WALK }, run: { pace: RUN } })) {
    const trip = new Trip(0), swung = parts.map(() => [])
    for (let i = 0; i < 300; i++) {
      trip.step(doing)
      // How far each part points to the side.
      if (i >= 60) parts.forEach((bone, k) => swung[k].push(along[k].clone().applyQuaternion(trip.body.skeleton.turn[BONE[bone]]).x))
    }
    const mean = list => list.reduce((a, b) => a + b) / list.length, flat = swung.map(list => { const m = mean(list); return list.map(x => x - m) })
    const like = (a, b, late) => mean(a.slice(0, 200).map((x, i) => x * b[i + late])), delay = (a, b) => [...Array(14).keys()].reduce((best, late) => like(a, b, late) > like(a, b, best) ? late : best, 0)
    const late = [delay(flat[0], flat[1]), delay(flat[1], flat[2])]
    t.diagnostic(`${name}: ${late} frames later from joint to joint`)
    assert.ok(late.every(n => n > 0 && n < 12), `${name}: ${late}`)
    assert.ok(flat.every(list => max(...list) - min(...list) > 0.12), name + ': the tail hangs still')
  }
  const { body } = new Trip(0), tip = new Vector3()
  for (let i = 0, height = 1.2, rise = -4; i < 90; i++) {
    height = max(0, height + rise * DT); rise = height ? rise - 12 * DT : 0
    body.update(DT, { aloft: height > 0.06, high: height, rise, low: i > 60 ? 1 : 0 })
    assert.ok(body.skeleton.out(BONE.tailEnd, tip.fromArray(TAIL[3])).y > 0.03, `the tail is ${tip.y} above the floor`)
  }
})

test('in the air both arms are never straight out to the sides', t => {
  const out = (body, k) => {
    const arm = body.skeleton.at[BONE['arm' + 'LR'[k]]], hand = body.skeleton.at[BONE['hand' + 'LR'[k]]]
    return abs(hand.x - arm.x) / hand.distanceTo(arm)
  }
  // From the ground up at `rise` m/s, or off a cliff `from` metres high.
  const leap = (pace, rise, from, weight) => {
    const trip = new Trip(weight)
    let high = from, v = rise, most = 0
    for (let i = 0; i < 40; i++) trip.step({ pace })
    for (let after = 0; after < 40;) {
      if (high > 0) { v -= 12 * DT; high = max(0, high + v * DT) } else after++
      trip.step({ pace, aloft: high > 0, high, rise: high > 0 ? v : 0 })
      most = max(most, min(out(trip.body, 0), out(trip.body, 1)))
    }
    return most
  }
  for (const [name, pace, rise, from] of [['jump', 0, 4.6, 0.01], ['walking jump', WALK, 4.6, 0.01], ['running jump', RUN, 4.6, 0.01], ['long fall', 0, 0, 5], ['running fall', RUN, 0, 5]]) for (const weight of [-1, 0, 1]) {
    const most = leap(pace, rise, from, weight)
    if (!weight) t.diagnostic(`${name}: the arms point at most ${(Math.asin(most) * 180 / PI).toFixed(0)} degrees sideways`)
    assert.ok(most < 0.77, `${name} at ${weight}: ${most}`)
  }
})

test('looking round moves the head, and the feet only when the neck has had enough', () => {
  for (const side of [1, -1]) {
    const trip = new Trip(0), hips = () => trip.yaw - trip.body.hipYaw, chest = () => trip.yaw - trip.body.chestYaw, head = () => trip.yaw - trip.body.headYaw
    for (let i = 0; i < 120; i++) trip.step({ calm: true })
    const from = [hips(), chest(), head()], soles = trip.soles().flat(2)
    // 63 degrees in half a second, then a look at it.
    for (let i = 0; i < 90; i++) {
      trip.step({ calm: true }, i < 30 ? side * 2.2 : 0)
      assert.ok(trip.soles().flat(2).every((p, j) => abs(p - soles[j]) < 0.004) && trip.body.feet.every(f => !f.swing), 'the feet stay')
      assert.ok(abs(hips() - from[0]) < 0.12, 'the hips stay, but for shifting the weight')
    }
    assert.ok(abs(head() - from[2]) > 1 && abs(chest() - from[1]) > 0.15 && abs(chest() - from[1]) < 0.5, `head ${head() - from[2]}, chest ${chest() - from[1]}`)
    // A little more, and it turns round on its feet.
    let steps = 0, was = false
    for (let i = 0; i < 90; i++) { trip.step({ calm: true }, i < 15 ? side * 2.2 : 0); const now = trip.body.feet.some(f => f.swing); if (now && !was) steps++; was = now }
    assert.ok(steps > 1 && abs(trip.body.twist) < 0.15, `${steps} steps, ${trip.body.twist} left`)
  }
  for (const pace of [WALK, RUN]) {
    const trip = new Trip(0)
    for (let i = 0; i < 60; i++) trip.step({ pace })
    for (let i = 0; i < 12; i++) trip.step({ pace }, 3)
    assert.ok(trip.body.headYaw < 0.1 + abs(trip.body.facing) && abs(trip.body.facing) > 0.2, 'the head leads a turn')
  }
})

test('no two dogs and no two moments are the same, and calm is calmer', () => {
  const path = (seed, calm) => { const b = dog(0, seed), out = []; for (let i = 0; i < 1200; i++) { b.update(DT, { calm }); out.push(b.skeleton.at[BONE.head].x, b.skeleton.at[BONE.tailTip].x) } return out }
  const a = path(0.1), b = path(0.9), quiet = path(0.1, true), range = list => max(...list) - min(...list)
  assert.ok(a.some((v, i) => abs(v - b[i]) > 0.01))
  assert.ok(range(a.filter((_, i) => i % 2 === 1)) > 2 * range(quiet.filter((_, i) => i % 2 === 1)))
})

test('what a walker does can be sent as plain data', () => {
  const items = stock(), walker = new Walker(new Float32Array(socketWalls())), hand = new Hand(items, walker.walls), doing = new Doing(), eye = new Vector3(), body = dog(), twin = dog()
  const acts = new Set()
  for (let i = 0; i < 400; i++) {
    walker.crouch = i > 300; walker.sprint = i > 100 && i < 200 ? 1 : 0
    if (i === 150) walker.jump = true
    walker.update(DT, i > 250 ? 1 : 0, i > 30 && i < 260 ? 1 : 0, 0.01)
    hand.held = i < 20 ? null : i < 60 ? items.find(o => o.kind === ROCK) : i < 90 ? items.find(o => o.kind === LIGHTER) : i < 200 ? items.find(o => o.kind === CORN) : null
    if (i === 120) hand.held.bites++
    const d = doing.read(walker, hand, DT), sent = JSON.parse(JSON.stringify(d))
    deepEqual(sent, d) // not the strict one: for it 0 is not -0
    if (d.act) acts.add(d.act)
    body.update(DT, d); twin.update(DT, sent)
  }
  assert.deepEqual(joints(body), joints(twin))
  for (const act of ['take', 'swap', 'bite', 'drop']) assert.ok(acts.has(act), act)
  assert.ok(JSON.stringify(doing.read(walker, hand, DT)).length < 900)
})

test('a stop runs on a little and then stands: no wobbling like jelly', t => {
  for (const pace of [WALK, RUN]) {
    const b = dog(), at = []
    let v = pace
    for (let i = 0; i < 150; i++) b.update(DT, { pace, yaw: 0 }, [0, pace * DT])
    for (let i = 0; i < 100; i++) { v = v < 0.05 ? 0 : v * 0.8; b.update(DT, { pace: v, yaw: 0 }, [0, v * DT]); at.push(spot(b, 'chest', 0, 0.2, 0).z) }
    // Swings of more than a centimetre, one way or the other, once it stands.
    let low = at[12], high = at[12], dir = 0, swings = 0
    for (const z of at.slice(12)) {
      if (dir >= 0 && z < high - 0.01) { if (dir) swings++; dir = -1; low = z }
      if (dir <= 0 && z > low + 0.01) { if (dir) swings++; dir = 1; high = z }
      low = min(low, z); high = max(high, z)
    }
    const on = max(...at) - at.at(-1)
    t.diagnostic(`pace ${pace}: runs on ${(on * 100).toFixed(1)} cm, ${swings} swings back`)
    assert.ok(on > 0.015 && on < 0.09, 'it still gives a little: ' + on)
    assert.ok(swings <= 1, 'it comes back once: ' + swings)
    assert.ok(max(...at.slice(45).map(z => abs(z - at.at(-1)))) < 0.03, 'after three quarters of a second it stands')
  }
})
test('under a canopy both paws hold the straps', () => {
  for (const weight of [-1, 0, 1]) {
    const b = dog(weight), p = new Vector3()
    for (let i = 0; i < 120; i++) b.update(DT, { sky: 2, aloft: true, rise: -0.5, nod: 0.1 })
    for (const k of [0, 1]) { b.grasp(k, p); assert.ok(hypot(p.x - PAW[0] * (k ? -1 : 1), p.y - PAW[1], p.z - PAW[2]) < 0.025, `${p.toArray()} at weight ${weight}`) }
  }
})
test('in a sprint no elbow comes up behind the back', () => {
  for (const weight of [-1, 0, 1]) {
    const t = new Trip(weight, 0.4), { skeleton } = t.body; let back = 0, ahead = 0
    for (let i = 0; i < 240; i++) {
      t.step({ pace: RUN })
      if (i < 90) continue
      for (const s of ['L', 'R']) {
        const a = skeleton.at[BONE['arm' + s]], b = skeleton.at[BONE['fore' + s]], up = (b.y - a.y) / a.distanceTo(b)
        assert.ok(b.z > a.z || up < -0.25, `elbow as high as the shoulder: ${up.toFixed(2)}`)
        back = min(back, b.z - a.z); ahead = max(ahead, b.z - a.z)
      }
    }
    assert.ok(back < -0.05 && ahead > 0.02, `the arms still pump, ${back.toFixed(2)} to ${ahead.toFixed(2)}`)
  }
})
// How far the wrist is bent, and how much higher the elbow is than the shoulder.
function arm(b, k) {
  const { at, turn } = b.skeleton, s = 'LR'[k], [a, f, h] = ['arm', 'fore', 'hand'].map(n => at[BONE[n + s]])
  const toes = new Vector3(HAND.toes[0] * (k ? -1 : 1), HAND.toes[1], HAND.toes[2]).applyQuaternion(turn[BONE['hand' + s]])
  return { bent: h.clone().sub(f).angleTo(toes) * 180 / PI, raised: f.y - a.y, shoulder: a }
}
// How far a point is from the head, negative inside it.
const clear = (b, p) => { const h = b.skeleton.in(BONE.head, p.clone()); return head(abs(h.x), h.y, h.z) }
test('swimming, no wrist looks broken, no elbow is above the shoulder and no paw behind the back', () => {
  for (const weight of [-1, 0, 1]) for (const pace of [0, 1.2, 1.7, 2.7]) {
    const b = dog(weight), p = new Vector3(), way = [9, -9]
    for (let i = 0; i < 240; i++) {
      b.update(DT, { swim: 1, wet: 1, pace })
      if (i < 90) continue
      for (const k of [0, 1]) {
        const { bent, raised, shoulder } = arm(b, k), at = `at ${pace} m/s and weight ${weight}`
        b.grasp(k, p)
        assert.ok(bent < 50, `the wrist is bent ${bent.toFixed(0)} degrees ${at}`)
        assert.ok(raised < 0.01, `the elbow is ${raised.toFixed(3)} above the shoulder ${at}`)
        assert.ok(p.z > shoulder.z - 0.08, `a paw is ${(shoulder.z - p.z).toFixed(3)} behind the shoulder ${at}`)
        assert.ok(clear(b, p) > 0.02, `a paw is in the head ${at}`)
        if (!k) { way[0] = min(way[0], p.z - shoulder.z); way[1] = max(way[1], p.z - shoulder.z) }
      }
    }
    if (pace > 1.5) assert.ok(way[1] - way[0] > 0.1, 'the paws pull through the water')
  }
})
test('up a rope the legs draw up and push, and up on an edge nothing goes through the head', () => {
  const b = dog(), p = new Vector3(), hips = [9, -9], d = { climb: 1, rope: [0, 0.44], lean: [0, 0], span: 9, top: 7, up: 2 }
  for (let i = 0; i < 180; i++) {
    d.up += 1.05 * DT; d.top = d.span - d.up; b.update(DT, d)
    if (i < 60) continue
    const y = b.skeleton.at[0].y - min(...b.feet.map(f => f.y)); hips[0] = min(hips[0], y); hips[1] = max(hips[1], y)
    for (const k of [0, 1]) { b.grasp(k, p); assert.ok(clear(b, p) > 0.02 && arm(b, k).bent < 50, 'a paw at the rope') }
  }
  assert.ok(hips[1] - hips[0] > 0.08, `the knees come up ${hips}`)
  for (const high of [0.4, 0.7, 1, 1.15]) {
    const b = dog(), soft = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t) }
    for (let i = 0; i < 30; i++) b.update(DT, { aloft: true, high: 0.3 })
    for (let t = 0; t < 1; t += DT / HEAVE) {
      b.update(DT, { climb: 3, aloft: true, top: high * (1 - soft(t / 0.75)) })
      for (const k of [0, 1]) { b.grasp(k, p); assert.ok(clear(b, p) > 0.02 && arm(b, k).bent < 65, `a paw on an edge of ${high} m`) }
    }
  }
})

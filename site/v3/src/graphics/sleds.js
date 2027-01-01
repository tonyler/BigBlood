import { Matrix4, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { shade } from '../world/craft.js'
import { Kit } from '../world/kit.js'
import { VERGE, ground } from '../world/slopes.js'
import { both, paw } from './truck.js'
import { geometry } from './built.js'

// What one sees of Avalanche Run besides its mountain: the sleds, and the snow that comes down behind them.
const { sin, cos, PI, random, min, max, abs, hypot, floor } = Math
const ASH = 'planks d8ae78', OAK = 'grain 8a5a38', STEEL = 'metal a4aab2', BRASS = 'metal d9b04a', CREAM = 'f8ecd2', ROPE = 'cloth c9b083'

// ---- The sleds ------------------------------------------------------------------
// Bent ash on iron, as they stand along the wall of the lodge, only longer. Looks along z, like the karts, and is turned round with them.
export const sledge = coat => k => {
  const C = coat, D = shade(coat, 0.72)
  both(s => {
    // A runner, bent up in front and tied back to the deck; iron below it.
    const line = [[-0.78, 0.075], [-0.7, 0.05], [0.42, 0.05], [0.62, 0.085], [0.78, 0.18], [0.86, 0.31], [0.83, 0.42], [0.74, 0.46]], x = s * 0.27
    for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]]; k.bar([x, a[1], a[0]], [x, b[1], b[0]], 0.026, OAK, 7); if (i < 5) k.bar([x, a[1] - 0.03, a[0]], [x, b[1] - 0.03, b[0]], 0.014, STEEL, 5); if (i) k.ball(x, a[1], a[0], 0.026, OAK, { sides: 7 }) }
    k.ball(x, 0.46, 0.74, 0.036, BRASS, { sides: 9 })
    for (const z of [-0.52, -0.04, 0.4]) k.bar([x, 0.05, z], [s * 0.235, 0.17, z], 0.024, OAK, 6)
    k.bar([s * 0.235, 0.175, 0.4], [x, 0.3, 0.855], 0.014, OAK, 6)
    // The deck: two painted slats outside, and what holds the back.
    k.box(s * 0.215, 0.165, -0.1, 0.12, 0.032, 1.28, C, { bevel: 0.012 }).box(s * 0.215, 0.1965, -0.1, 0.018, 0.004, 1.16, CREAM, { bevel: 0 })
    k.bar([s * 0.215, 0.18, -0.66], [s * 0.235, 0.52, -0.78], 0.019, OAK, 6).ball(s * 0.235, 0.525, -0.78, 0.028, BRASS, { sides: 8 })
    // Reins, from the horns to the bar in one's paws.
    k.bar([x, 0.45, 0.76], [s * 0.2, 0.4, 0.5], 0.009, ROPE, 5).bar([s * 0.2, 0.4, 0.5], [s * 0.15, 0.43, 0.24], 0.009, ROPE, 5)
  })
  for (const t of [-1, 0, 1]) k.box(t * 0.095, 0.165, -0.1, 0.075, 0.03, 1.2, ASH, { bevel: 0.01 })
  for (const z of [-0.52, -0.04, 0.4]) k.box(0, 0.135, z, 0.5, 0.032, 0.06, OAK, { bevel: 0.01 })
  k.bar([-0.27, 0.31, 0.855], [0.27, 0.31, 0.855], 0.02, OAK, 7)
  // A cushion, and a low back of two bent slats.
  k.box(0, 0.185, -0.27, 0.36, 0.045, 0.4, 'cloth ' + D, { bevel: 0.02 })
  k.box(0, 0.3, -0.716, 0.44, 0.075, 0.026, C, { bevel: 0.01, tip: -18 }).box(0, 0.42, -0.756, 0.46, 0.085, 0.026, ASH, { bevel: 0.01, tip: -18 })
  // The shield in front, with the paw of the house, and a lantern behind for whoever comes after.
  k.within(0, 0.37, 0.8, 0, k => { k.board([[-0.2, -0.13], [0.2, -0.13], [0.23, 0.05], [0.15, 0.15], [-0.15, 0.15], [-0.23, 0.05]], -0.012, 0.012, C); k.within(0, 0, 0.013, 0, () => { k.drum(0, 0, 0, 0.1, 0.006, CREAM, { sides: 18, bevel: 0 }); k.within(0, 0.007, 0, 0, () => paw(k, 0.07, D, CREAM)) }, { tip: 90 }) }, { tip: -20 })
  k.bar([0, 0.45, -0.77], [0, 0.45, -0.86], 0.01, STEEL, 5).drum(0, 0.3, -0.86, 0.04, 0.016, STEEL, { sides: 8, bevel: 0 }).drum(0, 0.316, -0.86, 0.031, 0.09, 'glow ffb45a', { sides: 8, bevel: 0 }).lathe(0, 0.406, -0.86, [[0.045, 0], [0.018, 0.035], [0, 0.04]], STEEL, { sides: 8 })
}
// What the paws hold on to: a bar of ash with wool at both ends.
export const BAR = [0, 0.43, -0.22]
export const reins = k => { k.bar([-0.2, 0, 0], [0.2, 0, 0], 0.015, OAK, 7).bar([0, 0, 0], [0, -0.23, 0.13], 0.017, OAK, 6); both(s => k.bar([s * 0.12, 0, 0], [s * 0.21, 0, 0], 0.022, 'cloth c23a34', 7).ball(s * 0.215, 0, 0, 0.024, BRASS, { sides: 7 })) }

// ---- The avalanche ----------------------------------------------------------------
// Lumps of snow that tumble over each other as wide as the run, the big ones behind; between them flies the powder. Where its front
// is, the game knows, and how far a lump has rolled follows from that alone.
const SNOW = ['plaster f7faff', 'plaster eef4fd', 'plaster dfe9f8']
const lump = seed => {
  const k = new Kit()
  let n = seed * 97.3; const rnd = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647
  k.ball(0, 0, 0, 0.78, SNOW[2], { sides: 10 })
  for (let i = 0; i < 13; i++) { const y = 1 - (i + 0.5) / 6.5, a = i * 2.39996 + seed, r = Math.sqrt(1 - y * y), q = 0.34 + 0.2 * rnd(), out = 0.98 - q * 0.75; k.ball(sin(a) * r * out, y * out, cos(a) * r * out, q, SNOW[i % 3], { sides: 8 }) }
  return geometry(k)
}
// [how far behind the front, where across from -1 to 1, how big]
const HEAP = [[1.2, -0.72, 1.7], [0.6, -0.36, 2.1], [0, 0.04, 2.3], [0.8, 0.42, 1.9], [1.4, 0.78, 1.8], [4.4, -0.9, 2.8], [3.8, -0.52, 3.4], [3.4, -0.12, 3.7], [3.9, 0.3, 3.3], [4.2, 0.66, 3.6], [5, 0.98, 2.7], [8.4, -0.62, 4.6], [8, 0.02, 5], [8.8, 0.6, 4.7],
  // And a few that have run away from it: they hop past whoever is just about to be caught.
  [-7, 0.3, 0.6], [-11, -0.34, 0.46], [-17, 0.12, 0.38], [-23, -0.16, 0.3]]
const SEEN = 330                                             // metres from where one no longer sees it
const m = new Matrix4(), q = new Quaternion(), axis = new Vector3(), at = new Vector3(), size = new Vector3(), G = {}
// On the mountain, `s` metres along the run and so far across it that 1 is the wall of snow.
const lies = (way, s, over) => { const { list, step } = way, i = max(0, min(list.length - 1.001, s / step)), a = list[floor(i)], b = list[floor(i) + 1], t = i % 1, off = over * (a.half + VERGE + 1.5), fx = a.fx + (b.fx - a.fx) * t, fz = a.fz + (b.fz - a.fz) * t, x = a.x + (b.x - a.x) * t - fz * off, z = a.z + (b.z - a.z) * t + fx * off; return [x, ground(way, x, z, G).y, z, fx, fz] }
export class Avalanche {
  constructor(add) { const shapes = [1, 2, 3].map(lump); this.lumps = HEAP.map((h, i) => add(shapes[i % 3], i < 11)) }
  update(game, eye) {
    const { way } = game.stage, s = game.snow, near = lies(way, s, 0), seen = hypot(near[0] - eye.x, near[2] - eye.z) < SEEN
    this.lumps.forEach((mesh, i) => {
      mesh.visible = seen; if (mesh.shade) mesh.shade.visible = seen
      if (!seen) return
      // Each one surges a little on its own, so that the front is never a straight line.
      const [behind, over, r] = HEAP[i], runs = behind < -2, on = s - behind + (runs ? 2 : 1.1) * sin(s * 0.13 + i * 2.1), [x, y, z, fx, fz] = lies(way, on, over + 0.05 * sin(s * 0.09 + i)), big = r * (0.9 + 0.14 * sin(s * 0.21 + i * 1.7))
      // It rolls over the axis that lies across its way.
      q.setFromAxisAngle(axis.set(fz, 0, -fx), -(on / r) % (2 * PI))
      mesh.matrix.copy(m.compose(at.set(x, y + big * 0.52 + (runs ? big * 2.2 * abs(sin(on * 0.42 + i)) : 0), z), q, size.set(big, big * 0.92, big)))
    })
  }
}
let owed = 0, wind = 0
export function powder(traces, game, eye, dt) {
  const { way } = game.stage, s = game.snow, [x, , z] = lies(way, s, 0), far = hypot(x - eye.x, z - eye.z)
  if (far > 120 || !game.racing) return
  gust(traces, way, game.kart, s, dt)
  owed = min(6, owed + dt * 70)
  for (; owed > 1; owed--) {
    const over = random() * 2 - 1, back = random() * 7, [a, y, b, fx, fz] = lies(way, s + 1.5 - back, over)
    traces.cloud('snow', a, y + 0.4 + back * 0.55, b, 1, { v: [fx * 9, 1.4, fz * 9], wide: 0.7, size: 0.75 + 0.1 * back, rise: 1.8, life: 1.1 })
  }
}
// It pushes the air along in front of it: whoever has it close behind sees its powder blow past on both sides, the thicker the nearer it is.
const NEAR = 42
function gust(traces, way, k, s, dt) {
  const near = min(1, max(0, 1 - (k.s - s) / NEAR))
  wind = near ? min(8, wind + dt * 190 * near) : 0
  for (; wind > 1; wind--) {
    const side = random() < 0.5 ? -1 : 1, half = k.at.half, over = side * (0.9 + random() * (half - 2.2)) / (half + VERGE + 1.5), [a, y, b, fx, fz] = lies(way, k.s - 7 + random() * 12, over), v = 1.1 * abs(k.u) + 4 + 8 * random()
    traces.cloud('snow', a, y + 0.05 + 0.9 * random() ** 3, b, 1, { v: [fx * v, 0.1, fz * v], wide: 0.3, size: 0.12 + 0.34 * near * random(), rise: 0.7, life: 0.8, drag: 0.4 })
  }
}
// Snow off the runners: a fine veil when it runs straight, a fan when it slides or brakes, most of it in the deep.
export function plough(traces, k, slid) {
  const fast = min(1, abs(k.u) / 20), deep = k.grassy ?? 0, icy = k.at?.ice ?? 0, much = (0.12 + 0.6 * deep + (k.slide || slid ? 0.75 : 0) + (k.gas < 0 ? 0.6 : 0)) * fast * (1 - 0.7 * icy)
  if (k.ground === false) return
  for (const s of [-1, 1]) if (random() < much) traces.cloud('snow', ...k.spot(s * 0.27, 0.06, 0.5 + 0.3 * random()), 1, { v: [k.vx * 0.45 - sin(k.yaw + PI / 2) * (k.slide || 0) * 1.6, 0.5 + deep, k.vz * 0.45 + cos(k.yaw + PI / 2) * (k.slide || 0) * 1.6], wide: 0.08, size: 0.13 + 0.12 * deep, rise: 0.7, life: 0.55 + 0.3 * deep })
}

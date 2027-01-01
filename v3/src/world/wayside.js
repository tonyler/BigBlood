import { Kit } from './kit.js'
import { land } from './terrain.js'
import { HIGH } from './arenas.js'
import { bunting } from './craft.js'
import { STAND } from './raceway.js'

// What stands beside the races through open country (wild.js) while one is on: a start of logs and cloth, boards of wood where the
// road turns, something soft to run into, flags where the ground breaks off, and benches for those who came to watch.
// It stands where the land lies, not HIGH above it, and only beyond where anybody can drive: nobody runs through any of it.
const { sign, abs, atan2, cos, sin, floor, hypot, max, min, round, PI } = Math
const BEYOND = 0.95                                            // metres from where one can still drive to what stands beside it
export const POST = 'grain 6b4229', PLANK = 'planks b98a55', DARK = '3a2418', CREAM = 'fff3dc'
// Of each kind of country: its cloth, how its names are written, what lies in heaps at its bends, and what the board before a drop says.
export const LOOKS = {
  fields: { cloth: 'c8432f', font: 'farm', heap: 'hay', drop: 'BUMPS AHEAD\n(sorry, tractor)' },
  sands: { cloth: '2f7f93', font: 'carved', heap: 'stones', drop: 'ROAD ENDS\nRACE DOES NOT' },
  redwoods: { cloth: '2f6b4a', font: 'cave', heap: 'logs', drop: 'SCENIC SHORTCUT\n(down)' },
  snow: { cloth: 'c23a34', font: 'slab', heap: 'snow', drop: 'NO BRAKES\nBEYOND THIS POINT' }
}
export const HEAPS = {
  hay(k, rnd) {
    const one = (x, y, z, turn) => k.within(x, y, z, turn, k => { k.box(0, 0, 0, 1.3, 0.78, 0.9, 'grain dcb452', { bevel: 0.08 }); for (const s of [-0.36, 0.36]) k.box(s, -0.005, 0, 0.05, 0.795, 0.915, 'b5633f', { bevel: 0 }) })
    one(-0.7, 0, 0, rnd() * 8 - 4); one(0.7, 0, 0.05, rnd() * 8 - 4); if (rnd() < 0.6) one(0, 0.77, 0, rnd() * 16 - 8)
  },
  stones(k, rnd) {
    for (const [x, y] of [[-0.62, 0], [0.62, 0], [0.05, 0.6]]) if (!y || rnd() < 0.6) k.within(x, y, 0, rnd() * 12 - 6, k => k.box(0, 0, 0, 1.16, 0.6, 0.8, 'rock d9b678', { bevel: 0.05 }))
  },
  logs(k, rnd) {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) k.within((rnd() - 0.5) * 0.25, 0.23 + r * 0.38, (i - (2 - r) / 2) * 0.45, 90, k => k.drum(0, 0, -1.1, 0.225, 2.2, 'grain 7a5236', { tip: 90, sides: 9, bevel: 0 }).lathe(0, 0, 1.105, [[0.19, 0], [0, 0]], 'e0b880', { tip: 90, sides: 9 }).lathe(0, 0, -1.105, [[0.19, 0], [0, 0]], 'e0b880', { tip: -90, sides: 9 }))
  },
  snow(k, rnd) {
    k.within(0, -0.1, 0, rnd() * 20 - 10, k => { k.ball(-0.5, 0.18, 0, 0.62, 'plaster f4f8ff', { tall: 0.72 }).ball(0.55, 0.12, 0.05, 0.54, 'plaster f4f8ff', { tall: 0.7 }).ball(0.05, 0.42, 0, 0.44, 'plaster fbfdff', { tall: 0.75 }) })
  }
}
export const turnOf = s => atan2(-s.fx, -s.fz) * 180 / PI
// Where a point of something that stands at `s`, turned by `turn` degrees, is in the world.
export const turned = ({ x, z }, turn, a, b) => { const s = sin(turn * PI / 180), c = cos(turn * PI / 180); return [x + a * c + b * s, z - a * s + b * c] }
const beside = (s, q) => [s.x - s.fz * q, s.z + s.fx * q]
// Whether something `r` metres wide may stand there: clear of the whole of the road, not only of the part beside it.
const clear = (way, x, z, r) => way.list.every(s => hypot(s.x - x, s.z - z) > s.half + way.verge + r)
// How uneven it is under something, from its highest to its lowest corner.
const rough = spots => { const ys = spots.map(([x, z]) => land(x, z)); return [max(...ys), max(...ys) - min(...ys)] }

// Where the benches stand: two at the start, one below every drop worth the name and one at the sharpest bend.
export function benches(way) {
  const { list, many, step, verge, edges } = way, at = i => list[(round(i) % many + many) % many], got = []
  const seek = (from, reach, sides) => {
    for (let off = 0; off < reach; off += 3) for (const back of off ? [off, -off] : [0]) for (const o of sides) {
      const s = at(from + back / step), q = o * (s.half + verge + 1.4), [x, z] = beside(s, q), turn = atan2(-o * -s.fz, -o * s.fx) * 180 / PI, bx = -o * -s.fz, bz = -o * s.fx
      const corners = [-1, 0, 1].flatMap(a => [0, 1].map(b => [x + bz * a * STAND.long / 2 - bx * b * STAND.deep, z - bx * a * STAND.long / 2 - bz * b * STAND.deep])), [y, fall] = rough(corners)
      // Every one of its posts reaches the ground.
      const low = min(...[0, 1, 2, 3].flatMap(i => [-0.45, 0, 1.1, 2.2, 2.7].map(b => { const a = (i - 1.5) * STAND.long / 3; return land(x + bz * a - bx * b, z - bx * a - bz * b) })))
      if (fall > 1.6 || corners.some(([a, b]) => !clear(way, a, b, 0.6)) || got.some(g => hypot(g.x - x, g.z - z) < STAND.long + 1)) continue
      return got.push({ x, y: y + 0.05, z, turn, down: max(fall, y - low) + 0.45 })
    }
  }
  seek(8 / step, 40, [1]); seek(8 / step, 40, [-1])
  for (const e of edges) if (fallAt(way, e) > 6) seek(e + 46 / step, 50, [1, -1])
  let sharp = 0
  list.forEach((s, i) => { if (abs(s.bend) > abs(list[sharp].bend) && min(i, many - i) * step > 90) sharp = i })
  seek(sharp + 4, 30, [-sign(list[sharp].bend)])
  return got
}
// How far down it goes where the ground breaks off.
export function fallAt({ list, many, step }, e) { const i = round(e), a = list[(i + many - 2) % many].y, n = round(40 / step); let low = a; for (let j = 0; j < n; j++) low = min(low, list[(i + j) % many].y); return a - low }

export function bench(k, cloth, down) {
  const { long, rows } = STAND
  for (let r = 0; r < rows; r++) {
    k.box(0, 0.55 * (r + 1) - 0.09, -r * 1.1, long, 0.09, 1, PLANK, { bevel: 0.015 })
    k.box(0, 0.55 * r + 0.02, -r * 1.1 - 0.42, long, 0.4, 0.05, 'planks a8743f', { bevel: 0.01 })
  }
  for (let i = 0; i < 4; i++) for (let r = 0; r < rows; r++) k.bar([(i - 1.5) * long / 3.2, -down, -r * 1.1], [(i - 1.5) * long / 3.2, 0.55 * (r + 1) - 0.09, -r * 1.1], 0.07, POST, 6)
  for (const x of [-long / 2 + 0.2, long / 2 - 0.2]) for (const [z, h] of [[0.42, 3.5], [-2.7, 4.3]]) k.bar([x, -down, z], [x, h, z], 0.08, POST, 7)
  // A roof of cloth, in stripes, that hangs through a little.
  const n = 10, w = long / n
  for (let i = 0; i < n; i++) for (const [z0, z1, y0, y1] of [[0.62, -1.1, 3.42, 3.72], [-1.1, -2.85, 3.72, 4.34]]) { const x = (i - n / 2) * w, c = 'cloth ' + (i % 2 ? CREAM : cloth); k.face([x, y0, z0], [x + w, y0, z0], [x + w, y1, z1], [x, y1, z1], c).face([x, y1, z1], [x + w, y1, z1], [x + w, y0, z0], [x, y0, z0], c) }
  for (let i = 0; i < n * 2; i++) { const x = (i - n) * w / 2; k.board([[x, 3.44], [x + w / 2, 3.44], [x + w / 4, 3.2]], 0.615, 0.625, 'cloth ' + (floor(i / 2) % 2 ? CREAM : cloth)) }
}
// A flag as tall as three dogs, that stands in the wind.
const flag = (k, x, z, cloth, turn) => k.within(x, land(x, z), z, turn, k => {
  k.bar([0, -0.3, 0], [0, 4.2, 0], 0.045, POST, 6).ball(0, 4.24, 0, 0.08, 'metal d9b04a', { sides: 8 })
  const line = [[0.05, 1.1], [0.62, 1.25], [0.9, 2], [0.98, 3], [0.8, 3.75], [0.05, 4.15]]
  k.board(line, -0.012, 0.012, 'cloth ' + cloth).board([[0.05, 1.7], [0.86, 1.9], [0.93, 2.35], [0.05, 2.15]], -0.016, 0.016, 'cloth ' + CREAM)
})

// The gate at the start: two times three trunks, a cloth with a name and five lamps that count. `feet`: how high the ground lies left and right.
export function gate(k, { w, foot, top, cloth, font, name }) {
  ;[-1, 1].forEach(o => {
    // Three trunks lean together, tied with rope. Each goes down to its own ground.
    for (const [a, b] of [[0, 0.75], [0.62, -0.45], [-0.62, -0.45]]) k.bar([o * w + a, foot(o * w + a, b) - 0.4, b], [o * w + a * 0.12, top + 0.5, b * 0.12], 0.16, POST, 9)
    for (const h of [0, 0.09, 0.18]) k.lathe(o * w, top - 0.55 + h, 0, [[0.3, 0], [0.36, 0.04], [0.3, 0.09]], 'cloth d8b878', { sides: 12 })
    // Its own colours fly from the top.
    k.bar([o * w, top, 0], [o * w, top + 1.7, 0], 0.035, POST, 6).board([[0.04, top + 0.95], [1, top + 1.25], [0.04, top + 1.62]], -0.01, 0.01, 'cloth ' + cloth)
  })
  for (const h of [0, -1.5]) k.bar([-w - 0.5, top + h, 0], [w + 0.5, top + h, 0], 0.12, POST, 9)
  const wide = min(w * 2 - 1.2, 9.6)
  k.box(0, top - 1.4, 0, wide + 0.14, 1.3, 0.04, 'cloth ' + cloth, { bevel: 0.01 })
  for (const a of [0, 180]) k.within(0, top - 0.75, 0, a, k => k.sign(0, 0, 0.035, wide, 1.14, name.toUpperCase(), { as: 'cloth', font, paper: '#' + cloth, ink: '#' + CREAM }))
  for (let i = 0; i <= 12; i++) { const x = (i / 6 - 1) * wide / 2; for (const h of [-0.08, -1.42]) k.bar([x, top + h, 0], [x, top + h * 1.06 + 0.02, 0], 0.016, 'cloth d8b878', 5) }
  // Five lamps that count.
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.85; k.bar([x, top - 1.6, 0], [x, top - 1.82, 0], 0.012, DARK, 5).lathe(x, top - 1.96, 0, [[0.19, 0], [0.06, 0.12], [0.03, 0.15]], 'metal 5a5f66', { sides: 14 }).ball(x, top - 2, 0, 0.12, 'glow ffc93a', { sides: 12 }) }
}
// A board of three planks whose arrows point to the right, or with `o` = -1 to the left.
export function arrows(k, o, colour, rnd) {
  for (const q of [-0.62, 0.62]) k.bar([q, -0.5, -0.07], [q, 1.55, -0.07], 0.06, POST, 7)
  for (const h of [0.52, 0.86, 1.2]) k.box(0, h, 0, 1.7 + 0.05 * (rnd() - 0.5), 0.32, 0.06, PLANK, { bevel: 0.02 })
  for (const q of [-0.45, 0.1]) k.within(q + 0.17, 1.02, 0.035, 0, k => { const p = [[-0.17, 0.4], [0.08, 0.4], [0.34, 0], [0.08, -0.4], [-0.17, -0.4], [0.09, 0]].map(([a, b]) => [a * o, b]); k.board(o > 0 ? p : p.reverse(), 0, 0.012, colour) })
}

// The whole of it as one kit.
export function wayside(map, way, rnd) {
  const k = new Kit(), { list, many, step, verge, edges } = way, L = LOOKS[map.theme], C = L.cloth, at = i => list[(round(i) % many + many) % many], side = s => s.half + verge + BEYOND
  // ---- The start ----
  const s0 = list[0], w = side(s0), ends = [-1, 1].map(o => beside(s0, o * w)), feet = ends.map(([x, z]) => land(x, z)), top = max(...feet, land(s0.x, s0.z)) + 5.1
  k.within(s0.x, 0, s0.z, turnOf(s0), k => gate(k, { w, foot: (a, b) => land(...turned(s0, turnOf(s0), a, b)), top, cloth: C, font: L.font, name: map.name }))
  for (const o of [-1, 1]) for (const d of [-2.4, 2.4]) { const s = at(d / step), [x, z] = beside(s, o * (w + 0.3)); if (clear(way, x, z, 0.4)) k.within(x, land(x, z), z, turnOf(s) + 90, k => HEAPS[L.heap](k, rnd)) }
  // The line and the places, in chalk on whatever the ground is there.
  const chalk = (s, d, q0, q1, long, colour = 'f7f1e2') => { const p = (a, q) => { const x = s.x + s.fx * a - s.fz * q, z = s.z + s.fz * a + s.fx * q; return [x, land(x, z) + 0.03, z] }; k.face(p(d, q0), p(d, q1), p(d + long, q1), p(d + long, q0), colour) }
  for (let r = 0; r < 3; r++) for (let n = 0; n < 16; n++) chalk(s0, r * 0.5 - 0.75, (n / 8 - 1) * s0.half * 0.92, ((n + 1) / 8 - 1) * s0.half * 0.92, 0.5, (n + r) % 2 ? DARK : 'f7f1e2')
  for (let n = 0; n < 10; n++) { const far = -3.2 - n * 2.6, q = n % 2 ? 1.7 : -1.7, s = at((far + 1.15) / step); chalk(s, 0, q - 0.85, q, 0.1); chalk(s, 0, q, q + 0.85, 0.1); for (const o of [-0.8, 0.7]) chalk(s, -0.75, q + o, q + o + 0.1, 0.75) }
  // Little flags from pole to pole, on the way in.
  for (const o of [-1, 1]) {
    let last = null
    for (let n = 0; n < 5; n++) {
      const s = at((-6 - n * 6.5) / step), [x, z] = beside(s, o * w), y = land(x, z)
      if (!clear(way, x, z, 0.3)) { last = null; continue }
      k.bar([x, y - 0.3, z], [x, y + 2.7, z], 0.055, POST, 7).ball(x, y + 2.72, z, 0.075, 'cloth ' + C, { sides: 8 })
      if (last) bunting(k, last, [x, y + 2.6, z], { sag: 0.35, colours: [C, CREAM.slice(0, 6), 'e8b23c'] })
      last = [x, y + 2.6, z]
    }
  }
  // ---- Where it turns ----
  list.forEach((s, i) => {
    const b = abs(s.bend), o = -sign(s.bend)
    if (b < 1 / 34 || i % 4 || min(i, many - i) * step < 12) return
    const [x, z] = beside(s, o * side(s)), y = land(x, z), n = i / 4
    if (!clear(way, x, z, 0.7) || abs(y - s.y + HIGH) > 2.5) return
    // A heap only lies where it is about level.
    const rim = [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].map(([a, b]) => land(x + a, z + b))
    if (n % 2 || b < 1 / 24) { if (n % 2 && max(...rim) - min(...rim) < 0.7) k.within(x, y - 0.04, z, turnOf(s) + 90 + rnd() * 10 - 5, k => HEAPS[L.heap](k, rnd)); return }
    // It looks at those who come, and its arrows show the way out.
    k.within(x, y, z, atan2(o * s.fz - s.fx * 0.7, -o * s.fx - s.fz * 0.7) * 180 / PI, k => arrows(k, o, C, rnd))
  })
  // ---- Where the ground breaks off ----
  for (const e of edges) {
    const fall = fallAt(way, e), s = at(e - 1)
    for (const o of [-1, 1]) { const [x, z] = beside(s, o * side(s)); if (clear(way, x, z, 0.2)) flag(k, x, z, C, turnOf(s) + (o < 0 ? 180 : 0)) }
    if (fall < 6) continue
    // Word of it, in time.
    // Where both of its posts find level ground.
    const spots = [52, 48, 56, 44, 60, 40, 64, 36].flatMap(d => [1, -1].map(o => {
      const s = at(e - d / step), [x, z] = beside(s, o * (side(s) + 0.6)), turn = turnOf(s) + 180 + (o > 0 ? 18 : -18), feet = [-1.3, -1, 1, 1.3].map(q => land(...turned({ x, z }, turn, q, -0.09)))
      return { x, z, turn, feet, y: max(...feet), steep: max(...feet) - min(...feet), free: clear(way, x, z, 1.2) }
    })).filter(p => p.free), spot = spots.find(p => p.steep < 0.4) ?? spots.sort((a, b) => a.steep - b.steep)[0]
    if (spot) k.within(spot.x, spot.y, spot.z, spot.turn, k => {
      for (const q of [-1, 1]) k.bar([q, spot.feet[q < 0 ? 1 : 2] - spot.y - 0.5, -0.09], [q, 2.3, -0.09], 0.075, POST, 7)
      k.box(0, 1.02, 0, 2.7, 1.16, 0.08, PLANK, { bevel: 0.03 }).sign(0, 1.6, 0.05, 2.5, 1.02, L.drop, { as: 'burnt', font: L.font, paper: '#b98a55', ink: '#3a2418' })
    })
  }
  for (const { x, y, z, turn, down } of way.stands) k.within(x, y, z, turn, k => bench(k, C, down))
  return k
}

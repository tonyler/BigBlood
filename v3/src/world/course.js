// The Zoomie Run: an obstacle course on the field behind the cottage and the garage, soft and
// bright like a bouncy castle. This file is its plan, and builds all of it that stands still;
// game/course.js moves the rest and keeps the time, graphics/course.js draws what moves.
// Heights are metres above the field, which is flat and 1 metre above the sea.
const { sin, cos, PI, min, max } = Math
export const GROUND = 1
export const FIELD = [19.8, 125.5, 62, 152.5]                    // leaving it ends a run
const PINK = 'f2688f', SUN = 'ffc93a', TEAL = '2fb0a8', PLUM = '8a63d2', TANGO = 'f5813a', SKY = '4f9fe0', WHITE = 'fff8ea'

// Where a run goes back to: the middle of the flag's square, which way to look, and the square.
export const FLAGS = [
  { at: [41.4, 0.3, 129], yaw: PI / 2, on: [38.5, 126.5, 44, 131.5], pole: [39.1, 131] },
  { at: [57, 1.5, 140.2], yaw: PI, on: [54.5, 139.2, 59.5, 143.2], pole: [59, 139.7] },
  { at: [43.2, 3.9, 147], yaw: -PI / 2, on: [39.6, 144.5, 44.6, 149.5], pole: [44.1, 149] },
  { at: [29.4, 7.3, 147], yaw: -PI / 2, on: [26, 144, 31, 150], pole: [30.5, 149.5] }
]
export const START = 44.35                                       // the clock starts east of this
export const FINISH = { on: [20.4, 144.5, 24.6, 149.5], high: 9.2 }

// Platforms on the move: middle, height of the top, size, and where they are at second t.
export const FLOATS = [
  { at: [57, 1.4, 133.6], size: [1.9, 1.8], reach: [1.7, 0], colour: SKY, path: t => [1.6 * sin(t * 1.25), 0, 0] },
  { at: [57, 1.5, 136.7], size: [1.9, 1.8], reach: [1.7, 0], colour: PLUM, path: t => [-1.6 * sin(t * 1.25 + 0.9), 0, 0] },
  { at: [32.25, 4.9, 147], size: [2.1, 2.6], reach: [0, 0], colour: TANGO, path: t => [0, 1.2 * (1 - cos(t * 1.05)), 0] }
]
// The things that hit. Every one says where it is at second t.
export const SWEEPER = { at: [57.5, 1.3, 129], long: 2.2, high: 0.34, speed: 1.2, turn: t => t * 1.2 }
export const SWINGS = [52.1, 49.5, 46.9].map((x, i) => ({ at: [x, 3.9 + 3.45, 147], long: 2.95, ball: 0.42, angle: t => 0.92 * sin(t * 2.2 + i * 1.15), speed: t => 0.92 * 2.2 * cos(t * 2.2 + i * 1.15) }))
const EVERY = 2.6
// A fist out of a wall: 0 is in, 1 all the way out. It trembles before it comes.
const punch = p => p < 0.05 ? p / 0.05 : p < 0.2 ? 1 : p < 0.5 ? 1 - (p - 0.2) / 0.3 : p > 0.84 ? 0.05 * (0.5 + 0.5 * sin(p * 260)) : 0
export const FISTS = [[37.9, 1, 0], [35.2, -1, 0.45]].map(([x, side, late]) => ({ x, z: 147, side, high: 4.9, from: 1.62, far: 2.5, wide: 0.46, phase: t => ((t / EVERY + late) % 1 + 1) % 1, out: t => punch(((t / EVERY + late) % 1 + 1) % 1) }))

// A trampoline; whoever lands on it goes up again: 8.6 metres a second is three metres.
export function trampoline(k, x, y, z, w, d, speed = 8.6, high = 0.3) {
  k.within(x, y, z, 0, k => {
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) k.bar([s * (w / 2 - 0.08), 0, t * (d / 2 - 0.08)], [s * (w / 2 - 0.08), high - 0.05, t * (d / 2 - 0.08)], 0.03, 'metal 5b6670', 8)
      k.box(s * (w / 2 - 0.09), high - 0.09, 0, 0.18, 0.1, d, SKY, { bevel: 0.035 }).box(0, high - 0.09, s * (d / 2 - 0.09), w - 0.3, 0.1, 0.18, SKY, { bevel: 0.035 })
    }
    k.box(0, high - 0.06, 0, w - 0.32, 0.03, d - 0.32, '3a3548', { bevel: 0 })
    for (const s of [0.36, 0.2]) k.box(0, high - 0.029 + (0.36 - s) * 0.02, 0, w * s, 0.004, d * s, s > 0.3 ? SUN : '3a3548', { bevel: 0 })
    k.solid(-w / 2, -d / 2, w / 2, d / 2, 0, high)
    k.solids[k.solids.length - 1].bounce = speed
  })
}

// A soft block from the ground up, or a deck on fat legs, with a white rim to tell its edge.
function deck(k, x0, z0, x1, z1, top, colour, { legs = top > 2, thick = 0.42, from = 0 } = {}) {
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, low = legs ? top - thick : from
  k.box(x, low, z, w - 0.06, top - 0.1 - low, d - 0.06, colour, { bevel: 0.05 }).box(x, top - 0.13, z, w, 0.13, d, WHITE, { bevel: 0.05 }).box(x, top - 0.02, z, w - 0.24, 0.024, d - 0.24, colour, { bevel: 0 })
  k.solid(x0, z0, x1, z1, low, top)
  if (legs) for (const s of [-1, 1]) for (const t of d < 2 ? [0] : [-1, 1]) {
    const a = x + s * (w / 2 - 0.45), b = z + t * (d / 2 - 0.45)
    k.drum(a, 0, b, 0.2, low, WHITE, { sides: 14, bevel: 0 }).drum(a, 0, b, 0.34, 0.16, colour, { sides: 14, bevel: 0.05 }).solid(a - 0.17, b - 0.17, a + 0.17, b + 0.17, 0, low)
  }
}
// White arrows on the floor: this way.
export function arrows(k, x, y, z, turn, n = 2) {
  k.within(x, y + 0.004, z, turn, k => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(s * 0.2, 0, 0.55 * i - 0.27 * (n - 1), 0.62, 0.012, 0.17, WHITE, { bevel: 0, turn: s * 40 }) })
}
export function arch(k, x, y, z, turn, w, high, text, colour) {
  k.within(x, y, z, turn, k => {
    for (const s of [-1, 1]) {
      for (let i = 0, n = Math.round(high / 0.4); i < n; i++) k.drum(s * w / 2, i * high / n, 0, 0.17, high / n, i % 2 ? WHITE : colour, { sides: 14, bevel: 0.03 })
      k.solid(s * w / 2 - 0.15, -0.15, s * w / 2 + 0.15, 0.15, 0, high)
    }
    k.box(0, high - 0.02, 0, w + 0.5, 0.62, 0.3, colour, { bevel: 0.1 })
    for (const s of [0, 180]) k.within(0, high + 0.29, 0, s, k => k.sign(0, 0, 0.155, w + 0.1, 0.46, text, { as: 'cloth', font: 'block', paper: '#' + colour, ink: '#fff8ea' }))
  })
}
export const pole = (k, [x, z], y) => k.bar([x, y, z], [x, y + 1.5, z], 0.028, WHITE, 8).ball(x, y + 1.53, z, 0.055, SUN, { sides: 10 })

export function course(k) {
  k.within(0, GROUND, 0, 0, k => {
    // The way in, from the street between the cottage and the garage.
    k.within(38.95, 0, 109.9, 0, k => { k.bar([0, 0, 0], [0, 1.5, 0], 0.045, WHITE).box(0.7, 1.08, 0, 1.25, 0.36, 0.05, PINK, { bevel: 0.02 }); for (const s of [0, 180]) k.within(0.7, 1.26, 0, s, k => k.sign(0, 0, 0.03, 1.15, 0.28, 'ZOOMIE RUN', { as: 'cloth', font: 'block', paper: '#' + PINK, ink: '#fff8ea' })); k.solid(-0.06, -0.06, 0.06, 0.06, 0, 1.5) })
    arch(k, 41.25, 0, 125.4, 0, 4.4, 2.5, 'ZOOMIE RUN', PINK)
    for (const [z, n] of [[111.6, 2], [116.5, 2], [121.5, 2]]) arrows(k, 41.25, 0.004, z, 180, n)
    // Four blocks, and the plate with the sweeping bar.
    deck(k, 38.5, 126.5, 44, 131.5, 0.3, SUN); arrows(k, 42.4, 0.3, 129, -90)
    k.box(44 - 0.35, 0.3, 129, 0.16, 0.006, 4.7, 'checks fff8ea 5', { bevel: 0 })
    deck(k, 45.15, 127.5, 46.65, 129, 0.6, PINK); deck(k, 48.1, 128.8, 49.6, 130.3, 0.9, TEAL); deck(k, 51.1, 127.4, 52.6, 128.9, 1.2, PLUM)
    deck(k, 54.4, 126.5, 60, 131.5, 1.3, TANGO)
    k.drum(SWEEPER.at[0], 1.3, SWEEPER.at[2], 0.24, 0.2, WHITE, { sides: 18 }).solid(SWEEPER.at[0] - 0.16, SWEEPER.at[2] - 0.16, SWEEPER.at[0] + 0.16, SWEEPER.at[2] + 0.16, 1.3, 1.95)
    arrows(k, 58.9, 1.3, 130.6, 180, 1); arrows(k, 55.4, 1.3, 130.6, 180, 1)
    // Past the two floats: the first flag, and up.
    deck(k, 54.5, 139.2, 59.5, 143.2, 1.5, SUN)
    trampoline(k, 57, 1.5, 142.3, 2.6, 1.5, 8.9, 0.2)
    deck(k, 54.6, 144.5, 59.6, 149.5, 3.9, PINK); arrows(k, 55.6, 3.9, 147, 90)
    // The beam under the swinging balls.
    deck(k, 44.6, 146.35, 54.6, 147.65, 3.9, SKY, { thick: 0.34 })
    for (const { at: [x, y, z] } of SWINGS) {
      for (const s of [-1, 1]) { k.bar([x, 0, z + s * 3.1], [x, y, z + s * 0.5], 0.075, WHITE, 10); for (let i = 0; i < 5; i++) { const a = 0.1 + i * 0.2, at = q => [x, y * q, z + s * (3.1 - 2.6 * q)]; k.bar(at(a), at(a + 0.09), 0.08, PLUM, 10) } }
      k.box(x, y - 0.1, z, 0.26, 0.26, 1.3, PLUM, { bevel: 0.08 })
    }
    deck(k, 39.6, 144.5, 44.6, 149.5, 3.9, SUN); arrows(k, 40.8, 3.9, 147, 90)
    // A step up, between the fists.
    deck(k, 33.4, 145.6, 39.6, 148.4, 4.9, TEAL)
    for (const f of FISTS) {
      const z = f.z + f.side * (f.from + 0.55)
      k.box(f.x, 4.35, z, 1.2, 1.55, 0.9, PINK, { bevel: 0.1 }).box(f.x, 4.98, z - f.side * 0.46, 0.94, 0.8, 0.02, '3a3548', { bevel: 0 })
      k.drum(f.x, 0, z, 0.2, 4.4, WHITE, { sides: 14, bevel: 0 }).drum(f.x, 0, z, 0.34, 0.16, PINK, { sides: 14, bevel: 0.05 }).solid(f.x - 0.17, z - 0.17, f.x + 0.17, z + 0.17, 0, 4.4)
      k.solid(f.x - 0.6, z - 0.45, f.x + 0.6, z + 0.45, 4.35, 5.9)
      for (const s of [-1, 1]) k.box(f.x + s * 0.52, 4.9, f.z, 0.06, 0.006, 2.5, WHITE, { bevel: 0 })
    }
    // Off the lift: the tower, two steps, the finish and the big trampoline.
    for (const s of [-1, 1]) k.bar([32.25, 0, 147 + s * 1.6], [32.25, 7.9, 147 + s * 1.6], 0.07, 'metal c9d2d8', 10)
    k.bar([32.25, 7.9, 145.4], [32.25, 7.9, 148.6], 0.07, 'metal c9d2d8', 10)
    deck(k, 26, 144, 31, 150, 7.3, PLUM); deck(k, 26, 146.1, 27.6, 147.9, 8.3, TANGO, { legs: false, from: 7.3 })
    deck(k, 20.4, 144.5, 24.6, 149.5, 9.2, SUN); arrows(k, 29.2, 7.3, 147, 90, 2)
    arch(k, 24.3, 9.2, 147, 90, 3.8, 2.2, 'FINISH', PINK)
    trampoline(k, 21.7, 9.2, 147, 2, 2, 15.5, 0.3)
    FLAGS.forEach(f => pole(k, f.pole, f.at[1]))
    ;[[20.7, 144.8], [20.7, 149.2], [23.9, 149.2]].forEach(([x, z], i) => k.bar([x, 9.2, z], [x, 10.6, z], 0.02, WHITE, 6).ball(x, 10.85, z, 0.24, [TEAL, PINK, SKY][i], { tall: 1.15 }))
    // Three parachutes for the way down.
    k.box(22.4, 9.2, 144.95, 1.7, 0.22, 0.5, 'planks b98a55').solid(21.55, 144.7, 23.25, 145.2, 9.2, 9.42)
    for (const x of [21.85, 22.4, 22.95]) k.ware(7, x, 9.44, 144.95)
  })
}

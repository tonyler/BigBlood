// The Top of the Top: the one mountain higher than all the others, and the only one that nobody climbs alone.
// Up to the camp on its shoulder there is a way for everybody. Over it stands the horn: sides too steep for any
// paw, one narrow way once round it, and four walls of rock across that way, a little higher than one dog can
// reach. With a friend to stand on and a rope to let down they are easy. Whoever slips slides all the way down.
// Plain numbers and formulas only: the land, the walkers, the referee and the picture read the same.
const { abs, cos, floor, hypot, max, sin, PI } = Math
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = t => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x) }

// x, z, how high, how wide its top and its foot.
export const SUMMIT = [-243, -900, 158, 9, 130]
const [X, Z, HIGH, TOP, FOOT] = SUMMIT
// Three rocks lean together at the top, and between them it goes down.
export const HIGH_HOLE = [X + 3.2, Z + 2.2]
export const BASE = 84, RIM = 56         // the horn begins at that height, so far from the middle
const FAR = 64, TURN = -PI / 4           // the camp: how far out, and on which side
export const CAMP = [X + FAR * sin(TURN), Z - FAR * cos(TURN), 7, BASE]
export const STEP = 2.45, TALL = 2.4     // how much higher the way goes on behind a wall, and how high that is to climb
const OUT = 60, IN = 15                  // the way begins and ends so far from the middle
const RISE = (HIGH - BASE - 4 * STEP) / (2 * PI)

// The way up the horn at an angle `a` past the camp, 0 to one full turn: how far from the middle, and how high.
export const winding = a => { const t = a / (2 * PI); return [OUT + (IN - OUT) * t, BASE + RISE * a + STEP * WALLS.reduce((n, w) => n + (a > w.a ? 1 : 0), 0)] }
export const spot = (a, d) => [X + d * sin(TURN - a), Z - d * cos(TURN - a)]
// The walls stand where the way runs straight along x or z: west, south, east and north of the middle.
export const WALLS = [0, 1, 2, 3].map(k => ({ a: PI / 4 + k * PI / 2 }))
for (const w of WALLS) {
  const [d] = winding(w.a), [x, z] = spot(w.a, 1), out = [x - X, z - Z].map(Math.round), on = spot(w.a + 0.01, 1), go = [on[0] - x, on[1] - z].map(v => Math.sign(Math.round(v * 200)))
  const high = BASE + RISE * w.a + STEP * WALLS.indexOf(w)
  // Where the way steps up, how high it lies two metres before that, where the wall begins, how high its top, how high the
  // way lies again behind it; the way out from the mountain and the way on.
  Object.assign(w, { d, x: X + out[0] * d, z: Z + out[1] * d, low: high - 2 * RISE / d, top: high - 2 * RISE / d + TALL, on: high + STEP + 2.6 * RISE / d, out, go })
}

// Both ways as bends for lands.js: x, z and height. The first is a road, more than half round the foot; the other is cut close.
export const ROAD = [[-300, -676, 24], [-262, -700, 24], [-250, -740, 24.5]]
for (let k = 0; k <= 24; k++) { const t = k / 24, a = PI - 2 * PI * 0.625 * t, d = FOOT - 2 + (FAR - FOOT + 2) * t; ROAD.push([X + d * sin(a), Z - d * cos(a), 26 + (BASE - 26) * t]) }
export const TRACK = [[CAMP[0], CAMP[1], BASE]]
{
  const at = a => { const [d, y] = winding(a); TRACK.push([...spot(a, d), y]) }
  for (let k = 1; k <= 72; k++) {
    const a = k / 72 * 2 * PI
    if (k % 18 === 9) { at(a - 0.004); at(a + 0.004) } else at(a)
  }
  TRACK.push([...spot(2 * PI, 7), HIGH])
}
// The mountain without its ways, `d` metres from the middle. `crag`: two rolls of noise, -1 to 1.
export const horn = (d, big, small) => d < RIM
  ? HIGH - (HIGH - BASE) * clamp((d - TOP + 1) / (RIM - TOP + 1), 0, 1) + smooth((d - TOP) / 14) * (4 * big + 2 * small)
  : BASE - (BASE - 26) * clamp((d - RIM) / (FOOT - RIM), 0, 1) + (4 + 11 * smooth((d - RIM) / 26)) * big + (2 + 4 * smooth((d - RIM) / 26)) * small

// On the horn everything is ice and rock: too steep to walk is too steep to jump off as well.
export const sheer = (x, z, y) => y > BASE + 2 && abs(x - X) < RIM + 4 && abs(z - Z) < RIM + 4 && hypot(x - X, z - Z) < RIM + 4

// ---- The wind ----------------------------------------------------------------------------
// Round the horn it blows always, away from the mountain and round it. It throws planes about, carries
// off whoever hangs on a parachute, and in gusts, which whistle before they come, it sweeps the way.
export const GUST = { every: 23, warn: 3.2, last: 3 }
const REACH = 95
// How strong at a place: 0 to 1, most round the top.
export function gale(x, y, z) {
  if (abs(x - X) > REACH || abs(z - Z) > REACH || y < BASE + 8) return 0
  const d = hypot(x - X, z - Z)
  return smooth((REACH - d) / 45) * smooth((y - BASE - 8) / 34) * smooth((HIGH + 95 - y) / 45)
}
// The air up there for whoever flies, metres a second, at a time `t`.
export function wind(x, y, z, t, out = [0, 0, 0]) {
  const k = gale(x, y, z)
  if (!k) { out[0] = out[1] = out[2] = 0; return out }
  const d = hypot(x - X, z - Z) || 1, u = d > 1 ? (x - X) / d : sin(t), w = d > 1 ? (z - Z) / d : cos(t), push = k * (24 + 4 * sin(t * 1.7) + 3 * sin(t * 4.3 + 1)), round = k * (6 + 4 * sin(t * 0.9 + 2))
  out[0] = u * push - w * round; out[1] = k * (2.5 * sin(t * 2.9) + 2 * sin(t * 5.3 + 4)); out[2] = w * push + u * round
  return out
}
// The gust on the way at a time `t`: from -1, when it begins to whistle, over 0, when it comes, to 1 at its worst.
export function gust(t) {
  const s = t % GUST.every
  if (s < GUST.warn) return s / GUST.warn - 1
  const k = (s - GUST.warn) / GUST.last
  return k < 1 ? max(0.001, sin(PI * k) ** 0.6) : -2
}

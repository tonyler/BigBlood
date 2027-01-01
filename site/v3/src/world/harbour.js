import { ground } from './terrain.js'
import { tidy } from '../character/looks.js'

// Where the way to the sea ends: a jetty the boats lie at, steps down into the water at its end,
// and out in the bay a ramp that floats, for whoever would rather jump than sail.
const { min } = Math
const WOOD = 'planks 9a6c42', DARK = 'planks 6f4a30', ROPE = 'e2cfa0', RED = 'e2543f', WHITE = 'fff6e2'
const MARLIN = tidy({ coat: 'blue', hat: 'cap', hatColour: 'cream', top: 'stripes', topColour: 'coral', bottom: 'trousers', bottomColour: 'navy', shoes: 'boots', shoesColour: 'sun', beard: 'goatee', hairColour: 'ash' })
// It begins where the shore is as high as its planks.
export const JETTY = { x: 424, z: 112, from: 420.5, to: 441, half: 1.5, high: 0.75 }
export const RAMP = { x: 474, z: 112, long: 7, half: 2.6, low: -0.55, high: 1.45 }

function jetty(shell, inside) {
  const a = JETTY.from - JETTY.x, b = JETTY.to - JETTY.x, { half, high } = JETTY
  for (let x = a + 0.25, i = 0; x < b; x += 0.5, i++) shell.box(x, high - 0.09, 0.02 * (i % 3 - 1), 0.455, 0.09, 2 * half + 0.05 * (i * 7 % 3), i % 5 === 3 ? 'planks 8a5e3a' : WOOD, { bevel: 0.02, turn: (i * 5 % 7 - 3) * 0.18 })
  for (const s of [-1, 1]) shell.box((a + b) / 2, high - 0.27, s * (half - 0.35), b - a, 0.18, 0.16, DARK, { bevel: 0.02 })
  shell.solid(a, -half, b, half, high - 0.2, high)
  // Piles down to the ground; the last ones stand up to tie a boat to.
  for (let x = a + 2; x < b; x += 4.5) for (const s of [-1, 1]) {
    const z = s * (half - 0.18), tall = x > 3, floor = min(0, ground(JETTY.x + x, JETTY.z + z)) - 0.3
    shell.drum(x, floor, z, 0.11, (tall ? high + 0.42 : high - 0.1) - floor, DARK, { sides: 9, bevel: 0.02 })
    if (tall) { shell.solid(x - 0.1, z - 0.1, x + 0.1, z + 0.1, high, high + 0.42); for (const y of [0.16, 0.21, 0.26]) shell.drum(x, high + y, z, 0.128, 0.045, ROPE, { sides: 10, bevel: 0.01 }) }
  }
  // Steps into the water, over the whole end.
  for (let i = 0; i < 7; i++) shell.box(b + 0.28 + i * 0.5, high - 0.29 - i * 0.2, 0, 0.5, 0.09, 2 * half - 0.2, i % 2 ? WOOD : 'planks 8a5e3a', { bevel: 0.02 })
  for (const s of [-1, 1]) shell.bar([b, high - 0.25, s * (half - 0.3)], [b + 3.7, high - 1.73, s * (half - 0.3)], 0.06, DARK, 6)
  shell.solid(b, -half + 0.1, b + 3.6, half - 0.1, -1, high - 0.02, -1.42)
  // Marlin keeps the boats, see game/keepers.js.
  inside.dog(-2.3, 0.85, -60, { name: 'Marlin', keeper: 'boat', look: MARLIN, doing: { loop: 'talk' }, lines: ['Slow is dry. Fast is fun.', 'The red ramp out there? I never told you about it.', 'Back? You can swim. I have seen you try.'] }, high)
  // What lies about: a coil of rope, two boxes and a ring to throw to whoever swims.
  shell.lathe(-1.2, high, 0.95, [[0.3, 0], [0.33, 0.05], [0.3, 0.1], [0.27, 0.14], [0.14, 0.14], [0.12, 0.02]], ROPE, { sides: 16 })
  shell.box(-2.7, high, -0.95, 0.7, 0.55, 0.6, 'planks b98a52', { bevel: 0.03, solid: true, turn: 0 }).box(-1.95, high, -1.02, 0.5, 0.4, 0.5, 'planks a57846', { bevel: 0.03, solid: true, turn: 0 })
  shell.within(-2.7, high + 0.55 + 0.06, -0.95, 20, k => { for (let i = 0; i < 12; i++) k.within(0, 0, 0, i * 30, k => k.box(0.2, -0.05, 0, 0.1, 0.1, 0.125, Math.floor(i / 3) % 2 ? WHITE : RED, { bevel: 0.03 })) })
}

const buoy = (shell, x, z, colour) => {
  shell.lathe(x, -0.35, z, [[0.12, 0], [0.42, 0.18], [0.46, 0.42], [0.3, 0.62], [0.13, 1.1], [0.1, 1.25], [0, 1.28]], colour, { sides: 16, smooth: true })
  shell.lathe(x, 0.32, z, [[0.285, 0], [0.235, 0.17], [0.23, 0.17]], WHITE, { sides: 16 }).ball(x, 1.02, z, 0.09, 'glow ffd77a', { sides: 10 })
  shell.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, -1, 0.9)
}
function ramp(shell) {
  const { long, half, low, high } = RAMP, x = RAMP.x - JETTY.x, z = RAMP.z - JETTY.z, tip = Math.atan2(high - low, long) * 180 / Math.PI, n = 14, at = t => [x - long / 2 + long * t, low + (high - low) * t]
  for (let i = 0; i < n; i++) { const [px, py] = at((i + 0.5) / n); shell.within(px, py, z, 0, k => k.box(0, -0.08, 0, long / n / Math.cos(tip / 57.3) - 0.02, 0.08, 2 * half, i > 10 ? i % 2 ? RED : WHITE : i % 3 ? WOOD : 'planks 8a5e3a', { bevel: 0.015 }), { roll: tip }) }
  shell.solid(x - long / 2, z - half, x + long / 2, z + half, -1, low, high - low)
  // It floats on barrels.
  for (const s of [-1, 1]) { for (const [px, r] of [[x + 0.6, 0.36], [x + 2.6, 0.5]]) shell.within(px, 0.02, z + s * (half - 0.75), 0, k => k.drum(0, -0.65, 0, r, 1.3, '4f8fb8', { sides: 14 }), { tip: 90 }); shell.bar([x + 3.3, -0.3, z + s * (half - 0.2)], [x + 3.3, high - 0.1, z + s * (half - 0.2)], 0.07, DARK, 7) }
  shell.bar([x + 3.3, 0.05, z - half + 0.2], [x + 3.3, high - 0.2, z + half - 0.2], 0.05, DARK, 6).bar([x + 3.3, 0.05, z + half - 0.2], [x + 3.3, high - 0.2, z - half + 0.2], 0.05, DARK, 6)
  for (const s of [-1, 1]) buoy(shell, x - 9, z + s * 5, s < 0 ? RED : 'f2b632')
}
export const HARBOUR = [
  { name: 'jetty', site: [JETTY.x, JETTY.z, 0, 0], build: jetty, rooms: [], wide: 24, lamps: [] },
  { name: 'ramp', site: [JETTY.x, JETTY.z, 0, 0], build: ramp, rooms: [], wide: 60, lamps: [] }
]

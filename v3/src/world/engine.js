import { STEEL, side } from './furniture.js'
import { FLAT, GOLD, INK, paw, shade } from './craft.js'

// The fire engine of Sunvale, washed every morning. It stands on y = 0 and looks along z; its left is at +x.
const { sin, cos, PI } = Math
const RED = 'd9382c', CREAM = 'ecdcba', CHROME = 'metal cfd4d9', BRASS = 'metal e8c060', GLASS = 'glass 7f95a8', DARK = '3a3640', HOSE = 'cloth e6d8b0'
const both = make => { make(1); make(-1) }

// A tyre with a deep rim, its nuts and a cap, that looks along +x.
const wheel = (k, x, z, s) => k.within(x, 0.3, z, s * 90, k => {
  k.lathe(0, 0, -0.16, [[0.2, 0], [0.27, 0.01], [0.295, 0.045], [0.295, 0.125], [0.27, 0.16], [0.2, 0.165], [0.19, 0.13]], INK, { tip: 90, sides: 24, smooth: true })
  k.lathe(0, 0, -0.03, [[0.215, 0.035], [0.2, 0.04], [0.19, 0.012], [0.1, 0], [0.085, 0.03], [0, 0.03]], CREAM, { tip: 90, sides: 20 }).lathe(0, 0, 0, [[0.06, 0], [0.055, 0.035], [0.03, 0.05], [0, 0.053]], CHROME, { tip: 90, sides: 12, smooth: true })
  for (let i = 0; i < 6; i++) k.ball(0.125 * sin(i * PI / 3), 0.125 * cos(i * PI / 3), -0.018, 0.014, STEEL, { sides: 6 })
  // Blocks of the tread, where one sees them.
  for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI; k.box(0.293 * sin(a), 0.293 * cos(a) - 0.008, -0.075, 0.045, 0.016, 0.13, DARK, { ...FLAT, roll: -a * 180 / PI }) }
})
// A shutter that rolls up, in its frame.
const rolled = (k, z, w, y, h) => {
  k.box(z, y, 0.006, w, h, 0.03, DARK, FLAT)
  for (let i = 0, n = Math.round(h / 0.042); i < n; i++) k.box(z, y + 0.012 + i * (h - 0.024) / n, 0.02, w - 0.05, (h - 0.024) / n - 0.007, 0.022, CHROME, { bevel: 0.005 })
  for (const s of [-1, 1]) k.box(z + s * (w / 2 - 0.012), y, 0.02, 0.026, h, 0.036, STEEL, { bevel: 0.005 })
  k.box(z, y + 0.03, 0.036, w * 0.4, 0.022, 0.016, INK, FLAT)
}
// A dial with a red hand.
const dial = (k, x, y, r, a) => k.lathe(x, y, 0.02, [[r, 0], [r, 0.02], [r * 0.84, 0.024], [r * 0.82, 0.014], [0, 0.014]], BRASS, { tip: 90, sides: 12 }).lathe(x, y, 0.036, [[r * 0.8, 0], [0, 0.0005]], 'fbf6e6', { tip: 90, sides: 12 }).bar([x, y, 0.039], [x + r * 0.65 * sin(a), y + r * 0.65 * cos(a), 0.039], 0.004, RED, 4)

function cab(k) {
  side(k, [[0.24, 0.34], [1.40, 0.34], [1.45, 0.42], [1.45, 0.78], [1.42, 0.86], [1.30, 1.28], [0.24, 1.28]], 0.61, 0.05, RED)
  // The roof is cream and stands out a little, like a cap.
  side(k, [[0.20, 1.27], [1.33, 1.27], [1.35, 1.31], [1.27, 1.40], [1.12, 1.44], [0.20, 1.44]], 0.625, 0.045, CREAM)
  // Windscreen in two halves, leaning as the cab does, with rubber around it and wipers.
  k.within(0, 0.86, 1.425, 0, k => {
    k.box(0, 0.02, 0, 1.08, 0.36, 0.014, INK, { bevel: 0.006 })
    both(s => { k.box(s * 0.265, 0.045, 0.006, 0.485, 0.31, 0.014, GLASS, FLAT).bar([s * 0.42, 0.03, 0.022], [s * 0.2, 0.2, 0.022], 0.007, DARK, 5).bar([s * 0.29, 0.06, 0.026], [s * 0.1, 0.3, 0.026], 0.008, INK, 5) })
  }, { tip: -16 })
  k.box(0, 1.27, 1.36, 1.12, 0.025, 0.14, RED, { bevel: 0.008, tip: 14 })
  // The nose: a cream band, a grille of chrome, lamps in rings, the badge of the village.
  k.box(0, 0.44, 1.447, 1.12, 0.30, 0.02, CREAM, { bevel: 0.008 }).box(0, 0.475, 1.452, 0.5, 0.23, 0.02, INK, { bevel: 0.006 })
  for (let i = 0; i < 5; i++) k.box(0, 0.49 + i * 0.043, 1.466, 0.47, 0.018, 0.018, CHROME, { bevel: 0.005 })
  paw(k, 0, 0.6, 1.475, 0.17, BRASS, { deep: 0.1 })
  both(s => {
    k.lathe(s * 0.41, 0.6, 1.455, [[0.105, 0], [0.105, 0.03], [0.09, 0.045], [0.08, 0.03]], CHROME, { tip: 90, sides: 18 }).lathe(s * 0.41, 0.6, 1.484, [[0.082, 0], [0.06, 0.018], [0, 0.026]], 'glow fff3c0', { tip: 90, sides: 16, smooth: true })
    k.box(s * 0.545, 0.665, 1.455, 0.055, 0.05, 0.03, 'glow ffae3a', { bevel: 0.01 })
    // Mirrors on long arms.
    k.bar([s * 0.6, 1.2, 1.2], [s * 0.74, 1.17, 1.3], 0.011, CHROME, 6).bar([s * 0.6, 0.96, 1.26], [s * 0.74, 1.0, 1.3], 0.011, CHROME, 6).box(s * 0.745, 0.97, 1.3, 0.1, 0.23, 0.035, INK, { bevel: 0.014 }).box(s * 0.745, 0.985, 1.281, 0.08, 0.2, 0.006, 'glass c4d6e0', FLAT)
  })
  // A bumper that means it, a hook on each side.
  side(k, [[1.40, 0.24], [1.56, 0.26], [1.60, 0.30], [1.60, 0.36], [1.56, 0.40], [1.40, 0.40]], 0.66, 0.02, CHROME)
  both(s => k.box(s * 0.3, 0.28, 1.605, 0.12, 0.09, 0.03, INK, { bevel: 0.012 }).lathe(s * 0.52, 0.33, 1.6, [[0.045, 0], [0.05, 0.02], [0.03, 0.03], [0, 0.03]], 'glow ffe9a8', { tip: 90, sides: 12 }))
  // Doors: a seam, a window in rubber, a handle, a step behind the wheel.
  both(s => k.within(s * 0.61, 0, 0.8, s * 90, k => {
    const a = -s
    for (const x of [-0.37, 0.37]) k.box(x, 0.4, 0, 0.012, 0.84, 0.008, shade(RED, 0.55), FLAT)
    k.box(0, 0.395, 0, 0.75, 0.012, 0.008, shade(RED, 0.55), FLAT)
    k.box(0, 0.87, 0, 0.64, 0.36, 0.018, INK, { bevel: 0.006 }).box(0, 0.895, 0.004, 0.58, 0.31, 0.018, GLASS, FLAT).box(-a * 0.13, 0.895, 0.008, 0.018, 0.31, 0.018, INK, FLAT)
    k.box(a * 0.27, 0.74, 0.012, 0.13, 0.03, 0.025, CHROME, { bevel: 0.008 })
    k.box(a * 0.46, 0.25, 0.02, 0.2, 0.035, 0.13, STEEL, { bevel: 0.008 }).box(a * 0.46, 0.28, -0.03, 0.03, 0.08, 0.03, STEEL)
    k.bar([a * 0.42, 0.5, 0.04], [a * 0.42, 1.15, 0.04], 0.013, CHROME, 7)
  }))
  // Blue lamps on the roof, the bell between them.
  k.box(0, 1.44, 1.02, 0.94, 0.035, 0.16, STEEL, { bevel: 0.01 })
  both(s => k.drum(s * 0.36, 1.475, 1.02, 0.085, 0.03, CHROME, { sides: 14 }).lathe(s * 0.36, 1.5, 1.02, [[0.072, 0], [0.072, 0.07], [0.055, 0.105], [0, 0.12]], 'neon 4aa0ff ' + (s > 0 ? 0 : 3), { sides: 14, smooth: true }))
  both(s => k.bar([s * 0.11, 1.47, 1.02], [s * 0.11, 1.67, 1.02], 0.012, STEEL, 6)); k.bar([-0.11, 1.67, 1.02], [0.11, 1.67, 1.02], 0.012, STEEL, 6)
  k.lathe(0, 1.51, 1.02, [[0.085, 0], [0.075, 0.03], [0.05, 0.1], [0.025, 0.135], [0, 0.15]], BRASS, { smooth: true, sides: 16 }).ball(0, 1.51, 1.02, 0.02, STEEL, { sides: 6 })
}
function body(k) {
  side(k, [[-1.78, 0.36], [0.2, 0.36], [0.2, 1.08], [-1.78, 1.08]], 0.6, 0.025, RED)
  k.box(0, 0.2, -0.3, 0.8, 0.16, 2.9, DARK)
  // Between cab and body one sees the frame and an exhaust.
  k.box(0, 0.36, 0.22, 1.1, 0.8, 0.05, DARK, FLAT)
  both(s => k.within(s * 0.6, 0, 0, s * 90, k => {
    const at = z => -s * z
    // Gold over a white stripe, as fine engines have it.
    k.box(at(-0.79), 0.985, 0, 1.94, 0.03, 0.012, CREAM, FLAT).box(at(-0.79), 1.022, 0, 1.94, 0.012, 0.014, BRASS, FLAT)
    rolled(k, at(-1.55), 0.4, 0.42, 0.52); rolled(k, at(-0.02), 0.38, 0.42, 0.52)
    k.box(at(-1.06), 0.67, 0.0, 0.48, 0.27, 0.02, shade(RED, 0.8), { bevel: 0.006 }); paw(k, at(-1.06), 0.8, 0.012, 0.2, BRASS, { deep: 0.07 })
    if (s < 0) {
      // The pump: dials, wheels to turn, and two mouths for a hose.
      k.box(at(-0.52), 0.42, 0.004, 0.56, 0.52, 0.026, 'metal c4c9ce', { bevel: 0.008 })
      dial(k, at(-0.68), 0.84, 0.06, -0.8); dial(k, at(-0.52), 0.84, 0.06, 0.5); dial(k, at(-0.36), 0.84, 0.06, 1.4)
      for (const z of [-0.65, -0.39]) { k.lathe(at(z), 0.55, 0.01, [[0.075, 0], [0.075, 0.03], [0.055, 0.035], [0.055, 0.1], [0.068, 0.1], [0.068, 0.135], [0, 0.135]], BRASS, { tip: 90, sides: 14 }); both(e => k.box(at(z) + e * 0.075, 0.54, 0.128, 0.03, 0.022, 0.02, BRASS, { bevel: 0.005 })) }
      k.lathe(at(-0.52), 0.7, 0.045, [[0.045, 0], [0.055, 0.01], [0.045, 0.02], [0.035, 0.01], [0.045, 0]], RED, { tip: 90, sides: 14 }).bar([at(-0.52) - 0.045, 0.7, 0.055], [at(-0.52) + 0.045, 0.7, 0.055], 0.007, RED, 5).bar([at(-0.52), 0.7, 0.01], [at(-0.52), 0.7, 0.06], 0.012, STEEL, 6)
    } else {
      // The reel: a hose in rounds, one over the other, and its nozzle.
      k.box(at(-0.52), 0.42, 0.002, 0.56, 0.52, 0.02, DARK, { bevel: 0.006 }).lathe(at(-0.52), 0.68, 0.01, [[0.235, 0], [0.235, 0.012], [0, 0.014]], BRASS, { tip: 90, sides: 22 })
      for (let i = 0; i < 4; i++) k.lathe(at(-0.52), 0.68, 0.035 + i % 2 * 0.006, [[0.075 + i * 0.043, 0], [0.095 + i * 0.043, 0.02], [0.115 + i * 0.043, 0], [0.095 + i * 0.043, -0.016], [0.075 + i * 0.043, 0]], HOSE, { tip: 90, sides: 20, smooth: true })
      k.lathe(at(-0.52), 0.68, 0.03, [[0.07, 0], [0.06, 0.035], [0, 0.04]], BRASS, { tip: 90, sides: 12 }).bar([at(-0.31), 0.6, 0.05], [at(-0.29), 0.46, 0.05], 0.018, BRASS, 8)
    }
    // A rail along the top to hold on to.
    k.bar([at(0.1), 1.14, -0.03], [at(-1.7), 1.14, -0.03], 0.014, CHROME, 7); for (const z of [0.08, -0.5, -1.1, -1.68]) k.bar([at(z), 1.06, -0.03], [at(z), 1.14, -0.03], 0.012, CHROME, 6)
  }))
  // The bed on top with the long hose, laid to and fro.
  k.box(0, 1.075, -0.8, 1.0, 0.012, 1.8, DARK, FLAT)
  for (const [x, n] of [[-0.42, 3], [0.42, 3]]) for (let i = 0; i < n; i++) k.box(x, 1.085 + i * 0.034, -0.9 + i % 2 * 0.03, 0.17, 0.032, 1.35, shade(HOSE, 1 - i % 2 * 0.09), { bevel: 0.012 })
  // Two ladders, one in the other, on their trestles.
  for (const z of [0.05, -1.55]) k.box(0, 1.08, z, 0.62, 0.05, 0.06, STEEL).box(-0.29, 1.12, z, 0.035, 0.12, 0.05, STEEL).box(0.29, 1.12, z, 0.035, 0.12, 0.05, STEEL)
  for (const [w, y, from, to] of [[0.235, 1.15, 0.16, -1.92], [0.175, 1.21, 0.1, -1.8]]) {
    both(s => k.box(s * w, y, (from + to) / 2, 0.03, 0.05, from - to, 'planks d8a95c', { bevel: 0.008 })); for (let i = 0; i < 9; i++) { const z = from - 0.12 - i * (from - to - 0.24) / 8; k.bar([-w, y + 0.027, z], [w, y + 0.027, z], 0.013, 'metal c4c9ce', 6) }
  }
}
function rear(k) {
  // A board to ride on, stripes to be seen, lamps, and rungs up to the hose.
  k.box(0, 0.26, -1.9, 1.24, 0.045, 0.26, STEEL, { bevel: 0.01 }); for (let i = 0; i < 9; i++) k.box(-0.52 + i * 0.13, 0.305, -1.9, 0.07, 0.005, 0.2, DARK, FLAT)
  k.within(0, 0, -1.78, 180, k => {
    k.box(0, 0.4, 0, 1.14, 0.17, 0.012, 'ffd23a', FLAT); for (let i = 0; i < 6; i++) k.board([[-0.5 + i * 0.18, 0.4], [-0.41 + i * 0.18, 0.4], [-0.32 + i * 0.18, 0.57], [-0.41 + i * 0.18, 0.57]], 0, 0.014, RED)
    rolled(k, 0, 0.56, 0.62, 0.38)
    both(s => { k.box(s * 0.5, 0.64, 0.004, 0.1, 0.3, 0.03, INK, { bevel: 0.01 }); for (const [y, c] of [[0.88, 'glow ff5c48'], [0.785, 'glow ffae3a'], [0.69, 'glow fff3e0']]) k.lathe(s * 0.5, y, 0.018, [[0.038, 0], [0.034, 0.014], [0, 0.02]], c, { tip: 90, sides: 12 }) })
    for (const x of [0.32, 0.42]) k.bar([x, 0.34, 0.07], [x, 1.2, 0.07], 0.011, CHROME, 6); for (let i = 0; i < 5; i++) k.bar([0.32, 0.45 + i * 0.16, 0.07], [0.42, 0.45 + i * 0.16, 0.07], 0.01, CHROME, 6)
  })
}
export function engine(k) {
  cab(k); body(k); rear(k)
  // Over each wheel a cream arch, under it the dark.
  for (const z of [0.86, -1.06]) both(s => {
    k.within(s * 0.6, 0.3, z, s * 90, k => k.board([[0.36, 0], ...Array.from({ length: 13 }, (_, i) => [0.36 * cos(i / 12 * PI), 0.04 + 0.32 * sin(i / 12 * PI)]), [-0.36, 0]], 0, 0.012, '1f1d24')); wheel(k, s * 0.66, z, s)
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.9; k.box(s * 0.64, 0.3 + 0.355 * cos(a), z + 0.355 * sin(a), 0.11, 0.045, 0.15, i % 8 ? CREAM : INK, { tip: a * 180 / PI, bevel: 0.01 }) }
  })
  k.solid(-0.64, -1.8, 0.64, 1.45, 0, 0.86).solid(-0.62, 0.3, 0.62, 1.4, 0.86, 1.42).seat(-0.3, 1.43, 0.6)
}

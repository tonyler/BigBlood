import { DARK, HUES, OAK, STEEL, WHITE, shade, turned } from './furniture.js'
export { shade }

// What a careful builder adds to a house: stones over the windows, gutters, mouldings, curtains,
// lamps by the door. And larger pieces that several rooms want. Furniture stands at [x, z, turn];
// what hangs on a wall takes [x, y, z] and looks along +z. Nothing in here is small enough to be
// picked up: small things are wares, see game/goods.js.
const { PI, sin, cos, abs, max, min, round, floor, atan2 } = Math
const GOLD = 'metal e2b85a', INK = '2b2830', FLAT = { bevel: 0 }, BACK = { wall: true }, PLAIN = { ...FLAT, ...BACK }

const hue = paint => paint.match(/[0-9a-f]{6}(?= |$)/)[0]

// ---- On the outside of a wall: its face is z = 0 ------------------------------------------
// Over a window or a door: a stone with a wedge in the middle, a row of bricks, a beam or a sheet of metal.
export function lintel(k, x, y, w, kind, trim, wall) {
  if (kind === 'brick') {
    const n = max(3, round((w + 0.2) / 0.085)) | 1, each = (w + 0.2) / n
    for (let i = 0; i < n; i++) k.box(x + (i - (n - 1) / 2) * each, y, 0.02, each - 0.012, 0.2, 0.09, shade('matt ' + hue(wall), [0.82, 0.96, 0.74, 0.9][i * 7 % 4]), { ...FLAT, roll: -(i - (n - 1) / 2) / n * 16, ...BACK })
    k.box(x, y - 0.02, 0.05, 0.14, 0.26, 0.1, trim, BACK)
  } else if (kind === 'wood') {
    k.box(x, y, 0.03, w + 0.4, 0.15, 0.13, trim, BACK); for (const s of [-1, 1]) k.drum(x + s * (w / 2 + 0.1), y + 0.075, 0.09, 0.022, 0.02, INK, { tip: 90, sides: 7, ...FLAT })
  } else if (kind === 'metal') k.box(x, y + 0.02, 0.1, w + 0.24, 0.025, 0.26, trim, { tip: 12, ...BACK }).box(x, y, 0.02, w + 0.16, 0.06, 0.06, trim, BACK)
  else k.box(x, y, 0.025, w + 0.24, 0.13, 0.09, trim, BACK).box(x, y - 0.015, 0.055, 0.15, 0.18, 0.1, trim, BACK).box(x, y + 0.13, 0.045, w + 0.34, 0.04, 0.15, trim, BACK)
}
export const brackets = (k, x, y, w, trim) => { for (const s of [-1, 1]) k.box(x + s * (w / 2 - 0.04), y - 0.2, 0.04, 0.09, 0.15, 0.1, trim, BACK).box(x + s * (w / 2 - 0.04), y - 0.25, 0.025, 0.06, 0.06, 0.06, trim, BACK) }
export function shutter(k, x, y, h, colour) {
  k.box(x, y, 0.035, 0.4, h, 0.045, colour, BACK)
  for (const s of [-1, 1]) k.box(x + s * 0.17, y, 0.065, 0.06, h, 0.025, colour, { bevel: 0.006, ...BACK }).box(x, y + (s > 0 ? h - 0.07 : 0), 0.065, 0.4, 0.07, 0.025, colour, { bevel: 0.006, ...BACK })
  for (let i = 0, n = floor((h - 0.16) / 0.085); i < n; i++) k.box(x, y + 0.09 + i * 0.085, 0.062, 0.28, 0.055, 0.012, shade(colour, 1.12), { ...FLAT, tip: 24, ...BACK })
  for (const t of [0.18, 0.8]) k.box(x, y + h * t, 0.082, 0.3, 0.025, 0.012, INK, PLAIN)
}
// A window that is shut for the day: two leaves of boards on a stone sill, each with its laths and iron.
export function closed(k, x, y, w, h, colour, over, trim, wall) {
  k.box(x, y, 0.004, w, h + 0.02, 0.02, INK, PLAIN)
  k.box(x, y - 0.05, 0.03, w + 0.24, 0.07, 0.16, trim, BACK); brackets(k, x, y, w, trim); lintel(k, x, y + h + 0.03, w, over, trim, wall)
  for (const s of [-1, 1]) k.box(x + s * (w / 2 + 0.03), y, 0.02, 0.07, h + 0.03, 0.1, trim, BACK)
  for (const s of [-1, 1]) {
    const a = x + s * w / 4, b = w / 2 - 0.02, end = x + s * w / 2, low = 0.14 * h, high = 0.76 * h
    for (let i = 0; i < 3; i++) k.box(a + (i - 1) * b / 3, y + 0.02, 0.02, b / 3 - 0.008, h - 0.02, 0.05, shade(colour, [1, 0.94, 1.05][(i + (s > 0)) % 3]), { bevel: 0.006, ...BACK })
    for (const t of [low, high]) k.box(a, y + t, 0.055, b - 0.04, 0.09, 0.025, shade(colour, 1.14), PLAIN).box(end - s * 0.13, y + t + 0.03, 0.072, 0.26, 0.03, 0.012, INK, PLAIN)
    k.board([[end - s * 0.05, y + low + 0.09], [end - s * 0.16, y + low + 0.09], [x + s * 0.05, y + high], [x + s * 0.16, y + high]].sort((p, q) => p[1] - q[1] || p[0] - q[0]).reduce((l, p, i, m) => i < 2 ? [...l, p] : i === 2 ? [...l, m[3], m[2]] : l, []), 0.05, 0.066, shade(colour, 1.14))
  }
  k.box(x, y + h * 0.5, 0.055, 0.2, 0.035, 0.03, INK, PLAIN)
}
// What frames a door, the step before it and a lamp beside it.
export function porch(k, { x, w, high }, trim, { lamp = true, step = 'slabs c8bfae' } = {}) {
  for (const s of [-1, 1]) k.box(x + s * (w / 2 + 0.11), -0.05, 0.04, 0.15, high + 0.05, 0.09, trim).box(x + s * (w / 2 + 0.11), -0.05, 0.055, 0.2, 0.22, 0.12, trim).box(x + s * (w / 2 + 0.11), high - 0.1, 0.055, 0.19, 0.06, 0.12, trim).box(x + s * (w / 2 + 0.11), 0.32, 0.09, 0.07, high - 0.62, 0.012, trim, { bevel: 0.005 })
  k.box(x, high, 0.045, w + 0.44, 0.12, 0.1, trim).box(x, high + 0.12, 0.07, w + 0.56, 0.05, 0.17, trim)
  for (let i = 0, n = round(w / 0.17); i <= n; i++) k.box(x - w / 2 + w * i / n, high + 0.075, 0.105, 0.07, 0.045, 0.03, trim, FLAT)
  k.box(x, -0.09, 0.24, w + 0.5, 0.08, 0.48, step, { bevel: 0.015 }).box(x, 0.0, -0.1, w - 0.06, 0.012, 0.2, 'metal c8b080', { bevel: 0.004 })
  if (lamp) lantern(k, x + w / 2 + 0.36, high - 0.28, 0)
}
export function lantern(k, x, y, z, colour = INK) {
  k.box(x, y - 0.06, z + 0.012, 0.07, 0.2, 0.024, colour).bar([x, y + 0.09, z + 0.02], [x, y + 0.13, z + 0.13], 0.012, colour, 6)
  k.lathe(x, y + 0.05, z + 0.13, [[0.085, 0], [0.09, 0.012], [0.02, 0.075], [0, 0.09]], colour, { sides: 6 }).lathe(x, y - 0.13, z + 0.13, [[0, 0], [0.045, 0.01], [0.055, 0.03], [0, 0.03]], colour, { sides: 6 })
  k.lathe(x, y - 0.1, z + 0.13, [[0.04, 0], [0.062, 0.15]], 'glow ffe2a0', { sides: 6 }); for (let i = 0; i < 6; i++) k.bar([x + 0.045 * sin(i * PI / 3), y - 0.1, z + 0.13 + 0.045 * cos(i * PI / 3)], [x + 0.066 * sin(i * PI / 3), y + 0.05, z + 0.13 + 0.066 * cos(i * PI / 3)], 0.006, colour, 4)
}
// The edge under a roof: a band with a row of teeth.
export function cornice(k, length, y, trim, step = 0.3) {
  k.box(0, y - 0.1, 0.045, length, 0.1, 0.1, trim, BACK).box(0, y - 0.21, 0.02, length, 0.035, 0.05, trim, { bevel: 0.006, ...BACK })
  for (let i = 0, n = round(length / step); i < n; i++) k.box((i + 0.5 - n / 2) * length / n, y - 0.175, 0.03, step * 0.45, 0.075, 0.07, trim, PLAIN)
}
// Cut stones up a corner, long and short by turns; [ex, ez] is where the corner points.
export function quoins(k, x, z, ex, ez, h, colour) {
  for (let i = 0, y = -0.5; y < h; i++, y += 0.27) { const s = i % 2 ? 0.34 : 0.24, t = i % 2 ? 0.24 : 0.34; k.box(x + ex * (0.05 - s / 2), y, z + ez * (0.05 - t / 2), s, min(0.25, h - y), t, shade(colour, 1 - 0.05 * (i * 5 % 3)), { ...BACK, turn: ez > 0 ? 0 : 180 }) }
}
export function pipe(k, x, y0, y1, z, colour, reach = 0.4) {
  k.bar([x, y1, z + reach], [x, y1 - 0.25, z + 0.06], 0.036, colour).bar([x, y1 - 0.24, z + 0.06], [x, y0 + 0.12, z + 0.06], 0.036, colour).bar([x, y0 + 0.14, z + 0.05], [x, y0 + 0.03, z + 0.17], 0.038, colour)
  for (let y = y0 + 0.5; y < y1 - 0.3; y += 0.8) k.box(x, y, z + 0.05, 0.1, 0.03, 0.1, colour, { bevel: 0.004 })
}

// ---- Inside: the face of the wall is z = 0 and looks along +z ------------------------------
export function wainscot(k, x, w, dado, trim, high = 0.75) {
  k.box(x, 0, 0.012, w, 0.1, 0.05, trim, { bevel: 0.008, ...BACK })
  if (high < 0.4) return
  if (high >= 0.75) k.box(x, 0.735, 0.014, w, 0.04, 0.06, trim, { bevel: 0.01, ...BACK })
  const n = floor((w - 0.05) / 0.62)
  for (let i = 0; i < n; i++) { const each = w / n, at = x + (i + 0.5 - n / 2) * each; k.box(at, 0.17, 0.014, each - 0.14, high - 0.25, 0.022, shade(dado, 0.9), { bevel: 0.008, ...BACK }).box(at, 0.215, 0.02, each - 0.23, high - 0.34, 0.026, dado, { bevel: 0.01, ...BACK }) }
}
export const crown = (k, length, y, trim, z = 0) => k.box(0, y - 0.1, z + 0.03, length, 0.1, 0.06, trim, { bevel: 0.014, ...BACK }).box(0, y - 0.045, z + 0.065, length, 0.045, 0.06, trim, { bevel: 0.01, ...BACK }).box(0, y - 0.15, z + 0.012, length, 0.025, 0.024, trim, { bevel: 0.006, ...BACK })
export function casing(k, { x, w, low, high, door }, trim) {
  for (const s of [-1, 1]) k.box(x + s * (w / 2 + 0.03), door ? 0 : low - 0.02, 0.016, 0.1, high - (door ? 0 : low - 0.02), 0.032, trim, { bevel: 0.008, ...BACK })
  k.box(x, high, 0.02, w + 0.2, 0.1, 0.04, trim, { bevel: 0.01, ...BACK }).box(x, high + 0.1, 0.03, w + 0.26, 0.03, 0.06, trim, { bevel: 0.008, ...BACK })
  if (!door) k.box(x, low - 0.05, 0.05, w + 0.24, 0.04, 0.12, trim, { bevel: 0.012, ...BACK }).box(x, low - 0.13, 0.012, w + 0.12, 0.08, 0.026, trim, { bevel: 0.006, ...BACK })
}
// Curtains on a rod, drawn to the sides of a window; long ones reach nearly to the floor.
export function curtains(k, { x, w, low, high }, cloth, { long = false, rod = GOLD } = {}) {
  const y = high + 0.2, foot = long ? 0.06 : low - 0.16
  k.bar([x - w / 2 - 0.24, y, 0.1], [x + w / 2 + 0.24, y, 0.1], 0.014, rod, 6)
  for (const s of [-1, 1]) {
    k.ball(x + s * (w / 2 + 0.25), y, 0.1, 0.03, rod, { sides: 7 }).box(x + s * (w / 2 + 0.2), y - 0.03, 0.05, 0.025, 0.06, 0.1, rod, { bevel: 0.004 })
    for (let i = 0; i < 4; i++) k.lathe(x + s * (w / 2 + 0.15 - i * 0.085), foot, 0.09 + 0.018 * (i % 2), [[0.055, 0], [0.036, (y - foot) * 0.42], [0.05, y - foot]], i % 2 ? shade(cloth, 0.9) : cloth, { sides: 7, flat: 0.8 })
    k.box(x + s * (w / 2 + 0.02), foot + (y - foot) * 0.4, 0.1, 0.32, 0.045, 0.11, shade(cloth, 1.25), { bevel: 0.01 })
  }
  // A strip of cloth along the top.
  for (let i = 0, n = round((w + 0.4) / 0.2), each = (w + 0.4) / n; i < n; i++) k.lathe(x + (i + 0.5 - n / 2) * each, y - 0.17 - 0.02 * (i % 2), 0.115, [[0, 0], [each * 0.5, 0.05], [each * 0.52, 0.19]], i % 2 ? shade(cloth, 0.92) : cloth, { sides: 8, flat: 0.28 })
}
// Beams under a ceiling w wide, from z = 0 back to -d; or a light grid; or both ways, like a chest of boxes.
export function ceiling(k, w, d, y, kind, colour) {
  if (kind === 'grid') { for (let z = -0.9; z > -d + 0.3; z -= 1.2) k.box(0, y - 0.02, z, w, 0.03, 0.05, colour, FLAT); for (let x = 0.6; x < w / 2 - 0.2; x += 1.2) for (const s of [-1, 1]) k.box(s * x, y - 0.02, -d / 2, 0.05, 0.03, d, colour, FLAT); return }
  const n = round(d / (kind === 'boxes' ? 1.7 : 1.25))
  for (let i = 1; i < n; i++) { k.box(0, y - 0.1, -d * i / n, w, 0.12, kind === 'boxes' ? 0.18 : 0.12, colour, { bevel: 0.014 }); if (kind !== 'boxes') for (const s of [-1, 1]) k.box(s * (w / 2 - 0.14), y - 0.26, -d * i / n, 0.09, 0.2, 0.09, colour).box(s * (w / 2 - 0.26), y - 0.2, -d * i / n, 0.28, 0.07, 0.07, colour, { roll: s * 38 }) }
  if (kind === 'boxes') for (let i = 1, m = round(w / 1.8); i < m; i++) k.box(-w / 2 + w * i / m, y - 0.09, -d / 2, 0.18, 0.1, d, colour, { bevel: 0.014 })
}

// ---- Roofs ----------------------------------------------------------------------------------
// The finish of a roof with two slopes, in the square of its gable: ridge along z, eaves at x = ±(w/2 + over).
export function tiled(k, w, d, y, rise, over, t, colour, fill, trim, { attic = 'round', gutter = 'metal 8a8f98' } = {}) {
  const s = rise / (w / 2), low = -over * s, long = d + over * 2, angle = Math.atan(s) * 180 / PI, slope = Math.hypot(over, over * s), glass = 'glass 5b6f86'
  for (let i = 0, n = round(long / 0.31), each = long / n; i < n; i++) k.lathe(0, rise + t - 0.055, -long / 2 + i * each, [[0, 0], [0.105, 0], [0.088, each + 0.02]], shade(colour, i % 2 ? 1.12 : 1), { tip: 90, sides: 10 })
  for (const e of [-1, 1]) {
    const x = e * (w / 2 + over)
    for (let i = 0, n = round(long / 0.24), each = long / n; i < n; i++) k.lathe(x - e * 0.07, low + t - 0.03 + 0.07 * s, -long / 2 + (i + 0.5) * each, [[0.105, 0], [0.11, 0.12], [0, 0.12]], shade(colour, 0.92 + 0.08 * (i * 5 % 3)), { roll: -e * (90 + angle), sides: 8, flat: 1 })
    for (let i = 0, n = round(d / 0.6); i <= n; i++) k.within(e * (w / 2 + over / 2), low / 2 - 0.09, -d / 2 + 0.06 + i * (d - 0.12) / n, 0, k => k.box(0, 0, 0, slope, 0.08, 0.07, trim, FLAT), { roll: -e * angle })
    k.bar([x + e * 0.06, low + 0.02, -long / 2], [x + e * 0.06, low + 0.02, long / 2], 0.055, gutter, 7)
    for (const g of [-1, 1]) {
      const z = g * (d / 2 - 0.3), wall = e * (w / 2 + 0.07)
      k.bar([x + e * 0.05, low, z], [wall, low - 0.26, z], 0.036, gutter, 7).bar([wall, low - 0.24, z], [wall, -y + 0.1, z], 0.036, gutter, 7).bar([wall, -y + 0.12, z], [wall + e * 0.13, -y, z], 0.038, gutter, 7)
      for (let h = -y + 0.5; h < low - 0.4; h += 0.85) k.box(wall, h, z, 0.1, 0.03, 0.1, gutter, { bevel: 0.004 })
    }
  }
  for (const g of [-1, 1]) {
    // At both ends: boards under the edge, a knob on top, and a window or slats under the ridge.
    for (const e of [-1, 1]) k.within(e * (w / 2 + over) / 2, (rise + low) / 2 - 0.05, g * (d / 2 + over + 0.01), 0, k => k.box(0, -0.07, 0, Math.hypot(w / 2 + over, rise - low) - 0.06, 0.16, 0.05, trim, { bevel: 0.01 }), { roll: -e * angle })
    k.lathe(0, rise + t - 0.02, g * (d / 2 + over - 0.02), [[0.07, 0], [0.05, 0.08], [0.028, 0.12], [0.065, 0.19], [0.05, 0.25], [0, 0.36]], trim, { sides: 9, smooth: true })
    if (!attic || attic === 'back' && g > 0) continue
    k.within(0, rise * 0.5, g * d / 2, g > 0 ? 0 : 180, k => {
      if (attic === 'slats') { k.box(0, -0.24, 0.02, 0.5, 0.52, 0.06, trim); for (let i = 0; i < 5; i++) k.box(0, -0.18 + i * 0.085, 0.055, 0.38, 0.05, 0.02, shade(trim, 0.8), { ...FLAT, tip: 30 }); return }
      const r = min(0.27, rise * 0.14)
      k.lathe(0, 0, -0.01, [[0, 0.04], [r, 0.04]], glass, { tip: 90, sides: 20 }).lathe(0, 0, 0, [[r, 0.02], [r, 0.07], [r + 0.075, 0.07], [r + 0.09, 0]], trim, { tip: 90, sides: 20 }).box(0, -r, 0.045, 0.03, r * 2, 0.025, trim, FLAT).box(0, -0.015, 0.045, r * 2, 0.03, 0.025, trim, FLAT)
    })
  }
}
// A window that looks out of a slope: its front stands at z, its little roof runs back `deep` metres.
export const dormer = (k, x, y, z, colour, fill, trim, { w = 1, h = 0.8, deep = 2.4 } = {}) => k.within(x, y, z, 0, k => {
  const r = 0.42, o = 0.12
  k.box(0, -0.5, -deep / 2, w, h + 0.5, deep, fill, FLAT).board([[-w / 2, h], [w / 2, h], [0, h + r]], -deep, 0, fill)
  for (const e of [-1, 1]) { const a = [e * (w / 2 + o), h - o * r / (w / 2)], b = [0, h + r], q = [a, b, [b[0], b[1] + 0.09], [a[0], a[1] + 0.09]]; k.board(e < 0 ? q : [q[1], q[0], q[3], q[2]], -deep - 0.4, 0.14, colour).bar([a[0], a[1] + 0.03, 0.14], [0, b[1] + 0.03, 0.14], 0.035, trim, 6) }
  k.box(0, 0.1, 0.01, w - 0.3, h - 0.2, 0.03, 'glass 5b6f86', FLAT)
  for (const s of [-1, 1]) k.box(s * (w / 2 - 0.14), 0.06, 0.02, 0.07, h - 0.1, 0.06, trim).box(s * (w / 2 - 0.02), -0.4, 0.01, 0.1, h + 0.38, 0.05, trim)
  k.box(0, h - 0.08, 0.02, w - 0.2, 0.07, 0.06, trim).box(0, 0.03, 0.05, w - 0.1, 0.06, 0.12, trim).box(0, 0.1, 0.02, 0.035, h - 0.2, 0.04, trim, FLAT).box(0, h * 0.5, 0.02, w - 0.3, 0.035, 0.04, trim, FLAT)
  k.solid(-w / 2, -deep, w / 2, 0, 0, h + r * 0.6)
})
export const chimney = (k, x, z, y0, y1, brick = 'brick a8674a', stone = 'slabs c8bfae') => {
  k.box(x, y0, z, 0.66, y1 - y0, 0.66, brick).box(x, y0 + (y1 - y0) * 0.5, z, 0.74, 0.09, 0.74, brick).box(x, y1 - 0.16, z, 0.74, 0.07, 0.74, brick).box(x, y1 - 0.09, z, 0.82, 0.09, 0.82, stone)
  for (const s of [-1, 1]) k.lathe(x + s * 0.16, y1, z, [[0.1, 0], [0.085, 0.2], [0.115, 0.22], [0.115, 0.28], [0.07, 0.28]], 'c8683f', { sides: 10 })
}
// A Huahua runs with the wind.
export const vane = (k, x, y, z, turn = 30, colour = GOLD) => k.within(x, y, z, turn, k => {
  k.bar([0, 0, 0], [0, 0.9, 0], 0.02, INK, 6).ball(0, 0.18, 0, 0.055, colour, { sides: 9 }).bar([-0.24, 0.34, 0], [0.24, 0.34, 0], 0.01, INK, 5).bar([0, 0.34, -0.24], [0, 0.34, 0.24], 0.01, INK, 5)
  k.bar([-0.5, 0.62, 0], [0.5, 0.62, 0], 0.012, colour, 5).board([[0.48, 0.55], [0.64, 0.62], [0.48, 0.69]], -0.01, 0.01, colour).board([[-0.58, 0.54], [-0.46, 0.6], [-0.46, 0.64], [-0.58, 0.7]], -0.01, 0.01, colour)
  k.board([[-0.24, 0.78], [0.2, 0.78], [0.24, 0.9], [-0.2, 0.92]], -0.015, 0.015, colour).board([[0.18, 0.86], [0.42, 0.9], [0.4, 1.0], [0.26, 1.08], [0.16, 1.0]], -0.015, 0.015, colour).board([[0.18, 1.02], [0.26, 1.02], [0.12, 1.22]], -0.012, 0.012, colour)
  for (const [a, b] of [[-0.2, -0.34], [-0.14, -0.24], [0.14, 0.24], [0.2, 0.36]]) k.bar([a, 0.8, 0], [b, 0.66, 0], 0.018, colour, 5)
  k.bar([-0.22, 0.88, 0], [-0.36, 1.06, 0], 0.016, colour, 5)
})
// On flat roofs: a pipe with a hat, a box that blows cold air, a window in the roof, a tank for water.
export const vent = (k, x, y, z, h = 0.5) => k.drum(x, y, z, 0.12, h, STEEL, { sides: 10 }).lathe(x, y + h, z, [[0.1, 0], [0.2, 0.03], [0.2, 0.07], [0, 0.17]], STEEL, { sides: 10 }).lathe(x, y - 0.02, z, [[0.2, 0], [0.12, 0.08]], INK, { sides: 10 })
export const cooler = (k, x, y, z, turn = 0) => k.within(x, y, z, turn, k => {
  for (const s of [-1, 1]) k.box(s * 0.42, 0, 0, 0.08, 0.08, 0.7, INK, FLAT)
  k.box(0, 0.08, 0, 1.1, 0.62, 0.74, 'metal d0d4d2', { solid: true }); for (let i = 0; i < 6; i++) k.box(0, 0.16 + i * 0.08, 0.375, 0.96, 0.03, 0.02, 'metal 8a9094', FLAT)
  k.lathe(0, 0.7, 0, [[0.29, 0], [0.29, 0.05], [0.25, 0.05], [0.25, 0.01], [0, 0.01]], 'metal 8a9094', { sides: 16 }); for (let i = 0; i < 4; i++) k.box(0.12 * sin(i * PI / 2), 0.725, 0.12 * cos(i * PI / 2), 0.09, 0.012, 0.22, INK, { ...FLAT, turn: i * 90, roll: 14 })
  k.bar([0.55, 0.2, 0.2], [0.8, 0.2, 0.2], 0.03, INK, 6).bar([0.8, 0.22, 0.2], [0.8, 0, 0.2], 0.03, INK, 6)
})
export const skylight = (k, x, y, z, w = 1.4, d = 1) => { k.box(x, y, z, w, 0.22, d, STEEL, { solid: true }); for (const s of [-1, 1]) k.box(x, y + 0.26, z + s * d * 0.24, w - 0.08, 0.025, d * 0.54, 'glass 9fc4d8', { ...FLAT, tip: s * 20 }); for (let i = -1; i < 2; i++) for (const s of [-1, 1]) k.box(x + i * (w / 2 - 0.04), y + 0.27, z + s * d * 0.24, 0.05, 0.03, d * 0.54, STEEL, { ...FLAT, tip: s * 20 }) }
export const tank = (k, x, y, z, colour = 'planks a8743f') => {
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(x + a * 0.42, y, z + b * 0.42, 0.09, 0.7, 0.09, DARK); k.box(x, y + 0.66, z, 1.2, 0.08, 1.2, DARK)
  k.drum(x, y + 0.74, z, 0.58, 1.05, colour, { top: 0.54, sides: 16 }); for (const h of [0.86, 1.2, 1.55]) k.lathe(x, y + h, z, [[0.575, 0], [0.59, 0.01], [0.585, 0.04], [0.56, 0.05]], INK, { sides: 16 })
  k.lathe(x, y + 1.79, z, [[0.64, 0], [0.66, 0.03], [0, 0.42]], STEEL, { sides: 16 }).solid(x - 0.5, z - 0.5, x + 0.5, z + 0.5, y, y + 1.85)
}

// ---- Plants and flags ---------------------------------------------------------------------
// Ivy on a wall: from the ground at x it climbs `h` high and `w` wide.
export function ivy(k, x, y, z, w, h, n = 46) {
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.399, s = 0.5 + 0.5 * sin(t * 9 + x); k.ball(x + w * (sin(a) * 0.5 * (0.35 + 0.65 * s)), y + h * t, z + 0.03, 0.09 + 0.035 * (i % 3), ['leaf 4f8f3f', 'leaf 5c9a45', 'leaf 3f7a3a'][i % 3], { sides: 6, flat: 0.6 }) }
  k.bar([x, y, z + 0.02], [x + w * 0.1, y + h * 0.8, z + 0.02], 0.018, DARK, 5)
}
export function basket(k, x, y, z, drop = 0.4) {
  for (let i = 0; i < 3; i++) k.bar([x, y, z], [x + 0.14 * sin(i * 2.09), y - drop, z + 0.14 * cos(i * 2.09)], 0.005, INK, 4)
  k.lathe(x, y - drop - 0.14, z, [[0, 0], [0.1, 0.03], [0.15, 0.13], [0.15, 0.16], [0, 0.16]], 'grain 8a5a3a', { sides: 12 })
  for (let i = 0; i < 9; i++) k.ball(x + 0.11 * sin(i * 2.4), y - drop + 0.05 + 0.03 * (i % 3), z + 0.11 * cos(i * 2.4), 0.07, 'leaf 5c9a45', { sides: 7 }).ball(x + 0.17 * sin(i * 2.4 + 0.6), y - drop + 0.02 - 0.05 * (i % 3), z + 0.17 * cos(i * 2.4 + 0.6), 0.035, ['e8574a', 'f3a0c0', 'f6c945'][i % 3], { sides: 6 })
}
const hang = (a, b, sag, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]
// Little flags, or little lamps, on a string from a to b.
export function bunting(k, a, b, { sag = 0.25, colours = HUES } = {}) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = round(l / 0.32), turn = atan2(-(b[2] - a[2]), b[0] - a[0]) * 180 / PI
  for (let i = 0; i < n; i++) { const p = hang(a, b, sag, i / n), q = hang(a, b, sag, (i + 1) / n), m = hang(a, b, sag, (i + 0.5) / n); k.bar(p, q, 0.006, 'fff6e6', 4).within(...m, turn, k => k.board([[-0.11, 0], [0, -0.24], [0.11, 0]], -0.004, 0.004, 'cloth ' + colours[i % min(8, colours.length)])) }
}
export function bulbs(k, a, b, { sag = 0.25, step = 0.35, colour = 'glow ffe6a8', cord = INK } = {}) {
  const n = max(3, round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step))
  for (let i = 0; i < n; i++) { const p = hang(a, b, sag, i / n), q = hang(a, b, sag, (i + 1) / n); k.bar(p, q, 0.006, cord, 4); if (i) k.drum(p[0], p[1] - 0.05, p[2], 0.016, 0.05, cord, { sides: 6, ...FLAT }).ball(p[0], p[1] - 0.08, p[2], 0.036, colour, { sides: 7, tall: 1.2 }) }
}

// ---- Larger pieces ------------------------------------------------------------------------
export const column = (k, x, y, z, h, r, colour, cap = colour) => k.box(x, y, z, r * 2.7, 0.09, r * 2.7, cap).lathe(x, y + 0.09, z, [[r * 1.25, 0], [r * 1.28, 0.05], [r, 0.1], [r * 0.86, h - 0.32], [r * 0.95, h - 0.3], [r * 0.95, h - 0.26], [r * 0.86, h - 0.25], [r * 1.25, h - 0.17], [0, h - 0.17]], colour, { sides: 16 }).box(x, y + h - 0.09, z, r * 2.8, 0.09, r * 2.8, cap)
export const radiator = turned((k, { w = 1.2, h = 0.42, colour = WHITE }) => {
  for (let i = 0, n = round(w / 0.1); i < n; i++) k.box((i + 0.5 - n / 2) * 0.1, 0.09, 0.09, 0.075, h, 0.1, colour, { bevel: 0.02 })
  k.bar([-w / 2, 0.14, 0.09], [w / 2, 0.14, 0.09], 0.022, colour, 6).bar([w / 2, 0.14, 0.09], [w / 2 + 0.08, 0.14, 0.09], 0.02, STEEL, 6).bar([w / 2 + 0.08, 0.14, 0.09], [w / 2 + 0.08, 0, 0.09], 0.016, STEEL, 6).drum(w / 2 + 0.08, 0.13, 0.09, 0.028, 0.05, 'd9483f', { sides: 8 })
})
export const sconce = (k, x, y, z, { metal = GOLD, lit = 'glow ffcf90', cup = 'cloth fff0d0' } = {}) => k.lathe(x, y, z, [[0.06, 0], [0.05, 0.02], [0, 0.02]], metal, { tip: 90, sides: 10 }).bar([x, y, z + 0.02], [x, y - 0.03, z + 0.11], 0.011, metal, 6).bar([x, y - 0.03, z + 0.11], [x, y + 0.05, z + 0.12], 0.011, metal, 6).lathe(x, y + 0.05, z + 0.12, [[0.075, 0], [0.05, 0.13]], cup, { sides: 12 }).ball(x, y + 0.11, z + 0.12, 0.045, lit, { sides: 8, tall: 1.3 })
export const extinguisher = (k, x, y, z) => k.drum(x, y, z + 0.07, 0.058, 0.3, 'd9382c', { sides: 12, bevel: 0.02 }).drum(x, y + 0.3, z + 0.07, 0.02, 0.05, INK, { sides: 7 }).box(x, y + 0.34, z + 0.09, 0.03, 0.02, 0.1, INK).bar([x + 0.02, y + 0.33, z + 0.07], [x + 0.075, y + 0.1, z + 0.09], 0.01, INK, 5).box(x, y + 0.08, z + 0.13, 0.07, 0.1, 0.004, WHITE, FLAT).box(x, y + 0.1, z + 0.01, 0.16, 0.05, 0.02, STEEL)
// A board with pegs, and what hangs on them: coats, bags and scarves by turns.
export const pegs = (k, x, y, z, n, { step = 0.3, colour = OAK, first = 0 } = {}) => {
  k.box(x, y, z + 0.015, n * step + 0.08, 0.12, 0.03, colour)
  for (let i = 0; i < n; i++) {
    const at = x + (i + 0.5 - n / 2) * step, c = HUES[(first + i * 3) % 9], kind = (first + i) % 4
    k.bar([at, y + 0.05, z + 0.02], [at, y + 0.075, z + 0.09], 0.013, colour, 6).ball(at, y + 0.08, z + 0.095, 0.02, colour, { sides: 7 })
    if (kind === 0) k.box(at, y - 0.5, z + 0.07, 0.24, 0.52, 0.09, 'cloth ' + c, { bevel: 0.035 }).box(at, y - 0.44, z + 0.12, 0.012, 0.42, 0.006, shade('cloth ' + c, 0.7), FLAT).box(at - 0.12, y - 0.36, z + 0.07, 0.07, 0.34, 0.08, 'cloth ' + c, { bevel: 0.03, roll: -7 }).box(at + 0.12, y - 0.36, z + 0.07, 0.07, 0.34, 0.08, 'cloth ' + c, { bevel: 0.03, roll: 7 })
    else if (kind === 1) k.ware('Backpack', at, y - 0.3, z + 0.13, { hue: c })
    else k.ware('Hat', at, y - 0.02, z + 0.1, { tip: 62, hue: c })
  }
}
export const ladder = turned((k, { h = 2, lean = 12, w = 0.42, colour = OAK }) => k.within(0, 0, 0, 0, k => { for (const s of [-1, 1]) k.box(s * w / 2, 0, 0, 0.05, h, 0.06, colour); for (let y = 0.2; y < h - 0.05; y += 0.24) k.bar([-w / 2, y, 0], [w / 2, y, 0], 0.018, colour, 6) }, { tip: -lean }))
export const barrel = turned((k, { h = 0.7, r = 0.27, colour = 'planks 9a6236', lid = true, solid = true }) => {
  k.lathe(0, 0, 0, [[0, 0], [r * 0.82, 0], [r, h * 0.35], [r, h * 0.65], [r * 0.82, h], ...lid ? [[r * 0.74, h], [r * 0.74, h - 0.03], [0, h - 0.03]] : [[r * 0.74, h], [r * 0.74, h - 0.08], [0, h - 0.08]]], colour, { sides: 16 })
  for (const t of [0.1, 0.36, 0.62, 0.86]) { const q = r * (0.83 + 0.19 * sin(t * PI)); k.lathe(0, h * t, 0, [[q, 0], [q + 0.008, 0.005], [q + 0.008, 0.035], [q, 0.04]], INK, { sides: 16 }) }
  if (solid) k.solid(-r * 0.8, -r * 0.8, r * 0.8, r * 0.8, 0, h)
})
export const sack = turned((k, { h = 0.42, colour = 'cloth c8a874', tie = 'd9483f', of }) => {
  k.lathe(0, 0, 0, [[0, 0], [0.17, 0.01], [0.21, h * 0.35], [0.17, h * 0.75], ...of ? [[0.19, h * 0.86], [0.2, h * 0.9], [0.15, h * 0.86], [0, h * 0.9]] : [[0.06, h * 0.9], [0.05, h * 0.94], [0.11, h * 1.1], [0, h * 1.02]]], colour, { smooth: true, sides: 12 })
  if (of) k.ball(0, h * 0.86, 0, 0.15, of, { sides: 10, tall: 0.35 }); else k.lathe(0, h * 0.89, 0, [[0.055, 0], [0.066, 0.015], [0.055, 0.03]], tie, { sides: 10 })
  k.solid(-0.15, -0.15, 0.15, 0.15, 0, h)
})
// Two posts of brass with a thick rope between them, w apart.
export const ropes = turned((k, { w = 1.1, n = 1, cloth = 'cloth b2304a' }) => { for (let i = 0; i <= n; i++) { const x = (i - n / 2) * w; k.lathe(x, 0, 0, [[0, 0], [0.12, 0], [0.12, 0.02], [0.03, 0.04], [0.02, 0.06], [0.02, 0.58], [0.04, 0.6], [0.04, 0.63], [0, 0.67]], GOLD, { sides: 12 }).solid(x - 0.05, -0.05, x + 0.05, 0.05, 0, 0.6); if (i < n) for (let j = 0; j < 6; j++) k.bar(hang([x, 0.57, 0], [x + w, 0.57, 0], 0.16, j / 6), hang([x, 0.57, 0], [x + w, 0.57, 0], 0.16, (j + 1) / 6), 0.024, cloth, 6) } })
export const grandfather = turned((k, { colour = DARK }) => {
  k.box(0, 0, 0, 0.42, 0.34, 0.28, colour, { solid: true }).box(0, 0.34, 0, 0.32, 0.84, 0.22, colour).box(0, 1.18, 0, 0.42, 0.42, 0.28, colour).box(0, 1.6, 0, 0.5, 0.05, 0.34, colour).board([[-0.23, 1.65], [0.23, 1.65], [0, 1.8]], -0.1, 0.1, colour).solid(-0.2, -0.14, 0.2, 0.14, 0, 1.6)
  k.box(0, 0.42, 0.108, 0.2, 0.68, 0.012, 'glass 3a2a24', FLAT).bar([0, 1.06, 0.118], [0, 0.62, 0.118], 0.007, GOLD, 5).lathe(0, 0.58, 0.11, [[0.055, 0], [0.055, 0.015], [0, 0.02]], GOLD, { tip: 90, sides: 14 })
  k.lathe(0, 1.39, 0.135, [[0.165, 0], [0.155, 0.012], [0, 0.012]], 'fbf3dc', { tip: 90, sides: 20 }).box(0, 1.39, 0.15, 0.012, 0.1, 0.005, INK, FLAT).box(0.035, 1.385, 0.15, 0.08, 0.012, 0.005, INK, FLAT); for (let i = 0; i < 12; i++) k.box(0.125 * sin(i * PI / 6), 1.385 + 0.125 * cos(i * PI / 6), 0.15, 0.012, 0.012, 0.004, INK, FLAT)
})
// A basin let into a counter whose top is at y, with its tap.
export const sink = (k, x, y, z, turn = 0) => k.within(x, y, z, turn, k => k.box(0, 0.001, 0, 0.44, 0.012, 0.32, STEEL, { bevel: 0.004 }).box(0, 0.006, 0.01, 0.36, 0.01, 0.23, 'metal 6a7078', FLAT).drum(0, 0.012, 0.01, 0.025, 0.006, INK, { sides: 8, ...FLAT }).bar([0, 0, -0.13], [0, 0.2, -0.13], 0.014, STEEL, 7).bar([0, 0.2, -0.13], [0, 0.23, -0.03], 0.013, STEEL, 7).bar([0, 0.23, -0.03], [0, 0.18, -0.01], 0.013, STEEL, 7).bar([-0.07, 0.03, -0.13], [0.07, 0.03, -0.13], 0.01, STEEL, 6).drum(-0.08, 0.02, -0.13, 0.02, 0.04, '3f7fbf', { sides: 7 }).drum(0.08, 0.02, -0.13, 0.02, 0.04, 'd9483f', { sides: 7 }))
export const locker = (k, x, z, n, { step = 0.42, h = 1.35, colours = ['4f8fa8', 'e0a13c', 'c7584a'] } = {}) => { for (let i = 0; i < n; i++) { const at = x + i * step; k.box(at, 0, z, step - 0.02, h, 0.3, colours[i % colours.length], { solid: true }).box(at, 0.05, z + 0.155, step - 0.08, h - 0.1, 0.012, shade(colours[i % colours.length], 1.12), { bevel: 0.004 }).box(at + 0.12, h * 0.5, z + 0.17, 0.03, 0.1, 0.03, STEEL, { bevel: 0.006 }).box(at, h - 0.34, z + 0.164, 0.12, 0.05, 0.006, WHITE, FLAT); for (let j = 0; j < 3; j++) k.box(at, h - 0.24 + j * 0.045, z + 0.164, 0.18, 0.016, 0.006, INK, FLAT).box(at, 0.12 + j * 0.045, z + 0.164, 0.18, 0.016, 0.006, INK, FLAT) } }
// A chest on wheels with many drawers.
export const drawers = turned((k, { w = 0.8, h = 0.72, d = 0.42, rows = 5, cols = 1, colour = 'd9483f', knob = STEEL, top = colour, wheels = true }) => {
  const foot = wheels ? 0.09 : 0.03, each = (h - foot - 0.06) / rows, wide = (w - 0.06) / cols
  if (wheels) for (const a of [-1, 1]) for (const b of [-1, 1]) k.drum(a * (w / 2 - 0.08) - 0.02, 0.045, b * (d / 2 - 0.08), 0.045, 0.04, INK, { roll: -90, sides: 10 })
  k.box(0, foot, 0, w, h - foot, d, colour, { bevel: 0.015 }).box(0, h - 0.01, 0, w + 0.03, 0.03, d + 0.03, top).solid(-w / 2, -d / 2, w / 2, d / 2, 0, h + 0.02)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = (c + 0.5 - cols / 2) * wide, y = foot + 0.03 + r * each; k.box(x, y, d / 2, wide - 0.018, each - 0.018, 0.02, shade(colour, 1.1), { bevel: 0.006 }); if (cols > 2) k.ball(x, y + each * 0.42, d / 2 + 0.018, 0.013, knob, { sides: 6 }); else k.box(x, y + each * 0.6, d / 2 + 0.02, wide * 0.5, 0.018, 0.018, knob, { bevel: 0.004 }) }
})
// A cart on wheels with two shelves; what lies on it is up to the room. Tops at 0.24 and 0.5.
export const cart = turned((k, { w = 0.7, d = 0.42, colour = STEEL }) => {
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar([a * (w / 2 - 0.03), 0.07, b * (d / 2 - 0.03)], [a * (w / 2 - 0.03), 0.56, b * (d / 2 - 0.03)], 0.014, STEEL, 6).drum(a * (w / 2 - 0.03) - 0.015, 0.04, b * (d / 2 - 0.03), 0.04, 0.03, INK, { roll: -90, sides: 9 })
  for (const y of [0.215, 0.475]) { k.box(0, y, 0, w, 0.025, d, colour); for (const b of [-1, 1]) k.bar([-w / 2, y + 0.07, b * (d / 2 - 0.03)], [w / 2, y + 0.07, b * (d / 2 - 0.03)], 0.007, STEEL, 5) }
  k.bar([w / 2 + 0.07, 0.6, -d / 2 + 0.04], [w / 2 + 0.07, 0.6, d / 2 - 0.04], 0.016, STEEL, 6); for (const b of [-1, 1]) k.bar([w / 2 - 0.03, 0.54, b * (d / 2 - 0.04)], [w / 2 + 0.07, 0.6, b * (d / 2 - 0.04)], 0.012, STEEL, 6)
  k.solid(-w / 2, -d / 2, w / 2, d / 2, 0, 0.5)
})
export const bottled = turned((k, { colour = 'f4f3ec' }) => k.box(0, 0, 0, 0.32, 0.62, 0.32, colour, { solid: true }).box(0, 0.4, 0.165, 0.22, 0.14, 0.02, INK).box(-0.05, 0.47, 0.19, 0.03, 0.03, 0.04, '3f7fbf').box(0.05, 0.47, 0.19, 0.03, 0.03, 0.04, 'd9483f').box(0, 0.39, 0.2, 0.2, 0.015, 0.09, STEEL).lathe(0, 0.62, 0, [[0.06, 0], [0.06, 0.03], [0.14, 0.09], [0.14, 0.34], [0.11, 0.38], [0, 0.38]], 'glass 8fd0ee', { sides: 14 }))
// A bicycle for short legs, standing on its own.
const WHEEL = [[0.2, -0.018], [0.225, -0.018], [0.225, 0.018], [0.2, 0.018], [0.2, -0.018]]
export const bike = turned((k, { colour = 'd9483f' }) => k.within(0, 0, 0, 0, k => {
  for (const x of [-0.33, 0.33]) { k.lathe(x, 0.225, 0, WHEEL, INK, { tip: 90, sides: 18 }).drum(x, 0.225, -0.025, 0.02, 0.05, STEEL, { tip: 90, sides: 7, ...FLAT }); for (let i = 0; i < 4; i++) k.bar([x + 0.2 * cos(i * PI / 4), 0.225 + 0.2 * sin(i * PI / 4), 0], [x - 0.2 * cos(i * PI / 4), 0.225 - 0.2 * sin(i * PI / 4), 0], 0.004, STEEL, 4) }
  for (const [a, b] of [[[-0.33, 0.225], [-0.04, 0.23]], [[-0.33, 0.225], [-0.12, 0.47]], [[-0.04, 0.23], [-0.14, 0.52]], [[-0.04, 0.23], [0.24, 0.46]], [[-0.12, 0.47], [0.24, 0.49]], [[0.33, 0.225], [0.22, 0.58]]]) k.bar([...a, 0], [...b, 0], 0.017, colour, 7)
  k.box(-0.15, 0.52, 0, 0.2, 0.045, 0.1, DARK).bar([0.21, 0.58, -0.17], [0.21, 0.58, 0.17], 0.013, STEEL, 6); for (const s of [-1, 1]) k.bar([0.21, 0.58, s * 0.12], [0.17, 0.585, s * 0.2], 0.02, INK, 6).bar([-0.04, 0.23, s * 0.05], [-0.04 + s * 0.06, 0.17, s * 0.06], 0.01, STEEL, 5).box(-0.04 + s * 0.06, 0.155, s * 0.09, 0.07, 0.02, 0.06, INK)
  k.box(0.36, 0.42, 0, 0.18, 0.15, 0.22, 'planks c8a060').bar([-0.03, 0.22, 0.04], [0.04, 0, 0.13], 0.009, STEEL, 5).solid(-0.5, -0.1, 0.5, 0.1, 0, 0.45)
}, { roll: 0 }))
export const wheelchair = turned((k, { cloth = 'cloth 3f7fbf' }) => {
  for (const s of [-1, 1]) { k.lathe(s * 0.24, 0.2, -0.06, [[0.175, -0.012], [0.2, -0.012], [0.2, 0.012], [0.175, 0.012], [0.175, -0.012]], INK, { roll: 90, sides: 18 }).drum(s * 0.22, 0.05, 0.22, 0.05, 0.025, INK, { roll: -90, sides: 9 }).bar([s * 0.2, 0.24, -0.16], [s * 0.2, 0.7, -0.22], 0.012, STEEL, 6).bar([s * 0.2, 0.68, -0.22], [s * 0.2, 0.7, -0.32], 0.016, INK, 6).bar([s * 0.2, 0.42, -0.18], [s * 0.2, 0.42, 0.14], 0.014, STEEL, 6).bar([s * 0.2, 0.42, 0.14], [s * 0.2, 0.06, 0.22], 0.012, STEEL, 6); for (let i = 0; i < 3; i++) k.bar([s * 0.24, 0.2 + 0.18 * sin(i * PI / 3), -0.06 + 0.18 * cos(i * PI / 3)], [s * 0.24, 0.2 - 0.18 * sin(i * PI / 3), -0.06 - 0.18 * cos(i * PI / 3)], 0.004, STEEL, 4) }
  k.box(0, 0.25, 0, 0.38, 0.035, 0.36, cloth).box(0, 0.3, -0.18, 0.38, 0.34, 0.03, cloth, { tip: -7 }).box(0, 0.06, 0.28, 0.32, 0.02, 0.12, INK).solid(-0.2, -0.2, 0.2, 0.18, 0, 0.29).seat(0, 0.29, 0)
})
// A lattice beam from a to b, for lamps to hang on.
export function truss(k, a, b, { s = 0.2, colour = 'metal 8a8f98' } = {}) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = round(l / 0.45), turn = atan2(-(b[2] - a[2]), b[0] - a[0]) * 180 / PI
  k.within(...a, turn, k => {
    for (const y of [0, s]) for (const z of [-s / 2, s / 2]) k.bar([0, y, z], [l, y, z], 0.016, colour, 5)
    for (let i = 0; i < n; i++) { const p = l * i / n, q = l * (i + 1) / n; for (const z of [-s / 2, s / 2]) k.bar([p, i % 2 ? s : 0, z], [q, i % 2 ? 0 : s, z], 0.009, colour, 4); k.bar([p, 0, i % 2 ? -s / 2 : s / 2], [q, 0, i % 2 ? s / 2 : -s / 2], 0.009, colour, 4) }
  })
}
// A board of cork with notes pinned to it, and a little roof when it hangs outside.
export const notice = (k, x, y, z, w = 0.9, h = 0.7, { frame = DARK, hood = false } = {}) => {
  k.box(x, y - h / 2, z + 0.015, w, h, 0.03, frame).box(x, y - h / 2 + 0.05, z + 0.03, w - 0.1, h - 0.1, 0.01, 'cloth c89a62', FLAT)
  for (let i = 0, n = round(w * h * 14); i < n; i++) { const u = ((i * 0.618) % 1 - 0.5) * (w - 0.32), v = ((i * 0.38 + 0.2) % 1 - 0.5) * (h - 0.34), t = (i * 37 % 20) - 10; k.within(x + u, y + v, z + 0.037 + 0.001 * i, 0, k => k.box(0, -0.09, 0, 0.13 + 0.03 * (i % 3), 0.17, 0.003, ['fffaf0', 'ffe9a8', 'cfe8f4', 'f8d0d8'][i % 4], FLAT).box(0, -0.02, 0.003, 0.09, 0.012, 0.002, '8a8078', FLAT).box(0, -0.05, 0.003, 0.09, 0.012, 0.002, '8a8078', FLAT).ball(0, 0.065, 0.006, 0.012, ['d9483f', '3f7fbf', '4f9a57'][i % 3], { sides: 5 }), { roll: t }) }
  if (hood) for (const s of [-1, 1]) k.box(x + s * (w / 4 + 0.04), y + h / 2 + 0.05, z + 0.06, w / 2 + 0.16, 0.035, 0.2, frame, { roll: -s * 18 })
}
// A sign that hangs from an arm of iron, seen from both sides by whoever walks along the wall.
export const hanging = (k, x, y, z, make, { reach = 0.7, h = 0.5, w = 0.5, colour = 'planks 8a5a3a' } = {}) => {
  k.bar([x, y, z], [x, y, z + reach], 0.016, INK, 6).bar([x, y - 0.3, z], [x, y, z + 0.32], 0.012, INK, 6).ball(x, y, z + reach, 0.03, INK, { sides: 7 })
  for (const t of [0.12, w - 0.02]) k.bar([x, y, z + reach - 0.06 - w + t], [x, y - 0.1, z + reach - 0.06 - w + t], 0.006, INK, 4)
  k.box(x, y - 0.1 - h, z + reach - w / 2, 0.04, h, w, colour); for (const s of [-1, 1]) k.within(x + s * 0.022, y - 0.1 - h / 2, z + reach - w / 2, s * 90, make)
}
export const paw = (k, x, y, z, size, colour, { deep = 0.05 } = {}) => k.within(x, y, z, 0, k => { k.lathe(0, -0.12, 0, [[0.3, 0], [0.26, deep], [0, deep]], colour, { tip: 90, sides: 18 }); for (const [a, b, r] of [[-0.33, 0.12, 0.11], [-0.13, 0.32, 0.125], [0.13, 0.32, 0.125], [0.33, 0.12, 0.11]]) k.lathe(a, b, 0, [[r, 0], [r * 0.85, deep], [0, deep]], colour, { tip: 90, sides: 12 }) }, { size })
export const logs = turned((k, { w = 1.4, rows = 4 }) => { for (let r = 0; r < rows; r++) for (let i = 0, n = round(w / 0.17) - r % 2; i < n; i++) { const x = (i + 0.5 - n / 2) * 0.17; k.drum(x, 0.085 + r * 0.147, -0.2, 0.083, 0.4, 'grain 7a5236', { tip: 90, sides: 8, ...FLAT }).lathe(x, 0.085 + r * 0.147, 0.202, [[0.072, 0], [0, 0]], 'e0b880', { tip: 90, sides: 8 }).lathe(x, 0.085 + r * 0.147, 0.204, [[0.03, 0], [0, 0]], 'c89860', { tip: 90, sides: 6 }) } k.solid(-w / 2, -0.2, w / 2, 0.2, 0, rows * 0.147 + 0.02) })
export const stairs = turned((k, { w = 0.8, n = 3, colour = 'planks a8743f' }) => { for (let i = 0; i < n; i++) k.box(0, 0, -i * 0.24, w, (i + 1) * 0.16, 0.24, colour, { solid: true }) })
// A post with arms, one below the other, that point at places in the world.
export const post = (k, x, y, z, arms) => k.within(x, y, z, 0, k => {
  k.bar([0, 0, 0], [0, 1.9, 0], 0.045, OAK).solid(-0.06, -0.06, 0.06, 0.06, 0, 1.9)
  arms.forEach(([text, a, b], i) => k.within(0, 1.55 - i * 0.27, 0, Math.atan2(z - b, a - x) * 180 / PI, k => {
    k.box(0.42, 0, 0, 0.8, 0.2, 0.035, 'planks b98a55').board([[0.82, 0], [0.98, 0.1], [0.82, 0.2]], -0.0175, 0.0175, 'b98a55')
    for (const s of [1, -1]) k.within(0.42, 0.1, s * 0.02, s > 0 ? 0 : 180, k => k.sign(0, 0, 0, 0.74, 0.17, text, { as: 'tag', paper: '#b98a55', ink: '#3a2418' }))
  }))
})
export { GOLD, INK, FLAT }

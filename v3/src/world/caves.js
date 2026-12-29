import { rgb, turned } from './rock.js'
import { heap } from './relics.js'

// What grows and stands in caves: mushrooms that shine, crystals, blocks to climb on, still water,
// leaves that hang in, and a chest for whoever looks into every corner.
const { sin, cos, max } = Math
const blend = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t)
// A chest of planks, its lid open.
export function chest(k, x, y, z, turn, wood = 'planks 8a5a34') {
  k.within(x, y, z, turn, k => {
    k.box(0, 0, 0, 1.0, 0.44, 0.62, wood, { bevel: 0.03 }).box(0, 0.4, 0, 0.88, 0.05, 0.5, 'metal f2bc3c', { bevel: 0 })
    for (const s of [-1, 1]) k.box(s * 0.36, 0, 0, 0.1, 0.46, 0.66, 'metal c99a3c', { bevel: 0.01 })
    k.within(0, 0.44, -0.3, 0, k => { k.box(0, 0, 0.3, 1.02, 0.2, 0.62, wood, { bevel: 0.06 }); for (const s of [-1, 1]) k.box(s * 0.36, -0.01, 0.3, 0.1, 0.23, 0.66, 'metal c99a3c', { bevel: 0.03 }) }, { tip: -105 })
    k.solid(-0.5, -0.31, 0.5, 0.31, 0, 0.5)
  })
  heap(k, x, y + 0.42, z, 0.3, 3)
}

const GLOW = 1, WET = 13
// A mushroom that shines: a pale stem, light under the cap, spots on it. Large ones can be stood on, and throw one up.
export function mushroom(k, x, y, z, r, tall, [cap, rim, gill], salt = 1, { lean = [0.1 * sin(salt * 3), 0.1 * cos(salt * 5)], spots = r > 0.35, sides = r > 0.5 ? 14 : 6, bounce = 0 } = {}) {
  const [a, b, c] = [cap, rim, gill].map(rgb), stem = rgb('efe6da'), foot = rgb('b8a8b0'), w = r * 0.24, h = r * 0.62
  turned(k, x, y, z, [[w * 1.5, -0.15, foot], [w * 1.05, tall * 0.2, foot], [w * 0.85, tall * 0.6, stem], [w * 1.1, tall, stem]], r > 0.5 ? 9 : 4, { lean })
  const cx = x + lean[0] * tall, cz = z + lean[1] * tall
  turned(k, cx, y + tall - r * 0.02, cz, [[w * 0.9, 0.05 * r, c, GLOW], [r * 0.96, -r * 0.13, c, GLOW], [r, -r * 0.04, b, GLOW], [r * 0.93, h * 0.36, b, GLOW], [r * 0.72, h * 0.72, a, GLOW], [r * 0.38, h * 0.95, a, GLOW], [0, h, a, GLOW]], sides, { salt })
  if (spots) for (let i = 0; i < 9; i++) { const t = i * 2.4 + salt, d = i ? 0.35 + 0.5 * ((i * 0.37) % 1) : 0, q = r * d, up = h * (1 - (q / r) ** 2.6) + tall - r * 0.02; turned(k, cx + q * sin(t), y + up - 0.015, cz + q * cos(t), [[r * 0.13, -0.03 * r, rgb('fff6e6'), GLOW], [r * 0.09, 0.035 * r, rgb('fff6e6'), GLOW], [0, 0.045 * r, rgb('fff6e6'), GLOW]], 6, { lean: [0, 0] }) }
  if (r > 0.5) {
    const e = r * 0.72; k.solid(cx - e, cz - e, cx + e, cz + e, y + tall - r * 0.1, y + tall + h * 0.86); if (bounce) k.solids[k.solids.length - 1].bounce = bounce
    k.solid(x - w, z - w, x + w, z + w, y - 0.2, y + tall)
  }
}
export const BLUE = ['2fd8cf', '8ffff0', 'd8fff6'], PINK = ['f05fb8', 'ffa8dc', 'ffe4f4'], GOLDEN = ['ff9a3c', 'ffd070', 'fff2c8'], LILAC = ['9a6af0', 'c8a4ff', 'f0e4ff']
// Crystals that grow out of one place, leaning away from each other.
export function crystals(k, x, y, z, size, [dark, light], salt = 1, many = 6) {
  const a = rgb(dark), b = rgb(light)
  for (let i = 0; i < many; i++) {
    const t = i * 2.4 + salt, s = size * (i ? 0.45 + 0.4 * ((i * 0.618 + salt * 0.31) % 1) : 1), r = s * 0.17, d = i ? size * 0.3 : 0, far = i ? 0.5 : 0.08
    turned(k, x + d * sin(t), y - 0.1, z + d * cos(t), [[r * 0.8, 0, a, GLOW], [r, s * 0.62, blend(a, b, 0.55), GLOW], [0, s, b, GLOW]], 6, { lean: [far * sin(t), far * cos(t)], salt: t, sharp: true })
  }
  const e = size * 0.28; k.solid(x - e, z - e, x + e, z + e, y - 0.3, y + size * 0.75)
}
// A block one can stand on: `r` wide and exactly `tall` high.
export function stump(k, x, y, z, r, tall, side, top, { sides = 7, salt = 1, rough = 0.1, kind = 0 } = {}) {
  turned(k, x, y, z, [[r * 1.16, -0.4, side, kind], [r * 1.02, tall * 0.5, side, kind], [r, tall - 0.12, top, kind], [r * 0.88, tall, top, kind], [0, tall, top, kind]], sides, { salt, rough, sharp: true })
  k.solid(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, y - 0.5, y + tall)
}
// A sheet of still water, seen from above.
export const water = (k, x, y, z, r, colour, sides = 20) => turned(k, x, y, z, [[r, 0, rgb(colour), WET], [0, 0.001, rgb(colour), WET]], sides)
// Leaves that hang down from `y`, `long` metres.
export function creeper(k, x, y, z, long, turn, colour, salt = 1, wide = 1) {
  k.within(x, y, z, turn, k => {
    const n = max(2, Math.round(long / 0.34))
    k.bar([0, 0.1, 0], [0.06 * sin(salt), -long, 0], 0.018, 'grain 5a6a34', 4)
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, w = 0.24 * wide * (1 - 0.45 * i / n), b = 0.06 * sin(salt) * i / n; k.within(b, -long * (i + 0.4) / n, 0.03, s * 25, k => k.board([[0, 0.04], [s * w * 0.6, 0.12], [s * w * 1.35, -0.12], [s * w * 0.5, -0.12]].map(p => p).slice()[s > 0 ? 'reverse' : 'slice'](), -0.012, 0.012, colour), { tip: 18 }) }
  })
}

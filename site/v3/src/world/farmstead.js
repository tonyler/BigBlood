import { SITES } from './lands.js'
import { ground } from './terrain.js'
import { planks } from './jungle.js'
import { HEART } from './farm.js'
import { DARK, OAK, STEEL, bed, bench, bone, chair, counter, mug, pendant, picture, plate, rug, shelf, sofa, stool, table } from './furniture.js'
import { barrel, cottage, door, flags, gable, pane, rail, ring, stack, steps } from './cottage.js'
import { chimney, dormer, grandfather, ladder, lantern, notice, paw, sack, tank, vane } from './craft.js'
import { bale, blooms, hay } from './hamlets.js'
import { BINOCULARS, CORN, ROPE } from '../game/kinds.js'
import { tidy } from '../character/looks.js'

// Barleybark, the farm between the woods and the fields: SITES[9] in lands.js. A red barn with hay under its
// roof, a tower full of corn, a house, a wind pump, a stand by the track. A list of plans like the one in ruins.js.
const { sin, cos, PI, hypot, round } = Math
const FARM = SITES[9]
const RED = 'planks b8402f', CREAM = 'fff3dc', BEAM = 'grain 8a5e3c', STRAW = 'grain dcb452', SHED = 'tiles 7b625a', EARTH = '7a5238', LEAVES = ['leaf 5f9a4f', 'leaf 6fa84f', 'leaf 4f8a4a'], GAY = ['d9503f', 'f6c945', '4f8fc0', 'fff6e6', '5f9a57']
const FLAT = { bevel: 0 }

// ---- What lies about on a farm ------------------------------------------------------------
const pumpkin = (k, x, y, z, r, turn = 0, colour = 'e8862e') => k.within(x, y, z, turn, k => {
  ring(6, r * 0.48, (a, b, t, i) => k.ball(a, r * 0.72, b, r * 0.58, i % 2 ? colour : 'f09a3e', { sides: 7, tall: 1.26 })); k.bar([0, r * 1.25, 0], [r * 0.16, r * 1.75, r * 0.08], r * 0.11, 'leaf 6f7f3f', 5)
})
export const crate = (k, x, y, z, turn, fill, { w = 0.8, d = 0.55, h = 0.34, tip = 0 } = {}) => k.within(x, y, z, turn, k => {
  k.box(0, 0.02, 0, w, 0.03, d, 'planks a8784a', FLAT); for (const s of [-1, 1]) for (const e of h < 0.25 ? [0.03] : [0.03, 0.19]) k.box(0, e, s * d / 2, w, 0.12, 0.03, 'planks c89a62', FLAT).box(s * w / 2, e, 0, 0.03, 0.12, d, 'planks b98a55', FLAT)
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(s * (w / 2 - 0.03), 0, t * (d / 2 - 0.03), 0.05, h, 0.05, 'grain 8a6240', FLAT)
  fill?.(k, h - 0.08); if (!tip) k.solid(-w / 2, -d / 2, w / 2, d / 2, 0, h)
}, { tip })
// Goods in rows in such a crate.
const rows = (kind, n, m, more = () => ({})) => (k, y) => { for (let i = 0; i < n * m; i++) k.ware(kind, ((i % n + 0.5) / n - 0.5) * 0.7, y - 0.02, (((i / n | 0) + 0.5) / m - 0.5) * 0.46, { turn: i * 77, ...more(i) }) }
// An ear of corn that nobody takes along.
const ear = (k, x, y, z, turn, tip = 90, size = 1) => k.within(x, y, z, turn, k => { k.lathe(0, 0, 0, [[0.02, 0], [0.05, 0.04], [0.052, 0.14], [0.034, 0.24], [0, 0.28]], 'f6c945', { sides: 8 }); for (const a of [0.4, 2.5, 4.6]) k.within(0.03 * sin(a), 0, 0.03 * cos(a), a * 180 / PI, k => k.board([[-0.045, 0], [0.045, 0], [0.03, 0.13], [0, 0.2], [-0.03, 0.13]], 0, 0.012, 'leaf 8aae52'), { tip: 14 }) }, { tip, size })
// A tyre with its hub, standing along x.
const tyre = (k, x, z, r, w, hub = 'f6c945') => k.within(x, r, z, 0, k => {
  k.lathe(0, -w / 2, 0, [[r * 0.6, 0], [r * 0.94, 0], [r, w * 0.14], [r, w * 0.86], [r * 0.94, w], [r * 0.6, w], [r * 0.56, w * 0.7], [r * 0.56, w * 0.3], [r * 0.6, 0]], '3a3540', { sides: 20 })
  k.lathe(0, -w * 0.32, 0, [[0, 0], [r * 0.58, 0], [r * 0.58, w * 0.64], [0, w * 0.64]], hub, { sides: 16 }).drum(0, -w * 0.42, 0, r * 0.18, w * 0.84, shadeOf(hub), { sides: 10 })
  const n = round(r * 26); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; k.within(r * 0.985 * sin(a), 0, r * 0.985 * cos(a), a * 180 / PI, k => k.box(0, -w * 0.44, 0, r * 0.13, w * 0.88, 0.05, '3a3540', FLAT)) }
}, { tip: 90 })
const shadeOf = c => c === 'f6c945' ? 'd9a836' : '6a4630'
// A wheel of wood with spokes.
const spoked = (k, x, y, z, r, turn = 0) => k.within(x, y, z, turn, k => {
  k.lathe(0, -0.05, 0, [[r * 0.86, 0], [r, 0], [r, 0.1], [r * 0.86, 0.1], [r * 0.86, 0]], 'grain 8a5e3c', { sides: 18 }).lathe(0, -0.055, 0, [[r, 0], [r * 1.03, 0.005], [r * 1.03, 0.105], [r, 0.11]], '5a5560', { sides: 18 }).drum(0, -0.1, 0, r * 0.18, 0.2, 'grain 6a4630', { sides: 10 })
  for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; k.bar([0, 0, 0], [r * 0.88 * sin(a), 0, r * 0.88 * cos(a)], 0.032, 'grain a8753f', 5) }
}, { tip: 90 })
// Something green in a row of a bed.
const sprouts = { cabbage: (k, x, z, i) => k.ball(x, 0.2, z, 0.13, 'leaf a9cf7a', { sides: 7 }) && ring(4, 0.13, (a, b, t) => k.within(x + a, 0.13, z + b, t, k => k.ball(0, 0.03, 0, 0.13, LEAVES[i % 2 + 1], { sides: 6, tall: 0.42 }), { tip: -24 }), i), carrot: (k, x, z, i) => { k.drum(x, 0.12, z, 0.035, 0.05, 'f08a3a', { sides: 7 }); for (let j = 0; j < 4; j++) k.bar([x, 0.15, z], [x + 0.1 * sin(j * 1.6 + i), 0.36, z + 0.1 * cos(j * 1.6 + i)], 0.016, LEAVES[j % 3], 4) }, tomato: (k, x, z, i) => { k.bar([x, 0.1, z], [x, 0.95, z], 0.014, BEAM, 5); for (let j = 0; j < 3; j++) k.ball(x + 0.07 * sin(j * 2.1 + i), 0.3 + j * 0.23, z + 0.07 * cos(j * 2.1 + i), 0.14, LEAVES[(i + j) % 3], { sides: 6 }).ball(x + 0.16 * sin(j * 2.6 + i), 0.26 + j * 0.16, z + 0.16 * cos(j * 2.6 + i), 0.055, 'd9432f', { sides: 5 }) }, squash: (k, x, z, i) => { pumpkin(k, x, 0.1, z, 0.15 + 0.03 * (i % 2), i * 40); k.ball(x + 0.2, 0.17, z + 0.1, 0.13, LEAVES[i % 3], { sides: 6, tall: 0.4 }).ball(x - 0.18, 0.16, z - 0.13, 0.12, LEAVES[(i + 1) % 3], { sides: 6, tall: 0.4 }) } }

// ---- The barn ------------------------------------------------------------------------------
// Its roof is broken once on each side, as barns have it, and hollow: under it lies the loft.
const BARN = { x: 8, z: -2, w: 9.6, d: 12, high: 2.75 }, KNEE = 3.05, KNEEHIGH = 2.25, RIDGE = 3.45, HATCH = 0.8
function barnroof(shell, inside, blind) {
  const { w, d, high } = BARN, half = w / 2, out = half + 0.36, t = 0.14, foot = -KNEEHIGH / (half - KNEE) * 0.36, over = 0.55
  const line = [[-out, foot], [-KNEE, KNEEHIGH], [0, RIDGE], [KNEE, KNEEHIGH], [out, foot]], up = x => RIDGE - (RIDGE - KNEEHIGH) * x / KNEE
  shell.within(0, high, 0, 0, k => {
    for (let i = 1; i < 5; i++) {
      const [a, b] = line[i - 1], [c, e] = line[i], n = i === 1 || i === 4 ? 4 : 2
      k.board([[a, b], [c, e], [c, e + t], [a, b + t]], -d - over, over, SHED)
      for (let j = 0; j < n; j++) { const at = s => [a + (c - a) * s / n, b + (e - b) * s / n + t], p = at(j), q = at(j + 1); k.roof(-d - over, over, Math.min(p[1], q[1]) - 0.24, [p, q]) }
      for (const z of [over + 0.02, -d - over - 0.02]) k.bar([a, b + 0.04, z], [c, e + 0.04, z], 0.085, CREAM, 6)
    }
    k.box(0, RIDGE + t - 0.05, -d / 2, 0.24, 0.12, d + over * 2 + 0.06, '6a4a42', FLAT)
    // The two gables; there is a hatch in the front one, with a beam over it to hoist things up.
    for (const [z, turn] of [[0, 0], [-d, 180]]) k.within(0, 0, z, turn, k => {
      const open = turn ? 0 : HATCH, sheet = (kit, z0, z1, c) => {
        if (!open) { kit.board([[-half, 0], [half, 0], [KNEE, KNEEHIGH], [0, RIDGE], [-KNEE, KNEEHIGH]], z0, z1, c); return }
        kit.board([[open, 0], [half, 0], [KNEE, KNEEHIGH], [open, up(open)]], z0, z1, c).board([[-half, 0], [-open, 0], [-open, up(open)], [-KNEE, KNEEHIGH]], z0, z1, c).board([[-open, 1.9], [open, 1.9], [open, up(open)], [0, RIDGE], [-open, up(open)]], z0, z1, c)
      }
      sheet(k, -0.12, 0, RED)
      inside.within(0, high, z, turn, k => sheet(k, -0.24, -0.12, 'planks b98656'))
      for (const s of [-1, 1]) k.solid(s < 0 ? -half : open, -0.24, s < 0 ? -open : half, 0, 0, 1).solid(s < 0 ? -KNEE - 0.6 : open, -0.24, s < 0 ? -open : KNEE + 0.6, 0, 1, KNEEHIGH)
      k.solid(-1.9, -0.24, 1.9, 0, KNEEHIGH, RIDGE - 0.4); if (open) k.solid(-open, -0.24, open, 0, 1.9, KNEEHIGH)
      k.box(0, -0.12, 0.03, w + 0.1, 0.16, 0.08, CREAM, FLAT)
      for (const s of [-1, 1]) k.bar([s * (half - 0.35), 0.12, 0.03], [s * (KNEE - 0.1), KNEEHIGH - 0.25, 0.03], 0.055, CREAM, 4)
      if (open) {
        for (const s of [-1, 1]) k.box(s * open, 0, 0.03, 0.12, 1.96, 0.1, CREAM, FLAT); k.box(0, 1.88, 0.03, open * 2 + 0.24, 0.13, 0.12, CREAM, FLAT)
        for (const s of [-1, 1]) k.within(s * (open + 0.05), 0.05, 0.06, s * 28, k => { k.box(s * 0.38, 0, 0, 0.74, 1.8, 0.05, RED, FLAT); for (const y of [0, 1.7]) k.box(s * 0.38, y, 0.03, 0.74, 0.1, 0.03, CREAM, FLAT); k.bar([s * 0.05, 0.08, 0.035], [s * 0.7, 1.74, 0.035], 0.035, CREAM, 4) })
        k.bar([0, 2.55, -0.6], [0, 2.55, 1.35], 0.09, BEAM, 6).drum(0, 2.28, 1.15, 0.13, 0.09, '5a5560', { sides: 12, tip: 90 }).bar([0.1, 2.35, 1.2], [0.1, 1.82, 1.2], 0.018, 'grain c9ac70', 5); sack(k, 0.1, 1.2, 0, { y: 1.36, h: 0.48 })
      } else paw(k, 0, 1.55, 0.02, 1.5, CREAM)
    })
    // A small house for the wind on the ridge, and a Huahua that shows where it blows from.
    k.within(0, RIDGE - 0.05, -9, 0, k => {
      k.box(0, 0, 0, 1.15, 0.95, 1.15, RED, FLAT).solid(-0.6, -0.6, 0.6, 0.6, 0, 1.15)
      for (const a of [0, 90, 180, 270]) k.within(0, 0, 0, a, k => { for (let i = 0; i < 4; i++) k.box(0, 0.36 + i * 0.13, 0.585, 0.7, 0.07, 0.04, '6b3a34', { ...FLAT, tip: 28 }); for (const s of [-1, 1]) k.box(s * 0.53, 0.1, 0.56, 0.1, 0.86, 0.08, CREAM, FLAT); k.box(0, 0.9, 0.56, 1.16, 0.09, 0.1, CREAM, FLAT) })
      k.lathe(0, 0.96, 0, [[1.02, 0], [1.02, 0.06], [0.42, 0.42], [0, 0.72]], SHED, { sides: 4, turn: 45 }); vane(k, 0, 1.6, 0, 40)
    })
  })
  // From afar nobody sees that it is hollow.
  blind.box(0, high, -0.16, HATCH * 2, 1.9, 0.03, '4a2f2a', FLAT).box(0, 0, -0.06, 3.1, 2.3, 0.03, '4a2f2a', FLAT)
}
function barn(kits) {
  const { x, z, w, d, high } = BARN
  cottage(kits, x, 0.14, z, -90, {
    w, d, high, out: RED, inner: 'planks b98656', base: 'blocks a29aa0 .55 .3', trim: CREAM, floor: 'planks a07444', ceiling: false,
    front: [door(0, 3, 2.3)], left: [pane(2.6, 1.1, 0.8, 1.7), pane(-2.6, 1.1, 0.8, 1.7)], right: [door(2.4, 1.5, 1.9, { leaf: RED }), pane(-2.4, 1.1, 0.8, 1.7)], back: [pane(-2.6, 1.1, 0.8, 1.7), pane(2.6, 1.1, 0.8, 1.7)],
    fit(k, out) {
      barnroof(out, k, kits[2])
      // Two doors on a rail, slid open.
      out.box(0, 2.42, 0.13, 6.7, 0.07, 0.06, '4a4650', FLAT); for (const s of [-1, 1]) out.within(s * 2.42, 0.06, 0.13, 0, k => { k.box(0, 0, 0, 1.6, 2.3, 0.07, RED, FLAT); for (const y of [0, 1.08, 2.18]) k.box(0, y, 0.05, 1.6, 0.12, 0.04, CREAM, FLAT); for (const a of [-1, 1]) k.box(a * 0.74, 0, 0.05, 0.12, 2.3, 0.04, CREAM, FLAT).box(a * 0.5, 2.24, 0.03, 0.06, 0.22, 0.05, '4a4650', FLAT); k.bar([-0.7, 0.12, 0.05], [0.7, 1.08, 0.05], 0.045, CREAM, 4).bar([0.7, 1.2, 0.05], [-0.7, 2.18, 0.05], 0.045, CREAM, 4) })
      out.box(0, 2.52, 0.05, 3.3, 0.36, 0.05, 'planks 7a2f26', FLAT).within(0, 2.7, 0.078, 0, k => k.sign(0, 0, 0, 3.2, 0.32, 'BARLEYBARK', { as: 'burnt', font: 'farm', paper: '#7a2f26', ink: '#fff3dc' }))
      out.box(0, -0.14, 0.75, 3.4, 0.1, 1.5, 'planks a07444', FLAT).solid(-1.7, 0, 1.7, 1.5, -0.14, -0.04); lantern(out, -1.75, 1.7, 0.02); lantern(out, 1.75, 1.7, 0.02)
      // The loft: a floor on beams over the front half, to be climbed on bales.
      const L = 2.75, edge = -5.3, wide = w - 0.5
      k.box(0, L - 0.1, edge / 2 - 0.12, wide, 0.1, -edge - 0.24, 'planks b07f4c', FLAT).solid(-wide / 2, edge, wide / 2, -0.24, L - 0.14, L)
      for (const v of [-1.4, -3.2, edge + 0.12]) k.box(0, L - 0.32, v, wide, 0.22, 0.2, BEAM, FLAT)
      for (const s of [-1.9, 1.9]) { k.box(s, 0, edge + 0.12, 0.24, L - 0.3, 0.24, BEAM).solid(s - 0.12, edge, s + 0.12, edge + 0.24, 0, L - 0.3); for (const a of [-1, 1]) k.bar([s, 1.75, edge + 0.12], [s + a * 0.65, L - 0.3, edge + 0.12], 0.06, BEAM, 5) }
      rail(k, L, [[-2.7, edge + 0.08], [wide / 2 - 0.05, edge + 0.08]], { colour: BEAM })
      // The bones of the roof.
      for (const v of [-0.5, -3.3, -6, -8.7, -11.5]) { for (const s of [-1, 1]) k.bar([s * (w / 2 - 0.2), high, v], [s * (KNEE - 0.03), high + KNEEHIGH - 0.08, v], 0.075, BEAM, 5).bar([s * KNEE, high + KNEEHIGH - 0.1, v], [0, high + RIDGE - 0.1, v], 0.075, BEAM, 5); k.box(0, high + KNEEHIGH - 0.2, v, KNEE * 2, 0.16, 0.14, BEAM, FLAT) }
      k.box(0, high - 0.16, -8.7, wide, 0.2, 0.18, BEAM, FLAT)
      for (const [a, b, n] of [[-3.75, -5.85, 3], [-3.75, -6.8, 2], [-3.75, -7.75, 1]]) for (let i = 0; i < n; i++) bale(k, a, i * 0.78, b, i % 2 ? 3 : -2)
      // Up there: a bed of bales, and the best view of the yard.
      bale(k, 3.4, L, -1.2); bale(k, 3.4, L, -2.15, 2); k.box(3.4, L + 0.78, -1.65, 1.2, 0.05, 1.6, 'checks c8504a 7', { bevel: 0.02 }); bale(k, -3.3, L, -1, 90); bale(k, 3.2, L, -4.1, 90)
      k.ball(2, L + 0.02, -4.1, 0.8, STRAW, { tall: 0.36, sides: 11 }); barrel(k, -2.9, L, -2.4); k.ware(BINOCULARS, -2.9, L + 0.77, -2.4).ware(ROPE, 2.3, L + 0.05, -0.8)
      k.dog(-1.3, -2.1, 24, { name: 'Rusty', look: tidy({ coat: 'fawn', hat: 'cap', hatColour: 'sun', neck: 'bandana', neckColour: 'coral', top: 'tee', topColour: 'cream', bottom: 'shorts', bottomColour: 'navy', brows: 'bushy' }), doing: { loop: 'look' }, lines: ['I count the hay. One. There, done.', 'Jump out of the hatch! The heap throws you back. We have never found out why.', 'Somebody pressed a paw into the wheat, west of here. Nobody did it. I have asked everybody. Twice.'] }, L)
      // Two boxes for guests who snore, with fresh straw.
      for (const s of [0, 1]) { const a = 1.2 + s * 1.95; k.ball(a + 0.6, 0.02, -11, 0.72, STRAW, { tall: 0.22, sides: 11 }).ball(a + 0.3, 0.02, -10.3, 0.5, 'grain e8c870', { tall: 0.2, sides: 9 }) }
      for (const a of [0.7, 2.7]) { for (const y of [0.1, 0.4, 0.7]) k.box(a, y, -10.6, 0.07, 0.2, 2.1, 'planks c08a58', FLAT); k.box(a, 0, -9.55, 0.14, 1.15, 0.14, BEAM).solid(a - 0.05, -11.7, a + 0.05, -9.5, 0, 0.92) }
      k.sign(1.7, 2.02, -11.74, 1.1, 0.34, 'SNORING', { as: 'burnt', font: 'farm', paper: '#c08a58', ink: '#3a2418' }); k.sign(3.7, 2.02, -11.74, 1.1, 0.34, 'NO SNORING', { as: 'burnt', font: 'farm', paper: '#c08a58', ink: '#3a2418' })
      // Tools, sacks, and pumpkins that wait for their day.
      counter(k, -3.6, -11.1, 0, { w: 1.9, d: 0.7, h: 0.55, colour: 'planks 9a6a3c' }); k.ware('Hammer', -4, 0.55, -11, { tip: 90, turn: 40 }); k.ware('Paint', -3.3, 0.55, -11.2, { hue: 'd9483f' }); k.ware('Brush', -3.05, 0.55, -11, { tip: 90, turn: 80 }); mug(k, -3.65, 0.55, -10.95, 'f6c945'); picture(k, -3.85, 1.35, -11.74, 0.9, 0.6, 'sun', { draw: 'child' })
      for (const [i, a] of [-1.9, -1.45, -1].entries()) { k.bar([a, 0.1, -11.62], [a, 1.35, -11.7], 0.024, OAK, 6); if (i === 1) { k.box(a, 1.28, -11.68, 0.26, 0.04, 0.03, STEEL, FLAT); for (const u of [-0.11, 0, 0.11]) k.box(a + u, 1.3, -11.68, 0.02, 0.26, 0.02, STEEL, FLAT) } else k.box(a, 1.3, -11.68, i ? 0.34 : 0.2, i ? 0.06 : 0.3, 0.03, STEEL, FLAT) }
      for (const [a, b] of [[4.2, -7], [3.75, -7.25], [4.15, -7.6]]) sack(k, a, b, 40, { y: 0, h: 0.5 }); sack(k, 3.55, -6.7, 0, { y: 0, h: 0.44, of: 'f6c945' }); barrel(k, 4.15, 0, -6.1)
      crate(k, 3.9, 0, -1.3, 90, (k, y) => { for (const [a, b, r] of [[-0.2, 0.05, 0.17], [0.2, -0.05, 0.16]]) pumpkin(k, a, y - 0.12, b, r) }); crate(k, 3.9, 0, -2.4, 90, (k, y) => { for (let i = 0; i < 10; i++) ear(k, -0.3 + i % 5 * 0.15, y, -0.1 + (i / 5 | 0) * 0.02, i * 3, 78) }); pumpkin(k, 3.3, 0, -0.75, 0.3); pumpkin(k, 2.75, 0, -0.6, 0.2, 30, 'f0b24a'); ladder(k, 4.35, -3.8, -90, { h: 2.3 })
      shelf(k, -4.4, -2.7, 90, { w: 1.9, h: 1.5, of: ['jars', 'fruit', 'tins', 'jars'], rows: 4 }); bench(k, -3.9, -0.7, 0, { w: 1.2, colour: 'planks b0793f' })
      pendant(k, 0, -2.4, { from: L - 0.1, h: 0.3, colour: '4a4650', r: 0.2 }); for (const v of [-6.6, -10]) pendant(k, 0.4, v, { from: high + KNEEHIGH - 0.2, h: 1.7, colour: '4a4650', r: 0.26 }); lantern(k, 0.9, L + 1.55, -0.26, '4a4650')
    }
  })
}

// ---- The tower full of corn ------------------------------------------------------------------
const TOWER = { x: 12.6, z: 6.5, y: 6.1 }
function silo(k) {
  const { x, z, y } = TOWER, r = 1.9, top = 7.5
  k.within(x, 0, z, 0, k => {
    k.lathe(0, -0.4, 0, [[r + 0.2, 0], [r + 0.2, 0.9], [r + 0.08, 1]], 'blocks 938e9e .55 .33', { sides: 22 }).lathe(0, 0.6, 0, [[r, 0], [r, top - 0.6]], 'blocks e2d8c6 .7 .42', { sides: 22 })
    for (let h = 1.4; h < top; h += 1.15) k.lathe(0, h, 0, [[r + 0.005, 0], [r + 0.05, 0.02], [r + 0.05, 0.09], [r + 0.005, 0.11]], '6d6a70', { sides: 22 })
    k.lathe(0, top, 0, [[r + 0.02, 0], [r + 0.16, 0.02], [r + 0.16, 0.14], [r * 0.92, 0.62], [r * 0.66, 1.12], [r * 0.3, 1.46], [0.12, 1.56], [0.12, 1.75], [0, 1.78]], 'c8483a', { sides: 22 })
    for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI; for (const [[q, h], [p, g]] of [[[r + 0.16, 0.15], [r * 0.93, 0.63]], [[r * 0.93, 0.63], [r * 0.67, 1.13]], [[r * 0.67, 1.13], [r * 0.3, 1.48]]]) k.bar([q * sin(a), top + h, q * cos(a)], [p * sin(a), top + g, p * cos(a)], 0.035, 'a83a30', 4) }
    k.ball(0, top + 1.9, 0, 0.14, 'metal e8b84a', { sides: 9 }).solid(-r * 0.88, -r * 0.88, r * 0.88, r * 0.88, -0.4, top + 0.6)
    // A gallery round it, on struts.
    const e = 2.95, g = 0.09
    ring(4, 2.42, (a, b, t) => k.within(a, 0, b, t, k => { for (let i = 0; i < 12; i++) k.box(-e + 0.25 + i * 0.4909, y - 0.08, 0, 0.46, 0.08, 1.06, 'planks b0803f', FLAT); k.box(0, y - 0.24, 0.42, e * 2, 0.16, 0.14, BEAM, FLAT) }))
    ring(8, 1, (a, b) => k.bar([a * (r - 0.05), y - 1.35, b * (r - 0.05)], [a * 2.75, y - 0.2, b * 2.75], 0.075, BEAM, 5), PI / 8)
    k.solid(-e, -e, e, e, y - 0.24, y)
    rail(k, y, [[-0.75, -e + g], [-e + g, -e + g], [-e + g, e - g], [-0.6, e - g]], { colour: BEAM }); rail(k, y, [[0.75, -e + g], [e - g, -e + g], [e - g, e - g], [0.6, e - g]], { colour: BEAM })
    k.bar([0, top - 0.25, r - 0.1], [0, y + 2.65, e + 0.2], 0.085, BEAM, 6).vine(0, e + 0.14, 0, y, y + 2.6, [0, 1])
    // What is in it, painted by somebody who was hungry.
    k.within(-r - 0.06, 3.35, 0, -90, k => { k.box(0, -0.95, 0, 1.5, 1.9, 0.09, 'planks 5f8f5a', { bevel: 0.02 }).sign(0, -0.62, 0.05, 1.36, 0.46, 'NOT BONES', { as: 'brush', font: 'farm', paper: '#5f8f5a', ink: '#fff3dc' }); k.within(-0.02, -0.28, 0.07, 0, k => ear(k, 0, 0, 0, 0, 0, 3.6), { roll: -10 }) })
    k.within(0, 0, -r - 0.02, 180, k => { k.box(0, 0.55, 0, 1, 1.2, 0.1, '6d6a70', { bevel: 0.03 }).box(0, 0.62, 0.05, 0.84, 1.06, 0.04, 'c8483a', FLAT).ball(0.28, 1.1, 0.1, 0.05, 'metal e8c060', { sides: 7 }); k.ball(0, 0.02, 0.5, 0.62, 'f6c945', { tall: 0.42, sides: 11 }).ball(0.45, 0.02, 0.65, 0.3, 'eab836', { tall: 0.4, sides: 9 }) })
  })
  planks(k, [x, z - 2.95, y], [x, BARN.z + 0.5, BARN.high + RIDGE + 0.26], 1.1, 0.1)
}

// ---- The house ---------------------------------------------------------------------------------
const HOME = { x: -7, z: -12, y: 0.42 }
function home(kits) {
  const [shell] = kits, { x, z, y } = HOME, SHUT = { shut: 'planks 4f8a8a' }, ROOF = { colour: 'tiles b5583f', trim: CREAM }
  cottage(kits, x, y, z, 0, {
    w: 8.4, d: 6.4, high: 2.4, out: 'planks f3e6c8', inner: 'planks e2c08a', base: 'blocks a29aa0 .55 .3', trim: 'fffaf0', floor: 'planks a8753f', ceiling: 'planks ecd6a8',
    front: [door(0, 1.4, 1.8, { leaf: 'planks 4f8a8a' }), pane(-2.6, 1.3, 0.6, 1.8, SHUT), pane(2.6, 1.3, 0.6, 1.8, SHUT)], left: [pane(0, 1.4, 0.6, 1.8, SHUT)], right: [pane(0, 1.4, 0.6, 1.8, SHUT)], back: [pane(-2.4, 1.2), pane(2, 1.2)],
    roof: { ...ROOF, rise: 2.3, over: 0.42, across: true },
    fit(k, out) {
      // The kitchen on the right: everything in it was a field last week.
      k.within(2.9, 0, -5.75, 0, k => { k.box(0, 0.1, 0, 0.9, 0.62, 0.6, '4f6f7a', { bevel: 0.04 }).box(0, 0.7, 0, 0.98, 0.05, 0.68, '2f2c36').box(-0.16, 0.24, 0.305, 0.4, 0.28, 0.02, 'glow ff9a3c').box(-0.16, 0.38, 0.32, 0.42, 0.02, 0.02, '2f2c36').bar([0, 0.72, -0.12], [0, 2.4, -0.12], 0.08, '4f6f7a', 9).lathe(0.2, 0.75, 0.05, [[0, 0], [0.17, 0], [0.2, 0.2], [0.17, 0.2], [0.15, 0.17], [0, 0.17]], 'c8483a', { sides: 12 }).solid(-0.45, -0.3, 0.45, 0.3, 0, 0.75) })
      counter(k, 1.2, -5.8, 0, { w: 2.1, d: 0.6, h: 0.54, colour: 'planks 4f8a8a' }); plate(k, 0.6, 0.54, -5.75, 'Tomato'); for (let i = 0; i < 4; i++) k.ware('Carrot', 1 + i * 0.06, 0.54, -5.72, { tip: 84, turn: 8 * i }); k.ware('Loaf', 1.7, 0.54, -5.8, { turn: 20 }); ear(k, 1.95, 0.56, -5.7, 30)
      table(k, 2.1, -2.7, 0, { w: 1.6, d: 0.95, cloth: 'checks 4f8a8a 7' }); for (const [a, b, t] of [[1.7, -3.55, 0], [2.5, -3.55, 0], [1.7, -1.85, 180], [2.5, -1.85, 180]]) chair(k, a, b, t); pumpkin(k, 2.1, 0.48, -2.7, 0.13); plate(k, 1.65, 0.48, -2.95, 'Loaf', '4f8a8a'); plate(k, 2.55, 0.48, -2.45, 'Pear', '4f8a8a'); mug(k, 1.6, 0.48, -2.45, 'f6c945'); mug(k, 2.6, 0.48, -2.95, 'd9503f')
      pendant(k, 2.1, -2.7, { from: 2.32, h: 0.5, colour: '4f8a8a' })
      // The parlour on the left, with a clock that knows when to feed whom.
      sofa(k, -3.55, -2.4, 90, { w: 1.6, colour: 'cloth c8504a', cushions: 'cloth f0d8a8' }); rug(k, -1.9, -2.5, 2, 1.7, 'cloth 4f8a8a'); grandfather(k, -0.9, -5.95, 0); shelf(k, -2.2, -6, 0, { w: 1.3, h: 1.4, of: ['books', 'jars', 'plates'], rows: 3 }); bed(k, -3.55, -5.2, 0, { quilt: 'cloth e0a63a' }); stool(k, -2.6, -2.4, 0, { pad: 'e0a63a', colour: OAK }); pendant(k, -1.9, -2.5, { from: 2.32, h: 0.5, colour: 'c8504a' })
      picture(k, 0.1, 1.5, -6.14, 0.8, 0.6, 'corn, my love', { paper: '#fff3dc', ink: '#c8642f' })
      chimney(out, 2.9, -5.5, 2.6, 5.6, 'brick b5674a'); out.smoke?.(2.9, 6, -5.5)
      for (const a of [-2.3, 2.3]) dormer(out, a, 3.05, -0.75, 'tiles b5583f', 'planks f3e6c8', 'fffaf0', { w: 1.15, h: 0.8, deep: 1.7 })
      for (const a of [-2.6, 2.6]) blooms(out, a, 0.42, 0.17, 1.3); for (const [s, t] of [[-1, -90], [1, 90]]) out.within(s * 4.2, 0, -3.2, t, k => blooms(k, 0, 0.42, 0.17, 1.3, ['f6c945', 'ffffff', 'e8574a']))
      for (const s of [-1, 1]) out.within(s * 4.2, 0, -3.2, s * 90, k => paw(k, 0, 3.35, 0.02, 0.8, 'c8504a'))
    }
  })
  // The porch, where the day is talked over. One can walk on its roof.
  shell.within(x, 0, z, 0, k => {
    const n = 20; for (let i = 0; i < n; i++) k.box((i + 0.5) / n * 8.4 - 4.2, y - 0.09, 1.1, 8.4 / n - 0.025, 0.09, 2.2, 'planks b98a5a', FLAT); k.box(0, -0.2, 2.12, 8.3, y + 0.1, 0.08, 'planks 9a6a3c', FLAT).solid(-4.2, 0, 4.2, 2.2, -0.3, y); k.within(0, y, 2.2, 0, k => steps(k, 1.9, y, { colour: 'planks b98a5a', side: '', pitch: 1.6 }))
    for (const a of [-4.05, -1.25, 1.25, 4.05]) { k.box(a, y, 2.05, 0.13, 1.95, 0.13, 'fffaf0').solid(a - 0.07, 1.98, a + 0.07, 2.12, y, y + 1.9); for (const s of [-1, 1]) if (Math.abs(a + s * 0.4) < 4.2) k.bar([a, y + 1.45, 2.05], [a + s * 0.38, y + 1.86, 2.05], 0.04, 'fffaf0', 4) }
    rail(k, y, [[-1.25, 2.05], [-4.05, 2.05], [-4.05, 0.1]], { colour: 'fffaf0', high: 0.52, step: 0.45, r: 0.026 }); rail(k, y, [[1.25, 2.05], [4.05, 2.05], [4.05, 0.1]], { colour: 'fffaf0', high: 0.52, step: 0.45, r: 0.026 })
    k.box(0, y + 1.86, 2.05, 8.5, 0.14, 0.15, 'fffaf0', FLAT).within(0, y, 0, -90, k => k.board([[0, 2.2], [2.5, 1.98], [2.5, 2.09], [0, 2.31]], -4.4, 4.4, 'tiles a24d38').roof(-4.4, 4.4, 1.9, [[0, 2.31], [2.5, 2.09]]))
    // Two chairs that rock, a drum for a table between them.
    for (const [a, c] of [[-3.3, 'c8504a'], [-2, 'e0a63a']]) k.within(a, y, 0.95, 12, k => { for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const p = i / 6 * 1.7 - 0.85, q = (i + 1) / 6 * 1.7 - 0.85; k.bar([s * 0.26, 0.04 + 0.16 * p * p, p * 0.55], [s * 0.26, 0.04 + 0.16 * q * q, q * 0.55], 0.025, DARK, 5) } for (const b of [-0.22, 0.22]) k.bar([s * 0.26, 0.05, b], [s * 0.24, 0.5, b], 0.022, OAK, 5); k.box(s * 0.28, 0.5, 0, 0.07, 0.035, 0.56, OAK) } k.box(0, 0.3, 0, 0.5, 0.06, 0.48, 'cloth ' + c, { bevel: 0.02 }); for (let i = 0; i < 4; i++) k.box(-0.18 + i * 0.12, 0.34, -0.25, 0.06, 0.66, 0.03, OAK, { ...FLAT, tip: -9 }); k.box(0, 0.94, -0.35, 0.56, 0.1, 0.04, OAK); k.seat(0, 0.38, 0).solid(-0.26, -0.28, 0.26, 0.26, 0, 0.36) })
    barrel(k, -2.65, y, 0.8, { h: 0.5, r: 0.2 }); k.ware('Mug', -2.65, y + 0.47, 0.8, { hue: 'f4f0e6' }); pumpkin(k, 1.75, y, 1.75, 0.22); pumpkin(k, 2.25, y, 1.8, 0.16, 50, 'f0b24a'); pumpkin(k, 1.2, 0, 2.75, 0.26, 20); lantern(k, 0.95, y + 1.6, 0.02); bone(k, 0, y + 1.93, 2.15, 0.5, CREAM)
    // The wood for the stove, against the wall.
    k.within(4.62, 0, -3.1, 90, k => stack(k, 0.01 + 2, 0.4))
  })
}

// ---- The wind pump ------------------------------------------------------------------------------
const PUMP = { x: -19.5, z: -13, y: 4.1 }
function pump(k) {
  const { x, z, y } = PUMP, top = 8.6, wide = h => 1.25 - 0.95 * h / top, IRON = 'metal a8aeb6'
  k.within(x, 0, z, 0, k => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar([a * wide(-0.4), -0.4, b * wide(-0.4)], [a * wide(top), top, b * wide(top)], 0.055, IRON, 6).box(a * 1.27, -0.2, b * 1.27, 0.4, 0.32, 0.4, 'blocks a29aa0 .5 .3')
    for (const [h, g] of [[0.2, 2.1], [2.1, 3.85], [4.2, 5.7], [5.7, 7], [7, 8.2]]) for (const t of [0, 90, 180, 270]) k.within(0, 0, 0, t, k => { const p = wide(h), q = wide(g); k.bar([-q, g, q], [q, g, q], 0.03, IRON, 4).bar([-p, h, p], [q, g, q], 0.02, IRON, 4).bar([p, h, p], [-q, g, q], 0.02, IRON, 4) })
    k.solid(-0.85, -0.85, 0.85, 0.85, 0, y - 0.2).solid(-0.55, -0.55, 0.55, 0.55, y, top).bar([0, 0, 0], [0, top, 0], 0.035, 'c8483a', 6)
    // A floor half way up: the one bed on the farm with a breeze.
    const e = 1.85; ring(4, 1.32, (a, b, t) => k.within(a, 0, b, t, k => { for (let i = 0; i < 8; i++) k.box(-e + 0.23 + i * 0.4628, y - 0.08, 0, 0.43, 0.08, 1.06, 'planks b0803f', FLAT) })); for (const s of [-1, 1]) k.box(0, y - 0.24, s * 1, e * 2, 0.16, 0.14, BEAM, FLAT); k.solid(-e, -e, e, e, y - 0.24, y)
    rail(k, y, [[0.7, -e + 0.08], [-e + 0.08, -e + 0.08], [-e + 0.08, e - 0.08], [e - 0.08, e - 0.08]], { colour: BEAM, high: 0.5 })
    // The wheel, looking out over the yard, and its tail with a bone.
    k.within(0, top, 0, 118, k => {
      k.box(0, -0.12, 0, 0.42, 0.34, 0.7, 'c8483a', { bevel: 0.05 }).bar([0, 0.05, -0.3], [0, 0.05, 0.85], 0.06, '5a5560', 7).ball(0, 0.05, 0.92, 0.17, 'c8483a', { sides: 10 })
      for (let i = 0; i < 16; i++) k.within(0, 0.05, 0.72, 0, k => k.within(0, 0.42, 0, 26, k => k.board([[-0.1, 0], [0.1, 0], [0.235, 1.32], [-0.235, 1.32]], -0.012, 0.012, i % 4 ? 'eef0ee' : 'c8483a')), { roll: i * 22.5 })
      k.lathe(0, 0.05, 0.72, [[0.98, -0.02], [1.02, -0.02], [1.02, 0.02], [0.98, 0.02], [0.98, -0.02]], '6d6a70', { tip: 90, sides: 24 }); for (let i = 0; i < 4; i++) k.bar([0, 0.05, 0.72], [1.68 * sin(i * PI / 2 + 0.2), 0.05 + 1.68 * cos(i * PI / 2 + 0.2), 0.72], 0.022, '6d6a70', 4)
      k.bar([0, 0.05, -0.3], [0, 0.05, -2.3], 0.035, IRON, 5).bar([0, 0.45, -1.9], [0, 0.05, -0.4], 0.02, IRON, 4).within(0, 0.05, -2.45, 90, k => k.board([[-0.75, -0.42], [0.45, -0.24], [0.45, 0.24], [-0.75, 0.42]], -0.02, 0.02, 'f6c945').within(-0.15, 0, 0, 0, k => { for (const s of [0, 180]) k.within(0, 0, 0, s, k => bone(k, 0, 0, 0.03, 0.42, 'c8483a')) }))
    })
  })
  // What it pumps: a tank, and a trough that is always full.
  tank(k, x + 3.1, 0, z - 1.4); k.bar([x, 0.7, z], [x + 2.6, 0.95, z - 1.2], 0.045, '6d6a70', 6)
  k.within(x + 2.9, 0, z + 1.7, 8, k => { k.box(0, 0, 0, 2.3, 0.44, 0.8, 'planks 9a6a3c', { solid: true }).box(0, 0.445, 0, 2.1, 0.012, 0.62, 'wet 6fb4cc', FLAT); for (const s of [-1, 1]) k.box(s * 1.12, 0, 0, 0.12, 0.52, 0.9, BEAM).box(0, 0.4, s * 0.37, 2.3, 0.1, 0.08, 'planks b98a5a', FLAT); for (const s of [-0.7, 0.7]) k.box(s, 0.02, 0, 0.06, 0.38, 0.84, '5a5560', FLAT) })
}

// ---- In the yard -----------------------------------------------------------------------------------
function tractor(k, x, z, turn) {
  k.within(x, 0, z, turn, k => {
    const RUST = 'wet c8402f'
    for (const s of [-1, 1]) { tyre(k, -0.75, s * 0.78, 0.78, 0.4); tyre(k, 1.35, s * 0.62, 0.42, 0.26); k.within(-0.75, 0.78, s * 0.76, 0, k => { for (let i = 0; i < 6; i++) { const a = (i / 6 - 0.32) * 2.1, b = ((i + 1) / 6 - 0.32) * 2.1, q = 0.92; k.board([[q * sin(a), q * cos(a)], [q * sin(b), q * cos(b)], [(q + 0.05) * sin(b), (q + 0.05) * cos(b)], [(q + 0.05) * sin(a), (q + 0.05) * cos(a)]].reverse(), -0.24, 0.24, RUST) } }) }
    k.box(-0.35, 0.5, 0, 1.3, 0.34, 0.6, '4a4650', { bevel: 0.04 }).box(0.85, 0.52, 0, 1.5, 0.2, 0.44, '4a4650', { bevel: 0.04 }).box(1.35, 0.36, 0, 0.12, 0.12, 1.1, '4a4650', FLAT)
    k.box(0.88, 0.7, 0, 1.5, 0.52, 0.62, RUST, { bevel: 0.09 }).box(0.88, 1.2, 0, 1.36, 0.06, 0.4, CREAM, { bevel: 0.02 }); for (const s of [-1, 1]) { k.box(0.9, 0.86, s * 0.312, 1.1, 0.07, 0.02, CREAM, FLAT); for (let i = 0; i < 5; i++) k.box(0.55 + i * 0.12, 0.98, s * 0.312, 0.05, 0.16, 0.02, '4a4650', FLAT) }
    // It smiles; nobody has the heart to tell it that it is a machine.
    for (const s of [-1, 1]) k.lathe(1.64, 1.02, s * 0.2, [[0.1, 0], [0.12, 0.05], [0.09, 0.07], [0, 0.07]], 'metal d0d4d2', { roll: -90, sides: 12 }).lathe(1.7, 1.02, s * 0.2, [[0.085, 0], [0, 0.02]], 'glow fff0c0', { roll: -90, sides: 12 }); for (let i = 0; i < 6; i++) { const a = (i / 6 - 0.5) * 2, b = ((i + 1) / 6 - 0.5) * 2; k.bar([1.645, 0.74 + 0.07 * a * a, a * 0.2], [1.645, 0.74 + 0.07 * b * b, b * 0.2], 0.022, CREAM, 4) }
    k.bar([0.5, 1.2, 0.18], [0.5, 1.75, 0.18], 0.045, '5a5560', 8).lathe(0.5, 1.72, 0.18, [[0.05, 0], [0.065, 0.02], [0.065, 0.1], [0.04, 0.1]], '3a3540', { sides: 9 }).box(0.08, 0.75, 0, 0.1, 0.62, 0.56, RUST, { bevel: 0.03 }).bar([0.08, 1.28, 0], [-0.2, 1.42, 0], 0.025, '3a3540', 6).lathe(-0.22, 1.42, 0, [[0.19, 0], [0.215, 0.012], [0.19, 0.03], [0.175, 0.012], [0.19, 0]], '3a3540', { roll: 62, sides: 16 })
    k.box(-0.75, 0.84, 0, 0.42, 0.09, 0.5, 'cloth f6c945', { bevel: 0.03 }).box(-0.98, 0.9, 0, 0.08, 0.36, 0.48, 'cloth f6c945', { bevel: 0.03 }).seat(-0.72, 0.94, 0, 90)
    k.box(-1.32, 0.45, 0, 0.3, 0.06, 0.12, '4a4650').within(1.66, 0.6, 0, 90, k => k.box(0, -0.07, 0, 0.5, 0.16, 0.02, CREAM, FLAT).sign(0, 0.01, 0.012, 0.46, 0.13, 'WOOF 1'))
    k.solid(-1.5, -0.95, 0.1, 0.95, 0, 0.86).solid(0.1, -0.65, 1.7, 0.65, 0, 1.24)
  })
}
// Hay on four wheels. It throws, like all the hay on this farm.
function wagon(k, x, z) {
  for (const [a, b] of [[-1.2, -0.85], [-1.2, 0.85], [1.2, -0.85], [1.2, 0.85]]) spoked(k, x + a, 0.52, z + b, 0.5)
  for (const s of [-1.2, 1.2]) k.bar([x + s, 0.52, z - 0.95], [x + s, 0.52, z + 0.95], 0.05, '5a5560', 6)
  k.box(x, 0.68, z, 3.5, 0.12, 1.5, 'planks a8743f').bar([x + 1.7, 0.6, z], [x + 2.9, 0.12, z + 0.2], 0.05, BEAM, 6); for (const s of [-1, 1]) { for (const h of [0.84, 1.08]) k.box(x, h, z + s * 0.76, 3.5, 0.16, 0.05, 'planks c08a58', FLAT); for (const a of [-1.65, 0, 1.65]) k.box(x + a, 0.7, z + s * 0.8, 0.09, 0.66, 0.06, BEAM, FLAT) }
  for (const [a, b, r, c] of [[-0.95, 0, 0.78, 'grain e2bc58'], [0.95, 0.05, 0.78, 'grain e8c870'], [0, 0, 0.9, 'grain dcb452'], [-0.4, 0.3, 0.5, 'grain e8c870'], [0.5, -0.3, 0.5, 'grain d2a546']]) k.ball(x + a, 0.98, z + b, r, c, { tall: 0.74, sides: 11 })
  k.solid(x - 1.75, z - 0.85, x + 1.75, z + 0.85, 0, 1.52); k.solids[k.solids.length - 1].bounce = 10.6
}
// The stand by the track: one takes what one likes and leaves a woof.
function stand(k, x, z) {
  k.within(x, 0, z, 180, k => {
    for (const a of [-2.3, 2.3]) for (const [b, h] of [[0.9, 2.05], [-1.1, 2.5]]) k.box(a, 0, b, 0.12, h, 0.12, 'fffaf0').solid(a - 0.06, b - 0.06, a + 0.06, b + 0.06, 0, h)
    for (let i = 0; i < 12; i++) k.within(-2.53 + (i + 0.5) * 0.4217, 2.52, -1.25, 0, k => { k.box(0, -0.02, 1.2, 0.422, 0.05, 2.5, 'cloth ' + (i % 2 ? 'd9503f' : 'fff6e6'), FLAT).box(0, -0.26, 2.44, 0.422, 0.28, 0.03, 'cloth ' + (i % 2 ? 'd9503f' : 'fff6e6'), FLAT) }, { tip: 11 })
    k.solid(-2.5, -1.3, 2.5, 1.2, 2, 2.3)
    k.box(0, 0, 0.35, 4.3, 0.62, 0.8, 'planks 4f8a8a', { solid: true }).box(0, 0.6, 0.38, 4.5, 0.06, 0.96, 'planks c89a62'); for (let i = 0; i < 9; i++) k.box(-2 + i * 0.5, 0.04, 0.755, 0.05, 0.54, 0.02, '3f7272', FLAT)
    k.box(0, 0.1, 0.77, 2.5, 0.42, 0.03, CREAM, FLAT).sign(0, 0.31, 0.79, 2.4, 0.38, 'TAKE ONE. LEAVE A WOOF.', { as: 'card', font: 'farm', paper: '#fff3dc', ink: '#7a3a2c' })
    const FOOD = [[-1.75, rows('Tomato', 5, 3, () => ({ hue: 'd9483f' }))], [-0.88, (k, y) => { for (let i = 0; i < 12; i++) ear(k, -0.32 + i % 6 * 0.128, y + 0.01, -0.16 + (i / 6 | 0) * 0.22, 4 * (i % 3), 84) }], [0, rows('Carrot', 5, 3, i => ({ tip: 90, turn: 90 }))], [0.88, rows('Pear', 5, 3)], [1.75, rows('Apple', 5, 3, i => ({ hue: i % 3 ? 'd9483f' : '9fc24a' }))]]
    for (const [a, fill] of FOOD) crate(k, a, 0.8, 0.36, 0, fill, { tip: 26, h: 0.18 })
    k.ware(CORN, -0.45, 0.69, 0.76).ware(CORN, 0.45, 0.69, 0.76)
    for (const [i, [a, b, r]] of [[-2.9, 0.7, 0.34], [-2.75, 1.3, 0.24], [-3.35, 1.15, 0.2], [2.95, 0.8, 0.3], [2.8, 1.4, 0.2]].entries()) pumpkin(k, a, 0, b, r, i * 50, i % 3 === 1 ? 'f0b24a' : 'e8862e'); k.solid(-3.2, 0.4, -2.6, 1, 0, 0.5)
    k.box(0, 0, -0.9, 3, 0.72, 0.45, 'planks a8784a', { solid: true }); for (const [i, a] of [-1.1, -0.4, 0.4, 1.1].entries()) i % 2 ? sack(k, a, -0.9, i * 30, { y: 0.72, h: 0.4, of: 'f6c945' }) : k.lathe(a, 0.72, -0.9, [[0, 0], [0.14, 0], [0.15, 0.03], [0.15, 0.26], [0.12, 0.31], [0.12, 0.34], [0, 0.35]], i ? 'f0a83a' : 'e8c050', { sides: 12 }).lathe(a, 1.05, -0.9, [[0.13, 0], [0.13, 0.05], [0, 0.05]], 'cloth c8504a', { sides: 12 })
    k.box(0, 2.6, -1.1, 3.1, 0.56, 0.06, 'planks 7a4a30').sign(0, 2.88, -1.065, 2.95, 0.44, 'HONEST CORN', { as: 'burnt', font: 'farm', paper: '#7a4a30', ink: '#ffe9b8' }); for (const a of [-1.2, 1.2]) k.box(a, 2.3, -1.12, 0.08, 0.4, 0.05, BEAM, FLAT)
  })
}
// Four beds behind a low fence, a scarecrow that is off duty.
function garden(k, x, z) {
  k.within(x, 0, z, 0, k => {
    for (const [i, [a, b, kind]] of [[-2.1, -1.4, 'cabbage'], [2.1, -1.4, 'tomato'], [-2.1, 1.4, 'carrot'], [2.1, 1.4, 'squash']].entries()) {
      k.box(a, 0, b, 3, 0.09, 1.5, EARTH, FLAT); for (const s of [-1, 1]) k.box(a, 0, b + s * 0.76, 3.12, 0.16, 0.07, 'planks b98a5a', FLAT).box(a + s * 1.53, 0, b, 0.07, 0.16, 1.5, 'planks b98a5a', FLAT)
      const n = kind === 'carrot' ? 8 : 4, m = kind === 'carrot' ? 3 : 2; for (let j = 0; j < n * m; j++) sprouts[kind](k, a + ((j % n + 0.5) / n - 0.5) * 2.7 + 0.04 * sin(j * 5), b + (((j / n | 0) + 0.5) / m - 0.5) * 1.25 + 0.04 * cos(j * 3), j + i)
      k.within(a - 1.3, 0, b + 0.9, 0, k => k.bar([0, 0, 0], [0, 0.42, 0], 0.018, OAK, 5).box(0, 0.36, 0, 0.62, 0.2, 0.03, 'planks fff3dc', FLAT).sign(0, 0.46, 0.017, 0.58, 0.17, { cabbage: 'NOT A BALL', tomato: 'NOT A BALL', carrot: 'NOT A STICK', squash: 'A BALL?' }[kind], { as: 'card', font: 'farm', paper: '#fff3dc', ink: '#5a7a3a' }))
    }
    rail(k, 0, [[-0.9, -2.9], [-4.4, -2.9], [-4.4, 2.9], [4.4, 2.9], [4.4, -2.9], [0.9, -2.9]], { colour: 'fffaf0', high: 0.42, r: 0.028, step: 0.9 })
    k.within(3.6, 0, -2.4, 0, k => { k.lathe(0, 0, 0, [[0, 0], [0.13, 0], [0.15, 0.24], [0.13, 0.26], [0, 0.22]], 'metal 8fb0b8', { sides: 12 }).bar([0.13, 0.08, 0], [0.34, 0.3, 0], 0.022, 'metal 8fb0b8', 6).lathe(0.35, 0.3, 0, [[0.02, 0], [0.06, 0.03], [0, 0.035]], 'metal 8fb0b8', { sides: 8, roll: -40 }); k.bar([-0.12, 0.2, 0], [-0.2, 0.36, 0], 0.012, STEEL, 5).bar([-0.2, 0.36, 0], [0.04, 0.36, 0], 0.012, STEEL, 5) })
  })
}
// A cow to practise on, made of a barrel and good will. The real one is on holiday.
function cow(k, x, z, turn) {
  k.within(x, 0, z, turn, k => {
    const HIDE = 'planks fff6e6', SPOT = '4a3f46'
    k.lathe(-0.8, 1, 0, [[0, 0], [0.4, 0], [0.44, 0.06], [0.52, 0.45], [0.54, 0.8], [0.52, 1.15], [0.44, 1.54], [0.4, 1.6], [0, 1.6]], HIDE, { roll: -90, sides: 18 }); for (const a of [-0.62, 0.6]) k.lathe(a, 1, 0, [[0.47, -0.04], [0.525, -0.03], [0.525, 0.03], [0.47, 0.04]], 'metal 6d6a70', { roll: -90, sides: 18 })
    // Spots, painted on by hand and by eye.
    for (const [a, t, r] of [[-0.35, 58, 0.24], [0.2, 96, 0.2], [0.32, 30, 0.17], [-0.1, 5, 0.2], [-0.4, -50, 0.22], [0.15, -78, 0.25], [0.38, -28, 0.13], [-0.45, 108, 0.13]]) k.within(a, 1, 0, 0, k => k.ball(0, 0.505, 0, r, SPOT, { sides: 11, tall: 0.22 }), { tip: t })
    for (const [a, b] of [[-0.52, -0.26], [-0.52, 0.26], [0.52, -0.26], [0.52, 0.26]]) k.bar([a, 0.62, b], [a * 1.12, 0.05, b * 1.2], 0.075, HIDE, 8).drum(a * 1.13, 0, b * 1.21, 0.1, 0.13, SPOT, { sides: 9 })
    k.bar([0.66, 1.15, 0], [1.02, 1.45, 0], 0.17, HIDE, 9)
    k.within(1.12, 1.52, 0, 90, k => {
      k.ball(0, 0, 0, 0.27, 'fff6e6', { sides: 12, tall: 1.05 }).ball(0, -0.12, 0.2, 0.2, 'f0a8b0', { sides: 11, tall: 0.78 }).ball(0.12, 0.12, 0.05, 0.19, SPOT, { sides: 9 })
      for (const s of [-1, 1]) k.ball(s * 0.07, -0.1, 0.385, 0.026, '9a5a66', { sides: 6 }).ball(s * 0.12, 0.07, 0.225, 0.062, 'ffffff', { sides: 8 }).ball(s * 0.115, 0.065, 0.27, 0.036, '2f2a36', { sides: 7 }).within(s * 0.24, 0.1, -0.02, 0, k => k.ball(s * 0.13, 0, 0, 0.14, s > 0 ? SPOT : 'fff6e6', { sides: 8, tall: 0.42 }), { roll: s * -16 }).bar([s * 0.13, 0.2, 0], [s * 0.2, 0.42, 0.03], 0.034, 'e8dcc0', 6)
      k.bar([-0.02, -0.02, 0.4], [0.3, -0.12, 0.42], 0.01, 'leaf 8aae52', 4).ball(0.31, -0.12, 0.42, 0.04, 'f6c945', { sides: 6 })
    })
    k.lathe(0.86, 1.02, 0, [[0.05, 0], [0.09, 0.02], [0.06, 0.13], [0, 0.15]], 'metal e8b84a', { sides: 9 })
    k.bar([-0.82, 1.2, 0], [-1.02, 0.7, 0.06], 0.02, 'grain c9ac70', 5).ball(-1.03, 0.66, 0.06, 0.07, SPOT, { sides: 7 }).ball(-0.22, 0.5, 0, 0.17, 'f0a8b0', { sides: 11 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar([-0.22 + a * 0.07, 0.4, b * 0.07], [-0.22 + a * 0.075, 0.28, b * 0.075], 0.024, 'f0a8b0', 5)
    k.lathe(-0.22, 0, 0.02, [[0, 0], [0.13, 0], [0.16, 0.2], [0.14, 0.2], [0, 0.12]], 'metal b8bec6', { sides: 11 }).solid(-0.85, -0.45, 0.85, 0.45, 0, 1.5).solid(0.85, -0.25, 1.4, 0.25, 0.9, 1.8)
  })
}
const hive = (k, x, z, turn, colour) => k.within(x, 0, z, turn, k => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 0.2, 0, b * 0.2, 0.06, 0.22, 0.06, BEAM, FLAT); k.box(0, 0.2, 0, 0.56, 0.32, 0.56, 'planks ' + colour).box(0, 0.53, 0, 0.56, 0.28, 0.56, 'planks fff3dc').box(0, 0.82, 0, 0.66, 0.07, 0.66, 'metal b8bec6').box(0, 0.23, 0.285, 0.3, 0.05, 0.02, '3a2a28', FLAT).box(0, 0.19, 0.34, 0.44, 0.03, 0.14, BEAM, FLAT).solid(-0.28, -0.28, 0.28, 0.28, 0, 0.88); for (let i = 0; i < 4; i++) k.ball(0.35 * sin(i * 1.9), 0.55 + 0.17 * i, 0.5 + 0.12 * cos(i * 2.3), 0.022, i % 2 ? '3a3024' : 'f6c945', { sides: 5 }) })

function farm(shell, inside, blind) {
  const kits = [shell, inside, blind]
  inside.indoor = 1
  barn(kits); silo(shell); home(kits); pump(shell)
  // The gate to the track, a fence to its left and right, and the stand.
  shell.within(-24.6, 0, 0, -90, k => {
    for (const s of [-1, 1]) { k.box(s * 2.5, -0.3, 0, 0.3, 3.5, 0.3, BEAM).solid(s * 2.5 - 0.15, -0.15, s * 2.5 + 0.15, 0.15, -0.3, 3.2).bar([s * 2.5, 2.3, 0], [s * 1.75, 3, 0], 0.07, BEAM, 5); spoked(k, s * 3.25, 0.52, 0.3, 0.52); pumpkin(k, s * 3.1, 0, 0.75, 0.24, s * 30) }
    k.box(0, 2.98, 0, 6, 0.24, 0.26, BEAM); for (const a of [-1.1, 1.1]) k.bar([a, 3, 0], [a, 2.75, 0], 0.014, '4a4650', 4)
    k.box(0, 2.22, 0, 2.7, 0.54, 0.07, 'planks 7a4a30'); for (const t of [0, 180]) k.within(0, 2.49, 0, t, k => k.sign(0, 0, 0.037, 2.6, 0.46, 'BARLEYBARK', { as: 'burnt', font: 'farm', paper: '#7a4a30', ink: '#ffe9b8' })); bone(k, 0, 3.42, 0, 0.9, CREAM)
  })
  rail(shell, 0, [[-24.6, -2.9], [-24.6, -9.6]], { high: 0.7 }); rail(shell, 0, [[-24.6, -9.6], [-23.4, -14.6]], { high: 0.7 }); rail(shell, 0, [[-24.6, 2.9], [-24.6, 9], [-23, 13.6]], { high: 0.7 })
  stand(shell, -18.6, 5.3)
  garden(shell, -13.5, 11.4)
  tractor(shell, -3.4, 9.4, 152)
  // The long table for the evening, with a roof of flags.
  shell.within(-6.5, 0, 1.6, 8, k => {
    table(k, 0, 0, 0, { w: 3.4, d: 0.85 }); for (const s of [-1, 1]) bench(k, 0, s * 0.82, s > 0 ? 180 : 0, { w: 3, colour: 'planks b0793f', iron: '6b4229' }); k.box(0, 0.482, 0, 3, 0.01, 0.42, 'checks d9503f 7', FLAT)
    pumpkin(k, 0, 0.49, 0, 0.16); for (const [a, b, f] of [[-1.3, 0.24, 'Loaf'], [-0.6, -0.24, 'Tomato'], [0.55, 0.24, 'Pear'], [1.3, -0.24, 'Bun']]) plate(k, a, 0.48, b, f, 'd9503f'); for (const [a, b, c] of [[-0.95, 0.26, 'f6c945'], [0.95, 0.24, '4f8a8a'], [0.2, -0.26, 'fbf6ea']]) mug(k, a, 0.48, b, c); k.ware(CORN, -1, 0.53, -0.1); k.ware('Bowl', 0.7, 0.49, -0.05, { hue: '4f8a8a', size: 1.4 })
  })
  for (const [a, b, sag] of [[[-3.2, 4.7, -11.6], [7.6, 5.2, -4.2], 1], [[-10.4, 4.4, -12.2], [-18.2, 5.6, -12.4], 0.6], [[-24.4, 3.3, 2.5], [-3.2, 4.1, -11.6], 1.3], [[7.6, 5.2, 0.4], [9.7, 6.6, 6.2], 0.3]]) flags(shell, a, b, sag, GAY)
  // Up over the roofs: out of the hatch, off the hay, over the wagon, and the porch on the way down.
  hay(shell, 3.4, -5.4, 1.6, 0.95, 9.6); wagon(shell, 0.4, -10.4); hay(shell, -14.2, -14.6, 1.45, 0.9, 10.8)
  bale(shell, 6.6, 0, 3.9, 90); bale(shell, 6.6, 0, 5.25, 84); bale(shell, 6.6, 0.78, 4.5, 92); bale(shell, 21.6, 0, -4, 90); bale(shell, 21.6, 0, -2.6, 88); bale(shell, 5.2, 0, 1.9, 20)
  // The washing, between two posts.
  shell.within(2.6, 0, -17, 18, k => { for (const s of [-1, 1]) k.box(s * 2.2, -0.2, 0, 0.1, 2.1, 0.1, BEAM).box(s * 2.2, 1.7, 0, 0.09, 0.08, 0.8, BEAM).solid(s * 2.2 - 0.06, -0.06, s * 2.2 + 0.06, 0.06, 0, 1.8); for (const b of [-0.32, 0.32]) k.bar([-2.2, 1.72, b], [2.2, 1.72, b], 0.01, 'f3e6cc', 4); for (const [a, w, h, c, b] of [[-1.5, 0.8, 0.95, 'c8504a', 0.32], [-0.4, 0.5, 0.6, 'f6c945', 0.32], [0.5, 0.8, 1, 'fff6e6', 0.32], [1.5, 0.6, 0.7, '4f8fc0', 0.32], [-0.9, 1, 1.05, 'fff6e6', -0.32], [0.9, 0.9, 0.9, '5f9a57', -0.32]]) k.box(a, 1.71 - h, b, w, h, 0.02, 'cloth ' + c, { ...FLAT, roll: 2 * sin(a * 9) }) })
  // The cow's own meadow.
  shell.within(6.4, 0, 14.6, 0, k => {
    rail(k, 0, [[-0.8, -3], [-4, -3], [-4, 3.2], [4, 3.2], [4, -3], [0.9, -3]], { high: 0.68 }); cow(k, 0.8, 0.8, -28); stool(k, 0.3, 1.5, 30, { colour: OAK, pad: 'c8504a' })
    k.box(-2.3, 0.1, 2.5, 1.9, 0.34, 0.6, 'planks 9a6238', { solid: true }).box(-2.3, 0.36, 2.5, 1.7, 0.12, 0.44, STRAW); k.box(2.3, 0.1, -3.08, 1.7, 0.72, 0.05, 'planks c89a62').within(2.3, 0.46, -3.112, 180, k => k.sign(0, 0, 0, 1.6, 0.6, 'COW\nfor practice only', { as: 'burnt', font: 'farm', paper: '#c89a62', ink: '#3a2418' }))
  })
  for (const [i, c] of ['4f8fc0', 'e0a63a', 'd9503f'].entries()) hive(shell, -3.6 + i * 1.3, 18.6 + 0.3 * i, 172, c)
  shell.within(-20.6, 0, -4.3, 60, k => { for (const s of [-1, 1]) k.box(s * 0.5, -0.1, 0, 0.08, 1.8, 0.08, BEAM); notice(k, 0, 1.25, 0.04, 1.1, 0.8, { hood: true }); k.solid(-0.5, -0.06, 0.5, 0.06, 0, 1.7) })
  shell.dog(-1.6, -1.2, -62, { name: 'Maizie', look: tidy({ coat: 'yellow', hat: 'straw', neck: 'bandana', neckColour: 'coral', top: 'stripes', topColour: 'coral', bottom: 'trousers', bottomColour: 'navy', shoes: 'boots', shoesColour: 'bark', cheeks: 'blush' }), doing: { wave: 1 }, lines: ['Welcome to Barleybark! We sit, we stay, we harvest.', 'There is a maze in the corn, west of here. Kernel went in on Tuesday. Bring a snack.', 'Everything on the stand is honest. The tomatoes are a bit shy.', 'The cow is on holiday. That one is for practice. It never complains.'] })
}

// ---- The middle of the maze in the corn ---------------------------------------------------------------
function lost(k) {
  const y = (x, z) => ground(HEART[0] + x, HEART[1] + z) - ground(...HEART), on = (x, z, turn, make) => k.within(x, y(x, z), z, turn, make)
  on(-1.6, -1.7, 20, k => { for (const s of [-1, 1]) k.box(s * 0.55, -0.2, 0, 0.09, 1.7, 0.09, BEAM); k.box(0, 0.8, 0, 1.6, 0.66, 0.05, 'planks c89a62').sign(0, 1.13, 0.027, 1.5, 0.56, 'YOU ARE HERE\nso am I', { as: 'burnt', font: 'cave', paper: '#c89a62', ink: '#3a2418' }); k.solid(-0.6, -0.06, 0.6, 0.06, 0, 1.45) })
  on(1.7, -1.4, -14, k => { bale(k, 0, 0, 0); k.box(0, 0.78, 0, 1, 0.03, 0.86, 'checks 4f8a8a 7', FLAT); plate(k, -0.25, 0.81, 0, 'Loaf', '4f8a8a'); k.ware(CORN, 0.22, 0.85, 0.1).ware(CORN, 0.4, 0.85, -0.16) })
  on(1.9, 1.5, 0, k => hay(k, 0, 0, 1.15, 0.8, 8.8)); on(-1.9, 1.6, 0, k => { pumpkin(k, 0, 0, 0, 0.3); pumpkin(k, 0.45, 0, 0.3, 0.18, 40, 'f0b24a'); lantern(k.bar([-0.5, 0, -0.3], [-0.5, 1.6, -0.3], 0.035, BEAM, 6), -0.5, 1.35, -0.3) })
  k.dog(-0.1, -0.2, 160, { name: 'Kernel', look: tidy({ coat: 'cream', hat: 'beanie', hatColour: 'leaf', top: 'stripes', topColour: 'sun', bottom: 'shorts', bottomColour: 'bark', weight: 0.6 }), doing: { loop: 'look' }, lines: ['Oh, are you lost too? Wonderful. I have made sandwiches.', 'Since Tuesday. Which Tuesday? They do not come with numbers.', 'Out is easy: jump on the hay and look over the corn. I only liked it better in here.'] }, y(-0.1, -0.2))
}

export const FARMSTEAD = [
  { name: 'farm', site: FARM, build: farm, rooms: [], lamps: [], wide: 28 },
  { name: 'heart', site: [...HEART, 5, ground(...HEART)], build: lost, rooms: [], lamps: [], wide: 5 }
]

import { DARK, OAK, PALE, STEEL, bed, bench, bone, chair, counter, flowers, mug, pendant, picture, plant, plate, rug, shelf, sofa, stool, table } from './furniture.js'
import { FLAT, GOLD, INK, barrel, bottled, bulbs, bunting, chimney, dormer, drawers, grandfather, hanging, ivy, ladder, lantern, locker, logs, notice, paw, pegs, post, radiator, sack, vane } from './craft.js'
import { banister, door, flight, flatRoof, gable, pane, part } from './walls.js'
import { GREEN } from './plan.js'
import { ground } from './terrain.js'
import { RADIO } from '../game/kinds.js'
import { tidy } from '../character/looks.js'

// The new quarter: the houses around the market square, and the cabin at the lake.
// They are written like those in village.js. Those with an `upper` have rooms on two floors:
// `hole` is where the stairs come up, `fill` is what stands upstairs, at that floor's own height.
const { PI, sin, cos } = Math
const PIER = [-36, 73]                       // where the jetty begins
const as = (coat, more) => tidy({ coat, ...more })
const UP = 3                                // from one floor to the next
const left = (k, h, z, make) => k.within(-h.w / 2 + 0.24, 0, z, 90, make), right = (k, h, z, make) => k.within(h.w / 2 - 0.24, 0, z, -90, make)
const lies = (k, kind, x, y, z, turn = 0, hue) => k.ware(kind, x, y, z, { tip: 90, turn, hue })

const LOOKS = {
  innkeeper: as('choco', { top: 'vest', topColour: 'coral', bottom: 'trousers', bottomColour: 'bark', beard: 'beard', hairColour: 'bark', weight: 0.8 }),
  sleeper: as('cream', { hat: 'beanie', hatColour: 'sky', eyes: 'sleepy', top: 'stripes', topColour: 'sky' }),
  baker: as('gold', { hat: 'beanie', hatColour: 'cream', top: 'tee', topColour: 'cream', neck: 'bandana', neckColour: 'coral', weight: 0.7, cheeks: 'blush' }),
  apprentice: as('ginger', { hat: 'band', hatColour: 'cream', top: 'tee', topColour: 'sky', weight: -0.6, cheeks: 'freckles' }),
  captain: as('mint', { hat: 'band', hatColour: 'sun', top: 'stripes', topColour: 'leaf', bottom: 'shorts', bottomColour: 'navy', shoes: 'boots', shoesColour: 'ink' }),
  kitman: as('silver', { hat: 'cap', hatColour: 'leaf', top: 'hoodie', topColour: 'leaf', bottom: 'trousers', bottomColour: 'ink', beard: 'moustache', hairColour: 'ash' }),
  skier: as('pink', { glasses: 'shades', hat: 'beanie', hatColour: 'coral', top: 'sweater', topColour: 'cream', neck: 'scarf', neckColour: 'coral', bottom: 'trousers', bottomColour: 'navy', shoes: 'boots', shoesColour: 'bark' }),
  guide: as('logo', { hat: 'beanie', hatColour: 'sun', top: 'sweater', topColour: 'navy', beard: 'beard', hairColour: 'ink' }),
  postie: as('blue', { hat: 'cap', hatColour: 'navy', top: 'vest', topColour: 'navy', neck: 'bandana', neckColour: 'sun', bottom: 'trousers', bottomColour: 'navy' }),
  sorter: as('cream', { glasses: 'round', top: 'vest', topColour: 'coral', hair: 'bun', hairColour: 'bark' }),
  angler: as('silver', { hat: 'straw', top: 'vest', topColour: 'leaf', bottom: 'trousers', bottomColour: 'bark', beard: 'beard', hairColour: 'ash', brows: 'bushy' })
}

// ---- What several of them have -----------------------------------------------------------
// A hearth of brick with a fire in it; its back is to the wall, its chest goes up to the ceiling.
const hearth = (k, x, z, turn, brick = 'brick a8674a', high = 2.8) => k.within(x, 0, z, turn, k => {
  k.box(0, 0, 0, 1.8, 1.15, 0.55, brick, { solid: true }).box(0, 1.15, 0.04, 2.05, 0.08, 0.72, 'grain 7a4a2c').box(0, 1.23, -0.04, 1.25, high - 1.25, 0.46, brick).box(0, 0.1, 0.28, 0.98, 0.64, 0.05, '2a1c1c', { bevel: 0 }).box(0, 0, 0.5, 1.5, 0.05, 0.5, 'slabs b9b0a0', { bevel: 0.012 })
  for (const s of [-1, 1]) k.box(s * 0.55, 0.05, 0.3, 0.13, 0.74, 0.08, 'slabs c8bfae'); k.box(0, 0.76, 0.3, 1.24, 0.12, 0.08, 'slabs c8bfae')
  for (const t of [-0.26, 0, 0.24]) k.ball(t, 0.27, 0.32, 0.13, `neon ff9a30 ${Math.round(t * 50 + 20)}`, { tall: 1.7, sides: 8 })
  k.bar([-0.4, 0.13, 0.36], [0.4, 0.17, 0.36], 0.05, DARK).bar([-0.3, 0.2, 0.34], [0.35, 0.13, 0.4], 0.045, DARK)
})
const lamp = (k, x, y, z, shade = 'fff3d0') => k.drum(x, y, z, 0.06, 0.03, GOLD).bar([x, y + 0.02, z], [x, y + 0.18, z], 0.012, GOLD).lathe(x, y + 0.13, z, [[0.13, 0], [0.08, 0.15], [0, 0.16]], shade).ball(x, y + 0.16, z, 0.045, 'glow fff0c0', { sides: 8 })
const chest = (k, x, z, colour = OAK) => { k.box(x, 0, z, 0.42, 0.4, 0.36, colour, { solid: true }).box(x, 0.24, z + 0.18, 0.34, 0.12, 0.02, colour).ball(x, 0.3, z + 0.2, 0.018, GOLD, { sides: 8 }); lamp(k, x, 0.4, z) }
// Beams over plaster on one storey: posts at `posts`, rails, and two braces in each of the fields.
const timber = (k, w, high, posts, fields, colour) => {
  for (const y of [0.02, high - 0.3]) k.box(0, y, 0.02, w, 0.14, 0.08, colour)
  for (const x of posts) k.box(x, 0.1, 0.02, 0.13, high - 0.34, 0.07, colour)
  for (const [a, b] of fields) for (const s of [-1, 1]) { const p = s < 0 ? a : b, x = (y, t) => p - s * (0.07 + (b - a - 0.14) * y + t); k.board([[x(0, 0), 0.16], [x(0, 0.12), 0.16], [x(1, 0), high - 0.3], [x(1, -0.12), high - 0.3]].sort((q, r) => q[1] - r[1] || (q[1] < 1 ? q[0] - r[0] : r[0] - q[0])), 0.02, 0.045, colour) }
}
// A clock without hours to argue about: a white face, twelve marks and two hands.
const dial = (k, x, y, z, r, turn = 0) => k.within(x, y, z, turn, k => {
  k.lathe(0, 0, 0, [[0, 0], [r, 0], [r, 0.04], [0, 0.04]], 'fffaf0', { tip: 90, sides: 28 }).lathe(0, 0, 0, [[r * 0.98, 0], [r * 1.1, 0], [r * 1.1, 0.07], [r * 0.98, 0.07]], GOLD, { tip: 90, sides: 28 })
  for (let i = 0; i < 12; i++) k.within(0, 0, 0.045, 0, k => k.box(0, r * 0.74, 0, i % 3 ? 0.04 : 0.07, r * 0.17, 0.012, INK, FLAT), { roll: i * 30 })
  k.within(0, 0, 0.06, 0, k => k.box(0, -r * 0.1, 0, 0.07, r * 0.6, 0.014, INK, FLAT), { roll: 58 }).within(0, 0, 0.074, 0, k => k.box(0, -r * 0.14, 0, 0.05, r * 0.92, 0.014, INK, FLAT), { roll: -62 }).ball(0, 0, 0.08, 0.06, GOLD, { sides: 10, flat: 0.5 })
})
// A sled of ash with iron runners; z is its way.
const sled = (k, x, y, z, turn, colour, tip = 0) => k.within(x, y, z, turn, k => {
  for (const s of [-1, 1]) k.bar([s * 0.2, 0.03, -0.5], [s * 0.2, 0.03, 0.42], 0.016, STEEL, 6).bar([s * 0.2, 0.03, 0.42], [s * 0.18, 0.2, 0.62], 0.016, STEEL, 6).box(s * 0.2, 0.04, -0.3, 0.04, 0.17, 0.05, OAK).box(s * 0.2, 0.04, 0.24, 0.04, 0.17, 0.05, OAK)
  for (const t of [-1, 0, 1]) k.box(t * 0.15, 0.2, -0.02, 0.13, 0.035, 1.1, t ? colour : PALE, { bevel: 0.01 })
  k.bar([-0.2, 0.21, 0.6], [0.2, 0.21, 0.6], 0.018, OAK, 6)
}, { tip })
const skis = (k, x, y, z, colour) => { for (const s of [-1, 1]) k.box(x + s * 0.05, y, z, 0.075, 1.35, 0.018, colour, { bevel: 0.006, tip: -6 }).box(x + s * 0.05, y + 0.55, z + 0.03, 0.06, 0.16, 0.04, INK, { tip: -6 }) }
const parcel = (k, x, y, z, w, h, d, turn = 0, tape = 'f6c945') => k.within(x, y, z, turn, k => k.box(0, 0, 0, w, h, d, 'grain c8965a', { bevel: 0.01 }).box(0, -0.002, 0, 0.05, h + 0.006, d + 0.006, tape, FLAT).box(0, h - 0.001, 0, w * 0.4, 0.004, 0.05, tape, FLAT))
const rod = (k, x, z, colour, lean = 6) => k.within(x, 0, z, 0, k => k.bar([0, 0.02, 0], [0, 0.4, 0], 0.02, 'grain b07a48', 8).bar([0, 0.4, 0], [0, 1.75, 0], 0.008, colour, 6).drum(0.03, 0.3, 0.02, 0.045, 0.03, STEEL, { roll: 90, sides: 12 }), { tip: -lean })

export const QUARTER = {
  // ---- The inn at the end of Paw Lane ------------------------------------------------------
  inn: {
    closed: 'grain 6a4632', wall: 'plaster efdcb4', base: 'slabs a89c88', inner: 'plaster f6e8c8', dado: 'planks 8a5a38', trim: 'grain 5a3a28', moulds: 'planks 7a4a2c', floor: 'planks b07c4c', over: 'wood', beams: ['beams', 'planks 6a4228'], drapes: 'cloth b8503c', sash: 'fff6e0',
    front: [door(0, 1.7, 1.8, { pair: 'planks 3f6a5a' }), pane(-3.7, 2.2, 0.62, 1.95, { box: true }), pane(3.7, 2.2, 0.62, 1.95, { box: true })], left: [pane(3.2, 1.4)], right: [pane(3.4, 1.4), pane(-3.4, 1.4)],
    upper: {
      high: 2.7, closed: 'grain 6a4632', wall: 'plaster f8ecd0', inner: 'paper f3dfb8 0', dado: 'planks a8784a', floor: 'planks c08a58', drapes: 'cloth 5a7fa8', hole: [-5.72, -8.4, -4.5, -5.5],
      front: [pane(-4.1, 1.2, 0.62, 1.85), pane(-1.5, 1.2, 0.62, 1.85), pane(1.5, 1.2, 0.62, 1.85), pane(4.1, 1.2, 0.62, 1.85)], left: [pane(2.6, 1.2, 0.62, 1.85)], right: [pane(2.6, 1.2, 0.62, 1.85), pane(-3, 1.2, 0.62, 1.85)],
      fill(k, h, inner, trim) {
        // Two rooms look at the lane; behind them is where the guests sit in the evening.
        part(k, -5.76, -5.2, 5.76, -5.2, 2.7, [door(-2.3, 1.1, 1.7), door(2.3, 1.1, 1.7)], inner, 'planks 7a4a2c', 'planks a8784a'); part(k, 0, -5.13, 0, -0.24, 2.7, [], inner, 'planks 7a4a2c', 'planks a8784a')
        banister(k, -4.44, -5.6, -4.44, -8.4, 0, 'planks 8a5a38', 'planks 5a3a28')
        for (const [s, quilt, hue] of [[-1, 'cloth c7584a', '5a7fa8'], [1, 'cloth 4f8f6a', 'd9a441']]) {
          bed(k, s * 5.0, -1.4, s * -90, { quilt, frame: 'planks 8a5a38' }); bed(k, s * 5.0, -3.6, s * -90, { quilt, frame: 'planks 8a5a38' }); chest(k, s * 5.35, -2.5, 'planks 8a5a38')
          rug(k, s * 3.1, -2.4, 1.8, 1.3, 'cloth ' + hue); drawers(k, s * 0.5, -1.2, s * 90, { w: 1, h: 0.75, rows: 3, cols: 2, colour: 'planks 9a6a42', knob: GOLD, wheels: false }); k.ware('Bowl', s * 0.5, 0.76, -1.2, { hue: '9fc4d8', size: 1.4 }).ware('Vase', s * 0.5, 0.76, -0.85, { hue }).ware('Flowers', s * 0.5, 0.81, -0.85)
          chair(k, s * 1.5, -0.8, 180, { pad: 'cloth ' + hue }); pendant(k, s * 2.8, -2.6, { from: 2.66, colour: hue }); picture(k, s * 3.9, 1.5, -5.11, 0.8, 0.6, s < 0 ? 'sun' : 'bone', { draw: 'child' })
        }
        k.ware('Hat', 3.2, 0.34, -0.6, { hue: 'd9483f' }).ware('Backpack', -0.95, 0, -4.4, { hue: '4f8f6a', turn: 40 })
        sofa(k, 0.4, -9.2, 0, { w: 1.8, colour: 'cloth b8503c', cushions: 'cloth e6b23a' }); table(k, 0.4, -8.1, 0, { w: 1.1, d: 0.6 }); mug(k, 0.1, 0.48, -8.05); lies(k, 'Book', 0.65, 0.485, -8.1, 14, '8a5fb0'); chair(k, 2.0, -8.4, -70, { pad: 'cloth 5a7fa8' }); rug(k, 0.7, -8.0, 3.0, 2.0, 'cloth 8a3a44')
        shelf(k, 4.4, -9.55, 0, { w: 2, h: 1.4, of: ['books', 'jars'], colour: 'planks 7a4a2c' }); plant(k, -3.8, -9.2, 0, { h: 1 }); plant(k, 5.3, -6.1, 0); grandfather(k, 2.7, -9.55, 0); right(k, h, -7.2, k => radiator(k, 0, 0.1, 0, { w: 1.2 }))
        for (const x of [-2, 2.6]) pendant(k, x, -7.4, { from: 2.66, colour: 'b8503c' })
        k.dog(-5.0, -3.6, 90, { name: 'Dozer', look: LOOKS.sleeper, doing: { sit: 1, nod: 0.5, calm: true }, lines: ['Five more minutes.', 'Is it Tuesday? I checked in on a Tuesday.'] }, 0.34)
      }
    },
    top(k, h) {
      gable(k, h.w, h.d, 2.8, 2.5, 'tiles 7a4436', 'plaster f8ecd0', 'grain 5a3a28', { across: true })
      for (const s of [-1, 0, 1]) dormer(k, s * 3.6, 3.35, -1.15, 'tiles 7a4436', 'plaster f8ecd0', 'fff6e0', { w: 1, h: 0.75, deep: 2.2 })
      chimney(k, 4.6, -7.0, 3.6, 6.1); chimney(k, -3.4, -6.6, 3.8, 6.0); k.smoke(4.44, 6.45, -7.0)
    },
    out(k, h) {
      k.within(0, UP, 0, 0, k => timber(k, h.w, 2.8, [-5.9, -5.1, -3.1, -2.4, -0.55, 0.55, 2.4, 3.1, 5.1, 5.9], [[-3.1, -2.4], [-0.55, 0.55], [2.4, 3.1]], 'grain 5a3a28'))
      k.box(0, 2.24, 0.06, 4.0, 0.5, 0.08, 'planks 3f6a5a').sign(0, 2.49, 0.11, 3.8, 0.44, 'The Wet Nose', { as: 'burnt', font: 'cave', paper: '#3f6a5a', ink: '#ffe9b8' })
      hanging(k, -2.05, 2.62, 0, k => { k.ball(0, 0.03, 0.02, 0.13, 'wet 2a2224', { sides: 14, flat: 0.4, tall: 0.8 }); for (const s of [-1, 1]) k.ball(s * 0.05, 0.02, 0.065, 0.024, '6a5a5c', { sides: 8, flat: 0.4 }); k.bar([0, -0.06, 0.03], [0, -0.13, 0.03], 0.012, '2a2224', 6) }, { colour: 'planks e8d2a0', w: 0.55, h: 0.5 })
      bench(k, 3.7, 0.55, 0, { y: -0.05 }); barrel(k, -2.2, 0.45, 0, { colour: 'planks 9a6236' }); barrel(k, -5.5, 0.5, 0); k.ware('Mug', -2.2, 0.72, 0.45, { hue: 'c8ccd0' }); ivy(k, 5.5, 0, 0.02, 0.8, 4.6, 80)
    },
    fill(k, h) {
      flight(k, -5.13, -3.7, 0, 4.7, 1.12, UP, 'planks b07c4c', 'planks 7a4a2c')
      counter(k, 0.6, -7.2, 0, { w: 4.2, colour: 'planks 7a4a2c', till: -1.5 }); shelf(k, 0.6, -9.5, 0, { w: 4, h: 1.7, of: ['bottles', 'mugs', 'jars', 'plates'], rows: 4, colour: 'planks 7a4a2c' })
      for (let i = 0; i < 4; i++) stool(k, -0.9 + i * 1.0, -6.45, 0, { pad: 'cloth b8503c' }); mug(k, 0.2, 0.56, -7.05); mug(k, 1.6, 0.56, -7.1, 'e6b23a')
      // The keys, one for every bed.
      k.within(3.7, 1.5, -9.7, 0, k => { k.box(0, -0.3, 0, 0.9, 0.65, 0.04, OAK); for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * 0.26, y = i < 3 ? 0.16 : -0.1; k.bar([x, y, 0.02], [x, y, 0.06], 0.008, GOLD, 5).drum(x, y - 0.06, 0.04, 0.03, 0.012, GOLD, { tip: 90, sides: 10 }).box(x, y - 0.17, 0.045, 0.014, 0.1, 0.01, GOLD, FLAT) } })
      hearth(k, 5.45, -5, -90); sofa(k, 3.4, -5, 90, { w: 1.7, colour: 'cloth 5a7fa8', cushions: 'cloth e6b23a' }); rug(k, 4.2, -5, 1.6, 2.2, 'cloth b8503c'); logs(k, 5.45, -3.5, -90, { w: 0.8, rows: 3 })
      for (const [x, z] of [[-2.7, -2.0], [2.7, -2.0], [-2.5, -4.7]]) { table(k, x, z, 0, { round: true, w: 1.0, colour: 'planks 9a6a42' }); for (const s of [-1, 1]) chair(k, x + s * 0.74, z, s * -90, { colour: 'planks 7a4a2c', pad: 'cloth b8503c' }); pendant(k, x, z, { colour: 'e6b23a' }); k.ware('Candle', x, 0.485, z); plate(k, x - 0.25, 0.485, z + 0.12, x > 0 ? 'Fish' : 'Loaf'); mug(k, x + 0.25, 0.48, z - 0.12, 'c8ccd0') }
      pendant(k, -0.6, -7.1, { colour: 'b8503c' }); pendant(k, 1.8, -7.1, { colour: 'b8503c' }); k.within(-3.4, 0, -0.26, 180, k => pegs(k, 0, 1.35, 0, 4)); picture(k, -2.6, 1.6, -9.74, 1.2, 0.85, 'map', { draw: 'map' }); left(k, h, -1.6, k => picture(k, 0, 1.5, 0, 0.7, 0.9, 'bone', { draw: 'poster' }))
      k.box(-3.3, 0, -9.2, 1.0, 0.45, 0.6, 'planks 9a6a42', { solid: true }); k.ware('Backpack', -3.3, 0.45, -9.2, { hue: 'c7584a', turn: 20 })
      k.dog(0.7, -8.2, 0, { name: 'Bramble', hosts: 'Hide & Sniff', look: LOOKS.innkeeper, doing: { loop: 'talk' }, lines: ['Welcome to The Wet Nose! Two floors, four beds, no fleas.', 'The rooms are up the stairs. Wipe your paws.', 'Breakfast is when you wake up.', 'Hide & Sniff begins here. Do not trust my chairs.'] })
      k.dog(3.7, -5, 90, { name: 'Otto', look: LOOKS.guide, doing: { sit: 1, calm: true }, lines: ['A fire, a sofa and nowhere to be. That is the whole trick.'] }, 0.3)
      k.song('cafe', 0, -6)
    }
  },
  // ---- The bakery ------------------------------------------------------------------------
  bakery: {
    closed: 'grain 4f7a8a', wall: 'plaster f4c98a', base: 'slabs c8a890', inner: 'plaster fff3dc', dado: 'planks d8a878', trim: 'fffaf0', floor: 'checks c88a6a 2', over: 'stone', drapes: 'cloth fffaf0',
    front: [door(0, 1.4, 1.8, { leaf: 'planks b8503c' }), pane(-2.9, 2.6, 0.55, 1.95, { awning: ['cloth fffaf0', 'cloth c8503c'] }), pane(2.9, 2.6, 0.55, 1.95, { awning: ['cloth fffaf0', 'cloth c8503c'] })], left: [pane(2.4, 1.4)], right: [pane(2.6, 1.4)],
    upper: {
      high: 2.5, closed: 'grain 4f7a8a', inner: 'paper fbe3cf 2', dado: 'planks e0b890', floor: 'planks d0a070', drapes: 'cloth f0b8a0', beams: ['beams', 'planks c08a5a'], hole: [3.5, -7.9, 4.72, -5.0],
      front: [pane(-3.2, 1.3, 0.6, 1.85, { shut: 'grain 4f7a8a', box: true }), pane(0, 1.3, 0.6, 1.85, { shut: 'grain 4f7a8a', box: true }), pane(3.2, 1.3, 0.6, 1.85, { shut: 'grain 4f7a8a', box: true })], left: [pane(2, 1.2, 0.6, 1.85)], right: [pane(-2.6, 1.2, 0.6, 1.85)],
      fill(k, h) {
        banister(k, 3.44, -5.0, 3.44, -7.9, 0, 'planks b07a48', 'fffaf0'); banister(k, 3.44, -4.96, 4.72, -4.96, 0, 'planks b07a48', 'fffaf0')
        table(k, -1.2, -2.4, 0, { w: 1.5, d: 0.9, cloth: 'cloth fffaf0' }); for (const s of [-1, 1]) { chair(k, -1.2 + s * 0.4, -1.65, 180, { pad: 'cloth 4f7a8a' }); chair(k, -1.2 + s * 0.4, -3.15, 0, { pad: 'cloth 4f7a8a' }) }
        k.ware('Teapot', -1.2, 0.49, -2.4, { hue: '4f7a8a' }); plate(k, -1.6, 0.49, -2.2, 'Cupcake', 'f0b8a0'); plate(k, -0.8, 0.49, -2.6, 'Bun', 'f0b8a0'); mug(k, -0.85, 0.49, -2.15); pendant(k, -1.2, -2.4, { from: 2.46, colour: '4f7a8a' })
        bed(k, -4.1, -7.7, 0, { quilt: 'cloth 4f7a8a' }); bed(k, -2.9, -7.7, 0, { quilt: 'cloth e8a05a' }); chest(k, -2.1, -8.4); rug(k, -3, -6.2, 2.2, 1.2, 'cloth f0b8a0')
        counter(k, 0.7, -8.45, 0, { w: 2.2, colour: 'planks 9fb8b0', top: PALE }); k.ware('Pan', 0.3, 0.57, -8.45, { turn: 60 }).ware('Loaf', 1.2, 0.57, -8.45, { turn: 80 }); shelf(k, 0.7, -8.62, 0, { w: 2, h: 0.55, y: 1.35, rows: 1, of: ['plates', 'jars'], back: false })
        sofa(k, 3.1, -1.0, 180, { w: 1.6, colour: 'cloth e8a05a', cushions: 'cloth fffaf0' }); shelf(k, -4.62, -4.4, 90, { w: 1.6, h: 1.3, of: ['books', 'toys'] }); plant(k, 4.3, -4.2, 0); pendant(k, 0.6, -6.6, { from: 2.46, colour: 'e8a05a' }); left(k, h, -2.4, k => picture(k, 0, 1.75, 0, 0.7, 0.5, 'sun', { draw: 'child' }))
      }
    },
    top(k, h) { gable(k, h.w, h.d, 2.6, 2.3, 'tiles b8503c', 'plaster f4c98a', 'fffaf0'); chimney(k, -2.9, -6.8, 3.4, 5.6, 'brick b87a5a'); k.smoke(-3.06, 5.95, -6.8); vane(k, 0, 4.98, -1.1, 60) },
    out(k) {
      k.box(0, 2.42, 0.06, 4.8, 0.42, 0.08, 'planks b8503c').sign(0, 2.63, 0.11, 4.6, 0.36, 'The Upper Crust', { as: 'brush', font: 'diner', paper: '#b8503c', ink: '#fff3dc' })
      // Over the door hangs what the house is about.
      hanging(k, -1.3, 2.36, 0, k => { for (let i = 0; i < 5; i++) k.ball((i - 2) * 0.085, 0.02 * (2 - Math.abs(i - 2)) - 0.02, 0.02, 0.075, 'c8864a', { sides: 9, flat: 0.5, tall: 1.2 - 0.14 * Math.abs(i - 2) }) }, { colour: 'planks 4f7a8a', w: 0.6, h: 0.4 })
      for (const s of [-1, 1]) { k.within(s * 1.35, -0.05, 0.4, 0, k => k.drum(0, 0, 0, 0.2, 0.34, 'c8683f', { top: 0.25, sides: 14, solid: true }).ball(0, 0.58, 0, 0.3, 'leaf 4f8f3f', { sides: 12 })); lantern(k, s * 4.6, 1.7, 0) }
      table(k, 2.9, 1.3, 0, { round: true, w: 0.8, y: -0.05, colour: 'fffaf0' }); for (const s of [-1, 1]) chair(k, 2.9 + s * 0.62, 1.3, s * -90, { y: -0.05, colour: 'fffaf0', pad: 'cloth c8503c' }); plate(k, 2.9, 0.44, 1.3, 'Donut')
    },
    fill(k, h) {
      flight(k, 4.12, -3.2, 0, 4.7, 1.1, UP, 'planks d0a070', 'fffaf0')
      // Bread in the windows, cakes under glass, the oven behind.
      for (const s of [-1, 1]) { k.box(s * 2.7, 0, -0.62, 2.5, 0.5, 0.6, 'planks d8a878', { solid: true }); for (let i = 0; i < 4; i++) k.ware(s < 0 ? 'Loaf' : ['Cupcake', 'Donut'][i % 2], s * 2.7 + (i - 1.5) * 0.55, 0.5, -0.6, { turn: 70 + i * 17, hue: ['f3a0b8', '6b3f24'][i >> 1] }) }
      counter(k, -0.8, -4.6, 0, { w: 4.4, colour: 'planks b8503c', till: 1.5 }); k.box(-1.8, 0.57, -4.6, 1.8, 0.04, 0.4, PALE); for (let i = 0; i < 7; i++) k.ware(['Bun', 'Cookie', 'Cupcake'][i % 3], -2.55 + i * 0.25, 0.61, -4.6, { hue: ['f3a0b8', '6b3f24', 'fbe8c0'][i % 3] })
      k.within(-2.2, 0, -8.35, 0, k => {
        k.box(0, 0, 0, 3.0, 1.5, 0.8, 'brick b87a5a', { solid: true }).box(0, 1.5, 0, 3.1, 0.08, 0.9, 'slabs c8bfae').box(-0.7, 1.58, -0.1, 0.9, 1.2, 0.55, 'brick b87a5a')
        for (const s of [-1, 1]) k.box(s * 0.72, 0.62, 0.4, 0.94, 0.52, 0.03, '2a1c1c', { bevel: 0 }).box(s * 0.72, 1.14, 0.42, 1.1, 0.1, 0.06, 'slabs c8bfae').ball(s * 0.72 - 0.2, 0.72, 0.42, 0.09, `neon ff9a30 ${s * 11 + 20}`, { sides: 8 }).ball(s * 0.72 + 0.16, 0.7, 0.42, 0.07, `neon ff7a20 ${s * 7 + 20}`, { sides: 8 }).box(s * 0.72, 0.1, 0.41, 0.8, 0.3, 0.03, INK, { bevel: 0.01 })
      })
      k.within(0.2, 0, -8.6, 0, k => k.bar([0, 0.02, 0.14], [0, 1.9, 0], 0.018, OAK, 7).box(0, 1.6, 0.02, 0.3, 0.42, 0.02, PALE, { tip: -5 })); shelf(k, 1.8, -8.6, 0, { w: 2.2, h: 1.7, of: ['loaves', 'loaves', 'cakes'], rows: 4 }); sack(k, 2.9, -7.9, 0, { of: 'fbf3e0' }); sack(k, 2.5, -7.6, 40)
      table(k, -1.4, -6.4, 0, { w: 2.2, d: 0.8, colour: 'grain e8c890' }); k.ware('Bowl', -1.9, 0.485, -6.4, { hue: '4f7a8a', size: 1.7 }).ware('Loaf', -1.2, 0.485, -6.3, { turn: 30 }); for (const x of [-0.8, -0.6]) k.ball(x, 0.53, -6.5, 0.07, 'fbeed0', { sides: 10, flat: 1, tall: 0.6 })
      for (const x of [-2.4, 0.4]) pendant(k, x, -4.5, { colour: 'b8503c' }); pendant(k, -1.4, -6.5, { colour: '4f7a8a' }); left(k, h, -2.2, k => picture(k, 0, 1.75, 0, 1.0, 0.7, 'BREAD  2\nPIE  5\nLAST PIE  ?', { paper: '#33423f', ink: '#fff3dc', size: 0.13 }))
      k.dog(-1.4, -5.45, 0, { name: 'Rusk', hosts: 'Who Ate the Pie?', look: LOOKS.baker, doing: { loop: 'talk' }, lines: ['Fresh at five, gone by six.', 'I baked a pie yesterday. A whole pie. I turned around ONCE.', 'I name no names. But somebody in this town smells of cherries.', 'Who ate the pie? Ask me, and we find out together.'] })
      k.dog(0.3, -6.4, -90, { name: 'Crumpet', look: LOOKS.apprentice, doing: { loop: 'look' }, lines: ['I only guard the dough. Honest.'] })
    }
  },
  // ---- The clubhouse ---------------------------------------------------------------------
  clubhouse: {
    closed: 'grain f4efe2', wall: 'brick b5654a', base: 'slabs b9b0a0', inner: 'plaster eef0dc', dado: 'planks 4f8a5a', trim: 'fbf6ea', floor: 'planks c89a62', over: 'stone', moulds: 'fbf6ea', drapes: 'cloth 4f8a5a',
    front: [door(0, 1.8, 1.85, { pair: 'planks 3f6f4a' }), pane(-3.5, 1.8, 0.62, 1.95), pane(3.5, 1.8, 0.62, 1.95)], left: [pane(3, 1.4)], right: [pane(-3, 1.4)],
    upper: {
      high: 2.6, closed: 'grain 3f6f4a', wall: 'planks f4efe2', inner: 'paper dfe8cc 1', dado: 'planks 8a5a38', floor: 'planks b0804e', beams: ['boxes', 'planks 8a5a38'], drapes: 'cloth e6b23a', moulds: 'planks 8a5a38', hole: [-5.22, -8.4, -4.0, -5.5],
      front: [door(0, 1.6, 1.9), pane(-3.2, 1.6, 0.5, 1.9), pane(3.2, 1.6, 0.5, 1.9)], left: [pane(3, 1.4, 0.55, 1.9)], right: [pane(3, 1.4, 0.55, 1.9), pane(-3, 1.4, 0.55, 1.9)],
      fill(k, h) {
        banister(k, -3.94, -5.5, -3.94, -8.4, 0, 'planks 8a5a38', 'fbf6ea'); banister(k, -5.22, -5.44, -3.94, -5.44, 0, 'planks 8a5a38', 'fbf6ea')
        // The cups, and a place left free in the middle.
        for (const s of [-1, 1]) shelf(k, 1.2 + s * 1.75, -9.55, 0, { w: 1.9, h: 1.7, of: ['cups'], rows: 4, colour: 'planks 7a4a2c' }); k.box(1.2, 0, -9.5, 1.4, 0.9, 0.42, 'planks 7a4a2c', { solid: true }).sign(1.2, 0.62, -9.28, 1.2, 0.3, 'NEXT YEAR: US', { as: 'brass', paper: '#c8a050', ink: '#4a3420' })
        k.box(1.2, 0.9, -9.5, 0.5, 0.05, 0.3, 'cloth 9a2a3c'); picture(k, 1.2, 1.75, -9.74, 1.3, 0.75, 'THE GOOD BOYS\n0 : 14\nstill proud', { paper: '#fbf6ea', ink: '#3f6f4a', size: 0.14 })
        sofa(k, 2.4, -6.7, 0, { w: 2, colour: 'cloth 3f6f4a', cushions: 'cloth e6b23a' }); sofa(k, 4.5, -4.8, -90, { w: 2, colour: 'cloth 3f6f4a', cushions: 'cloth e6b23a' }); table(k, 2.4, -5.2, 0, { w: 1.4, d: 0.8, colour: 'planks 7a4a2c' }); k.ware('Ball', 2.7, 0.485, -5.1, { hue: 'c8e04a' }); mug(k, 2.0, 0.48, -5.3, '4f8a5a'); rug(k, 2.6, -5.0, 3.2, 2.6, 'cloth 4f8a5a')
        for (const [i, x] of [-3.6, -2.5].entries()) right(k, { w: h.w }, x - 5.2 * i, k => k.within(0, 1.5, 0.03, 0, k => { k.box(0, -0.4, 0, 0.9, 0.8, 0.03, DARK).box(0, -0.36, 0.015, 0.82, 0.72, 0.01, 'fbf6ea', FLAT).box(0, -0.26, 0.03, 0.4, 0.48, 0.03, `cloth ${i ? 'e6b23a' : '4f8a5a'}`); for (const s of [-1, 1]) k.box(s * 0.25, 0.04, 0.03, 0.2, 0.16, 0.03, `cloth ${i ? 'e6b23a' : '4f8a5a'}`, { roll: s * -22 }); k.sign(0, 0, 0.05, 0.26, 0.26, i ? '7' : '1', { ink: '#fff6dc', paper: '#000000', as: 'stencil', font: 'block' }) }))
        counter(k, -2.8, -2.0, 90, { w: 2.4, colour: 'planks 7a4a2c' }); for (const z of [-2.6, -1.6]) stool(k, -2.0, z, 0, { pad: 'cloth e6b23a' }); mug(k, -2.8, 0.56, -2.4, 'e6b23a'); k.ware('Bowl', -2.8, 0.56, -1.7, { hue: 'c7584a', size: 1.4 }); shelf(k, -5.0, -2.2, 90, { w: 2, h: 1.4, of: ['bottles', 'mugs'], rows: 3 })
        for (const [x, z] of [[-2.6, -2], [2.6, -5], [1.2, -8.6], [2.4, -2]]) pendant(k, x, z, { from: 2.56, colour: '4f8a5a' })
        k.dog(2.4, -6.5, 0, { name: 'Captain Biscuit', look: LOOKS.captain, doing: { sit: 1, loop: 'talk' }, lines: ['Fourteen goals against us. Beautiful goals. I counted every one.', 'From the balcony you see the whole market. And who is late for training.'] }, 0.3)
      }
    },
    top(k, h) {
      gable(k, h.w, h.d, 2.7, 2.1, 'tiles 4f7a5a', 'planks f4efe2', 'fbf6ea', { across: true, over: 0.5 })
      // A little pediment with a clock over the balcony, and a flag.
      k.box(0, 2.5, -0.9, 2.6, 1.4, 1.9, 'planks f4efe2', { bevel: 0.01 }).board([[-1.55, 3.85], [1.55, 3.85], [0, 4.75]], -1.9, 0.18, 'planks f4efe2'); for (const s of [-1, 1]) k.box(s * 0.78, 4.3, -0.85, 1.92, 0.1, 2.3, 'tiles 4f7a5a', { roll: -s * 30 }); dial(k, 0, 3.35, 0.06, 0.42)
      k.bar([4.4, 3.4, -5], [4.4, 7.2, -5], 0.035, 'fbf6ea', 8).ball(4.4, 7.25, -5, 0.07, GOLD).box(5.05, 6.3, -5, 1.25, 0.8, 0.02, 'cloth 4f8a5a', { bevel: 0.004 }); bone(k, 5.05, 6.7, -4.985, 0.62, 'fbf6ea')
    },
    out(k, h) {
      // The balcony runs along the whole front, on posts.
      k.box(0, UP - 0.16, 0.95, h.w, 0.16, 1.9, 'planks b0804e').solid(-h.w / 2, 0, h.w / 2, 1.9, UP - 0.16, UP).box(0, UP - 0.3, 1.86, h.w + 0.06, 0.24, 0.1, 'fbf6ea')
      for (const x of [-5.3, -1.75, 1.75, 5.3]) k.box(x, -0.05, 1.78, 0.16, UP - 0.2, 0.16, 'fbf6ea', { solid: true }).box(x, -0.05, 1.78, 0.26, 0.18, 0.26, 'slabs b9b0a0').box(x, UP - 0.42, 1.78, 0.24, 0.1, 0.24, 'fbf6ea')
      banister(k, -5.4, 1.8, 5.4, 1.8, UP, 'fbf6ea', 'fbf6ea'); for (const s of [-1, 1]) banister(k, s * 5.4, 0.08, s * 5.4, 1.72, UP, 'fbf6ea', 'fbf6ea')
      k.within(0, UP + 0.56, 1.88, 0, k => { for (let i = -4; i <= 4; i++) k.box(i * 1.12, -0.52, 0, 0.9, 0.5, 0.02, `cloth ${i % 2 ? 'fbf6ea' : '4f8a5a'}`, { bevel: 0.004 }) })
      k.box(0, 2.16, 0.06, 4.6, 0.44, 0.08, 'planks 3f6f4a').sign(0, 2.38, 0.11, 4.4, 0.38, 'THE FETCH CLUB', { as: 'enamel', font: 'slab', paper: '#3f6f4a', ink: '#fff6dc' })
      bench(k, -3.5, 0.55, 0, { y: -0.05 }); bench(k, 3.5, 0.55, 0, { y: -0.05 }); k.within(0, UP, 0, 0, k => { chair(k, -3.4, 0.9, 20); chair(k, -2.4, 0.9, -20) })
    },
    fill(k, h) {
      flight(k, -4.62, -3.7, 0, 4.7, 1.12, UP, 'planks c89a62', 'fbf6ea')
      locker(k, 0.2, -9.5, 11, { step: 0.44, h: 1.45, colours: ['3f6f4a', '4f8a5a', 'e6b23a'] }); for (const x of [1.0, 3.6]) bench(k, x, -8.3, 0)
      // The ball cage: every one of them has been chewed.
      k.within(4.5, 0, -1.6, 0, k => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar([a * 0.5, 0, b * 0.5], [a * 0.5, 1.1, b * 0.5], 0.02, STEEL, 6); for (const y of [0.1, 0.6, 1.1]) for (const s of [-1, 1]) k.bar([-0.5, y, s * 0.5], [0.5, y, s * 0.5], 0.014, STEEL, 5).bar([s * 0.5, y, -0.5], [s * 0.5, y, 0.5], 0.014, STEEL, 5); for (let i = 0; i < 15; i++) k.ball(((i % 3) - 1) * 0.3 + 0.03 * sin(i * 7), 0.16 + 0.24 * (i / 9 | 0), ((i / 3 | 0) % 3 - 1) * 0.3, 0.15, 'cloth c8e04a', { sides: 10 }); k.solid(-0.52, -0.52, 0.52, 0.52, 0, 1.1) })
      counter(k, 1.6, -4.2, 0, { w: 3.2, colour: 'planks 3f6f4a', till: -1.0 }); k.ware('Trophy', 2.6, 0.57, -4.2, { size: 1.5 }).ware('Ball', 1.9, 0.57, -4.15, { hue: 'c8e04a' }); shelf(k, 1.6, -6.1, 180, { w: 3, h: 1.1, of: ['cloths', 'toys'], rows: 3 })
      // The table with a pitch on it: eleven buttons and the smallest tennis ball of the valley.
      k.within(0, 0, -2.3, 0, k => {
        k.box(0, 0, 0, 1.5, 0.5, 0.95, 'planks 3f6f4a', { solid: true }).box(0, 0.5, 0, 1.7, 0.07, 1.15, 'grain e8c890').box(0, 0.57, 0, 1.5, 0.014, 0.95, '7cc256', FLAT).box(0, 0.584, 0, 0.015, 0.003, 0.95, 'fbf6ea', FLAT).lathe(0, 0.584, 0, [[0.17, 0], [0.17, 0.003], [0.15, 0.003]], 'fbf6ea', { sides: 24 })
        for (const s of [-1, 1]) { const c = s < 0 ? '3f8fe0' : 'f5813a'; for (const q of [-1, 1]) k.bar([s * 0.72, 0.58, q * 0.17], [s * 0.72, 0.72, q * 0.17], 0.01, c, 6); k.bar([s * 0.72, 0.72, -0.17], [s * 0.72, 0.72, 0.17], 0.01, c, 6); for (const [x, z] of [[0.58, 0], [0.34, 0.28], [0.36, -0.26]]) k.drum(s * x, 0.584, z, 0.045, 0.022, c, { sides: 14 }) }
        k.ball(0.09, 0.625, 0.06, 0.04, 'cloth d4ee3a', { sides: 12 })
      })
      k.use('Pick a pitch', 'fetch', 0, 0, -2.3, 1.5)
      picture(k, -1.5, 1.65, -9.74, 1.6, 1.0, 'plan', { draw: 'board' }); left(k, h, -1.9, k => pegs(k, 0, 1.3, 0, 5)); rug(k, 0, -2.2, 2.6, 2.0, 'cloth 4f8a5a'); right(k, h, -6.2, k => radiator(k, 0, 0.1, 0, { w: 1.4 })); bottled(k, 5.0, -4.2, -90)
      for (const [x, z] of [[-2, -2.4], [1.6, -3.4], [2.4, -8], [-1.6, -7]]) pendant(k, x, z, { colour: 'e6b23a' }); bunting(k, [-5.1, 2.6, -5], [5.2, 2.6, -5], { colours: ['4f8a5a', 'fbf6ea', 'e6b23a'] })
      k.dog(1.4, -5.15, 0, { name: 'Gaffer', host: 'fetch', look: LOOKS.kitman, doing: { loop: 'talk' }, lines: ['The Fetch Club! Founded the day somebody threw a ball.', 'Six pitches, one ball, and it is bigger than you. Three on paws, three in buggies. Pick one at the table!', 'Hold to take a run-up, let go to kick. In a buggy you are the kick.', 'Rule one: bring it back. We have never got past rule one.', 'Cups are upstairs. Most of them we bought.'] })
    }
  },
  // ---- The ski lodge ---------------------------------------------------------------------
  lodge: {
    closed: 'grain b8503c', wall: 'planks 8a5a38', base: 'slabs 9a948c', inner: 'planks d8a870', dado: 'planks a8703f', trim: 'planks f0dcb8', floor: 'planks a8703f', over: 'wood', beams: ['beams', 'planks 6a4228'], drapes: 'cloth c7352a', corner: 'plain', moulds: 'planks 8a5a38',
    front: [door(0, 1.5, 1.8, { leaf: 'planks c7352a' }), pane(-3, 2, 0.62, 1.95, { shut: 'grain c7352a' }), pane(3, 2, 0.62, 1.95, { shut: 'grain c7352a' })], left: [pane(2.4, 1.4)], right: [pane(2.4, 1.4)],
    upper: {
      high: 2.4, wall: 'planks 9a6a42', closed: 'grain b8503c', inner: 'planks e0b880', dado: null, floor: 'planks b07c4c', hole: [3.5, -7.9, 4.72, -5.0],
      front: [door(0, 1.4, 1.8), pane(-2.7, 1.5, 0.55, 1.8, { shut: 'grain c7352a' }), pane(2.7, 1.5, 0.55, 1.8, { shut: 'grain c7352a' })], left: [pane(1.8, 1.2, 0.55, 1.8)], right: [pane(-2.4, 1.2, 0.55, 1.8)],
      fill(k, h) {
        banister(k, 3.44, -5.0, 3.44, -7.9, 0, 'planks 8a5a38', 'planks 6a4228'); banister(k, 3.44, -4.96, 4.72, -4.96, 0, 'planks 8a5a38', 'planks 6a4228')
        // The long table with the pot of cheese, and bunks for the late ones.
        table(k, -0.6, -3.0, 0, { w: 2.4, d: 0.95, colour: 'planks 8a5a38' }); for (const x of [-1.4, -0.6, 0.2]) { chair(k, x, -2.2, 180, { colour: 'planks 6a4228', pad: 'cloth c7352a' }); chair(k, x, -3.8, 0, { colour: 'planks 6a4228', pad: 'cloth c7352a' }) }
        k.lathe(-0.6, 0.485, -3, [[0, 0], [0.13, 0], [0.19, 0.08], [0.17, 0.17], [0.15, 0.17], [0.15, 0.14], [0, 0.14]], 'c7352a', { sides: 18 }).drum(-0.6, 0.6, -3, 0.15, 0.03, 'wet f6cf5a', { sides: 16 }); plate(k, -1.3, 0.485, -2.8, 'Loaf', 'f0dcb8'); plate(k, 0.1, 0.485, -3.2, 'Bun', 'f0dcb8'); mug(k, 0.3, 0.48, -2.8, 'c7352a')
        for (const x of [-4.1, -2.9]) for (const y of [0, 1.05]) bed(k, x, -7.8, 0, { y, quilt: y ? 'cloth 4f7fa8' : 'cloth c7352a', frame: 'planks 8a5a38' }); for (const x of [-4.5, -3.5, -2.5]) for (const z of [-8.4, -7.2]) k.box(x, 0, z, 0.08, 1.75, 0.08, 'planks 6a4228'); ladder(k, -3.5, -6.95, 0, { h: 1.6, lean: 8 })
        hearth(k, 0.8, -8.45, 0, 'slabs 9a948c', 2.4); rug(k, 0.8, -6.9, 2.0, 1.4, 'cloth fff6e6'); sofa(k, 0.8, -5.6, 180, { w: 1.7, colour: 'cloth 6a7a8a', cushions: 'cloth c7352a' }); pendant(k, -0.6, -3, { from: 2.36, colour: 'c7352a', h: 0.5 }); pendant(k, -2.2, -6.4, { from: 2.36, colour: 'c7352a', h: 0.5 }); plant(k, 4.2, -1.0, 0)
        k.dog(-0.6, -3.8, 0, { name: 'Schuss', look: LOOKS.skier, doing: { sit: 1, loop: 'eat' }, lines: ['Up there it is all snow. Down here it is all cheese. I am a cheese person.', 'My record down the mountain is one minute and three trees.'] }, 0.28)
      }
    },
    top(k, h) {
      gable(k, h.w, h.d, 2.5, 3.2, 'tiles 5a4a44', 'planks 9a6a42', 'planks f0dcb8', { over: 0.85 }); chimney(k, -2.0, -8.0, 3.8, 6.6, 'slabs 9a948c'); k.smoke(-2.16, 6.95, -8.0)
      // Crossed skis under the ridge.
      for (const s of [-1, 1]) k.box(s * 0.02, 3.3, 0.12 + s * 0.02, 0.13, 1.9, 0.03, s > 0 ? 'c7352a' : 'f0dcb8', { roll: s * 42, bevel: 0.01 })
    },
    out(k, h) {
      k.box(0, UP - 0.16, 0.65, 4.4, 0.16, 1.3, 'planks 8a5a38').solid(-2.2, 0, 2.2, 1.3, UP - 0.16, UP); for (const s of [-1, 1]) { k.box(s * 2.1, 2.3, 0.6, 0.12, 0.12, 1.2, 'planks 6a4228').bar([s * 2.1, 1.75, 0.05], [s * 2.1, 2.7, 1.1], 0.06, 'planks 6a4228', 6); banister(k, s * 2.12, 0.08, s * 2.12, 1.14, UP, 'planks 8a5a38', 'planks f0dcb8') }
      banister(k, -2.12, 1.22, 2.12, 1.22, UP, 'planks 8a5a38', 'planks f0dcb8'); k.within(0, UP, 0, 0, k => flowers(k, 0, 0.42, 1.34, 3.6, ['e8574a', 'ffffff', 'e8574a']))
      k.box(0, 2.14, 0.06, 3.5, 0.44, 0.08, 'planks f0dcb8').sign(0, 2.36, 0.11, 3.3, 0.38, 'SLIPPERY SLOPE', { as: 'burnt', font: 'farm', paper: '#e8cf9f', ink: '#6a2a1c' })
      logs(k, -4.2, 0.4, 0, { w: 1.3, rows: 5 }); sled(k, 4.35, 0.02, 0.28, 0, 'c7352a', -76); skis(k, 1.35, 0, 0.16, 'e6b23a'); skis(k, 1.75, 0, 0.16, '4f7fa8')
    },
    fill(k, h) {
      flight(k, 4.12, -3.2, 0, 4.7, 1.1, UP, 'planks a8703f', 'planks 6a4228')
      counter(k, -0.8, -5.4, 0, { w: 3.6, colour: 'planks 6a4228', till: 1.2 }); shelf(k, -0.6, -8.6, 0, { w: 3.4, h: 1.7, of: ['hats', 'cloths', 'hats'], rows: 4 }); k.ware('Helmet', -1.8, 0.57, -5.4, { hue: 'c7352a' }).ware('Helmet', -1.4, 0.57, -5.35, { hue: '4f7fa8' })
      // Sleds along the wall, the best one on a stand.
      for (const [i, c] of ['c7352a', '4f7fa8', 'e6b23a', '4f8a5a'].entries()) left(k, h, -3.0 - i * 0.72, k => sled(k, 0, 0.05, 0.2, 0, c, -80)); k.box(-2.9, 0, -2.6, 1.0, 0.3, 1.5, 'planks 6a4228', { solid: true }); sled(k, -2.9, 0.3, -2.6, 20, 'c7352a')
      k.within(2.6, 0, -8.7, 0, k => { for (let i = 0; i < 4; i++) skis(k, -0.6 + i * 0.34, 0.02, 0.1, ['c7352a', 'e6b23a', '4f7fa8', 'f4f3ec'][i]); k.box(0, 0.75, -0.06, 1.7, 0.08, 0.08, 'planks 6a4228') })
      picture(k, -3.4, 1.6, -8.74, 1.5, 1.05, 'map', { draw: 'map' }); rug(k, 0.4, -2.2, 2.2, 1.6, 'cloth c7352a'); bench(k, 2.2, -0.75, 180); for (const [x, z] of [[-1.8, -2.6], [1.6, -2.6], [-0.8, -5.4]]) pendant(k, x, z, { colour: 'c7352a' }); barrel(k, 2.6, -5.2, 0); k.ware('Hat', 2.6, 0.72, -5.2, { hue: 'c7352a' })
      k.dog(-0.6, -6.5, 0, { name: 'Alfa', host: 'sled', look: LOOKS.guide, doing: { loop: 'talk' }, lines: ['Three runs, one avalanche. It starts after you do. That is the nice thing about it.', 'Brake in the bends. You can miss the trees, if you try.', 'The snow only borrows you. It always gives everybody back, a little further down.', 'Something hot is upstairs, on the long table. The run ends at a soup, too.'] })
      k.use('Pick a run', 'sled', -0.8, 0, -5.0, 1.5)
    }
  },
  // ---- The post office with its tower ----------------------------------------------------
  post: {
    closed: 'grain 34466e', wall: 'brick c08a5a', base: 'slabs a89c88', inner: 'plaster f4ead2', dado: 'planks 5a6a8a', trim: 'f8efd8', floor: 'checks 8a94a8 2', over: 'brick', moulds: 'f8efd8', drapes: 'cloth 34466e',
    front: [door(0, 1.8, 1.9, { pair: 'planks 34466e' }), pane(-3.3, 1.7, 0.62, 2.05), pane(3.3, 1.7, 0.62, 2.05)], left: [pane(2.6, 1.4)], right: [pane(2.6, 1.4)],
    upper: {
      high: 2.6, closed: 'grain 34466e', inner: 'paper dfe4ea 0', dado: 'planks 5a6a8a', floor: 'planks b0804e', beams: ['boxes', 'f8efd8'], hole: [-4.72, -7.9, -3.5, -5.0],
      front: [pane(-3.7, 1.2, 0.5, 1.95), pane(-1.6, 1.2, 0.5, 1.95), pane(1.6, 1.2, 0.5, 1.95), pane(3.7, 1.2, 0.5, 1.95)], left: [pane(-2.6, 1.2, 0.5, 1.95)], right: [pane(2.6, 1.2, 0.5, 1.95), pane(-2.6, 1.2, 0.5, 1.95)],
      fill(k, h) {
        banister(k, -3.44, -5.0, -3.44, -7.9, 0, 'planks 8a5a38', 'f8efd8'); banister(k, -4.72, -4.96, -3.44, -4.96, 0, 'planks 8a5a38', 'f8efd8')
        // A pigeonhole for every house, letters in most of them.
        k.within(0.8, 0, -8.55, 0, k => { k.box(0, 0, 0, 5.2, 0.7, 0.4, 'planks 5a6a8a', { solid: true }).box(0, 0.7, -0.14, 5.2, 1.5, 0.04, 'planks 5a6a8a'); for (let r = 0; r <= 4; r++) k.box(0, 0.7 + r * 0.36, 0, 5.2, 0.03, 0.32, 'planks 8a5a38', FLAT); for (let c = 0; c <= 13; c++) k.box(-2.6 + c * 0.4, 0.7, 0, 0.03, 1.46, 0.32, 'planks 8a5a38', FLAT); for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) if ((r * 5 + c * 3) % 7 < 4) k.box(-2.4 + c * 0.4, 0.735 + r * 0.36, 0.04, 0.04 + 0.03 * ((r + c) % 3), 0.2, 0.2, ['fffaf0', 'f3e0b8', 'dfe8f0'][(r + c) % 3], { roll: 9, bevel: 0.004 }) })
        for (const x of [-1.0, 1.8]) { table(k, x, -5.4, 0, { w: 1.9, d: 0.9, colour: 'planks 8a5a38' }); chair(k, x, -6.2, 0, { pad: 'cloth 34466e' }); pendant(k, x, -5.4, { from: 2.56, colour: '34466e' }) }
        for (let i = 0; i < 5; i++) lies(k, 'Letter', -1.7 + i * 0.32, 0.49, -5.4 + 0.1 * sin(i * 5), i * 33); parcel(k, 1.4, 0.485, -5.4, 0.4, 0.26, 0.3, 12); parcel(k, 2.2, 0.485, -5.3, 0.26, 0.18, 0.3, -20, 'd9483f'); k.ware('Pencil', 1.8, 0.49, -5.1, { tip: 90, turn: 40, hue: 'd9483f' })
        // The desk of the mail pilots: a map, a radio, a lamp.
        k.within(2.6, 0, -0.75, 180, k => { table(k, 0, 0, 0, { w: 2, d: 0.8, colour: 'planks 34466e' }); k.ware(RADIO, -0.6, 0.51, 0).box(0.2, 0.485, 0, 0.8, 0.006, 0.55, 'f3e0b8', FLAT); lamp(k, 0.85, 0.485, -0.2, '4f8a5a') }); chair(k, 2.6, -1.6, 180, { pad: 'cloth 34466e' }); right(k, h, -4.6, k => picture(k, 0, 1.4, 0, 1.5, 1.05, 'map', { draw: 'map' }))
        for (const [x, z, t] of [[-3.7, -1.2, 20], [-2.9, -1.0, -30], [-3.5, -2.0, 70]]) sack(k, x, z, t, { h: 0.62, colour: 'cloth 7f8fa8' }); plant(k, -4.2, -3.9, 0); rug(k, 0.4, -3.2, 3, 1.2, 'cloth 34466e')
        k.dog(-1.0, -6.2, 0, { name: 'Stampy', look: LOOKS.sorter, doing: { sit: 1, loop: 'look' }, lines: ['This one says "to the king, highest mountain". No street. I put it back every year.', 'Bones go by parcel. Always wrapped. ALWAYS.'] }, 0.28)
      }
    },
    top(k, h) {
      flatRoof(k, h.w, h.d, 2.7, 'brick c08a5a', 'f8efd8')
      // The tower: brick, a clock on every side, an open floor with a bell, and a pointed roof.
      k.within(0, 2.8, -2.2, 0, k => {
        const w = 3.4, e = w / 2
        k.box(0, 0, 0, w, 4.6, w, 'brick c08a5a', { solid: true, bevel: 0.01 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * e, 0, b * e, 0.3, 4.6, 0.3, 'f8efd8')
        for (const [y, o, t] of [[0, 0.2, 0.3], [2.0, 0.14, 0.12], [4.5, 0.34, 0.2], [4.7, 0.5, 0.1]]) k.box(0, y, 0, w + o, t, w + o, 'f8efd8')
        for (let t = 0; t < 4; t++) k.within(0, 0, 0, t * 90, k => { dial(k, 0, 3.3, e + 0.01, 0.92); k.box(0, 0.75, e + 0.005, 0.7, 0.95, 0.03, 'glass 5b6f86', FLAT); for (const s of [-1, 1]) k.box(s * 0.38, 0.7, e + 0.02, 0.1, 1.05, 0.08, 'f8efd8'); k.box(0, 0.66, e + 0.05, 1.0, 0.08, 0.16, 'f8efd8').box(0, 1.7, e + 0.03, 1.0, 0.12, 0.12, 'f8efd8').box(0, 0.75, e + 0.03, 0.04, 0.95, 0.03, 'f8efd8', FLAT) })
        k.within(0, 4.8, 0, 0, k => {
          for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 1.3, 0, b * 1.3, 0.34, 1.9, 0.34, 'brick c08a5a').box(a * 1.3, 1.7, b * 1.3, 0.44, 0.12, 0.44, 'f8efd8')
          for (let t = 0; t < 4; t++) k.within(0, 0, 0, t * 90, k => { k.box(0, 0.5, 1.3, 2.3, 0.07, 0.09, 'f8efd8'); for (let i = -4; i <= 4; i++) k.bar([i * 0.25, 0, 1.3], [i * 0.25, 0.5, 1.3], 0.022, 'f8efd8', 6) })
          k.bar([-1.2, 1.72, 0], [1.2, 1.72, 0], 0.06, DARK, 7).lathe(0, 0.7, 0, [[0.52, 0], [0.5, 0.06], [0.36, 0.3], [0.3, 0.62], [0.2, 0.8], [0, 0.84]], 'metal c8a050', { sides: 20 }).lathe(0, 0.7, 0, [[0, 0.7], [0.28, 0.6], [0.48, 0.02], [0.52, 0]], 'metal 8a6a30', { sides: 20 }).ball(0, 0.72, 0, 0.1, INK, { sides: 9 })
          k.box(0, 1.86, 0, w + 0.1, 0.2, w + 0.1, 'f8efd8').box(0, 2.04, 0, w + 0.5, 0.08, w + 0.5, 'f8efd8').lathe(0, 2.12, 0, [[2.72, 0], [2.6, 0.12], [1.5, 1.35], [0.6, 2.7], [0, 3.6]], 'tiles 3f5f7a', { sides: 4, turn: 45 }); vane(k, 0, 5.6, 0, 40, 'metal e2b85a')
        })
        k.solid(-e - 0.2, -e - 0.2, e + 0.2, e + 0.2, 4.6, 10.2)
      })
    },
    out(k) {
      k.box(0, 2.3, 0.08, 5.2, 0.5, 0.1, '34466e').sign(0, 2.55, 0.14, 5.0, 0.42, 'SUNVALE POST', { as: 'enamel', font: 'slab', paper: '#34466e', ink: '#ffe9a0' })
      for (const x of [-1.5, 1.5]) lantern(k, x, 1.6, 0)
      // The letter box, red like everywhere, and a paw to push against it.
      k.within(-2.0, -0.05, 0.55, 0, k => { k.drum(0, 0, 0, 0.25, 0.08, INK, { sides: 20 }).drum(0, 0.08, 0, 0.23, 1.0, 'c7352a', { sides: 20, solid: true }).lathe(0, 1.08, 0, [[0.27, 0], [0.27, 0.05], [0.15, 0.14], [0, 0.17]], 'c7352a', { sides: 20 }).box(0, 0.84, 0.215, 0.26, 0.035, 0.04, INK).sign(0, 0.62, 0.236, 0.24, 0.2, 'MAIL', { as: 'enamel', paper: '#fff6dc', ink: '#34466e' }) })
      parcel(k, 2.1, -0.05, 0.5, 0.6, 0.4, 0.5, 14); parcel(k, 2.15, 0.35, 0.5, 0.4, 0.28, 0.34, -12, 'd9483f'); bench(k, 3.5, 0.6, 0, { y: -0.05 })
    },
    fill(k, h) {
      flight(k, -4.12, -3.2, 0, 4.7, 1.1, UP, 'planks b0804e', 'f8efd8')
      // Three windows, one of them open.
      k.within(1.0, 0, -4.4, 0, k => { counter(k, 0, 0, 0, { w: 6.0, colour: 'planks 34466e', till: 0.3 }); for (const x of [-3, -1, 1, 3]) k.box(x, 0.56, 0, 0.1, 1.2, 0.12, 'f8efd8'); k.box(0, 1.76, 0, 6.2, 0.3, 0.16, 'f8efd8').box(-2, 0.62, 0, 1.86, 1.12, 0.03, 'grain 34466e', FLAT); for (const [x, t] of [[-2, 'CLOSED'], [0, 'LETTERS'], [2, 'PARCELS']]) k.sign(x, 1.91, 0.09, 1.4, 0.2, t, { as: 'enamel', paper: '#f8efd8', ink: '#34466e' }) })
      for (const [x, y, z, w, t] of [[2.5, 0, -8.2, 0.8, 5], [3.4, 0, -8.3, 0.6, -14], [2.55, 0.5, -8.2, 0.55, 20], [3.9, 0, -7.4, 0.7, 40], [3.45, 0.4, -8.3, 0.4, 8]]) parcel(k, x, y, z, w, w * 0.62, w * 0.8, t, x > 3 ? 'd9483f' : 'f6c945'); k.solid(2.1, -8.7, 4.6, -7.0, 0, 0.6)
      k.box(3.2, 0.56, -4.35, 0.5, 0.1, 0.36, INK).box(3.2, 0.66, -4.35, 0.46, 0.02, 0.32, STEEL); dial(k, 3.2, 0.9, -4.5, 0.12); shelf(k, 0.2, -8.6, 0, { w: 3, h: 1.6, of: ['boxes', 'boxes', 'books'], rows: 4 }); k.ware('Pencil', 1.6, 0.57, -4.3, { tip: 90, turn: 30 }); lies(k, 'Letter', 0.9, 0.57, -4.3, 12)
      table(k, -2.6, -1.0, 0, { w: 1.6, d: 0.6, colour: 'planks 8a5a38' }); lies(k, 'Letter', -2.8, 0.49, -1.0, 24); k.ware('Pencil', -2.4, 0.49, -0.95, { tip: 90, turn: -30, hue: '3f7fbf' }); bench(k, 2.9, -0.8, 180); notice(k, 0, 1.7, -8.74, 1, 0.8); for (const [x, z] of [[-1, -2.2], [2.4, -2.2], [1, -6.4]]) pendant(k, x, z, { colour: '34466e' }); rug(k, 0.4, -2.3, 2.6, 2.1, 'cloth 34466e')
      // The table with a round on it: the land, three cloths to hit, and the plane on a wire over them.
      k.within(0.4, 0, -2.5, 0, k => {
        k.box(0, 0, 0, 1.5, 0.5, 0.95, 'planks 34466e', { solid: true }).box(0, 0.5, 0, 1.7, 0.07, 1.15, 'grain e8c890').box(0, 0.57, 0, 1.5, 0.014, 0.95, '8fbf62', FLAT).box(0.56, 0.584, 0, 0.38, 0.004, 0.95, '5aa9cf', FLAT).box(0.35, 0.584, 0, 0.05, 0.005, 0.95, 'f0dca0', FLAT).box(-0.15, 0.584, 0.1, 1.0, 0.004, 0.06, 'e0c090', FLAT)
        for (const [x, z, c] of [[-0.5, -0.22, 'e2483f'], [-0.08, 0.3, 'f6c945'], [0.2, -0.25, 'e2483f']]) k.drum(x, 0.584, z, 0.1, 0.006, c, { sides: 18 }).drum(x, 0.59, z, 0.065, 0.005, 'fbf6ea', { sides: 18 }).drum(x, 0.595, z, 0.032, 0.005, c, { sides: 14 })
        for (const [x, z, c] of [[-0.58, 0.3, 'b8503c'], [-0.3, -0.34, '4f7f9a'], [0.16, 0.08, 'b8503c']]) k.box(x, 0.584, z, 0.12, 0.07, 0.1, 'fbf6ea').lathe(x, 0.654, z, [[0.095, 0], [0, 0.07]], c, { sides: 4, turn: 45 })
        for (const [x, z] of [[-0.66, -0.05], [-0.34, 0.32], [0.02, -0.36], [-0.22, -0.08]]) k.lathe(x, 0.584, z, [[0.045, 0], [0.03, 0.05], [0, 0.12]], '4f8a4a', { sides: 8 })
        k.bar([-0.2, 0.58, -0.02], [-0.2, 0.86, -0.02], 0.006, STEEL, 6)
        k.within(-0.2, 0.86, -0.02, 62, k => { k.ball(0, 0, 0, 0.045, 'e8483f', { sides: 12, flat: 0.9 }).bar([0, 0, 0.02], [0, 0.005, -0.17], 0.024, 'e8483f', 8).box(0, 0.03, 0.01, 0.38, 0.01, 0.075, 'f8efd8', FLAT).box(0, -0.02, 0.01, 0.34, 0.01, 0.07, 'f8efd8', FLAT).box(0, 0.005, -0.17, 0.14, 0.008, 0.045, 'f8efd8', FLAT).box(0, 0.005, -0.18, 0.008, 0.06, 0.04, 'f8efd8', FLAT); for (const s of [-1, 1]) k.bar([s * 0.14, -0.02, 0.01], [s * 0.14, 0.03, 0.01], 0.005, DARK, 5) })
      })
      k.use('Pick a round', 'mail', 0.4, 0, -2.5, 1.5)
      right(k, h, -2.0, k => picture(k, 0, 1.55, 0, 0.8, 1.05, 'AIR MAIL\nlands on your roof\n(mostly)', { paper: '#dfe8f0', ink: '#34466e', size: 0.11 }))
      k.dog(1.0, -5.3, 0, { name: 'Dash', host: 'mail', look: LOOKS.postie, doing: { loop: 'talk' }, lines: ['Letters here, parcels there, complaints nowhere.', 'We are short of pilots. Three rounds, one little plane, and nobody below has time to walk here. Pick one at the table!', 'Fly low, let go early: a parcel keeps going the way you go. The closer to the middle of the cloth, the more points.', 'The tower? You can see it from the airfield. That is how the mail finds home.', 'I chase nobody. They chase ME. Funny job, for a dog.'] })
    }
  },
  // ---- The cabin at the lake -------------------------------------------------------------
  tackle: {
    deep: 1.7, closed: 'grain 3f7a86', wall: 'planks 6f9aa0', base: 'slabs 9a948c', inner: 'planks e0c090', dado: 'planks 6f9aa0', trim: 'fbf6ea', floor: 'planks b08a5a', over: 'wood', beams: ['beams', 'planks 8a6a42'], drapes: 'cloth fbf6ea', corner: 'plain', height: 2.6,
    front: [door(1.2, 1.4, 1.75, { leaf: 'planks e0a13c' }), pane(-1.8, 2, 0.62, 1.9, { box: true })], left: [pane(0, 1.6)], right: [pane(0, 1.6)],
    top(k, h) { gable(k, h.w, h.d, 2.7, 1.9, 'tiles 5a6a70', 'planks 6f9aa0', 'fbf6ea', { across: true, over: 0.55 }); chimney(k, -2.6, -4.9, 3.2, 5.1, 'slabs 9a948c'); k.smoke(-2.76, 5.45, -4.9) },
    out(k) {
      k.box(-1.6, 2.02, 0.06, 2.9, 0.42, 0.08, 'planks e0a13c').sign(-1.6, 2.23, 0.11, 2.75, 0.36, 'GONE FISHING', { as: 'burnt', font: 'farm', paper: '#e0a13c', ink: '#4a2c14' })
      // The sign says so, the fish over the door knows better.
      k.within(1.2, 2.3, 0.1, 0, k => { k.ball(0, 0, 0, 0.3, 'metal 7fa8b0', { sides: 14, flat: 0.25, tall: 0.45 }).board([[0.26, 0], [0.5, -0.15], [0.44, 0], [0.5, 0.15]], -0.02, 0.02, 'metal 7fa8b0').ball(-0.18, 0.04, 0.06, 0.025, INK, { sides: 7 }) })
      // The path falls away to the lake: what stands outside has a slab of stone under it.
      k.box(-1.9, -0.6, 0.6, 1.5, 0.55, 0.62, 'slabs 9a948c').box(2.6, -0.5, 0.45, 0.72, 0.5, 0.72, 'slabs 9a948c')
      bench(k, -1.9, 0.6, 0, { y: -0.05 }); barrel(k, 2.6, 0.45, 0, { lid: false, h: 0.6 })
      // Three to take along: rods are for everybody.
      for (const [x, z, c, tip, roll] of [[2.47, 0.4, 'd9483f', -4, 5], [2.62, 0.52, '3f7fbf', 5, -1], [2.74, 0.38, 'e6b23a', -3, -6]]) k.ware('Fishing rod', x, 0.34, z, { hue: c, tip, roll, turn: 20 })
      ;[['3f7a86', 0], ['d9483f', 1], ['e6b23a', 2]].forEach(([c, i]) => k.lathe(-3.55, 1.5 - i * 0.42, 0.06, [[0, 0], [0.09, 0.06], [0.1, 0.18], [0.05, 0.26], [0, 0.27]], c, { sides: 10 }).bar([-3.55, 1.76 - i * 0.42, 0.06], [-3.55, 1.9 - i * 0.42, 0.06], 0.006, PALE, 4))
    },
    fill(k, h) {
      counter(k, 0.4, -4.4, 0, { w: 3.2, colour: 'planks 3f7a86', till: 1.0 }); shelf(k, 0.6, -6.1, 0, { w: 3, h: 1.4, of: ['jars', 'tins', 'boxes'], rows: 3 })
      for (let i = 0; i < 7; i++) k.within(-3.68, 0, -1.6 - i * 0.32, 90, k => rod(k, 0, 0, ['d9483f', '3f7fbf', 'e6b23a', '4f8a5a'][i % 4], 3)); k.box(-3.7, 1.05, -2.6, 0.08, 0.06, 2.3, 'planks 8a6a42')
      k.ware('Fish', -0.6, 0.57, -4.35, { turn: 20 }).ware('Fish', -0.3, 0.57, -4.45, { turn: 35 }).ware('Tin', 0.4, 0.56, -4.4, { hue: '4f8a5a' }); bed(k, -3.1, -5.4, 0, { quilt: 'cloth e0a13c' }); chest(k, -2.2, -6.0)
      table(k, 2.6, -1.8, 0, { round: true, w: 0.9 }); chair(k, 2.6, -1.1, 180, { pad: 'cloth 3f7a86' }); chair(k, 2.6, -2.5, 0, { pad: 'cloth 3f7a86' }); mug(k, 2.4, 0.48, -1.7, '3f7a86'); k.ware('Teapot', 2.75, 0.48, -1.9, { hue: 'e0a13c' }); rug(k, 0.2, -2.2, 2, 1.5, 'cloth 3f7a86')
      right(k, h, -4.9, k => picture(k, 0, 1.55, 0, 1.1, 0.75, 'THE ONE THAT GOT AWAY\n(actual size)', { paper: '#fbf6ea', ink: '#3f7a86', size: 0.1 })); pendant(k, 0.4, -4.2, { from: 2.56, colour: 'e0a13c' }); pendant(k, 1.6, -1.8, { from: 2.56, colour: 'e0a13c' })
      k.dog(0.4, -5.3, 0, { name: 'Old Finn', look: LOOKS.angler, doing: { loop: 'talk', calm: true }, fishes: true, lines: ['Shhh. Take a rod from the barrel. Hold, let go, and wait for the float to go under.', 'They can hear you being in a hurry.', 'When it pulls, let go. When it rests, reel. Works with friends, too.', 'Every water has fish of its own. Even the ones under the ground. Especially those.', 'The lake is deeper than it looks. So am I.', 'It was THIS big. I have no thumbs, so you have to believe me.'] })
    }
  }
}

// ---- Out of doors: the lane, the High Street and the market ------------------------------
const Y = 1                                  // the streets' height
const lamppost = (k, x, z) => k.within(x, Y, z, 0, k => {
  k.lathe(0, 0, 0, [[0.2, 0], [0.2, 0.1], [0.13, 0.16], [0.1, 0.5], [0.06, 0.56], [0.05, 2.5], [0.09, 2.54], [0.09, 2.6], [0, 2.6]], 'metal 34403f', { sides: 10 }).solid(-0.13, -0.13, 0.13, 0.13, 0, 2.6)
  k.bar([-0.24, 2.36, 0], [0.24, 2.36, 0], 0.018, 'metal 34403f', 6).lathe(0, 2.6, 0, [[0.09, 0], [0.17, 0.34]], 'lamp ffe2a0', { sides: 4 }).lathe(0, 2.93, 0, [[0.25, 0], [0.24, 0.04], [0.07, 0.17], [0.03, 0.26], [0, 0.27]], 'metal 34403f', { sides: 4 })
  for (let i = 0; i < 4; i++) { const a = i * PI / 2; k.bar([0.09 * sin(a), 2.6, 0.09 * cos(a)], [0.175 * sin(a), 2.95, 0.175 * cos(a)], 0.012, 'metal 34403f', 5) }
})
const stall = (k, x, z, turn, hue, name, fill, who) => k.within(x, Y, z, turn, k => {
  counter(k, 0, 0, 0, { w: 3, d: 0.7, h: 0.52, colour: 'planks c08a52' })
  for (const s of [-1, 1]) for (const [b, y] of [[-0.7, 2.1], [0.6, 1.8]]) k.bar([s * 1.6, 0, b], [s * 1.6, y, b], 0.04, OAK).solid(s * 1.6 - 0.05, b - 0.05, s * 1.6 + 0.05, b + 0.05, 0, y)
  k.within(0, 1.96, -0.04, 0, k => { for (let i = 0; i < 9; i++) k.box((i - 4) * 0.4, 0, 0, 0.4, 0.04, 1.7, 'cloth ' + (i % 2 ? 'fff3dc' : hue), { bevel: 0 }).box((i - 4) * 0.4, -0.15, 0.86, 0.4, 0.18, 0.02, 'cloth ' + (i % 2 ? 'fff3dc' : hue), { bevel: 0 }) }, { tip: 12 })
  k.box(0, 2.16, 0.1, 2.3, 0.4, 0.05, 'planks 5a3a28').sign(0, 2.36, 0.13, 2.2, 0.32, name, { as: 'chalk', font: 'farm', paper: '#5a3a28', ink: '#ffe9b0' }); k.ball(0, 1.66, 0.2, 0.07, 'glow ffe6a8', { sides: 8 })
  fill(k); if (who) k.dog(0, -0.95, 0, who)
})
// A flat box of wares, leaning towards whoever looks.
const tray = (k, x, kind, hue, size) => k.within(x, 0.56, 0.1, 0, k => { k.box(0, 0, 0, 0.62, 0.04, 0.5, 'planks d8a870'); for (const s of [-1, 1]) k.box(s * 0.31, 0, 0, 0.03, 0.12, 0.5, 'planks b07a48').box(0, 0, s * 0.25, 0.62, 0.12, 0.03, 'planks b07a48'); for (let i = 0; i < 6; i++) k.ware(kind, (i % 3 - 1) * 0.18, 0.04, (i / 3 | 0) * 0.2 - 0.1, { hue, size, turn: i * 50 }) }, { tip: 14 })
const POSTERS = [['LEAP & BOUNDS\nmind the gap', 'e8602a', 'fff3dc'], ['TOWN HOWL\nyou talk, they sit', '6a3f8a', 'ffe9b0'], ['ZOOMIES\nKARTING', 'd9483f', 'fff3dc'], ['THE WET NOSE\ntwo floors, no fleas', '3f6a5a', 'ffe9b8'], ['SPLAT HAPPENS', '3f8a86', 'fff3dc'], ['LAST PIE\ngone. who?', 'f0d9a0', '6a2a1c']]

export function quarter(k) {
  for (const [x, z] of [[19.6, 87], [24.6, 87], [19.6, 97], [24.6, 97], [32.5, 73.1], [44.7, 73.1], [56.4, 73.1], [38.4, 79.2], [59.4, 79.6], [59.4, 89.6], [40, 89.8], [3.9, 84.8], [-3.9, 71], [-3.9, 98.6], [3.9, 113.6], [-3.9, 127.2], [3.9, 140.4], [-3.9, 152.2], [30, 102.7], [46.4, 109.4], [56.4, 102.7], [-15.6, 109.3]]) lamppost(k, x, z)
  for (const z of [87, 97]) bulbs(k, [19.6, Y + 3.15, z], [24.6, Y + 3.15, z], { sag: 0.4 })
  bunting(k, [38.4, Y + 3.15, 79.2], [59.4, Y + 3.15, 79.6], { colours: ['e8602a', 'fff3dc', '3f7a86', 'e6b23a'] }); bulbs(k, [40, Y + 3.15, 89.8], [59.4, Y + 3.15, 89.6], { sag: 0.7 })
  // The bench around the big tree. The tree is planted in beyond.js.
  k.within(GREEN[0], Y, GREEN[1], 0, k => {
    k.lathe(0, 0, 0, [[1.25, 0], [1.25, 0.3], [1.12, 0.34], [1.05, 0.3], [1.05, 0]], 'slabs c8bfae', { sides: 24 }).drum(0, 0, 0, 1.06, 0.24, '6a4a34', { sides: 24, bevel: 0 })
    for (let i = 0; i < 8; i++) k.within(0, 0, 0, i * 45, k => { if (i % 4 === 1) return; k.box(0, 0.26, 1.62, 1.28, 0.05, 0.42, 'planks b07a48').box(0, 0.26, 1.24, 0.9, 0.05, 0.26, 'planks b07a48'); for (const s of [-1, 1]) k.box(s * 0.5, 0, 1.6, 0.06, 0.26, 0.3, DARK) })
    k.solid(-1.1, -1.1, 1.1, 1.1, 0, 0.32); k.solid(-0.35, -0.35, 0.35, 0.35, 0, 3)
    k.dog(1.6, 0, 90, { name: 'Pepper', look: as('ginger', { hat: 'straw', top: 'vest', topColour: 'leaf' }), doing: { sit: 1, loop: 'look' }, lines: ['I come for the shade and stay for the gossip.', 'The baker counts pies. The postie counts letters. I count who looks nervous.'] }, 0.3)
  })
  stall(k, 42.8, 88.3, 180, '4f8a5a', 'FRUIT, MOSTLY', k => { tray(k, -1.05, 'Apple', 'd9483f'); tray(k, -0.35, 'Orange'); tray(k, 0.35, 'Pear'); tray(k, 1.05, 'Lemon') }, { name: 'Plum', look: as('mint', { hat: 'straw', top: 'vest', topColour: 'coral' }), doing: { loop: 'talk' }, lines: ['Apples! Pears! Things that roll!', 'You squeeze it, you buy it. You lick it, you have bought it already.'] })
  stall(k, 51.8, 88.3, 180, 'd9483f', 'ONE LADY OWNER', k => { for (const [i, [w, o]] of [['Hat', { hue: '3f7fbf' }], ['Vase', { hue: 'c7584a' }], ['Globe'], ['Teapot', { hue: '4f8f6a' }], ['Trophy'], ['Teddy'], ['Bottle']].entries()) k.ware(w, -1.2 + i * 0.4, 0.56, 0.08, o ?? {}) }, { name: 'Magpie', look: as('blue', { glasses: 'round', hat: 'beanie', hatColour: 'plum', top: 'sweater', topColour: 'sun' }), doing: { loop: 'look' }, lines: ['Everything here has been loved. Some of it, chewed.', 'The globe is out of date. So is everybody.'] })
  stall(k, 56.4, 88.3, 180, 'e6b23a', 'FLOWERS & BONES', k => { for (let i = 0; i < 4; i++) { const x = -1.15 + i * 0.5; k.ware('Vase', x, 0.56, 0.05, { hue: ['5a7fa8', 'e8d2a0', 'c7584a', '4f8f6a'][i], size: 1.3 }).ware('Flowers', x, 0.63, 0.05, { size: 1.2 }) } tray(k, 0.95, 'Bone') }, { name: 'Posy', look: as('pink', { hat: 'band', hatColour: 'leaf', top: 'stripes', topColour: 'coral' }), doing: { loop: 'talk' }, lines: ['Flowers for the love of your life. Bones for yourself.', 'Do not bury them together. I have tried.'] })
  stall(k, 40.6, 84.2, 90, '3f7fbf', 'FISH, ASK FINN', k => { k.box(0, 0.555, 0.05, 2.7, 0.06, 0.56, 'glass dff2f8'); for (let i = 0; i < 7; i++) k.ware('Fish', -1.1 + i * 0.36, 0.615, 0.05, { turn: 70 + i * 9, tip: 0 }) }, { name: 'Gill', look: as('silver', { hat: 'cap', hatColour: 'navy', top: 'stripes', topColour: 'navy' }), doing: { wave: 1 }, lines: ['Caught this morning, at the lake. By somebody else, but still.', 'The cabin is west of the main street. Follow the little trail.'] })
  // Posters all around, for whoever does not know what to do with the afternoon.
  k.within(55.2, Y, 83.6, 0, k => {
    k.drum(0, 0, 0, 0.78, 0.22, 'slabs b9b0a0', { sides: 24 }).drum(0, 0.22, 0, 0.66, 2.0, 'e8dcc0', { sides: 24, bevel: 0 }).lathe(0, 2.22, 0, [[0.84, 0], [0.84, 0.08], [0.5, 0.3], [0.2, 0.5], [0, 0.56]], 'metal 3f6a5a', { sides: 24 }).ball(0, 2.84, 0, 0.1, GOLD).solid(-0.6, -0.6, 0.6, 0.6, 0, 2.6)
    POSTERS.forEach(([text, paper, ink], i) => k.within(0, 0, 0, i * 60, k => k.sign(0, 1.2 + (i % 2 ? 0.12 : -0.06), 0.672, 0.6, 0.92, text, { as: 'brush', paper: '#' + paper, ink: '#' + ink, font: ['slab', 'stage', 'speed', 'cave', 'brush', 'farm'][i], size: 0.12 })))
  })
  post(k, 25.4, Y, 102.4, [['MARKET', 49, 80], ['THE WET NOSE', 26, 71], ['SLIPPERY SLOPE', 32, 79], ['POST', 60, 76], ['TOWN HOWL', -33.5, 103.4]])
  post(k, 45.4, Y, 79.2, [['BAKERY', 38.5, 71], ['FETCH CLUB', 50.5, 71], ['POST', 61, 76], ['PARKOUR', 50, 104]])
  post(k, -3.8, ground(-3.8, 67.4), 67.4, [['GONE FISHING', -30, 72]])
  // The jetty at the lake: planks on piles, a boat hook, and somewhere to sit.
  k.within(PIER[0], 0, PIER[1], 0, k => {
    for (let i = 0; i < 27; i++) k.box(0.02 * (i % 3 - 1), 0.86, i * 0.42, 1.9, 0.07, 0.38, 'planks a8845c', { bevel: 0.008 })
    // A gangboard from the grass, with laths across it for wet paws.
    k.solid(-0.9, -1.6, 0.9, -0.1, 0.3, 0.6, 0, 0.33).within(0, 0, 0, 90, k => {
      k.board([[1.62, 0.42], [1.62, 0.59], [0.16, 0.93], [0.16, 0.83]], -0.9, 0.9, 'planks a8845c')
      for (let i = 0; i < 4; i++) { const x = 0.4 + i * 0.32, y = 0.965 - x * 0.233; k.board([[x + 0.03, y - 0.05], [x + 0.03, y + 0.02], [x - 0.03, y + 0.034], [x - 0.03, y - 0.04]], -0.86, 0.86, OAK) }
    })
    k.solid(-0.95, -0.4, 0.95, 11.2, 0.4, 0.93); for (const s of [-1, 1]) { k.box(s * 0.7, 0.72, 5.5, 0.12, 0.14, 11, OAK, { bevel: 0 }); for (let i = 0; i < 5; i++) k.drum(s * 0.98, -2.2, 0.6 + i * 2.55, 0.1, i % 2 ? 3.6 : 3.3, OAK, { sides: 10, solid: i % 2 }) }
    k.within(0, 0.93, 0, 0, k => { bench(k, -0.55, 8.2, 90); barrel(k, 0.62, 5.4, 0, { h: 0.55 }); k.ware('Fish', 0.62, 0.6, 5.4, { turn: 30 }).ware('Tin', -0.6, 0, 10.5, { hue: '4f8a5a' }).ware('Fishing rod', 0.66, 0.01, 9.5, { tip: 90, turn: -4, hue: '4f8a5a' }).ware('Fishing rod', -0.2, 0.01, 9.7, { tip: 90, turn: 7, hue: 'e07a3a' }); lantern(k, 0.98, 0.85, 10.9) })
  })
}

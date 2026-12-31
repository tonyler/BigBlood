import { DARK, HUES, OAK, PALE, STEEL, counter, picture } from './furniture.js'
import { compressor } from './shop.js'
import { FLAT, GOLD, INK, barrel, basket, bike, bottled, bulbs, bunting, cart, chimney, column, cooler, dormer, drawers, extinguisher, grandfather, hanging, ivy, ladder, locker, logs, notice, paw, pegs, radiator, ropes, sack, sconce, sink, skylight, stairs, tank, truss, vane, vent, wheelchair } from './craft.js'

// What makes each house of the village its own: a second round over the shell (`top` and `out`)
// and the rooms (`fill`) that village.js builds. The same square: front at z = 0, rooms behind it.
// Whatever a paw could carry is a ware here too.
const { PI, sin, cos } = Math

// Work on the wall at the left or the right hand of a room: x runs along it, z comes into the room.
const left = (k, h, z, make) => k.within(-h.w / 2 + 0.24, 0, z, 90, make), right = (k, h, z, make) => k.within(h.w / 2 - 0.24, 0, z, -90, make)
const lies = (k, kind, x, y, z, turn = 0, hue) => k.ware(kind, x, y, z, { tip: 90, turn, hue })
// A striped sheet over a door.
const canopy = (k, y, w, colours) => { const n = Math.round(w / 0.3), each = w / n; for (let i = 0; i < n; i++) { const x = (i + 0.5) * each - w / 2, c = 'cloth ' + colours[i % 2]; k.box(x, y, 0.36, each, 0.03, 0.78, c, { ...FLAT, tip: 16 }).box(x, y - 0.24, 0.72, each, 0.14, 0.02, c, { bevel: 0.006 }) } for (const s of [-1, 1]) k.bar([s * (w / 2 - 0.04), y - 0.45, 0], [s * (w / 2 - 0.04), y - 0.1, 0.68], 0.014, STEEL, 6) }
// An engine on a stand, waiting for somebody clever.
const motor = (k, x, z, turn) => k.within(x, 0, z, turn, k => {
  for (const s of [-1, 1]) k.box(s * 0.24, 0, 0, 0.05, 0.36, 0.05, INK).box(s * 0.24, 0, 0, 0.06, 0.05, 0.6, INK)
  k.box(0, 0.34, 0, 0.42, 0.3, 0.6, 'metal 8a9098', { bevel: 0.03 }).box(0, 0.62, 0, 0.26, 0.1, 0.56, 'metal c7352a', { bevel: 0.03 }).solid(-0.27, -0.32, 0.27, 0.32, 0, 0.72)
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.bar([s * 0.2, 0.52, -0.21 + i * 0.14], [s * 0.3, 0.42, -0.21 + i * 0.14], 0.028, 'metal b08a5a', 7)
  k.drum(0, 0.44, 0.31, 0.11, 0.04, INK, { tip: 90, sides: 14 }).drum(0, 0.44, 0.35, 0.05, 0.02, STEEL, { tip: 90, sides: 10 }).drum(0.02, 0.72, -0.1, 0.1, 0.07, INK, { sides: 12 })
})
// Beams over plaster, as on an old farm: posts at `posts`, a rail under the eaves, crossed laths in the free fields.
const timber = (k, w, posts, fields, colour) => {
  for (const y of [2.22, 2.74]) k.box(0, y, 0.02, w, 0.13, 0.08, colour)
  for (const x of posts) k.box(x, 0.34, 0.02, 0.13, 2.4, 0.07, colour)
  for (let x = -w / 2 + 0.5; x < w / 2 - 0.3; x += 0.62) k.box(x, 2.34, 0.015, 0.09, 0.41, 0.06, colour, { roll: (Math.round(x * 10) % 2 ? 1 : -1) * 8 })
  // Two braces lean on every free field, from the foot of one post to the head of the next.
  for (const [a, b] of fields) for (const s of [-1, 1]) { const [p, q] = s < 0 ? [a, b] : [b, a], x = s * 0.07; k.board(s < 0 ? [[p + x + 0.07, 0.42], [p - x + 0.07, 0.42], [q - 0.07 - x, 2.23], [q - 0.07 + x, 2.23]] : [[p - 0.07 - x, 0.42], [p - 0.07 + x, 0.42], [q + 0.07 + x, 2.23], [q + 0.07 - x, 2.23]], 0, s < 0 ? 0.034 : 0.046, colour) }
}

export const DETAILS = {
  school: {
    top(k, h) { for (const s of [-1, 1]) dormer(k, s * 3.7, 3.5, -1.5, 'tiles b2503c', 'plaster f2dca6', 'fbf3e0'); vane(k, 0, 7.75, -h.d / 2, 40); chimney(k, 4.6, -8.4, 3.4, 5.6) },
    out(k) { notice(k, -2.42, 1.35, 0, 0.8, 0.8, { hood: true }); bike(k, 2.35, 0.85, 62); bike(k, 4.9, 0.8, 78, { colour: '3f7fbf' }); ivy(k, -5.95, 0, 0.02, 0.7, 2.7); ivy(k, 6.05, 0, 0.02, 0.6, 2.1, 34) },
    fill(k, h, S) {
      bunting(k, [-6.2, 2.62, -3.3], [6.2, 2.62, -3.3]); bunting(k, [2.85, 2.6, -8.9], [6.2, 2.6, -8.9])
      picture(k, 1.55, 1.42, -11.74, 1.5, 1.05, 'map', { draw: 'map' }); S.clock(k, -4.95, 2.3, -11.74)
      k.within(-0.6, 0, -4.39, 180, k => { pegs(k, 0, 1.18, 0, 8); S.clock(k, 0, 2.2, 0) })
      left(k, h, -2.4, k => radiator(k, 0, 0.1, 0, { w: 1.6 })); left(k, h, -8.2, k => radiator(k, 0, 0.1, 0, { w: 1.9 })); right(k, h, -2.8, k => radiator(k, 0, 0.1, 0))
      right(k, h, -10.6, k => picture(k, 0, 1.75, 0, 0.9, 0.7, 'bone', { draw: 'child' })); right(k, h, -5.2, k => picture(k, 0, 1.7, 0, 0.8, 0.7, 'sun', { draw: 'child' })); extinguisher(k, -5.9, 0.75, -4.22)
      // The art room washes its brushes.
      counter(k, 4.55, -11.48, 0, { w: 1.1, d: 0.46, colour: 'planks 6f9aa0', top: PALE }); sink(k, 4.55, 0.56, -11.46); k.ware('Glass', 4.95, 0.56, -11.4, { hue: '9fe8ff' })
    }
  },
  diner: {
    top(k) { cooler(k, 3.1, 3.1, -6.8); vent(k, -2.6, 3.1, -9, 0.7); k.smoke(-2.6, 4.0, -9); skylight(k, 0, 3.1, -4.6, 2, 1.2); vent(k, 3.6, 3.1, -3.2, 0.35) },
    out(k) { canopy(k, 2.24, 2.1, ['fff3e0', 'd9483f']); picture(k, -1.38, 1.25, 0, 0.5, 0.75, 'MENU\nbone\nbig bone\nbone pie', { paper: '#fff3d8', ink: '#a8352a', frame: 'metal d5dbe0', size: 0.1 }); for (const s of [-1, 1]) basket(k, s * 1.45, 2.62, 0.62, 0.35) },
    fill(k, h, S) {
      k.box(-0.3, 0.57, -9.752, 8.9, 1.08, 0.016, 'paper fff6ea 3', FLAT); S.clock(k, -4.35, 2.15, -9.74); sink(k, 0.85, 0.565, -9.45); extinguisher(k, -4.85, 0.8, -9.76)
      k.sign(3.9, 2.1, -9.73, 1.9, 0.44, 'HOT CORN', { as: 'tube', font: 'round', paper: '#2f2a38', ink: '#ffd84a', glow: true }).box(3.9, 1.86, -9.75, 2.0, 0.5, 0.03, 'metal d5dbe0')
      // Rounded ribs down the counter; orders wait on it.
      for (let i = 0; i < 17; i++) k.drum(-3.75 + i * 0.394, 0.1, -6.345, 0.02, 0.48, 'metal e8ecef', { sides: 7, ...FLAT })
      lies(k, 'Letter', 1.25, 0.62, -6.5, 8); lies(k, 'Pencil', 1.05, 0.62, -6.48, 60, 'd9483f'); for (let i = 0; i < 4; i++) k.ware('Glass', -3.6 + i * 0.13, 0.62, -6.72, { hue: '9fe8ff' })
      left(k, h, -5.6, k => picture(k, 0, 1.5, 0, 1.0, 0.8, 'truck', { draw: 'poster', frame: 'metal d5dbe0' })); right(k, h, -7.6, k => picture(k, 0, 1.6, 0, 0.8, 1.0, 'cat', { draw: 'poster', frame: 'metal d5dbe0' }))
    }
  },
  club: {
    top(k) { cooler(k, 3.4, 3.4, -9.2); cooler(k, 1.2, 3.4, -9.2); vent(k, -3.6, 3.4, -8, 0.6); vent(k, -2.6, 3.4, -8, 0.6); skylight(k, 0.3, 3.4, -5.4, 2.4, 1.4) },
    out(k) {
      for (const s of [-1, 1]) { k.box(s * 2.72, -0.05, 0.2, 0.34, 0.3, 0.34, '231b38', { solid: true }).drum(s * 2.72, 0.25, 0.2, 0.085, 2.1, `neon ${s < 0 ? 'ff4fa0' : '5ad8ff'} ${s}`, { sides: 14 }).box(s * 2.72, 2.35, 0.2, 0.3, 0.16, 0.3, '231b38'); for (const y of [0.7, 1.25, 1.8]) k.drum(s * 2.72, y, 0.2, 0.105, 0.05, '231b38', { sides: 14 }) }
      paw(k, 4.45, 3.35, 0.1, 0.95, 'neon ff7ac8 2'); k.within(-1.32, 1.25, 0, 0, k => picture(k, 0, 0, 0, 0.4, 0.62, 'stars', { draw: 'poster', frame: 'neon b06aff 2' }))
    },
    fill(k, h) {
      for (const z of [-3.4, -9.2]) truss(k, [-2.6, 2.78, z], [3.2, 2.78, z]); for (const x of [-2.6, 3.2]) truss(k, [x, 2.78, -9.2], [x, 2.78, -3.4])
      // Quilted panels keep the howling in.
      right(k, h, -6.6, k => { for (let i = 0; i < 9; i++) for (let r = 0; r < 2; r++) k.box((i - 4) * 0.72, 1.12 + r * 0.7, 0.03, 0.68, 0.66, 0.09, `cloth ${(i + r) % 2 ? '4a3a7a' : '5a4690'}`, { bevel: 0.04 }).ball((i - 4) * 0.72, 1.45 + r * 0.7, 0.08, 0.02, GOLD, { sides: 6 }) })
      // Taps, and a place for coats.
      k.within(-4.4, 0.62, -4.55, 90, k => { k.bar([-0.2, 0, 0], [-0.2, 0.24, 0], 0.02, GOLD, 8).bar([0.2, 0, 0], [0.2, 0.24, 0], 0.02, GOLD, 8).bar([-0.24, 0.24, 0], [0.24, 0.24, 0], 0.028, GOLD, 9); for (let i = 0; i < 3; i++) k.bar([-0.14 + i * 0.14, 0.24, 0], [-0.14 + i * 0.14, 0.18, 0.07], 0.011, STEEL, 6).drum(-0.14 + i * 0.14, 0.26, 0, 0.018, 0.12, ['ff4fa0', '5ad8ff', 'ffe36a'][i], { sides: 8 }); k.box(0, 0.002, 0.1, 0.5, 0.012, 0.12, STEEL) })
      left(k, h, -1.5, k => { pegs(k, 0, 1.4, 0, 5); k.sign(0, 1.85, 0.03, 1.1, 0.24, 'COATS & TAILS', { as: 'tube', font: 'diner', paper: '#231b38', ink: '#9fe8ff', glow: true }) })
      k.within(-2.9, 0, -0.24, 180, k => picture(k, 0, 1.6, 0, 0.7, 1.0, 'show', { draw: 'poster', frame: 'neon ff4fa0 1' }))
    }
  },
  cabaret: {
    top(k) { cooler(k, 3.4, 3.4, -9.6); vent(k, -3.4, 3.4, -9, 0.5); skylight(k, 0, 3.4, -5.4, 3, 1.4) },
    out(k) {
      for (const s of [-1, 1]) column(k, s * 2.62, -0.05, 0.72, 2.56, 0.12, 'plaster f2e6d2', GOLD).solid(s * 2.62 - 0.14, 0.58, s * 2.62 + 0.14, 0.86, 0, 2.5)
      k.lathe(0, 4.45, 0.06, [[0.52, 0], [0.52, 0.06], [0.46, 0.1], [0, 0.1]], GOLD, { tip: 90, sides: 28 }); paw(k, 0, 4.42, 0.15, 0.6, 'plaster 5a1a2c')
      for (const s of [-1, 1]) { ropes(k, s * 1.35, 1.75, 90, { w: 1 }); k.box(s * 5.0, -0.05, 0.4, 0.5, 0.42, 0.5, 'slabs e6d8c0', { solid: true }); for (let i = 0; i < 3; i++) k.ball(s * 5.0, 0.5 + i * 0.3, 0.4, 0.26 - i * 0.05, 'leaf 3f7a3a', { sides: 12 }) }
    },
    fill(k, h) {
      // The golden frame of the stage.
      for (const s of [-1, 1]) column(k, s * 5.45, 0.45, -9.5, 2.25, 0.13, GOLD)
      k.box(0, 2.7, -9.4, 11.4, 0.36, 0.12, 'plaster 5a1a2c').box(0, 2.68, -9.38, 11.4, 0.05, 0.2, GOLD).box(0, 3.02, -9.38, 11.4, 0.05, 0.2, GOLD); paw(k, 0, 2.86, -9.33, 0.42, GOLD); for (const s of [-1, 1]) for (let i = 1; i < 7; i++) k.lathe(s * i * 0.82, 2.88, -9.34, [[0.07, 0], [0.05, 0.03], [0, 0.03]], GOLD, { tip: 90, sides: 10 })
      for (const side of [left, right]) for (const z of [-2.6, -5, -7.4]) side(k, h, z, k => { sconce(k, 0, 1.55, 0); if (z < -3) picture(k, 1.2, 1.55, 0, 0.62, 0.86, z < -6 ? 'stars' : 'show', { draw: 'poster', frame: GOLD }) })
      left(k, h, -1.2, k => pegs(k, 0, 1.4, 0, 4)); extinguisher(k, 5.6, 0.75, -0.6)
    }
  },
  townhall: {
    top(k) { vane(k, 0, 6.45, -1.2) },
    out(k) { for (const s of [-1, 1]) k.box(s * 4.4, -0.05, 0.42, 2.0, 0.34, 0.5, 'slabs b0a898', { solid: true }).box(s * 4.4, 0.28, 0.42, 1.8, 0.03, 0.34, '5b4335', FLAT) },
    fill(k, h, S) {
      S.clock(k, 0, 2.75, -0.2)
      for (const [n, side] of [left, right].entries()) {
        for (const z of [-4.2, -6.9, -9.6]) side(k, h, z, k => sconce(k, 0, 1.7, 0))
        // Cloth on the walls swallows the echo.
        for (const z of [-5.55, -8.25]) side(k, h, z, k => k.box(0, 0.95, 0.03, 1.7, 1.65, 0.06, 'cloth 4a6298', { bevel: 0.03 }).box(0, 0.88, 0.04, 1.8, 0.06, 0.08, GOLD))
        side(k, h, -2.5, k => n ? pegs(k, 0, 1.45, 0, 5) : picture(k, 0, 1.6, 0, 1.3, 1.0, 'HOW TO HOWL\n1. Sit down\n2. Raise a paw\n3. Wait for your turn\n4. Awooo!', { paper: '#fbf3dc', ink: '#34466e', size: 0.13 }))
      }
      extinguisher(k, 6.3, 0.75, -0.6)
    }
  },
  fire: {
    top(k) { skylight(k, -1.6, 3.2, -3, 2, 1.2); cooler(k, -2.6, 3.2, -6.6); vent(k, 0.6, 3.2, -7.6, 0.5) },
    out(k) {
      // A brass bell to ring, a coil of hose.
      k.bar([2.2, 2.45, 0], [2.2, 2.45, 0.34], 0.022, INK, 7).lathe(2.2, 2.05, 0.28, [[0.17, 0], [0.155, 0.04], [0.11, 0.2], [0.06, 0.28], [0, 0.3]], GOLD, { smooth: true, sides: 16 }).ball(2.2, 2.07, 0.28, 0.04, 'metal a8782a', { sides: 8 }).bar([2.2, 2.06, 0.28], [2.2, 1.55, 0.28], 0.008, 'cloth f4ead2', 5)
      for (const x of [-3.0, 0.8]) for (let i = 0; i < 6; i++) k.box(x, -0.05, 0.6 + i * 0.36, 0.22, 0.012, 0.34, i % 2 ? '2b2830' : 'ffd23a', FLAT)
    },
    fill(k, h, S) {
      const coil = (k, x, y) => { k.box(x, y - 0.27, 0.02, 0.56, 0.56, 0.04, 'd9382c'); for (const r of [0.1, 0.15, 0.2]) k.lathe(x, y, 0.08, [[r - 0.024, 0], [r, -0.03], [r + 0.024, 0], [r, 0.03], [r - 0.024, 0]], 'cloth d8c8a0', { tip: 90, sides: 20 }); k.bar([x + 0.2, y - 0.02, 0.09], [x + 0.23, y - 0.34, 0.09], 0.02, GOLD, 8) }
      left(k, h, -1.9, k => { locker(k, -1.05, 0.16, 6, { colours: ['c7352a', 'b82f26'] }); for (const x of [-1.05, 0.21]) k.ware('Helmet', x, 1.35, 0.16, { hue: 'e6b23a' }) }); left(k, h, -3.9, k => coil(k, 0, 1.4))
      right(k, h, -5.95, k => { extinguisher(k, -0.18, 0.55, 0); extinguisher(k, 0.12, 0.55, 0) }); right(k, h, -0.8, k => coil(k, 0, 1.35))
      picture(k, 0.2, 0.95, -8.74, 1.1, 0.62, 'map', { draw: 'map' }); k.within(3.2, 0, -0.24, 180, k => S.clock(k, 0, 2.3, 0))
      for (const x of [-2.15, -0.05]) for (let i = 0; i < 13; i++) k.box(x, 0, -1.4 - i * 0.36, 0.13, 0.006, 0.34, i % 2 ? '2b2830' : 'ffd23a', FLAT)
      k.box(-1.1, 0, -0.75, 2.4, 0.007, 0.16, '4a4a50', FLAT); for (let i = 0; i < 24; i++) k.box(-2.24 + i * 0.099, 0.006, -0.75, 0.05, 0.004, 0.13, '1f1f24', FLAT)
      sack(k, 3.9, -7.0, -20)
    }
  },
  hospital: {
    top(k) {
      k.drum(0, 3.2, -8.4, 2.9, 0.05, 'slabs 7f8f94', { sides: 40, solid: true }).lathe(0, 3.25, -8.4, [[2.4, 0], [2.62, 0], [2.62, 0.012], [2.4, 0.012]], 'ffffff', { sides: 40 }).box(0, 3.25, -8.4, 1.4, 0.012, 0.34, 'ffffff', FLAT); for (const s of [-1, 1]) k.box(s * 0.75, 3.25, -8.4, 0.36, 0.012, 2.3, 'ffffff', FLAT)
      for (let i = 0; i < 12; i++) k.drum(2.75 * sin(i * PI / 6), 3.25, -8.4 + 2.75 * cos(i * PI / 6), 0.06, 0.07, `neon ffd23a ${i}`, { sides: 8 })
      cooler(k, 5.6, 3.2, -3.4); cooler(k, 5.6, 3.2, -5.2); vent(k, -5.8, 3.2, -3.4, 0.5); vent(k, -5, 3.2, -3.4, 0.5); tank(k, -5.6, 3.2, -10.8, 'metal c8d4d4')
    },
    out(k) { k.box(4.5, 2.4, 0.05, 2.3, 0.44, 0.08, 'metal e8ecef').sign(4.5, 2.62, 0.095, 2.2, 0.36, 'EMERGENCY', { as: 'lamp', paper: '#d83a30', ink: '#ffffff', glow: true }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(s * 7.0 - s * i * 0.42, -0.05, 0.4, 0.4, 0.3, 0.4, 'slabs a8c4c8').ball(s * 7.0 - s * i * 0.42, 0.36, 0.4, 0.2, 'leaf 4f8f3f', { sides: 10 }) },
    fill(k, h, S) {
      S.clock(k, 0, 2.42, -4.92); extinguisher(k, -1.7, 0.95, -4.92); bottled(k, -6.98, -3.1, 90); wheelchair(k, 2.7, -0.95, 200)
      for (const [x, z, t] of [[-3.35, -6.2, 0], [2.0, -11.9, 0]]) { cart(k, x, z, t); for (let i = 0; i < 4; i++) k.ware(['Bottle', 'Jar', 'Bottle', 'Glass'][i], x - 0.2 + i * 0.13, 0.5, z + 0.05 * (i % 2), { hue: HUES[i + 1] }); k.ware('Cloth', x - 0.1, 0.24, z, { hue: 'ffffff' }); k.ware('Packet', x + 0.16, 0.24, z, { tip: 90, hue: 'd9483f' }) }
      counter(k, 0.94, -6.9, 90, { w: 1.7, d: 0.46, colour: '9fcfc8', top: 'ffffff' }); sink(k, 0.94, 0.56, -6.6, 90); k.ware('Bottle', 0.92, 0.56, -7.2, { hue: '7ad8c8' }); k.ware('Cloth', 0.94, 0.56, -7.5, { hue: '9fcfc8' })
      k.within(0.68, 0, -6.6, 90, k => k.box(0, 0.95, 0.02, 0.62, 0.72, 0.04, 'ffffff').box(0, 1.0, 0.045, 0.52, 0.62, 0.01, 'glass c8dce8', FLAT))
      for (const [side, a] of [[left, -2.6], [right, -2.9]]) side(k, h, a, k => { k.bar([-1.9, 0.92, 0.1], [1.9, 0.92, 0.1], 0.028, 'planks c8a070', 8); for (const x of [-1.6, 0, 1.6]) k.bar([x, 0.92, 0.1], [x, 0.86, 0], 0.014, STEEL, 6) })
      right(k, h, -11.4, k => picture(k, 0, 1.6, 0, 0.8, 1.05, 'bone', { draw: 'poster' })); left(k, h, -11.75, k => picture(k, 0, 1.75, 0, 0.6, 0.6, 'sun', { draw: 'child' }))
    }
  },
  grocer: {
    top(k, h) { vane(k, 0, 4.95, -h.d + 1.2, 20); chimney(k, 2.6, -7.2, 3.6, 5.3) },
    out(k) {
      for (const s of [-1, 1]) { barrel(k, s * 1.72, 0.5, 0, { h: 0.6, r: 0.24 }); for (let i = 0; i < 5; i++) k.ware(s < 0 ? 'Tomato' : 'Pear', s * 1.72 + 0.1 * sin(i * 1.26), 0.57, 0.5 + 0.1 * cos(i * 1.26), { turn: i * 70, hue: s < 0 ? 'd9483f' : undefined }); k.bar([s * 4.72, 2.5, 0], [s * 4.72, 2.5, 0.42], 0.014, INK, 6); basket(k, s * 4.72, 2.5, 0.38, 0.35) }
      paw(k, 0, 4.1, 0.02, 0.5, 'planks 3f6a4a')
    },
    fill(k, h, S) {
      k.box(0, 0.12, -9.752, 9.4, 1.9, 0.016, 'paper e4f0dc 3', FLAT); S.clock(k, 3.0, 2.35, -9.74)
      ;[['c89a62', -4.55], ['f4e6c0', -5.05], ['6b4a2f', -5.55]].forEach(([of, z], i) => sack(k, 4.42, z, i * 40, { of })); barrel(k, 4.4, -6.25); k.ware('Jar', 4.4, 0.67, -6.25, { hue: '9fc24a' })
      ladder(k, -4.28, -5.9, 90, { h: 1.9 }); left(k, h, -7.8, k => { k.box(0, 1.2, 0.02, 0.9, 0.62, 0.04, DARK).sign(0, 1.51, 0.045, 0.82, 0.54, 'SQUEAKS\nTODAY: 1/2', { as: 'chalk', paper: '#33403a', ink: '#fff0c8', size: 0.12 }) })
      // A board over every aisle.
      for (const [x, text] of [[-1.5, 'TINS & TREATS'], [0.9, 'CAKES & TOYS']]) { for (const s of [-1, 1]) k.bar([x + s * 0.5, 2.36, -3.9], [x + s * 0.5, 2.8, -3.9], 0.008, INK, 4); k.box(x, 2.06, -3.9, 1.3, 0.3, 0.05, 'planks 4f9a57').sign(x, 2.21, -3.87, 1.2, 0.22, text, { as: 'enamel', paper: '#4f9a57', ink: '#fff6dc' }).within(x, 2.21, -3.93, 180, k => k.sign(0, 0, 0, 1.2, 0.22, text, { as: 'enamel', paper: '#4f9a57', ink: '#fff6dc' })) }
      bunting(k, [-4.7, 2.72, -1], [4.7, 2.72, -1], { colours: ['4f9a57', 'fff6e6', 'e6b23a'] })
      // Scales that hang by the crates.
      k.bar([-4.2, 2.8, -3.2], [-4.2, 1.75, -3.2], 0.01, INK, 5).drum(-4.2, 1.62, -3.26, 0.13, 0.06, 'fffaf0', { tip: 90, sides: 18 }).drum(-4.2, 1.62, -3.2, 0.02, 0.012, 'd9483f', { tip: 90, sides: 8 }).lathe(-4.2, 1.12, -3.23, [[0, 0], [0.12, 0.02], [0.18, 0.08], [0.17, 0.08], [0, 0.04]], STEEL, { sides: 16 }); for (let i = 0; i < 3; i++) k.bar([-4.2 + 0.17 * sin(i * 2.09), 1.2, -3.23 + 0.17 * cos(i * 2.09)], [-4.2, 1.5, -3.23], 0.005, INK, 4)
      k.ware('Orange', -4.22, 1.16, -3.2)
    }
  },
  cinema: {
    top(k) { cooler(k, 3.6, 3.5, -10.6); cooler(k, -3.6, 3.5, -10.6); vent(k, 2.6, 3.5, -5, 0.6); vent(k, -2.6, 3.5, -5, 0.6); k.box(0, 3.5, -7.5, 1.8, 0.9, 1.6, 'plaster 3f4f7a', { solid: true }).box(0, 4.4, -7.5, 2.0, 0.09, 1.8, GOLD) },
    out(k) {
      for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) for (const e of [-1, 1]) k.ball(s * 2.0 + e * 0.5, 0.56 + i * 0.2, 0.03, 0.028, `neon ffe9a0 ${i * 2 + e}`, { sides: 6 }); ropes(k, s * 1.5, 1.6, 90, { w: 1, cloth: 'cloth c7352a' }) }
      for (let i = 0; i < 7; i++) k.box(-4.9, 2.4 + i * 0.5, 0.35, 0.56, 0.05, 0.56, GOLD, FLAT)
    },
    fill(k, h, S) {
      picture(k, 0, 2.42, -4.11, 2.5, 0.52, 'POPCORN 0   COLA 1   QUIET PLEASE', { paper: '#2a2030', ink: '#ffe9a0', size: 0.17, glow: true })
      ropes(k, -2.6, -2.0, 0, { w: 0.9, n: 2 }); S.clock(k, 5.25, 2.5, -4.12)
      for (const s of [-1, 1]) k.within(s * 4.2, 2.2, -4.3, 180, k => k.box(0, -0.13, 0.03, 0.74, 0.26, 0.06, INK).sign(0, 0, 0.065, 0.66, 0.2, 'EXIT', { as: 'lamp', paper: '#1f6a3a', ink: '#eafff0', glow: true }))
      // The little window the film comes out of.
      k.within(0, 0, -4.29, 180, k => k.box(0, 2.2, 0.02, 0.8, 0.44, 0.05, GOLD).box(0, 2.25, 0.05, 0.7, 0.34, 0.01, '15121c', FLAT).drum(0, 2.42, 0.06, 0.09, 0.08, INK, { tip: 90, sides: 14 }).drum(0, 2.42, 0.13, 0.07, 0.015, 'glow fff6d8', { tip: 90, sides: 14 }))
      for (let r = 1; r < 4; r++) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(s * 3.81, r * 0.16 - 0.06, -10.8 + r * 1.35 + i * 0.4, 0.02, 0.03, 0.14, 'neon ffb050 1', FLAT)
      for (const side of [left, right]) side(k, h, -8.6, k => { for (let i = 0; i < 3; i++) k.box((i - 1) * 3 - 0.0 + 1.1, 0.95, 0.03, 1.6, 1.5, 0.06, 'cloth 7a3a4a', { bevel: 0.03 }).box((i - 1) * 3 + 1.1, 0.88, 0.04, 1.7, 0.06, 0.08, GOLD).box((i - 1) * 3 + 1.1, 2.46, 0.04, 1.7, 0.06, 0.08, GOLD) })
      left(k, h, -2.6, k => picture(k, 0, 1.6, 0, 0.8, 1.15, 'truck', { draw: 'poster', frame: GOLD })); extinguisher(k, -5.5, 0.85, -4.1); for (const x of [-0.2, 0.05, 0.3]) k.ware('Popcorn', x + 0.9, 0.56, -3.22, { hue: 'd9382c' })
    }
  },
  gym: {
    top(k) { cooler(k, 2.8, 3.2, -8); vent(k, -2.8, 3.2, -8, 0.5); skylight(k, 0, 3.2, -4.4, 3, 1.2) },
    out(k) { for (const s of [-1, 1]) k.drum(s * 1.55, -0.05, 0.35, 0.22, 0.4, '3a4650', { sides: 14, solid: true }).ball(s * 1.55, 0.5, 0.35, 0.26, 'leaf 4f8f3f', { sides: 11 }); k.within(1.32, 1.2, 0, 0, k => picture(k, 0, 0, 0, 0.36, 0.5, 'OPEN\n0-24', { paper: '#ffd84a', ink: '#3a4650', size: 0.1 })) },
    fill(k, h, S) {
      // Mirrors, bars to climb, a clock that only counts seconds.
      right(k, h, -3.4, k => { k.box(0, 0.86, 0.02, 4.5, 1.46, 0.03, STEEL); for (let i = 0; i < 4; i++) k.box((i - 1.5) * 1.1, 0.9, 0.038, 1.07, 1.38, 0.012, 'glass c8dce8', FLAT); k.bar([-2.2, 0.8, 0.13], [2.2, 0.8, 0.13], 0.024, OAK, 8) })
      left(k, h, -8.8, k => { for (const x of [-0.95, 0, 0.95]) k.box(x, 0, 0.09, 0.07, 2.3, 0.14, 'planks c8955a'); for (let y = 0.2; y < 2.3; y += 0.2) k.bar([-0.95, y, 0.15], [0.95, y, 0.15], 0.02, 'planks e0b880', 7); k.solid(-1, 0, 1, 0.18, 0, 2.3) })
      S.clock(k, 1.9, 2.3, -10.74); bottled(k, -1.35, -10.5, 0); k.ware('Glass', -1.0, 0, -10.5, { hue: '9fe8ff' })
      for (const [z, s, c] of [[-7.35, 0.5, 'planks d8a868'], [-8.05, 0.34, 'planks c8955a']]) k.box(-1.05, 0, z, s + 0.1, s, s, c, { solid: true }).box(-1.05, s - 0.08, z, s + 0.12, 0.035, s + 0.02, '3a4650')
      k.within(-2.35, 0, -5.4, 0, k => {
        k.box(0, 0.24, 0.1, 0.3, 0.08, 1.15, 'cloth 2f3a42', { bevel: 0.03 }); for (const z of [-0.3, 0.55]) k.box(0, 0, z, 0.32, 0.25, 0.06, 'e6b23a')
        for (const s of [-1, 1]) { k.box(s * 0.36, 0, -0.42, 0.06, 0.66, 0.06, 'e6b23a').box(s * 0.36, 0, -0.42, 0.08, 0.04, 0.4, 'e6b23a').box(s * 0.36, 0.64, -0.36, 0.05, 0.07, 0.04, INK); for (const [a, r, c] of [[0.58, 0.2, 'd9483f'], [0.65, 0.16, '3f7fbf'], [0.71, 0.11, 'e6b23a']]) k.drum(s * a - 0.03, 0.68, -0.42, r, 0.055, c, { roll: -90, sides: 18 }) }
        k.bar([-0.9, 0.68, -0.42], [0.9, 0.68, -0.42], 0.016, STEEL, 8).solid(-0.4, -0.5, 0.4, 0.65, 0, 0.5)
      })
      for (let i = 0; i < 3; i++) k.ware('Cloth', 0.34 - i * 0.19, 0.285, -10.44, { hue: HUES[i] })
    }
  },
  library: {
    top(k, h) { vane(k, 0, 5.15, -h.d + 1.2, 60); chimney(k, -2.9, -7, 3.6, 5.6, 'brick a8674a') },
    out(k, h, S) { k.within(0, 3.2, 0.9, 0, k => S.clock(k, 0, 0, 0)); for (const s of [-1, 1]) { k.box(s * 2.55, -0.05, 0.75, 0.42, 0.36, 0.42, 'slabs f4ead2', { solid: true }); for (let i = 0; i < 3; i++) k.ball(s * 2.55, 0.45 + i * 0.27, 0.75, 0.24 - i * 0.05, 'leaf 3f7a3a', { sides: 11 }) } k.box(0, 2.42, 0.42, 4.7, 0.06, 0.95, 'f4ead2'); for (let i = 0; i < 19; i++) k.box(-2.16 + i * 0.24, 2.36, 0.8, 0.11, 0.07, 0.09, 'f4ead2', FLAT); ivy(k, 4.55, 0, 0.02, 0.7, 3) },
    fill(k, h) {
      const wood = 'grain 7a4a2c'
      drawers(k, -3.2, -0.46, 180, { w: 1.4, h: 0.68, d: 0.36, rows: 5, cols: 6, colour: wood, knob: GOLD, wheels: false }); k.ware('Globe', -2.8, 0.7, -0.46); lies(k, 'Book', -3.5, 0.7, -0.46, 20, 'c7584a')
      grandfather(k, 1.62, -0.44, 180); ladder(k, -4.22, -3.3, 90, { h: 1.7, colour: wood })
      for (const s of [-1, 1]) (s < 0 ? left : right)(k, h, -1.3, k => { picture(k, 0, 1.75, 0, 0.62, 0.78, s < 0 ? 'cat' : 'bone', { draw: 'poster', frame: GOLD }) })
      for (const [x, text] of [[-2.6, 'A TO F'], [-0.6, 'G TO L'], [1.4, 'M TO R'], [3.4, 'S TO Z']]) k.box(x, 2.9, -9.42, 0.9, 0.16, 0.03, wood).sign(x, 2.98, -9.4, 0.84, 0.13, text, { as: 'burnt', font: 'carved', paper: '#7a4a2c', ink: '#ffe9b0' })
      for (const x of [-2.4, 0.4, 2.7]) k.within(x, 0, -6.86, 0, k => sconce(k, 0, 1.2, 0.02))
      extinguisher(k, -1.35, 0.7, -0.44)
    }
  },
  cafe: {
    top(k) { for (const s of [-1, 1]) dormer(k, s * 2.1, 3.35, -1.1, 'tiles c86a4a', 'plaster e8b89a', 'fff6e6', { w: 0.9, h: 0.7, deep: 2 }) },
    out(k) {
      ivy(k, -4.2, 0, 0.02, 0.6, 2.8); ivy(k, 4.25, 0, 0.02, 0.45, 1.8, 30)
      hanging(k, -1.62, 2.62, 0, k => { k.board([[-0.1, 0.1], [0.1, 0.1], [0.075, -0.09], [-0.075, -0.09]], 0, 0.02, 'fff6e6').lathe(0.12, 0.02, 0.01, [[0.035, 0], [0.05, 0], [0.05, 0.015], [0.035, 0.015]], 'fff6e6', { tip: 90, sides: 12 }).box(0, -0.13, 0.008, 0.26, 0.025, 0.016, 'fff6e6'); for (const s of [-1, 1]) k.bar([s * 0.03, 0.13, 0.01], [s * 0.045, 0.19, 0.01], 0.008, 'fff6e6', 5) }, { colour: 'planks 5a8a86' })
      bulbs(k, [-2.9, 2.0, 1.55], [2.9, 2.0, 1.55], { sag: 0.12 }); for (const s of [-1, 1]) bulbs(k, [s * 2.9, 2.0, 1.55], [s * 4.4, 2.6, 0.05], { sag: 0.1 })
    },
    fill(k, h, S) {
      k.box(0.9, 0.57, -8.752, 4.6, 0.6, 0.016, 'paper e4f0ec 3', FLAT); S.clock(k, 3.4, 2.25, -8.74); sack(k, 3.7, -8.35, 0, { of: '5a3a24' }); sack(k, 3.95, -7.85, 30); sink(k, 2.55, 0.56, -8.48); k.ware('Jar', 2.1, 0.56, -8.5, { hue: '6b3f24' }); k.ware('Jar', 1.95, 0.56, -8.44, { hue: 'c89a62' })
      right(k, h, -4.9, k => radiator(k, 0, 0.1, 0, { w: 1.1 })); left(k, h, -6.9, k => picture(k, 0, 1.55, 0, 0.8, 0.62, 'sun', { draw: 'child' })); right(k, h, -2.4, k => picture(k, 0, 1.6, 0, 0.7, 0.9, 'cat', { draw: 'poster' })); left(k, h, -2.4, k => picture(k, 0, 1.6, 0, 0.7, 0.9, 'bone', { draw: 'poster' }))
      k.within(1.4, 0, -0.24, 180, k => pegs(k, 0, 1.45, 0, 3)); for (const s of [-1, 1]) basket(k, s * 3.9, 2.75, -0.75, 0.4)
    }
  },
  office: {
    top(k, h) { vane(k, 0, 5.45, -h.d + 1.2, 40); chimney(k, 3, -6.6, 3.6, 5.6, 'brick a8674a') },
    out(k, h) {
      const wood = 'grain 7a5232'
      timber(k, h.w, [-4.2, -1.35, 1.35, 4.2], [], wood)
      for (const s of [-1, 1]) k.within(s * h.w / 2, 0, -h.d / 2, s * 90, k => timber(k, h.d, [-4.2, 0, 4.2], s < 0 ? [[0.3, 3.9]] : [[-3.9, -0.3]], wood)); k.within(0, 0, -h.d, 180, k => timber(k, h.w, [-4.2, -1.4, 1.4, 4.2], [[-3.9, -1.7], [1.7, 3.9]], wood))
      // The round window in the gable: a small house, as on a seal.
      k.lathe(0, 4.05, 0.02, [[0.42, 0], [0.5, 0], [0.5, 0.07], [0.42, 0.07]], 'fff6e0', { tip: 90, sides: 24 }).drum(0, 4.05, 0.02, 0.43, 0.02, 'planks 37523f', { tip: 90, sides: 24, bevel: 0 }).box(0, 3.84, 0.05, 0.34, 0.24, 0.03, 'fff3d0').board([[-0.26, 4.07], [0.26, 4.07], [0, 4.3]], 0.035, 0.07, 'fff3d0').box(0, 3.84, 0.07, 0.1, 0.16, 0.02, 'd9483f')
      hanging(k, -1.62, 2.62, 0, k => { k.box(0, -0.13, 0.008, 0.2, 0.14, 0.016, 'fff3d0').board([[-0.15, 0], [0.15, 0], [0, 0.14]], 0, 0.018, 'fff3d0').box(0, -0.13, 0.018, 0.06, 0.09, 0.01, 'd9483f') }, { colour: 'planks 37523f' })
      ivy(k, 4.2, 0, 0.06, 0.5, 2.3, 30); notice(k, 1.32, 0.95, 0.03, 0.5, 0.62, { hood: true })
    },
    fill(k, h, S) {
      const wood = 'grain 8a5a34'
      // Plans lie flat in the chest, the others stand rolled up in a barrel.
      drawers(k, -3.98, -3.4, 90, { w: 1.5, h: 0.7, d: 0.46, rows: 7, cols: 2, colour: wood, knob: GOLD, wheels: false }); k.ware('Globe', -3.98, 0.72, -3.9); for (const [i, a] of [4, -7, 12].entries()) k.box(-3.98, 0.705 + i * 0.006, -3.2, 0.3, 0.005, 0.42, ['fffaf0', 'dfe9f0', 'f6ecd0'][i], { turn: a, bevel: 0 })
      barrel(k, -3.9, -4.75, 0, { lid: false, h: 0.5, r: 0.24 }); for (let i = 0; i < 7; i++) { const a = i * 0.9, r = i ? 0.12 : 0, x = -3.9 + Math.cos(a) * r, z = -4.75 + Math.sin(a) * r; k.bar([x, 0.1, z], [x + Math.cos(a) * r * 0.5, 0.86 + i % 3 * 0.08, z + Math.sin(a) * r * 0.5], 0.036, ['fffaf0', 'f3e6c4', 'dfe9f0'][i % 3], 9) }
      grandfather(k, 3.98, -4.95, -90); ladder(k, 3.6, -8.45, 0, { h: 1.9, colour: wood }); basket(k, -3.0, 2.75, -0.8, 0.4)
      left(k, h, -3.4, k => picture(k, 0, 1.7, 0, 1.25, 0.86, 'map', { draw: 'map', frame: GOLD })); right(k, h, -3.3, k => picture(k, 0, 1.55, 0, 1.0, 0.75, 'sun', { draw: 'child' })); right(k, h, -6.7, k => pegs(k, 0, 1.45, 0, 3)); left(k, h, -6.6, k => notice(k, 0, 1.0, 0, 1.0, 0.75))
      extinguisher(k, -1.05, 0.7, -0.44); S.clock(k, -3.3, 2.2, -8.74)
    }
  },
  tailor: {
    top(k) { for (const s of [-1, 1]) dormer(k, s * 2.3, 3.4, -1.1, 'tiles 7a5f8a', 'plaster 9fb4cf', 'fff8ec', { w: 0.9, h: 0.7, deep: 2 }); chimney(k, -3, -6.4, 3.8, 5.6, 'brick 8a93a8') },
    out(k) {
      hanging(k, -1.45, 2.42, 0, k => { for (const s of [-1, 1]) k.box(0, -0.02, 0.012, 0.03, 0.2, 0.012, STEEL, { roll: s * 20 }).lathe(s * 0.055, -0.11, 0.012, [[0.03, 0], [0.05, 0], [0.05, 0.014], [0.03, 0.014]], 'd9483f', { tip: 90, sides: 12 }) }, { colour: 'planks 8a5fb0' })
      for (const s of [-1, 1]) { k.box(s * 2.8, 2.3, 0.06, 2.6, 0.1, 0.14, 'planks 8a5fb0'); for (const e of [-1, 1]) k.box(s * 2.8 + e * 1.32, -0.05, 0.05, 0.14, 2.42, 0.1, 'planks 8a5fb0') }
    },
    fill(k, h, S) {
      // The cabin: a curtain, two walls, a hook.
      for (const z of [-1.75, -2.95]) k.box(3.8, 0, z, 0.92, 1.75, 0.05, 'planks a88fae', { solid: true }); k.bar([3.36, 1.72, -1.75], [3.36, 1.72, -2.95], 0.018, GOLD, 8); for (let i = 0; i < 4; i++) k.drum(3.36, 0.06, -2.88 + i * 0.13, 0.075, 1.64, 'cloth 8a5fb0', { sides: 8, bevel: 0 }).ball(3.36, 1.72, -2.88 + i * 0.13, 0.026, GOLD, { sides: 6 })
      right(k, h, -2.35, k => pegs(k, 0, 1.4, 0, 3)); left(k, h, -7.7, k => pegs(k, 0, 1.45, 0, 4, { first: 2 }))
      k.within(0.7, 0, -4.4, 24, k => { k.box(0, 0.5, 0, 0.9, 0.035, 0.28, 'cloth dfe6ee', { bevel: 0.014 }).ball(0.45, 0.517, 0, 0.14, 'cloth dfe6ee', { tall: 0.12, sides: 14 }); for (const s of [-1, 1]) k.bar([-s * 0.3, 0, -0.1], [s * 0.3, 0.5, 0.1], 0.014, STEEL, 6).bar([-s * 0.3, 0, 0.1], [s * 0.3, 0.5, -0.1], 0.014, STEEL, 6); k.solid(-0.45, -0.14, 0.45, 0.14, 0, 0.53); k.ware('Cloth', -0.2, 0.535, 0, { hue: '3f7fbf' }) })
      drawers(k, 4.0, -7.5, -90, { w: 1.1, h: 0.86, rows: 6, cols: 5, colour: 'planks 8a6a94', knob: GOLD, wheels: false }); k.ware('Hat', 4.0, 0.88, -7.25, { turn: -80 }); k.ware('Cloth', 4.0, 0.88, -7.75, { hue: 'f08bb0' })
      S.clock(k, 1.0, 2.2, -8.74); left(k, h, -2.2, k => picture(k, 0, 1.65, 0, 0.7, 0.95, 'show', { draw: 'poster', frame: GOLD }))
    }
  },
  parkour: {
    top(k) { cooler(k, -2.8, 3.5, -7); vent(k, 1.4, 3.5, -6.6, 0.5); skylight(k, 0, 3.5, -4.2, 2.4, 1.2) },
    fill(k, h, S) { S.clock(k, -4.1, 2.35, -8.74); extinguisher(k, 4.4, 0.85, -8.7); right(k, h, -1.9, k => pegs(k, 0, 1.9, 0, 5)); k.ware('Ball', 0.9, 0, -5.6, { hue: 'e8483f' }); k.ware('Bottle', -1.6, 0.56, -6.85, { hue: '5ad8ff' }) }
  },
  karting: {
    top(k) { cooler(k, -3.4, 3.6, -7); vent(k, 4.2, 3.6, -6.4, 0.5); skylight(k, -1.2, 3.6, -5.6, 2.4, 1.2) },
    fill(k, h, S) { S.clock(k, 0.75, 2.4, -8.74); extinguisher(k, 5.0, 0.85, -8.7); lies(k, 'Wrench', 1.3, 0.57, -7.15, 30); k.ware('Bottle', -2.4, 0.56, -6.95, { hue: 'ffd84a' }); k.ware('Ball', -3.9, 0, -5.9, { hue: 'c23c34' }) }
  },
  paintball: {
    top(k) { cooler(k, 3.4, 3.6, -7); vent(k, -4, 3.6, -7.4, 0.5); skylight(k, 0.4, 3.6, -6.6, 2.2, 1.1) },
    fill(k, h, S) { S.clock(k, 2.9, 2.5, -8.74); extinguisher(k, -4.6, 0.85, -8.7); k.ware('Bottle', 3.5, 0.56, -4.35, { hue: '4db04a' }); k.ware('Ball', -0.6, 0, -7.4, { hue: '2f8fe0' }); k.ware('Ball', -3.9, 0, -4.9, { hue: 'ff5d3a' }) }
  },
  dodgeball: {
    top(k) { cooler(k, -3.4, 3.6, -7); vent(k, -0.6, 3.6, -7.4, 0.5); skylight(k, -1.6, 3.6, -4.8, 2.2, 1.1) },
    fill(k, h, S) { S.clock(k, 0.55, 2.5, -8.74); extinguisher(k, -4.6, 0.85, -8.7); k.ware('Bottle', 3.7, 0.56, -6.4, { hue: '5ad8ff' }); k.ware('Ball', 0.4, 0, -6.9, { hue: 'e2483f' }); k.ware('Ball', -2.4, 0, -3.2, { hue: 'e2483f' }); k.ware('Trophy', 3.6, 0.56, -4.7, {}) }
  },
  cottage: {
    top(k, h) { vane(k, 0, 5.85, -h.d + 1.4, 30, INK) },
    out(k, h) {
      const wood = 'grain 7a4a2c'
      timber(k, h.w, [-4.1, -0.45, 2.25, 4.1], [[2.4, 3.9]], wood); k.within(0, 0, -h.d, 180, k => timber(k, h.w, [-4.1, -0.3, 1.9, 4.1], [[0, 1.7], [2.1, 3.9]], wood))
      k.within(-h.w / 2, 0, -h.d / 2, -90, k => timber(k, h.d, [-4.1, 0, 4.1], [], wood)); k.within(h.w / 2, 0, -h.d / 2, 90, k => timber(k, h.d, [-4.1, -2.1, 0, 4.1], [[-3.9, -2.3], [-1.9, -0.2]], wood))
      // A little roof over the door, roses, wood for the winter, a barrel for the rain.
      k.within(0.9, 2.12, 0, 0, k => { for (const s of [-1, 1]) k.box(s * 0.45, 0.1, 0.4, 1.06, 0.06, 0.95, 'tiles c9a050', { roll: -s * 26 }).bar([s * 0.8, -0.5, 0.04], [s * 0.8, -0.08, 0.7], 0.035, wood, 7).bar([s * 0.8, -0.08, 0], [s * 0.8, -0.08, 0.8], 0.035, wood, 7) })
      ivy(k, 4.0, 0, 0.05, 0.6, 2.9); k.within(-h.w / 2 - 0.32, -0.05, -4.55, -90, k => logs(k, 0, 0, 0, { w: 1.5 })); k.within(4.86, -0.05, -0.5, 0, k => barrel(k, 0, 0, 0, { lid: false }).drum(0, 0.6, 0, 0.21, 0.02, 'wet 6fb4c4', FLAT))
    },
    fill(k, h, S) {
      grandfather(k, 3.98, -1.25, -90); ladder(k, -4.0, -4.95, 90, { h: 1.8 })
      // The bathroom: taps, a basin with a mirror, a mat.
      for (const s of [-1, 1]) k.bar([2.9 + s * 0.14, 0.48, -8.13], [2.9 + s * 0.14, 0.62, -8.13], 0.014, GOLD, 7).ball(2.9 + s * 0.14, 0.64, -8.13, 0.03, s < 0 ? 'd9483f' : '3f7fbf', { sides: 8 }); k.bar([2.9, 0.48, -8.13], [2.9, 0.72, -8.13], 0.018, GOLD, 8).bar([2.9, 0.72, -8.13], [2.9, 0.68, -7.98], 0.016, GOLD, 8)
      k.within(1.29, 0, -8.05, 90, k => { k.drum(0, 0, 0.2, 0.09, 0.46, 'ffffff', { sides: 12 }).box(0, 0.44, 0.2, 0.56, 0.12, 0.38, 'ffffff', { bevel: 0.04, solid: true }); sink(k, 0, 0.56, 0.2); k.box(0, 0.98, 0.02, 0.56, 0.7, 0.04, 'grain 7a4a2c').box(0, 1.03, 0.045, 0.46, 0.6, 0.01, 'glass c8dce8', FLAT) })
      k.box(1.95, 0, -7.2, 0.6, 0.014, 0.9, 'cloth 8fc9d8', { bevel: 0.005 }); k.ware('Cloth', 3.9, 0, -8.3, { hue: 'fff6e6' })
      right(k, h, -5.9, k => k.box(0, 0, 0.2, 0.5, 0.4, 0.34, 'planks a8784a', { solid: true })); k.ware('Cloth', 4.05, 0.4, -5.9, { hue: '8fc9d8' })
      // Onions and herbs dry under the beams, over the kitchen.
      k.bar([-3.5, 2.5, -3.6], [-3.5, 2.5, -1.2], 0.018, OAK, 6); for (let i = 0; i < 6; i++) k.bar([-3.5, 2.5, -3.4 + i * 0.4], [-3.5, 2.36, -3.4 + i * 0.4], 0.006, INK, 4).ball(-3.5, 2.26, -3.4 + i * 0.4, 0.09, ['leaf 5c9a45', 'leaf 8a7fb0', 'leaf 7fae5a'][i % 3], { tall: 1.6, sides: 8 })
      k.within(-0.55, 0, -5.47, 180, k => picture(k, 0, 1.6, 0, 0.6, 0.6, 'sun', { draw: 'child' })); picture(k, 2.6, 1.6, -5.32, 0.7, 0.55, 'cat', { draw: 'child' })
      for (const [i, x] of [2.35, 2.6, 2.85].entries()) k.ware('Candle', x, 0, -8.5, { size: 1 + i * 0.1 })
    }
  },
  garage: {
    top(k) { tank(k, -3.2, 3.6, -7.6, 'metal 8a9aa4'); cooler(k, 2.8, 3.6, -7.4); vent(k, 0.6, 3.6, -8, 0.6) },
    out(k) { for (const x of [-3.9, 2.12]) for (let i = 0; i < 7; i++) k.box(x, i * 0.36, 0.06, 0.2, 0.36, 0.1, i % 2 ? 'ffd23a' : '2b2830', FLAT) },
    fill(k, h, S) {
      // The rolled-up door in its box, with the chain.
      k.bar([-3.75, 2.98, -0.52], [1.95, 2.98, -0.52], 0.2, 'metal a8b0b4', 14).bar([1.98, 2.98, -0.52], [1.98, 1.2, -0.52], 0.01, INK, 5); for (const x of [-3.8, 2.0]) k.box(x, 2.72, -0.5, 0.05, 0.52, 0.5, '4a5a68')
      drawers(k, 4.3, -9.4, 0); k.ware('Wrench', 4.2, 0.75, -9.4, { tip: 90, turn: 30 }); motor(k, -4.2, -5.6, 90); S.clock(k, 1.2, 2.72, -9.74)
      compressor(k, -2.45, -9.3, -90); k.within(-2.45, 0, -9.3, 0, k => { for (const [r, z] of [[0.15, 0], [0.165, 0.025], [0.142, 0.045]]) k.lathe(0, 0.95, -0.42 + z, [[r - 0.014, 0], [r, -0.013], [r + 0.014, 0], [r, 0.013], [r - 0.014, 0]], '3f7fbf', { tip: 90, sides: 24, smooth: true }); k.box(0, 1.07, -0.4, 0.05, 0.03, 0.09, INK, { bevel: 0.006 }).bar([0.15, 0.93, -0.38], [0.17, 0.72, -0.37], 0.013, '3f7fbf', 8).bar([0.17, 0.72, -0.37], [0.172, 0.65, -0.365], 0.017, 'metal e2b85a', 8) })
      left(k, h, -3.2, k => { extinguisher(k, 0, 0.75, 0); k.box(-1.35, 1.3, 0.02, 1.3, 0.62, 0.04, DARK).sign(-1.35, 1.61, 0.045, 1.22, 0.54, 'DAYS WITHOUT\nCHEWED TYRES: 0', { as: 'chalk', paper: '#33303a', ink: '#ffd84a', size: 0.13 }) })
      for (const s of [-1, 1]) k.bar([s * 4.66, 3.1, -0.4], [s * 4.66, 3.1, -9.6], 0.045, s < 0 ? 'metal c87a4a' : STEEL, 8); k.bar([-4.66, 3.1, -7.7], [-4.66, 0.8, -7.7], 0.04, 'metal c87a4a', 8)
      k.box(0.3, 0, -2.0, 0.9, 0.09, 0.42, 'cloth c7352a', { bevel: 0.03 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.ball(0.3 + a * 0.36, 0.03, -2 + b * 0.16, 0.03, INK, { sides: 7 })
    }
  },
  hangar: {
    top(k, h) { k.drum(0, 6.5, -0.6, 0.13, 0.1, INK, { sides: 12 }).ball(0, 6.68, -0.6, 0.13, 'neon ff4030 0', { sides: 12 }); vent(k, 0, 6.5, -5, 0.4); vent(k, 0, 6.5, -9, 0.4) },
    out(k, h) {
      for (const s of [-1, 1]) k.within(s * h.w / 2, 0, -h.d / 2, s * 90, k => { for (let i = 0; i < 9; i++) if (i < 3 || i > 5) k.box((i - 4) * 1.5, -0.05, 0.05, 0.14, 4.2, 0.12, 'metal a0b0ac') })
      // The leaves of the great door, slid to the sides, and glass over it.
      for (const s of [-1, 1]) { k.box(s * 7.5, 0, 0.1, 1.7, 3.75, 0.1, 'metal d8803a'); for (const y of [0.3, 1.5, 2.7]) k.box(s * 7.5, y, 0.16, 1.5, 0.9, 0.03, 'metal c87430', { bevel: 0.01 }); k.box(s * 7.5, 2.85, 0.18, 1.2, 0.6, 0.02, 'glass 8fb0c0', FLAT) } k.box(0, 3.8, 0.12, 16.8, 0.12, 0.2, INK)
      for (let i = 0; i < 9; i++) if (Math.abs(i - 4) < 4) k.box((i - 4) * 1.15, 5.62 - Math.abs(i - 4) * 0.02, 0.02, 1.0, 0.34, 0.05, 'glass 8fb0c0', { bevel: 0.01 })
    },
    fill(k, h, S) {
      for (const z of [-2.2, -6.0, -10.4]) truss(k, [-8.2, 3.62, z], [8.2, 3.62, z], { s: 0.26 })
      // A star engine on its stand.
      k.within(-3.6, 0, -10.6, 20, k => { for (const s of [-1, 1]) k.bar([s * 0.45, 0, -0.35], [0, 0.85, -0.2], 0.03, INK, 7).bar([s * 0.45, 0, 0.3], [0, 0.85, -0.2], 0.03, INK, 7); k.drum(0, 0.85, -0.2, 0.2, 0.36, 'metal 6a7078', { tip: 90, sides: 18 }).drum(0, 0.85, 0.16, 0.05, 0.16, STEEL, { tip: 90, sides: 10 }); for (let i = 0; i < 7; i++) { const a = i * 2 * PI / 7; k.bar([0.18 * sin(a), 0.85 + 0.18 * cos(a), 0], [0.44 * sin(a), 0.85 + 0.44 * cos(a), 0], 0.085, 'metal 9aa0a8', 10); for (let r = 0; r < 3; r++) k.bar([(0.25 + r * 0.06) * sin(a), 0.85 + (0.25 + r * 0.06) * cos(a), 0], [(0.275 + r * 0.06) * sin(a), 0.85 + (0.275 + r * 0.06) * cos(a), 0], 0.1, INK, 10) } k.solid(-0.45, -0.4, 0.45, 0.35, 0, 1.2) })
      counter(k, 0.6, -12.42, 0, { w: 3, colour: 'planks 6a5a4a', top: 'grain a8784a' }); for (const [kind, x, turn] of [['Wrench', -0.4, 20], ['Hammer', 0.1, -40], ['Wrench', 0.5, 80]]) lies(k, kind, x, 0.56, -12.4, turn, HUES[Math.round(x * 5 + 4) % 6]); k.ware('Tin', 1.2, 0.56, -12.5, { hue: '3f7fbf' }); k.ware('Mug', 1.6, 0.56, -12.35, { hue: 'e0803a' })
      drawers(k, 2.7, -12.4, 0); drawers(k, 3.6, -12.4, 0, { colour: '3f7fbf' }); ladder(k, -7.85, -9.2, 90, { h: 2.4 }); barrel(k, -5, -12.3, 0); extinguisher(k, 4.6, 0.8, -12.76); S.clock(k, 4.6, 2.6, -12.74); left(k, h, -1.6, k => locker(k, -0.5, 0.17, 3, { colours: ['d8803a', 'c87430'] }))
      // A model of the red plane hangs where the wind would be.
      k.within(1.2, 2.75, -7.6, 35, k => { k.bar([0, 0, -0.5], [0, 0, 0.45], 0.09, 'c7352a', 10).box(0, 0.05, 0.1, 1.5, 0.03, 0.26, 'c7352a').box(0, 0.02, -0.45, 0.5, 0.02, 0.15, 'c7352a').box(0, 0.04, -0.48, 0.02, 0.2, 0.14, 'fff6e6').bar([-0.13, -0.05, 0.48], [0.13, 0.05, 0.48], 0.014, OAK, 6).ball(0, 0, 0.47, 0.05, GOLD, { sides: 8 }); for (const s of [-1, 1]) k.bar([s * 0.5, 0.07, 0.1], [0, 0.9, 0], 0.004, INK, 4).drum(s * 0.12, -0.16, 0.2, 0.05, 0.03, INK, { roll: -90, sides: 9 }) }, { roll: 8 })
    }
  }
}

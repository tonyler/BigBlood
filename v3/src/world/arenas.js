// The places of the mini games. They lie high above the lands, each on its own, far beyond
// what anybody sees or flies to; one gets there through a shop. Here is where each one is,
// and the themes: what its floors are made of, what stands about, how sky and light look.
//
// A theme:
//   sky    [at the top, at the horizon, the light's colour], and `sun` how strong it shows
//   shade, day   what light and shade do to every colour
//   ground which floor lies `deep` metres below, see graphics/arena.js, and its two colours
//   skin(k, w, d, how)   one platform; its top is at 0, it is w wide and d long. `how` has:
//          thick, i (which one it is), rnd, down (metres to the floor), icy, belt, small
//   props  [how many, how far from the way, draw(k, rnd, down)]: big things all around
//   hits   colours of what turns, swings and punches
const { sin, cos, PI, min, max, floor, round, abs, hypot, atan2 } = Math
export const HIGH = 1000, SIDE = 200
export const placeOf = i => [1000 + i % 5 * SIDE, HIGH, -1800 + floor(i / 5) * SIDE]
export const aloft = foot => foot > 850                      // nobody is up here but players of a mini game; planes stay below CEILING, see rides.js

// The same numbers for the same word, so that everybody sees the same place.
export function seeded(word) {
  let a = 2166136261
  for (const c of word) a = Math.imul(a ^ c.charCodeAt(0), 16777619)
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}
const pick = (list, r) => list[floor(r() * list.length) % list.length]

// ---- Shapes several themes use ------------------------------------------------
const ring = (k, x, y, z, r, thick, colour, { tip = 0, turn = 0, roll = 0, sides = 28, flat = 1 } = {}) => k.lathe(x, y, z, Array.from({ length: 9 }, (_, i) => [r + thick * cos(i / 8 * 2 * PI - PI), flat * thick * sin(-i / 8 * 2 * PI + PI)]).reverse(), colour, { sides, smooth: true, tip, turn, roll })
// A gear lying flat, its top at y.
export function gear(k, x, y, z, r, thick, colour, hub = '8a5a2a', teeth = round(r * 7)) {
  k.drum(x, y - thick, z, r, thick, colour, { sides: max(16, teeth), bevel: 0.03 })
  for (let i = 0; i < teeth; i++) { const a = i / teeth * 2 * PI; k.box(x + sin(a) * (r + 0.09), y - thick, z + cos(a) * (r + 0.09), PI * r / teeth, thick, 0.26, colour, { turn: a * 180 / PI, bevel: 0.03 }) }
  k.drum(x, y - thick - 0.03, z, r * 0.24, thick + 0.06, hub, { sides: 14 })
}
// A leaf of a palm: out along z and down, straight from one point [z, y] to the next, each piece as wide as `wide` says.
export function frond(k, way, wide, colour) {
  wide.forEach((w, i) => { const [a, b] = way[i], [c, d] = way[i + 1]; k.box(0, (b + d) / 2, (a + c) / 2, w, 0.05, hypot(c - a, d - b) + 0.05, colour, { tip: atan2(b - d, c - a) * 180 / PI, bevel: 0 }) })
}
const pale = (k, w, d, colour, inset = 0.16) => k.box(0, -0.02, 0, w - inset, 0.026, d - inset, colour, { bevel: 0 })
function leaves(k, rnd, y, r, n, colours) { for (let i = 0; i < n; i++) { const a = rnd() * 7, f = i ? r * (0.45 + 0.35 * rnd()) : 0; k.ball(f * cos(a), y + r * 0.35 * (rnd() - 0.4), f * sin(a), r * (0.55 + 0.3 * rnd()), 'leaf ' + pick(colours, rnd), { sides: 10, tall: 0.75 }) } }
function tower(k, w, d, down, wall, { lit = 0.35, rnd, trim = 'd8cdb8', pane = '3d4a66', shine = 'glow ffd98a', storey = 3.1, top = 0 }) {
  k.box(0, -down, 0, w, down + top, d, wall, { bevel: 0 }).box(0, top - 0.22, 0, w + 0.24, 0.24, d + 0.24, trim, { bevel: 0.04 })
  // Windows on all four sides, a few of them with somebody at home.
  for (let y = -1.9; y > -down + 1.5 && y > -24; y -= storey) for (const [side, long, off] of [[0, w, d], [90, d, w], [180, w, d], [270, d, w]]) {
    const n = max(1, floor(long / 1.9))
    k.within(0, y, 0, side, k => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * long / n; k.box(x, -0.7, off / 2, 0.98, 1.4, 0.07, trim, { bevel: 0 }).box(x, -0.62, off / 2 + 0.03, 0.8, 1.24, 0.05, rnd() < lit ? shine : pane, { bevel: 0 }) } })
  }
}
const CANDY = ['f78fb3', '8fd8c8', 'ffd66b', 'b79ae8', '8cc4f2', 'ff9f7a']
const TOYS = ['e8483f', 'ffc93a', '3f8fe0', '4cb35c', 'f5813a']
const COVERS = ['8e2f3c', '2f5a4a', '324a7c', '7a4a22', '5b3566', 'b0852f']

export const THEMES = {
  candy: {
    sky: ['7fb8ee', 'ffd3e4', 'fff1d0'], sun: 1, clouds: 1, shade: 'b7a0d8', day: 'fffaf0', mist: 'ffdcea', thick: 0.0105, ground: ['clouds', 'fff4f8', 'f5a9cc'], deep: 17,
    hits: { a: 'e8483f', b: 'fff8ea', hub: 'ffc93a', ball: 'f2688f', post: 'fff8ea', glove: '8a63d2' }, flag: 'f2688f',
    skin(k, w, d, { thick, i, rnd, small }) {
      const icing = CANDY[i % 6]
      k.box(0, -thick, 0, w - 0.06, thick - 0.1, d - 0.06, 'e0a868', { bevel: 0.07 }).box(0, -0.16, 0, w, 0.16, d, icing, { bevel: 0.07 })
      // Icing runs over the edge, sprinkles on top.
      for (const [long, off, turn] of [[w, d, 0], [d, w, 90], [w, d, 180], [d, w, 270]]) k.within(0, 0, 0, turn, k => { for (let x = -long / 2 + 0.22; x < long / 2 - 0.1; x += 0.36) k.box(x, -0.2 - 0.18 * rnd(), off / 2 - 0.02, 0.21, 0.3, 0.09, icing, { bevel: 0.04 }) })
      if (!small) for (let n = w * d * 1.6; n > 0; n--) k.box((rnd() - 0.5) * (w - 0.4), -0.004, (rnd() - 0.5) * (d - 0.4), 0.13, 0.026, 0.04, pick(CANDY, rnd), { turn: rnd() * 180, bevel: 0.01 })
      else k.box(0, -0.012, 0, w - 0.22, 0.02, d - 0.22, 'fff8f2', { bevel: 0 })
    },
    props: [
      // Lollipops, canes, doughnuts, gumdrops and cones.
      [16, 3.4, (k, rnd, down) => { const c = pick(CANDY, rnd), r = 1 + rnd(), y = rnd() * 5; k.drum(0, -down, 0, 0.13, down + y, 'fff8f2', { sides: 8, bevel: 0 }); k.within(0, y + r * 0.8, 0, rnd() * 360, k => { k.drum(0, -0.18, 0, r, 0.36, c, { sides: 30, bevel: 0.1 }); for (const s of [1, -1]) for (const f of [0.86, 0.58, 0.3]) ring(k, 0, s * 0.19, 0, r * f, 0.07, 'fff8f2', { sides: 26 }) }, { tip: 90 }) }],
      [12, 3, (k, rnd, down) => { const r = 0.9, high = 2 + rnd() * 5, p = []; for (let y = -down; y < high; y += 0.7) p.push([0, y]); for (let i = 0; i <= 9; i++) p.push([r - r * cos(i / 9 * PI * 1.1), high + r * sin(i / 9 * PI * 1.1)]); k.within(0, 0, 0, rnd() * 360, k => { for (let i = 0; i + 1 < p.length; i++) if (p[i][1] > -11) k.bar([p[i][0], p[i][1], 0], [p[i + 1][0], p[i + 1][1], 0], 0.24, i % 2 ? 'fff8f2' : 'e8483f', 10) }) }],
      [9, 6, (k, rnd) => k.within(0, rnd() * 9 - 5, 0, rnd() * 360, k => { const c = pick(CANDY, rnd); ring(k, 0, 0, 0, 1.6, 0.75, 'dda05e', { flat: 0.9 }); ring(k, 0, 0.13, 0, 1.6, 0.7, c, { flat: 0.95 }); for (let i = 0; i < 26; i++) { const a = rnd() * 7; k.box(sin(a) * (1.3 + 0.6 * rnd()), 0.76, cos(a) * (1.3 + 0.6 * rnd()), 0.24, 0.08, 0.08, pick(CANDY, rnd), { turn: rnd() * 180, bevel: 0 }) } }, { tip: 30 + rnd() * 50 })],
      [8, 5, (k, rnd, down) => { const y = -down * 0.25 - rnd() * 4, r = 1.1 + rnd(); k.lathe(0, y - r * 2.6, 0, [[0, 0], [r, r * 2.6]], 'checks e0a868 4', { sides: 16 }).ball(0, y + r * 0.4, 0, r * 1.06, pick(CANDY, rnd), { sides: 18 }).ball(0, y + r * 1.75, 0, r * 0.8, 'fff4e2', { sides: 16 }).ball(0, y + r * 2.7, 0, r * 0.2, 'e8483f') }],
      [14, 4, (k, rnd) => { const r = 1.6 + rnd() * 2, y = -3 - rnd() * 6; for (let i = 0; i < 5; i++) k.ball((i - 2) * r * 0.8, y + (2 - abs(i - 2)) * 0.35 * r, (rnd() - 0.5) * r, r * (0.95 - 0.2 * abs(i - 2)), i % 2 ? 'fff4f8' : 'ffe4ef', { sides: 14, tall: 0.75 }) }]
    ]
  },
  toys: {
    sky: ['86c5ee', 'e6f2f0', 'fff3d2'], sun: 0.4, clouds: 0.5, shade: 'a59ac4', day: 'fffbf2', mist: 'd9ecee', thick: 0.0075, ground: ['boards', 'c98f55', 'a8713d'], deep: 15,
    hits: { a: '3f8fe0', b: 'ffc93a', hub: 'e8483f', ball: 'e8483f', post: 'grain c99a62', glove: 'e8483f' }, flag: 'e8483f',
    skin(k, w, d, { thick, i, small, down, rnd }) {
      const c = TOYS[i % 5]
      k.box(0, -thick, 0, w, thick - 0.0, d, c, { bevel: 0.03 })
      // Bricks with studs along both edges; the studs stay off the way.
      const n = max(1, round(d / 0.5)); for (const s of w > 1.2 ? [-1, 1] : []) for (let q = 0; q < n; q++) k.drum(s * (w / 2 - 0.22), 0, (q - (n - 1) / 2) * d / n, 0.13, 0.07, c, { sides: 12, bevel: 0.015 })
      if (!small && i % 3 === 0) for (let y = -thick; y > -down + 0.5; y -= 1.7) { const e = TOYS[(i + round(-y)) % 5]; k.box(0, y - 1.7, 0, w * 0.72, 1.68, d * 0.72, 'grain e8c89a', { bevel: 0.09 }); for (const t of [0, 90, 180, 270]) k.within(0, y - 0.85, 0, t, k => k.box(0, -0.55, (t % 180 ? w : d) * 0.36, 1.1, 1.1, 0.04, e, { bevel: 0.02 })) }
    },
    props: [
      [10, 5, (k, rnd, down) => { let y = -down; const n = 3 + rnd() * 5; for (let i = 0; i < n; i++) { const s = 2.6 + rnd() * 0.8, c = pick(TOYS, rnd); k.within((rnd() - 0.5) * 0.8, y, (rnd() - 0.5) * 0.8, rnd() * 50, k => { k.box(0, 0, 0, s, s, s, 'grain eccda0', { bevel: 0.14 }); for (const t of [0, 90, 180, 270]) k.within(0, s / 2, 0, t, k => { k.box(0, -s * 0.36, s / 2 - 0.02, s * 0.74, s * 0.72, 0.06, c, { bevel: 0.02 }); k.sign(0, 0, s / 2 + 0.05, s * 0.5, s * 0.5, pick(['A', 'B', 'W', 'O', 'F', '?', '3', '7'], rnd), { paper: '#' + c, ink: '#fff8ea', font: 'round', sharp: 0.7 }) }) }); y += s } }],
      [5, 7, (k, rnd, down) => { const c = pick(TOYS, rnd); k.drum(0, -down, 0, 0.3, 12, 'grain e0bb86', { sides: 12 }); for (let i = 0; i < 6; i++) ring(k, 0, -down + 0.8 + i * 1.5, 0, 2.5 - i * 0.3, 0.8, TOYS[(i + 1) % 5], {}); k.ball(0, -down + 12.4, 0, 0.9, c) }],
      [7, 4, (k, rnd, down) => k.within(0, -down, 0, rnd() * 360, k => { const c = pick(TOYS, rnd), l = down + 4 + rnd() * 5; k.lathe(0, 0, 0, [[0, 0], [0.13, 0.5], [0.62, 2.2]], 'e8c89a', { sides: 6 }).lathe(0, 0, 0, [[0, 0], [0.14, 0.5]], '3a3040', { sides: 6 }).drum(0, 2.2, 0, 0.62, l - 3, c, { sides: 6, bevel: 0 }).drum(0, l - 0.8, 0, 0.66, 0.5, 'metal d8c070', { sides: 14 }).drum(0, l - 0.3, 0, 0.6, 0.8, 'f29aa8', { sides: 14, bevel: 0.15 }) }, { tip: rnd() * 14 - 7, roll: rnd() * 14 - 7 })],
      [4, 8, (k, rnd, down) => k.within(0, -down, 0, rnd() * 360, k => { k.ball(0, 2.2, 0, 2.4, 'ffd23a', { sides: 20, tall: 0.8 }).ball(0, 5, 1.3, 1.5, 'ffd23a', { sides: 18 }).ball(0, 4.8, 2.9, 0.62, 'f5813a', { tall: 0.4, sides: 14 }); for (const s of [-1, 1]) k.ball(s * 0.72, 5.5, 2.4, 0.24, '2b2030', { sides: 10 }).ball(s * 2, 2.6, -0.4, 1.1, 'f6bf26', { tall: 0.5, sides: 12 }) })],
      [5, 6, (k, rnd, down) => { const r = 2.4 + rnd() * 1.4; k.ball(0, -down + r, 0, r, pick(TOYS, rnd), { sides: 24 }); ring(k, 0, -down + r, 0, r * 0.965, 0.28, 'fff8ea', { tip: 40, sides: 32 }) }]
    ]
  },
  kitchen: {
    sky: ['f3d9a4', 'fdf0d4', 'fff6dd'], sun: 0.25, clouds: 0, shade: 'b59fbb', day: 'fffbf0', mist: 'f8e6c4', thick: 0.0085, ground: ['tiles', 'f5efe0', 'cf6a55'], deep: 16,
    hits: { a: 'grain d8a868', b: 'grain c08a4c', hub: 'metal b8bec6', ball: '8a4a2c', post: 'metal c0c6ce', glove: 'cloth e8584a' }, flag: 'e8584a',
    skin(k, w, d, { thick, i, small, down }) {
      const what = i % 5
      if (what === 0) k.box(0, -thick, 0, w, thick, d, 'planks c8935a', { bevel: 0.06 }).box(0, -0.022, 0, w - 0.3, 0.026, d - 0.3, 'planks dcae74', { bevel: 0 })
      else if (what === 1) { k.box(0, -thick, 0, w, thick * 0.4, d, '5fa85a', { bevel: 0.05 }).box(0, -thick * 0.62, 0, w, thick * 0.62, d, 'plaster ffd84a', { bevel: 0.06 }) }
      else if (what === 2) { k.box(0, -thick, 0, w, thick, d, 'f7c948', { bevel: 0.05 }); for (let q = 0; q < 7; q++) for (const s of [-1, 1]) k.ball(s * (w / 2 + 0.01), -thick * (0.3 + 0.5 * (q * 0.37 % 1)), (q / 7 - 0.43) * d, 0.08 + 0.05 * (q % 3), 'd99e28', { sides: 9 }) }
      else if (what === 3) k.box(0, -thick, 0, w, thick - 0.05, d, 'fff6e2', { bevel: 0.05 }).box(0, -0.1, 0, w - 0.1, 0.1, d - 0.1, 'fbe38c', { bevel: 0.04 })
      else k.box(0, -thick, 0, w, thick, d, 'b5713a', { bevel: 0.1 }).box(0, -0.03, 0, w - 0.24, 0.034, d - 0.24, 'e8b878', { bevel: 0 })
      // Some of them lie on boxes from the cupboard.
      if (!small && what !== 1 && i % 2 === 0) { const c = ['3f8fc4', 'e2574a', '5aa45c', 'f0a030'][i % 4], y = -down, high = down - thick; k.box(0, y, 0, w * 0.8, high, d * 0.8, c, { bevel: 0.03 }); for (const t of [0, 180]) k.within(0, -thick - 1.9, 0, t, k => k.sign(0, 0, d * 0.4 + 0.012, min(w * 0.72, 2.6), 1.5, ['WOOF\nFLAKES', 'BONE\nPUFFS', 'MEGA\nPASTA', 'PAW-\nCORN'][i % 4], { as: 'card', font: 'block', paper: '#' + c, ink: '#fff8ea' })) }
    },
    props: [
      [6, 6, (k, rnd, down) => { const c = pick(['e2574a', '4f9ab8', 'f0c040', 'fff6e2'], rnd), r = 2.2; k.within(0, -down, 0, rnd() * 360, k => { k.lathe(0, 0, 0, [[0, 0], [r * 0.8, 0], [r, 0.5], [r, 4.4], [r * 0.9, 4.4], [r * 0.9, 3.7], [0, 3.7]], c, { sides: 24 }); k.drum(0, 3.65, 0, r * 0.9, 0.06, '5a341e', { sides: 24, bevel: 0 }); ring(k, r + 0.4, 2.3, 0, 1, 0.28, c, { tip: 90, turn: 0 }) }) }],
      [6, 7, (k, rnd, down) => k.within(0, -down, 0, rnd() * 360, k => { const r = 3; k.lathe(0, 0, 0, [[0, 0], [r, 0], [r, 4.6], [r + 0.15, 4.7]], 'metal b9c0c8', { sides: 28 }).lathe(0, 4.7, 0, [[r + 0.1, 0], [r * 0.7, 0.8], [0, 1.1]], 'metal c8ced6', { sides: 28 }).ball(0, 6.2, 0, 0.5, '2f2a33'); for (const s of [-1, 1]) k.box(s * (r + 0.5), 3.2, 0, 1.1, 0.4, 1.4, '2f2a33', { bevel: 0.15 }) })],
      [9, 4, (k, rnd, down) => k.within(0, -down, 0, rnd() * 360, k => { const l = down + 3 + rnd() * 5; k.box(0, 0, 0, 0.5, l, 0.2, 'metal c4cad2', { bevel: 0.08 }); if (rnd() < 0.5) { k.box(0, l, 0, 1.6, 0.6, 0.24, 'metal c4cad2', { bevel: 0.1 }); for (const x of [-0.65, -0.22, 0.22, 0.65]) k.box(x, l + 0.5, 0, 0.24, 2.2, 0.16, 'metal c4cad2', { bevel: 0.06 }) } else k.ball(0, l + 1.2, 0, 1.05, 'metal c4cad2', { tall: 1.5, flat: 0.3, sides: 18 }) }, { tip: rnd() * 16 - 8 })],
      [7, 5, (k, rnd, down) => { const c = pick(['7fc4a0', 'e8a0a0', '9ab4e0'], rnd), l = down * 0.62 + rnd() * 4; k.lathe(0, -down, 0, [[0, 0], [1.5, 0], [1.5, l], [0.55, l + 1.8], [0.55, l + 3.2], [0, l + 3.2]], 'glass ' + c, { sides: 18 }).drum(0, -down + l + 3.2, 0, 0.66, 0.6, 'e2574a', { sides: 16 }); k.lathe(0, -down + l * 0.35, 0, [[1.52, 0], [1.52, l * 0.4]], 'fff6e2', { sides: 18 }) }],
      [8, 5, (k, rnd, down) => { const c = pick(['e2473a', 'f59a30', '6cb04a'], rnd), r = 1.3 + rnd(); k.ball(0, -down + r, 0, r, c, { sides: 20, tall: 0.92 }).bar([0, -down + r * 1.85, 0], [0.15, -down + r * 2.25, 0], 0.09, '5a7a34') }],
      [5, 6, (k, rnd, down) => { const l = 5 + rnd() * 3; k.lathe(0, -down, 0, [[0, 0], [1.2, 0], [0.9, l], [0, l]], 'glass e8f0f0', { sides: 10 }).drum(0, -down + l, 0, 0.98, 1.1, 'metal b9c0c8', { sides: 16, top: 0.7 }) }]
    ]
  },
  neon: {
    sky: ['0b0a24', '4a1f66', 'ff6fd0'], sun: 0, clouds: 0, stars: 0.8, shade: '6a5cb8', day: 'a896e6', mist: '3a1a58', thick: 0.0125, ground: ['city', '1a1238', 'ff4fc0'], deep: 22,
    hits: { a: 'neon ff3fa8 0.2', b: '2a2440', hub: 'neon ffe14a', ball: 'neon ff5a4a 0.5', post: '3a3358', glove: 'neon 4affd8 0.1' }, flag: 'neon ffe14a 0.1',
    skin(k, w, d, { thick, i, small }) {
      const c = 'neon ' + ['36e8ff 0.1', 'ff4fc0 0.4', '7dff6a 0.7', 'ffb03a 0.2'][i % 4]
      k.box(0, -thick, 0, w - 0.08, thick, d - 0.08, '241d42', { bevel: 0.03 })
      for (const s of [-1, 1]) k.box(s * (w / 2 - 0.05), -0.12, 0, 0.1, 0.13, d, c, { bevel: 0.02 }).box(0, -0.12, s * (d / 2 - 0.05), w - 0.2, 0.13, 0.1, c, { bevel: 0.02 })
      if (!small) k.box(0, -0.018, 0, w - 0.5, 0.022, d - 0.5, 'checks 4b3f7c 1', { bevel: 0 })
      k.box(0, -thick - 0.05, 0, w * 0.4, 0.06, d * 0.4, c, { bevel: 0 })
    },
    props: [
      [30, 6, (k, rnd, down) => { const w = 4 + rnd() * 5, d = 4 + rnd() * 5, top = rnd() * 24 - 12, c = 'neon ' + pick(['36e8ff', 'ff4fc0', '7dff6a', 'ffb03a', 'a06aff'], rnd) + ' ' + rnd().toFixed(1); k.box(0, -down, 0, w, down + top, d, '1c1636', { bevel: 0 }); for (let y = top - 1.2; y > -down + 1; y -= 1.3) for (const t of [0, 90, 180, 270]) if (rnd() < 0.62) k.within(0, y, 0, t, k => { const long = (t % 180 ? d : w), at = (rnd() - 0.5) * long * 0.4; k.box(at, 0, (t % 180 ? w : d) / 2, long * (0.2 + 0.3 * rnd()), 0.34, 0.06, rnd() < 0.3 ? c : 'glow ' + pick(['ffd98a', '6a5cc0', '4a7ac8'], rnd), { bevel: 0 }) }); k.box(0, top, 0, w + 0.1, 0.14, d + 0.1, c, { bevel: 0 }).bar([0, top, 0], [0, top + 3, 0], 0.05, '3a3358').ball(0, top + 3, 0, 0.12, 'neon ff5a4a 0.5', { sides: 8 }) }],
      [10, 5, (k, rnd) => k.within(0, rnd() * 9 - 2, 0, rnd() * 360, k => ring(k, 0, 0, 0, 2 + rnd() * 1.6, 0.09, 'neon ' + pick(['36e8ff', 'ff4fc0', '7dff6a'], rnd) + ' ' + rnd().toFixed(1), { sides: 40 }), { tip: 90 })],
      [7, 5, (k, rnd) => k.within(0, rnd() * 6 + 1, 0, rnd() * 360, k => { const [text, ink] = pick([['WOOF!', '#ff7ad8'], ['OPEN\n24 BONES', '#7df9ff'], ['HOP HOP', '#b7ff7a'], ['DOG-GO', '#ffd05a']], rnd); for (const s of [0, 180]) k.within(0, 0, 0, s, k => k.sign(0, 0, 0.1, 4.6, 2.1, text, { as: 'tube', paper: '#1b1435', ink, glow: true })); k.box(0, -1.15, 0, 4.8, 2.3, 0.16, '2a2440') })]
    ]
  },
  lava: {
    sky: ['2a1420', 'b0472a', 'ffb05a'], sun: 0, clouds: 0.35, shade: '94667c', day: 'f4c4a0', glow: 'ff6a20', mist: '8a3420', thick: 0.0125, ground: ['lava', '2a1a1c', 'ff7a1e'], deep: 13,
    hits: { a: '4a4048', b: 'glow ff8a30', hub: 'metal 6a6068', ball: 'glow ff7a28', post: 'metal 5a5058', glove: 'metal 8a7f86' }, flag: 'glow ffc040',
    skin(k, w, d, { thick, i, small, down, rnd }) {
      k.box(0, -thick, 0, w, thick, d, 'blocks 5c5058 0.9 0.6', { bevel: 0.08 }).box(0, -0.018, 0, w - 0.24, 0.024, d - 0.24, 'slabs 7a6a6c', { bevel: 0 })
      k.box(0, -thick * 0.62, 0, w + 0.03, 0.07, d + 0.03, 'glow ff7a28', { bevel: 0 })
      if (small) return
      if (i % 2) k.lathe(0, -down, 0, [[min(w, d) * 0.7, 0], [min(w, d) * 0.34, down * 0.6], [min(w, d) * 0.46, down - thick]], 'blocks 4a4048 1.2 0.8', { sides: 7 })
      else for (const s of [-1, 1]) for (const t of [-1, 1]) for (let y = 0; y < 7; y += 0.36) k.box(s * (w / 2 - 0.14), y + 0.02, t * (d / 2 - 0.14), 0.1, 0.3, 0.05, 'metal 6a6068', { turn: y / 0.36 % 2 ? 90 : 0, bevel: 0.015 })
    },
    props: [
      [22, 4, (k, rnd, down) => { const r = 1.6 + rnd() * 2.6, high = down + rnd() * 9 - 2, n = 5; k.within(0, -down, 0, rnd() * 360, k => { k.lathe(0, 0, 0, Array.from({ length: n + 1 }, (_, i) => [i === n ? 0 : r * (1 - i / n * 0.8) * (0.85 + 0.3 * rnd()), i / n * high]), 'blocks 51434a 1.6 1.1', { sides: 7 }); for (let i = 0; i < 3; i++) { const a = rnd() * 6; k.bar([sin(a) * r * 0.95, 0.2, cos(a) * r * 0.95], [sin(a + 0.3) * r * 0.62, high * 0.42, cos(a + 0.3) * r * 0.62], 0.07, 'glow ff7a28', 5) } }, { tip: rnd() * 8 - 4 }) }],
      [5, 7, (k, rnd, down) => { const w = 3, h = down + 6 + rnd() * 5; k.lathe(0, -down, 0, [[w, 0], [w * 0.62, h], [w * 0.74, h + 0.1], [w * 0.74, h + 0.8]], 'brick 8a4a3c', { sides: 16 }).drum(0, h - down + 0.5, 0, w * 0.6, 0.1, 'glow ffa040', { sides: 14, bevel: 0 }) }],
      [4, 7, (k, rnd, down) => k.within(0, -down * 0.35, 0, rnd() * 360, k => { const m = 'metal 5a5058'; k.box(0, 0, 0, 2.2, 0.8, 1.6, m, { bevel: 0.08 }).box(0, 0.8, 0, 1.1, 1.1, 0.9, m).box(0, 1.9, 0, 4, 1.1, 1.5, m, { bevel: 0.1 }).lathe(2, 2.45, 0, [[0.6, 0], [0, 2]], m, { sides: 12, roll: -90 }).box(0, -6, 0, 1.2, 6, 1.2, 'blocks 4a4048 1 0.8', { bevel: 0 }) })],
      [12, 5, (k, rnd) => k.ball(0, rnd() * 12 - 7, 0, 0.35 + rnd() * 0.7, rnd() < 0.4 ? 'glow ff8a30' : 'blocks 51434a 0.8 0.6', { sides: 7 })]
    ]
  },
  pirate: {
    sky: ['3a93d8', 'd6f0f0', 'fff2c8'], sun: 1, clouds: 1, shade: '9a93c0', day: 'fffaf0', mist: 'c6e8ec', thick: 0.0065, ground: ['sea', '1f8fa8', 'e6fff8'], deep: 9,
    hits: { a: 'grain 9a6a3c', b: 'fff8ea', hub: 'metal e0b040', ball: '34303c', post: 'grain 8a5a30', glove: 'metal 6a6872' }, flag: '2b2735',
    skin(k, w, d, { thick, i, small, down }) {
      k.box(0, -0.16, 0, w, 0.16, d, 'planks b07a46', { bevel: 0.02 })
      for (const s of [-1, 1]) k.box(s * (w / 2 - 0.12), -thick, 0, 0.18, thick - 0.14, d, 'grain 7a5030', { bevel: 0.02 })
      k.bar([-w / 2, -0.24, d / 2 + 0.01], [w / 2, -0.24, d / 2 + 0.01], 0.045, 'grain d8bc88', 6).bar([-w / 2, -0.24, -d / 2 - 0.01], [w / 2, -0.24, -d / 2 - 0.01], 0.045, 'grain d8bc88', 6)
      if (small && i % 2) return
      const n = small ? [0] : [-1, 1]; for (const s of n) for (const t of n) k.drum(s * (w / 2 - 0.2), -down - 0.6, t * (d / 2 - 0.2), 0.15, down + 0.6 - 0.14, 'grain 6b4526', { sides: 8, bevel: 0 })
      if (!small && i % 3 === 0) k.within(w / 2 - 0.45, 0, d / 2 - 0.45, 0, k => { k.lathe(0, 0, 0, [[0.24, 0], [0.33, 0.4], [0.24, 0.8], [0, 0.8]], 'planks 8a5a30', { sides: 12 }); for (const y of [0.16, 0.6]) k.lathe(0, y, 0, [[0.31, 0], [0.32, 0.06]], 'metal 5b5862', { sides: 12 }) })
    },
    props: [
      // Ships at anchor, with masts and sails.
      [6, 12, (k, rnd, down) => k.within(0, -down - 0.5, 0, rnd() * 360, k => { const l = 16; for (let i = 0; i < 9; i++) { const z = (i - 4) * l / 9, w = 5 * (1 - (abs(i - 3.6) / 5.6) ** 2.2), lift = abs(i - 4) * 0.28; k.box(0, 0, z, w * 0.66, 1.6 + lift, l / 9 + 0.02, 'planks 7a4a28', { bevel: 0 }).box(0, 1.5 + lift, z, w, 1.5, l / 9 + 0.02, 'planks 96602f', { bevel: 0 }).box(0, 2.9 + lift, z, w + 0.2, 0.22, l / 9 + 0.02, 'e0b040', { bevel: 0 }) } for (const [z, high] of [[-3.6, 13], [2.6, 15]]) { k.drum(0, 2, z, 0.26, high, 'grain 7a5030', { sides: 8, bevel: 0, top: 0.16 }); for (const [y, w] of [[high * 0.42, 6.4], [high * 0.76, 4.8]]) { k.bar([-w / 2, y + 3.4, z], [w / 2, y + 3.4, z], 0.12, 'grain 7a5030', 7); for (let i = 0; i < 6; i++) k.box(0, y + i * 0.55, z + 0.25 + 0.5 * sin((i + 0.5) / 6 * PI), w * (0.98 - 0.03 * i), 0.57, 0.06, 'cloth ' + (i % 2 ? 'fff4de' : 'e2574a'), { bevel: 0, tip: (i - 2.5) * 9 }) } k.box(0.62, high + 1.4, z, 1.2, 0.7, 0.04, '2b2735', { bevel: 0 }) } })],
      // Little islands with a palm and a chest.
      [7, 8, (k, rnd, down) => { k.lathe(0, -down - 0.8, 0, [[4.4, 0], [3.4, 0.9], [2, 1.5], [0, 1.8]], 'plaster f0d898', { sides: 14, smooth: true }); const lean = rnd() * 1.5; let p = [0, -down + 0.8, 0]; for (let i = 1; i <= 7; i++) { const q = [lean * (i / 7) ** 2 * 1.6, -down + 0.8 + i * 0.85, 0]; k.bar(p, q, 0.24 - i * 0.012, 'grain a07a4c', 7); p = q } for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; k.within(...p, a * 180 / PI, k => frond(k, [[0, 0.05], [0.8, 0.3], [1.6, 0.2], [2.3, -0.2], [2.8, -0.85]], [0.4, 0.62, 0.5, 0.26], 'leaf 4f9a44')) } k.box(1.7, -down + 0.5, 1.2, 1, 0.6, 0.66, 'planks 8a5a30', { turn: 30 }).box(1.7, -down + 1.05, 1.2, 0.9, 0.12, 0.56, 'glow ffd040', { turn: 30 }) }],
      [12, 4, (k, rnd, down) => { const high = 3 + rnd() * 7; k.drum(0, -down - 1, 0, 0.3, down + 1 + high, 'grain 6b4526', { sides: 9, bevel: 0, top: 0.22 }).lathe(0, high - 0.9, 0, [[0.5, 0], [0.95, 0.2], [1.05, 0.95]], 'planks 96602f', { sides: 12 }); k.within(0, high, 0, rnd() * 360, k => k.board([[0, 0.2], [1.9, 0.75], [0, 1.4]], -0.02, 0.02, pick(['2b2735', 'e2574a', 'ffc93a'], rnd))).bar([0, high - 0.1, 0], [0, high + 1.7, 0], 0.06, 'grain 6b4526', 6) }],
      [16, 3, (k, rnd, down) => k.ball(0, -down - 0.4, 0, 0.9 + rnd() * 1.5, 'blocks 8b8478 1.1 0.7', { sides: 8, tall: 0.8 })]
    ]
  },
  frost: {
    sky: ['6da6e0', 'e8f1fa', 'fff6e6'], sun: 0.8, clouds: 0.8, shade: '98a8dc', day: 'f1f4ff', mist: 'e6eefa', thick: 0.0115, ground: ['clouds', 'fbfdff', 'a9c4ea'], deep: 15,
    hits: { a: 'e2574a', b: 'fff8ea', hub: '3f8fc4', ball: 'f4f8ff', post: 'grain 8a6242', glove: 'cloth e2574a' }, flag: 'e2574a',
    skin(k, w, d, { thick, i, rnd, icy, small }) {
      const ice = icy ? 'glass 9ad4f2' : 'glass a8d8f0'
      k.box(0, -thick, 0, w - 0.08, thick, d - 0.08, ice, { bevel: 0.05 })
      if (!icy) { k.box(0, -0.18, 0, w, 0.18, d, 'plaster f8fbff', { bevel: 0.08 }); if (!small) for (let n = 0; n < 5; n++) k.ball((rnd() < 0.5 ? -1 : 1) * (w / 2 - 0.1), -0.06, (rnd() - 0.5) * d, 0.2, 'plaster f8fbff', { sides: 8, tall: 0.6 }) }
      // Icicles below.
      for (let n = small ? 3 : 7; n > 0; n--) { const l = 0.4 + rnd() * 1.3; k.lathe((rnd() - 0.5) * (w - 0.4), -thick - l + 0.03, (rnd() - 0.5) * (d - 0.4), [[0, 0], [0.12 + 0.1 * rnd(), l]], ice, { sides: 6 }) }
    },
    props: [
      [20, 4, (k, rnd) => { const h = 5 + rnd() * 9, r = 0.9 + rnd() * 1.2, c = 'glass ' + pick(['9ad4f2', 'b8e2f6', '88bfe8'], rnd); k.within(0, -9 - rnd() * 4, 0, rnd() * 360, k => { for (const [x, z, s, t] of [[0, 0, 1, 0], [r, 0.3, 0.62, 14], [-r * 0.9, 0.5, 0.5, -16]]) k.within(x, 0, z, 0, k => k.lathe(0, 0, 0, [[r * s, 0], [r * s * 0.9, h * s * 0.7], [0, h * s]], c, { sides: 6 }), { roll: -t }) }) }],
      [16, 4, (k, rnd) => { const y = -4 - rnd() * 5; k.ball(0, y - 1.4, 0, 2.1, 'plaster f8fbff', { sides: 14, tall: 0.5 }).drum(0, y - 0.8, 0, 0.24, 1.3, 'grain 6b4a30', { sides: 7 }); for (let i = 0; i < 4; i++) { const r = 1.9 - i * 0.42; k.lathe(0, y + 0.2 + i * 1.02, 0, [[r, 0], [r * 0.2, 1.5]], 'leaf 3f7a5a', { sides: 9 }).lathe(0, y + 0.62 + i * 1.02, 0, [[r * 0.76, 0], [r * 0.18, 1.12]], 'plaster f8fbff', { sides: 9 }) } }],
      [5, 5, (k, rnd) => k.within(0, -4 + rnd() * 3, 0, rnd() * 360, k => { k.ball(0, -0.6, 0, 2.2, 'plaster f8fbff', { sides: 16, tall: 0.4 }).ball(0, 1, 0, 1.15, 'plaster fbfdff', { sides: 16 }).ball(0, 2.6, 0, 0.82, 'plaster fbfdff', { sides: 16 }).ball(0, 3.8, 0, 0.6, 'plaster fbfdff', { sides: 14 }).lathe(0, 3.85, 0.55, [[0.13, 0], [0, 0.7]], 'f5813a', { sides: 8, tip: 90 }).drum(0, 4.25, 0, 0.62, 0.08, '2b2735', { sides: 14 }).drum(0, 4.3, 0, 0.42, 0.6, '2b2735', { sides: 14 }); for (const s of [-1, 1]) k.ball(s * 0.22, 3.95, 0.52, 0.07, '2b2030', { sides: 7 }).bar([s * 0.7, 2.7, 0], [s * 1.9, 3.4, 0.2], 0.05, 'grain 6b4a30', 5); ring(k, 0, 3.25, 0, 0.5, 0.15, 'cloth e2574a', { sides: 16 }) })],
      [9, 7, (k, rnd) => { const y = -5 - rnd() * 6, r = 2.4 + rnd() * 2; k.lathe(0, y - r * 1.6, 0, [[0, 0], [r * 0.55, r * 0.6], [r, r * 1.6]], 'glass 9ad4f2', { sides: 9 }).ball(0, y, 0, r * 1.05, 'plaster f8fbff', { sides: 14, tall: 0.22 }) }]
    ]
  },
  jungle: {
    sky: ['5aa9c8', 'e4f0c4', 'fff2b8'], sun: 0.8, clouds: 0.6, shade: '7f93a0', day: 'fffbe6', mist: 'c8dfa8', thick: 0.0105, ground: ['leaves', '2f6a34', '7fb84a'], deep: 14,
    hits: { a: 'grain 7a5a34', b: 'leaf 6aa03c', hub: 'e0b040', ball: 'blocks 8f8a74 0.5 0.4', post: 'grain 6b4a2c', glove: 'blocks a09a80 0.5 0.4' }, flag: 'f5a03a',
    skin(k, w, d, { thick, i, rnd, small, down }) {
      k.box(0, -thick, 0, w, thick, d, 'blocks a8a084 0.9 0.5', { bevel: 0.07 }).box(0, -0.018, 0, w - 0.22, 0.024, d - 0.22, 'slabs b8b090', { bevel: 0 })
      // Moss and creepers on the edges.
      for (let n = small ? 3 : 8; n > 0; n--) { const s = rnd() < 0.5 ? -1 : 1, z = (rnd() - 0.5) * (d - 0.3); k.ball(s * (w / 2 - 0.04), -0.1, z, 0.2, 'leaf 6a9a3c', { sides: 7, tall: 0.55 }); if (rnd() < 0.6) { const l = 0.5 + rnd() * 1.6; k.bar([s * (w / 2 + 0.04), -0.1, z], [s * (w / 2 + 0.07), -l, z], 0.03, 'leaf 4f8a34', 5).ball(s * (w / 2 + 0.07), -l, z, 0.1, 'leaf 78b044', { sides: 6 }) } }
      if (!small && i % 2 === 0) { const r = min(w, d) * 0.36; k.box(0, -thick - 0.3, 0, r * 2.4, 0.32, r * 2.4, 'blocks 9a9278 0.9 0.4').box(0, -down, 0, r * 2, down - thick - 0.3, r * 2, 'blocks 968e74 0.9 0.55', { bevel: 0 }) }
    },
    props: [
      [18, 5, (k, rnd, down) => { const high = 3 + rnd() * 10, r = 0.5 + rnd() * 0.5; k.lathe(0, -down, 0, [[r * 2.4, 0], [r * 1.2, 1.6], [r, 4], [r * 0.8, down + high]], 'grain 7a5c3c', { sides: 9, smooth: true }); k.within(0, high, 0, rnd() * 360, k => { leaves(k, rnd, 0.4, 4 + rnd() * 1.6, 8, ['3f8a3a', '57a044', '78b848', '2f7034']); for (let i = 0; i < 5; i++) { const a = rnd() * 7, l = 2 + rnd() * 5; k.bar([sin(a) * 3, -0.2, cos(a) * 3], [sin(a) * 3.1, -l, cos(a) * 3.1], 0.04, 'leaf 4f8a34', 5) } }) }],
      [7, 7, (k, rnd, down) => k.within(0, -down, 0, 90 * floor(rnd() * 4), k => { const n = 5; for (let i = 0; i < n; i++) k.box(0, i * 2.2, 0, 10 - i * 1.7, 2.2, 10 - i * 1.7, 'blocks a39b80 1.2 0.6', { bevel: 0.05 }).box(0, i * 2.2 + 2.1, 0, 10.2 - i * 1.7, 0.2, 10.2 - i * 1.7, 'leaf 6a9a3c', { bevel: 0.05 }); k.box(0, n * 2.2, 0, 2.6, 2.4, 2.6, 'blocks a39b80 0.8 0.5').box(0, n * 2.2, 1.28, 1, 1.6, 0.1, '3a3428', { bevel: 0 }).box(0, n * 2.2 + 2.4, 0, 3.2, 0.4, 3.2, 'blocks b0a88c 0.8 0.4') })],
      [6, 4, (k, rnd, down) => k.within(0, -down * 0.4, 0, rnd() * 360, k => { const c = 'blocks a8a084 1 0.7'; k.box(0, -down * 0.6, 0, 1.8, down * 0.6, 1.8, 'blocks 968e74 0.9 0.55', { bevel: 0 }).box(0, 0, 0, 2.2, 2.6, 2, c, { bevel: 0.2 }).box(0, 2.5, 0, 2.6, 0.5, 2.3, c, { bevel: 0.1 }).box(0, 0.9, 1, 0.5, 0.8, 0.4, c, { bevel: 0.1 }).box(0, 0.35, 1, 1.3, 0.28, 0.2, '4a4436', { bevel: 0.05 }); for (const s of [-1, 1]) k.box(s * 0.62, 1.55, 0.98, 0.5, 0.42, 0.1, 'glow ffb040', { bevel: 0.03 }).board([[s * 0.55, 2.9], [s * 1.3, 2.9], [s * 1.15, 4.4]].sort((a, b) => s * 0 + a[0] - b[0] || a[1] - b[1]), -0.3, 0.3, c) })],
      [10, 5, (k, rnd, down) => k.within(0, -down * 0.5 + rnd() * 4, 0, 0, k => { k.bar([0, -down, 0], [0, 0, 0], 0.4, 'grain 7a5c3c', 7); for (let i = 0; i < 8; i++) k.within(0, 0, 0, i * 45 + rnd() * 20, k => frond(k, [[0, 0.05], [1, 0.34], [2, 0.22], [2.85, -0.27], [3.5, -1.05]], [0.55, 0.9, 0.7, 0.3], 'leaf ' + (i % 2 ? '57a044' : '3f8a3a'))) })]
    ]
  },
  // The next three are for the fields of the paintball shop, see world/fields.js.
  burbs: {
    sky: ['5fa8ea', 'fbe6c8', 'fff0c4'], sun: 1, clouds: 0.8, shade: 'a097c8', day: 'fffaee', mist: 'e6ecd6', thick: 0.0055, ground: ['leaves', '7ab055', 'b4d46a'], deep: 7,
    hits: { a: 'fff8ea', b: 'ffd66b', hub: '8cc4c0', ball: 'e8703f', post: 'fff8ea', glove: 'e2574a' }, flag: 'e8703f',
    skin(k, w, d, { thick }) { k.box(0, -thick, 0, w, thick - 0.1, d, 'dirty a8784a', { bevel: 0.04 }).box(0, -0.1, 0, w, 0.1, d, 'leaf 86bd5c', { bevel: 0.03 }) },
    props: [
      // The same three houses over and over, as it should be, and clouds of broccoli behind them.
      [15, 6, (k, rnd, down) => k.within(0, -down, 0, rnd() * 360, k => {
        const c = pick(['ffd66b', '8cc4c0', 'f2a48c', 'cfe0a8', 'b8b0e0'], rnd), roof = pick(['b0604a', '6a7ab0', '8a5a4a'], rnd)
        k.box(0, -1, 0, 7, 6, 6, 'planks ' + c, { bevel: 0 }); k.within(0, 5, 0, 90, k => k.board([[-3.1, 0], [3.1, 0], [0, 2.3]], -3.5, 3.5, 'planks ' + c))
        for (const s of [-1, 1]) k.within(0, 6.15, s * 1.6, 0, k => k.box(0, 0, 0, 7.8, 0.14, 4.2, 'tiles ' + roof, { bevel: 0.02 }), { tip: s * 36 })
        k.box(-2, 5.6, -1, 0.8, 2.4, 0.8, 'brick a85a44', { bevel: 0.02 })
        for (const t of [0, 180]) k.within(0, 0, 0, t, k => { for (const x of [-2.1, 2.1]) for (const y of [0.9, 3.3]) k.box(x, y, 3, 1.5, 1.3, 0.1, 'fff8ea', { bevel: 0.02 }).box(x, y + 0.13, 3.05, 1.2, 1.04, 0.05, '4a5a80', { bevel: 0 }); k.box(0, 0, 3.02, 1.1, 2.1, 0.1, 'e2574a', { bevel: 0.03 }) })
      })],
      [22, 4, (k, rnd, down) => { const h = 2.4 + rnd() * 2; k.drum(0, -down - 1, 0, 0.36, h + 1.4, 'grain 7a5236', { sides: 9, top: 0.26, bevel: 0 }); k.within(0, -down + h + 0.9, 0, 0, k => leaves(k, rnd, 0, 2, 9, ['5fae4a', '7cc256', '4d9a44'])) }],
      [3, 40, (k, rnd, down) => { k.lathe(0, -down - 2, 0, [[5.5, 0], [3.4, 5], [3, 14], [5, 22]], 'leaf a8cc7a', { sides: 14, smooth: true }); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = i ? 3 + 7 * Math.sqrt(i / 16) : 0; k.ball(r * cos(a), -down + 25 - r * 0.35 + rnd() * 1.5, r * sin(a), 4 + rnd() * 1.4, 'leaf ' + pick(['5a9a44', '4c8a3c', '6aaa4e'], rnd), { sides: 13 }) } }]
    ]
  },
  dunes: {
    sky: ['4aa0e0', 'fae2b4', 'fff0c0'], sun: 1, clouds: 0.25, shade: 'b08eb0', day: 'fffaea', mist: 'f4dcae', thick: 0.006, ground: ['craters', 'e8c488', 'd8a868'], deep: 5,
    hits: { a: 'e2bd7e', b: 'c89c5c', hub: 'e2574a', ball: '3f8fe0', post: 'grain 8a6240', glove: 'e2574a' }, flag: '3f8fe0',
    skin(k, w, d, { thick }) { k.box(0, -thick, 0, w, thick, d, 'blocks e2bd7e 1 0.4', { bevel: 0.05 }) },
    props: [
      // Pyramids with ears, more bins, old columns.
      [4, 40, (k, rnd, down) => { const r = 16 + rnd() * 8, n = 12; for (let i = 0; i < n; i++) { const w = 2 * r * (1 - i / n); k.box(0, -down - 1 + i * r / n, 0, w, r / n + 0.02, w, 'blocks ' + (i % 2 ? 'dcb878' : 'e8c890') + ' 2.4 1.2', { bevel: 0.05 }) } for (const s of [-1, 1]) k.within(s * 1.5, -down - 1.2 + r, 0, 0, k => k.board([[-1.2, 0], [1.2, 0], [s * 0.5, 2.8]], -0.6, 0.6, 'e8c890').board([[-0.7, 0.3], [0.7, 0.3], [s * 0.35, 2]], 0.6, 0.66, 'f2a8a0')) }],
      [10, 4, (k, rnd, down) => k.within(0, -down - 0.3, 0, rnd() * 360, k => { k.lathe(0, 0, 0, [[0, 0], [1.9, 0], [2.3, 5], [2.4, 5.2], [2.4, 5.5], [0, 5.5]], 'metal a8b0b4', { sides: 20 }).lathe(0, 5.5, 0, [[2.5, 0], [2.2, 0.5], [0, 0.8]], 'metal 98a0a6', { sides: 20 }).box(0, 6.2, 0, 1.1, 0.3, 0.3, 'metal 70787e', { bevel: 0.05 }); for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; k.box(sin(a) * 2.12, 0.3, cos(a) * 2.12, 0.3, 4.5, 0.2, 'metal 8a9298', { turn: a * 180 / PI, bevel: 0 }) } }, { tip: rnd() * 12 - 6 })],
      [9, 3, (k, rnd, down) => { const h = 4 + rnd() * 6; k.box(0, -down - 0.5, 0, 2.4, 1, 2.4, 'blocks dcb878 1.2 0.5', { bevel: 0.05 }).drum(0, -down + 0.4, 0, 0.8, h, 'plaster ecd09c', { sides: 14, bevel: 0.05 }); if (rnd() < 0.6) k.box(0, -down + 0.4 + h, 0, 2.1, 0.6, 2.1, 'blocks dcb878 1.2 0.5', { bevel: 0.08 }) }],
      [12, 4, (k, rnd, down) => { const r = 1.4 + rnd() * 2; k.lathe(0, -down - 0.4, 0, [[r, 0], [r * 0.95, r * 0.4], [r * 0.6, r * 0.8], [0, r]], 'blocks c89c68 1.4 0.8', { sides: 7 }) }],
      [12, 3, (k, rnd, down) => { const h = 4 + rnd() * 3, lean = rnd() * 0.12; for (let i = 0; i < 8; i++) k.drum(lean * i * i * 0.3, -down + i * h / 8, 0, 0.3 - i * 0.018, h / 8, i % 2 ? 'grain a87848' : 'grain 9a6a3c', { sides: 9, bevel: 0 }); for (let i = 0; i < 8; i++) k.within(lean * 14.7, -down + h, 0, i * 45, k => { for (let s = 0; s < 4; s++) k.box(0, -0.2 * s * s, 0.5 + s * 0.75, 0.62 - 0.11 * s, 0.06, 0.9, 'leaf 6fae4a', { tip: 10 + s * 16, bevel: 0 }) }) }]
    ]
  },
  harbour: {
    sky: ['6aa4cc', 'f6dcc0', 'ffe8b8'], sun: 0.8, clouds: 1, shade: '948cb8', day: 'fff8ec', mist: 'e0dcd4', thick: 0.0065, ground: ['sea', '3a7f94', 'e8f4ee'], deep: 6,
    hits: { a: '3a78b8', b: 'fff8ea', hub: 'metal e8a020', ball: 'c8523c', post: 'metal 6a7078', glove: 'c8523c' }, flag: 'c8523c',
    skin(k, w, d, { thick, i }) { k.box(0, -thick, 0, w, thick, d, 'metal ' + ['c8523c', '3a78b8', '4a9a5c', 'd8a030'][i % 4], { bevel: 0.03 }) },
    props: [
      // The deck is a ship's; other ships pass, cranes look on, ducks have come loose.
      [1, 40, (k, rnd, down) => { k.box(0, -down - 1, 0, 60, 9, 12, 'metal 7a3a34', { bevel: 0.6 }); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) for (let q = 0; q < 1 + rnd() * 3; q++) k.box(-22 + i * 5, -down + 8 + q * 2.4, j * 5 - 2.5, 4.8, 2.36, 4.7, 'metal ' + pick(['c8523c', '3a78b8', '4a9a5c', 'd8a030', '7a5aa8'], rnd), { bevel: 0.03 }); k.box(26, -down + 8, 0, 4, 10, 10, 'fff8ea', { bevel: 0.2 }).box(26, -down + 15, 0, 4.1, 1, 9, '3d4a66', { bevel: 0 }).drum(26, -down + 18, 0, 1.2, 4, 'e8a020', { sides: 14 }) }],
      [5, 9, (k, rnd, down) => k.within(0, -down, 0, rnd() * 360, k => { const m = 'metal ' + pick(['e8a020', 'c8523c', '3a78b8'], rnd); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 3, -1, b * 4, 0.7, 20, 0.7, m, { bevel: 0.05 }); for (const b of [-1, 1]) k.box(0, 9, b * 4, 6, 0.6, 0.6, m, { bevel: 0 }).box(0, 18.4, b * 4, 6.6, 0.7, 0.7, m, { bevel: 0 }); k.box(7, 19, 0, 28, 1, 1.4, m, { bevel: 0.05 }).box(-2, 20, 0, 3, 2, 2.4, 'fff8ea', { bevel: 0.1 }).bar([16, 19, 0], [16, 9, 0], 0.06, '3a3a44', 5).box(16, 6.4, 0, 2.4, 2.4, 5, 'metal ' + pick(['4a9a5c', 'd8a030', '7a5aa8'], rnd), { bevel: 0.03 }).bar([0, 25, 0], [18, 20, 0], 0.08, m, 5).box(0, 20, 0, 0.6, 5.4, 0.6, m, { bevel: 0 }) })],
      [16, 2.4, (k, rnd, down) => k.within(0, -down, 0, rnd() * 360, k => { const s = 0.6 + rnd() * 0.9; k.ball(0, s * 0.5, 0, s, 'wet ffd23a', { sides: 16, tall: 0.75 }).ball(0, s * 1.5, s * 0.6, s * 0.56, 'wet ffd23a', { sides: 14 }).ball(0, s * 1.42, s * 1.2, s * 0.26, 'wet f5813a', { sides: 10, tall: 0.4 }); for (const q of [-1, 1]) k.ball(q * s * 0.26, s * 1.66, s * 1.04, s * 0.09, '2b2030', { sides: 8 }) })],
      [9, 2, (k, rnd, down) => { k.lathe(0, -down - 0.3, 0, [[0, 0], [1.1, 0.2], [1.1, 1], [0.5, 1.4], [0.3, 3.4], [0, 3.4]], 'metal ' + pick(['e2574a', '4a9a5c'], rnd), { sides: 14 }).ball(0, -down + 3.3, 0, 0.24, 'glow ffd98a', { sides: 8 }) }]
    ]
  },
  // The mountains of the sled runs, see slopes.js: a clear morning, the last light, and a night with a moon.
  alpine: { sky: ['5c9fd8', 'dfeaf6', 'fff4e0'], sun: 0.8, clouds: 0.75, shade: '93a6de', day: 'fff6ea', mist: 'dce8f6', thick: 0.0036, ground: ['clouds', 'fbfdff', 'a9c4ea'], deep: 15, hits: { a: 'e2574a', b: 'fff8ea', hub: '3f8fc4', ball: 'f4f8ff', post: 'grain 8a6242', glove: 'cloth e2574a' }, flag: 'e2574a' },
  dusk: { sky: ['4a4a86', 'f2a88a', 'ffd2a0'], sun: 0.84, clouds: 0.8, stars: 0.25, shade: '8580c8', day: 'ffdde2', mist: 'd9a3a6', thick: 0.0044, ground: ['clouds', 'f4c0b4', '8a78b0'], deep: 15, hits: { a: 'e2574a', b: 'fff8ea', hub: '3f8fc4', ball: 'f4f8ff', post: 'grain 8a6242', glove: 'cloth e2574a' }, flag: 'e2574a' },
  moonlit: { sky: ['0c1230', '3a4a80', 'cfdcff'], sun: 0.7, clouds: 0.35, stars: 1, shade: '4a5a98', day: 'b8c8f4', mist: '4a5a90', thick: 0.0042, ground: ['clouds', '8fa2d4', '2f3c70'], deep: 15, hits: { a: 'e2574a', b: 'fff8ea', hub: '3f8fc4', ball: 'f4f8ff', post: 'grain 8a6242', glove: 'cloth e2574a' }, flag: 'e2574a' },
  moon: {
    g: 5.2, sky: ['05060f', '161a38', 'ffffff'], sun: 1, clouds: 0, stars: 1, shade: '6c74a8', day: 'f4f2ff', mist: '20244a', thick: 0.0035, ground: ['craters', '9a9aa8', '6c6c80'], deep: 15,
    hits: { a: 'f5a03a', b: 'f4f4fa', hub: 'metal b8bccb', ball: 'blocks 8c8a9a 0.7 0.5', post: 'metal b8bccb', glove: 'f4f4fa' }, flag: '4f9fe0',
    skin(k, w, d, { thick, i, small, down }) {
      k.box(0, -thick, 0, w, thick, d, 'e8eaf2', { bevel: 0.06 }).box(0, -0.018, 0, w - 0.3, 0.024, d - 0.3, 'checks c4c8d8 1.4', { bevel: 0 })
      for (const s of [-1, 1]) k.box(s * (w / 2 + 0.005), -thick * 0.65, 0, 0.03, 0.12, d - 0.3, 'f5a03a', { bevel: 0 })
      if (small) k.drum(0, -thick - 0.3, 0, 0.3, 0.3, 'metal 8a90a4', { sides: 12, top: 0.42 }).lathe(0, -thick - 0.9, 0, [[0, 0], [0.2, 0.6]], 'glow 7ad0ff', { sides: 10 })
      else if (i % 2) for (const s of [-1, 1]) for (const t of [-1, 1]) k.bar([s * w * 0.62, -down, t * d * 0.62], [s * (w / 2 - 0.2), -thick, t * (d / 2 - 0.2)], 0.1, 'metal b8bccb', 7).drum(s * w * 0.62, -down, t * d * 0.62, 0.45, 0.12, 'metal 9aa0b2', { sides: 12 })
    },
    props: [
      [20, 4, (k, rnd, down) => { const r = 1.2 + rnd() * 3; k.within(0, -down, 0, rnd() * 360, k => k.lathe(0, -0.3, 0, [[r * 1.1, 0], [r * 0.95, r * 0.5], [r * 0.6, r * (0.9 + rnd() * 0.5)], [0, r * (1.1 + rnd() * 0.6)]], 'blocks 85839a 1.6 1.2', { sides: 7 })) }],
      // The home planet, far away, and a rocket or two.
      [1, 60, (k, rnd, down) => { k.ball(0, 30, 0, 15, '3f86d0', { sides: 40 }); for (let i = 0; i < 24; i++) { const a = rnd() * 7, h = rnd() * 1.6 - 0.8, c = Math.sqrt(1 - h * h); k.ball(sin(a) * c * 13.1, 30 + h * 13.1, cos(a) * c * 13.1, 2.2 + rnd() * 2.2, i % 4 ? '6db65a' : 'f8fbff', { sides: 12 }) } }],
      [4, 8, (k, rnd, down) => { const c = pick(['e2574a', '4f9fe0', 'f5a03a'], rnd); k.lathe(0, -down + 2.2, 0, [[1.1, 0], [1.6, 2], [1.6, 7], [1, 10], [0, 12.4]], 'f4f4fa', { sides: 20, smooth: true }).lathe(0, -down + 11.7, 0, [[1.12, 0], [0.62, 1.7], [0, 2.95]], c, { sides: 20, smooth: true }); for (const t of [0, 90, 180, 270]) k.within(0, -down, 0, t, k => k.board([[1.2, 3], [3, 0], [3, 2.2], [1.5, 5.6]], -0.1, 0.1, c)); k.within(0, -down + 7.6, 1.6, 0, k => k.drum(0, -0.05, 0, 0.7, 0.14, 'metal b8bccb', { sides: 18, tip: 90 }).drum(0, 0, 0.08, 0.5, 0.1, 'glow 8ad8ff', { sides: 16, tip: 90 })) }],
      [6, 6, (k, rnd, down) => { const r = 3 + rnd() * 1.5; k.lathe(0, -down, 0, Array.from({ length: 8 }, (_, i) => [r * cos(i / 7 * PI / 2), r * sin(i / 7 * PI / 2)]), 'glass bcd8f0', { sides: 22, smooth: true }).drum(0, -down, 0, r + 0.2, 0.5, 'e8eaf2', { sides: 22 }); leaves(k, rnd, -down + r * 0.4, r * 0.5, 4, ['57a044', '78b848']) }],
      [5, 6, (k, rnd, down) => { k.drum(0, -down, 0, 0.3, 6, 'metal b8bccb', { sides: 10 }); k.within(0, -down + 6.4, 0, rnd() * 360, k => k.lathe(0, 0, 0, [[0.3, 0], [1.6, 0.5], [2.4, 1.3], [2.3, 1.3], [0, 0.3]], 'f4f4fa', { sides: 22 }).bar([0, 0, 0], [0, 1.9, 0], 0.05, 'metal b8bccb').ball(0, 1.9, 0, 0.16, 'glow ff6a5a'), { tip: 50 }) }]
    ]
  },
  library: {
    sky: ['5a3a30', 'e0b27a', 'ffdc9a'], sun: 0.15, clouds: 0, shade: '8a6a94', day: 'fff0d4', mist: 'c89a68', thick: 0.0125, ground: ['boards', '8a4f30', '6a3a24'], deep: 17,
    hits: { a: 'grain 7a4a2a', b: 'f0dcb0', hub: 'metal d8a840', ball: 'metal d8a840', post: 'grain 6a4028', glove: '8e2f3c' }, flag: '8e2f3c',
    skin(k, w, d, { thick, i, small, down }) {
      // Books lying down: covers, pages between, a back with golden lines. Under some a whole pile.
      const book = (y, high, c, dx, dz, turn, W, D) => k.within(dx, y, dz, turn, k => { k.box(0, 0, 0, W, 0.07, D, c, { bevel: 0.02 }).box(0.05, 0.06, 0, W - 0.16, high - 0.12, D - 0.12, 'paper f2e4c0 0', { bevel: 0 }).box(0, high - 0.07, 0, W, 0.07, D, c, { bevel: 0.02 }).box(-W / 2 + 0.035, 0, 0, 0.07, high, D, c, { bevel: 0.02 }); for (const z of [-0.36, -0.28, 0.28, 0.36]) k.box(-W / 2 - 0.004, 0.02, D * z, 0.02, high - 0.04, 0.05, 'metal e0b850', { bevel: 0 }) })
      book(-thick, thick, COVERS[i % 6], 0, 0, 0, w, d)
      k.box(0, -0.008, 0, w - 0.5, 0.012, d - 0.5, 'metal e0b850', { bevel: 0 }).box(0, -0.006, 0, w - 0.58, 0.014, d - 0.58, COVERS[i % 6], { bevel: 0 })
      if (!small && i % 3 !== 1) for (let y = -thick, n = 1; y > -down + 0.4 && n < 40; n++) { const h = 0.42 + (n * 0.37 % 0.3); y -= h; book(y, h, COVERS[(i + n) % 6], (n * 0.61 % 1 - 0.5) * 0.24, (n * 0.27 % 1 - 0.5) * 0.24, (n * 0.77 % 1 - 0.5) * 9, w * 0.88, d * 0.88) }
    },
    props: [
      [16, 6, (k, rnd, down) => k.within(0, -down, 0, 90 * floor(rnd() * 4), k => { const w = 7, high = down + 5 + rnd() * 8, wood = 'grain 6a4028'; for (const s of [-1, 1]) k.box(s * w / 2, 0, 0, 0.3, high, 1.8, wood, { bevel: 0.03 }); k.box(0, high, 0, w + 0.7, 0.35, 2.1, wood); for (let y = 0.2; y < high - 1; y += 2.3) { k.box(0, y, 0, w, 0.16, 1.7, wood, { bevel: 0 }).box(0, y, 0, w, 2.3, 0.1, '4a2c1e', { bevel: 0 }); for (const s of [-1, 1]) for (let x = -w / 2 + 0.3; x < w / 2 - 0.4;) { const t = 0.28 + rnd() * 0.34, h = 1.25 + rnd() * 0.65; if (rnd() < 0.92) k.box(x + t / 2, y + 0.16, s * 0.42, t - 0.02, h, 0.72, pick(COVERS, rnd), { bevel: 0 }); x += t } } })],
      [8, 4, (k, rnd, down) => { const l = down * 0.7 + rnd() * 6; k.drum(0, -down, 0, 1.2, 0.2, 'metal d8a840', { sides: 18 }).drum(0, -down, 0, 0.55, l, 'fff0d0', { sides: 14, bevel: 0.1 }).ball(0, -down + l + 0.5, 0, 0.2, 'lamp ffb040', { tall: 2.2, sides: 10 }) }],
      [4, 8, (k, rnd, down) => { k.lathe(0, -down, 0, [[1.9, 0], [1.6, 0.4], [0.3, 0.9], [0.25, 4]], 'grain 6a4028', { sides: 16 }).ball(0, -down + 7, 0, 2.8, 'b8d0c4', { sides: 26 }); for (let i = 0; i < 9; i++) { const a = rnd() * 7, h = rnd() * 1.4 - 0.7, c = Math.sqrt(1 - h * h); k.ball(sin(a) * c * 2.35, -down + 7 + h * 2.35, cos(a) * c * 2.35, 0.7, 'd8b470', { sides: 9 }) } ring(k, 0, -down + 7, 0, 3.15, 0.12, 'metal d8a840', { tip: 90, sides: 36 }) }],
      [12, 4, (k, rnd) => k.within(0, rnd() * 9 - 2, 0, rnd() * 360, k => { const c = pick(COVERS, rnd); for (const s of [-1, 1]) k.box(s * 0.62, 0, 0, 1.2, 0.08, 1.7, c, { roll: s * 22, bevel: 0.02 }).box(s * 0.58, 0.07, 0, 1.08, 0.12, 1.56, 'f2e4c0', { roll: s * 20, bevel: 0.02 }) }, { tip: rnd() * 40 - 20 })]
    ]
  },
  roofs: {
    sky: ['4a7ac0', 'ffcf9a', 'ffe6a8'], sun: 1, clouds: 0.9, shade: '8f80b8', day: 'fff4e0', mist: 'f0bd9a', thick: 0.0085, ground: ['city', '5a5468', 'ffd890'], deep: 26,
    hits: { a: 'e8a020', b: '2b2735', hub: 'metal 8a8f98', ball: 'metal 5a6068', post: 'e8a020', glove: 'e2574a' }, flag: 'e2574a',
    skin(k, w, d, { thick, i, small, down, rnd }) {
      if (small || w < 1.2 || d < 1.2) { k.box(0, -0.12, 0, w, 0.12, d, 'planks b88a58', { bevel: 0.02 }); for (const s of [-1, 1]) k.box(s * (w / 2 - 0.09), -0.3, 0, 0.1, 0.19, d, 'metal e8a020', { bevel: 0.02 }); k.bar([0, -down, 0], [0, -0.2, 0], 0.07, 'metal 8a8f98', 6); return }
      const wall = ['brick a85a44', 'plaster e2c08c', 'brick 8a5a4a', 'plaster b8c4b0', 'brick c08a5a'][i % 5]
      tower(k, w - 0.24, d - 0.24, down, wall, { rnd })
      k.box(0, -0.016, 0, w - 0.3, 0.022, d - 0.3, 'slabs 8a8690', { bevel: 0 })
      if (w > 3 && d > 3 && i % 2) k.box(w / 2 - 0.6, 0, d / 2 - 0.6, 0.7, 0.8, 0.7, 'metal b8bec6', { bevel: 0.05 }).drum(w / 2 - 0.6, 0.8, d / 2 - 0.6, 0.26, 0.08, '3a3a44', { sides: 14 })
    },
    props: [
      [34, 6, (k, rnd, down) => { const w = 6 + rnd() * 5, d = 6 + rnd() * 5, top = rnd() * 14 - 11; k.within(0, top, 0, 0, k => { tower(k, w, d, down + top, pick(['brick a85a44', 'plaster e2c08c', 'brick 8a5a4a', 'plaster c8b0a0', 'plaster b8c4b0'], rnd), { rnd, lit: 0.2 }); const r = rnd(); if (r < 0.35) { for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) k.bar([x, 0, z], [x * 0.8, 2, z * 0.8], 0.08, 'grain 6b4a30', 6); k.lathe(0, 2, 0, [[1.3, 0], [1.3, 2.4]], 'planks 9a6a42', { sides: 16 }).lathe(0, 4.4, 0, [[1.5, 0], [0, 1.1]], 'metal 8a6a50', { sides: 16 }) } else if (r < 0.7) { for (const x of [-w / 4, w / 5]) k.box(x, 0, -d / 5, 0.9, 1.7, 0.9, 'brick a85a44', { bevel: 0.02 }).drum(x, 1.7, -d / 5, 0.24, 0.5, 'b5603c', { sides: 10 }) } else { const c = pick(['e2574a', 'ffc93a', '4f9fe0'], rnd); k.bar([-w / 3, 0, 0], [-w / 3, 1.8, 0], 0.05, 'metal 8a8f98').bar([w / 3, 0, 0], [w / 3, 1.8, 0], 0.05, 'metal 8a8f98').bar([-w / 3, 1.75, 0], [w / 3, 1.75, 0], 0.02, 'fff8ea', 4); for (let x = -w / 3 + 0.6; x < w / 3 - 0.3; x += 0.95) k.box(x, 0.85, 0, 0.72, 0.9, 0.03, 'cloth ' + (rnd() < 0.5 ? c : 'fff8ea'), { bevel: 0 }) } }) }],
      [3, 12, (k, rnd, down) => { const h = 12; k.within(0, 0, 0, rnd() * 360, k => { for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]) k.bar([x, -down, z], [x, h, z], 0.1, 'e8a020', 5); for (let y = -down + 1; y < h; y += 1.6) k.bar([-0.7, y, 0.7], [0.7, y + 1.5, 0.7], 0.06, 'e8a020', 5).bar([0.7, y, -0.7], [-0.7, y + 1.5, -0.7], 0.06, 'e8a020', 5); k.box(6, h, 0, 20, 0.6, 0.9, 'e8a020', { bevel: 0.05 }).box(-5.5, h - 1, 0, 2.6, 1.6, 1.4, '6a6a74').box(0, h - 0.4, 0, 1.7, 1.8, 1.7, 'fff8ea').bar([13, h, 0], [13, h - 8, 0], 0.03, '3a3a44', 4).box(13, h - 9.4, 0, 1.6, 1.4, 1.6, 'planks b88a58') }) }]
    ]
  },
  clock: {
    sky: ['3a4a5c', 'e8c890', 'ffe6b0'], sun: 0.5, clouds: 0.5, shade: '8a7898', day: 'fff2d8', mist: 'c8a878', thick: 0.0105, ground: ['plates', '9a7038', '5a3f24'], deep: 15,
    hits: { a: 'metal c8923a', b: '5a3a24', hub: 'metal e8c060', ball: 'metal c8923a', post: 'metal 7a5a34', glove: 'metal b8bec6' }, flag: '3f8a8a',
    skin(k, w, d, { thick, i, small, down }) {
      const m = 'metal ' + ['c8923a', 'b87a48', 'a8a08c', 'd0a850'][i % 4]
      k.box(0, -0.2, 0, w, 0.2, d, m, { bevel: 0.03 }).box(0, -0.014, 0, w - 0.34, 0.02, d - 0.34, 'planks 7a4e30', { bevel: 0 })
      for (const s of [-1, 1]) for (const t of [-1, 1]) k.ball(s * (w / 2 - 0.085), 0, t * (d / 2 - 0.085), 0.045, 'metal f0d890', { sides: 8, tall: 0.6 })
      gear(k, 0, -0.22, 0, min(w, d) * 0.46, 0.18, 'metal b08038', 'metal 6a4a28', max(9, round(min(w, d) * 6)))
      if (!small) k.drum(0, -down, 0, 0.22, down - 0.35, 'metal 7a5a34', { sides: 10, bevel: 0 })
    },
    props: [
      [18, 5, (k, rnd) => k.within(0, rnd() * 11 - 6, 0, rnd() * 360, k => { const r = 1.6 + rnd() * 2.6; gear(k, 0, 0.15, 0, r, 0.36, 'metal ' + pick(['c8923a', 'a87840', '9a9a94'], rnd), 'metal 6a4a28'); for (let i = 0; i < 5; i++) k.box(sin(i * 1.257) * r * 0.5, 0.15, cos(i * 1.257) * r * 0.5, r * 0.16, 0.06, r * 0.46, '4a3424', { turn: i * 72, bevel: 0 }) }, { tip: rnd() < 0.7 ? 90 : rnd() * 40 })],
      // Clocks, big as houses.
      [6, 8, (k, rnd, down) => k.within(0, -down, 0, 90 * floor(rnd() * 4), k => { const h = down + 5 + rnd() * 6; k.box(0, 0, 0, 4.4, h - 2.6, 3, 'grain 7a4a2a', { bevel: 0.08 }).box(0, h - 5.4, 0, 5.4, 5.4, 3.6, 'grain 8a5630', { bevel: 0.12 }).within(0, h, 0, 0, k => k.board([[-3, 0], [3, 0], [0, 2.4]], -1.9, 1.9, 'grain 6a3e24')); k.within(0, h - 2.7, 1.82, 0, k => { k.drum(0, 0, 0, 2.2, 0.12, 'metal d8a840', { sides: 32, tip: 90 }).drum(0, 0, 0.1, 1.95, 0.06, 'fff6e0', { sides: 32, tip: 90, bevel: 0 }); for (let i = 0; i < 12; i++) k.box(sin(i * PI / 6) * 1.65, cos(i * PI / 6) * 1.65 - 0.14, 0.18, 0.1, 0.28, 0.04, '3a2a24', { bevel: 0 }); k.within(0, 0, 0.2, 0, k => k.box(0, 0, 0, 0.14, 1.1, 0.04, '3a2a24', { bevel: 0 }), { roll: rnd() * 360 }).within(0, 0, 0.23, 0, k => k.box(0, 0, 0, 0.1, 1.6, 0.04, '3a2a24', { bevel: 0 }), { roll: rnd() * 360 }) }) })],
      [9, 4, (k, rnd, down) => { const h = down + rnd() * 6; let p = null; for (let i = 0; i <= 60; i++) { const a = i * 0.62, q = [sin(a) * 0.8, -down + i / 60 * h, cos(a) * 0.8]; if (p) k.bar(p, q, 0.1, 'metal a8a08c', 5); p = q } }],
      [8, 5, (k, rnd, down) => { const h = down + 2 + rnd() * 5; k.drum(0, -down, 0, 0.5, h, 'metal b87a48', { sides: 14, bevel: 0 }).drum(0, -down + h, 0, 0.72, 0.4, 'metal d8a840', { sides: 14 }); for (let y = 3; y < h; y += 4) k.drum(0, -down + y, 0, 0.6, 0.26, 'metal d8a840', { sides: 14 }) }]
    ]
  }
}

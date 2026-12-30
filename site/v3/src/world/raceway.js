import { seeded } from './arenas.js'

// What makes a track more than a road: somebody who has to get to the other side of it, arches and tunnels it
// runs through, and those who came to watch. One of each for every theme; world/race.js says where.
const { sin, cos, PI, abs, max, floor, round, hypot, tanh } = Math

// ---- Who crosses the road --------------------------------------------------------
// Everybody sees them at the same place, because it only depends on the time.
//   how    roll: turns as it goes; walk: looks where it goes; hop: high enough to drive below, now and then
//   size   how near one may come, metres
//   draw   standing at 0, x is the way it goes, z along the road
const eyes = (k, x, y, z, r = 0.09) => { for (const s of [-1, 1]) k.ball(x, y, s * z, r, '221c26', { sides: 8 }).ball(x + r * 0.7, y + r * 0.5, s * z, r * 0.35, 'ffffff', { sides: 5 }) }
const tube = (k, r, thick, colour, y = 0, z = 0) => k.lathe(0, y, z, Array.from({ length: 9 }, (_, i) => [r + thick * cos(i / 8 * 2 * PI), thick * sin(i / 8 * 2 * PI)]), colour, { sides: 20, smooth: true, tip: 90 })
export const CROSSING = {
  candy: { how: 'roll', size: 0.95, draw(k) { tube(k, 0.62, 0.33, 'dda05e'); tube(k, 0.62, 0.3, 'f78fb3', 0, 0.06); const r = seeded('sprinkles'); for (let i = 0; i < 22; i++) { const a = r() * 7, q = 0.45 + 0.34 * r(); k.box(q * sin(a), q * cos(a), 0.34, 0.12, 0.04, 0.04, ['8fd8c8', 'ffd66b', 'fff8f2', '8cc4f2'][i % 4], { roll: r() * 180, bevel: 0 }) } } },
  toys: { how: 'walk', size: 0.95, draw(k) { k.ball(-0.1, 0.55, 0, 0.72, 'ffd23a', { tall: 0.74, sides: 16 }).ball(0.42, 1.25, 0, 0.45, 'ffd23a', { sides: 14 }).ball(0.86, 1.2, 0, 0.2, 'f5813a', { tall: 0.45, sides: 10 }).ball(-0.78, 0.78, 0, 0.24, 'ffd23a', { sides: 10 }); eyes(k, 0.72, 1.4, 0.24) } },
  kitchen: { how: 'roll', size: 0.8, draw(k) { k.within(0, 0, -0.75, 0, k => k.drum(0, 0, 0, 0.8, 1.5, 'metal c0c6ce', { sides: 22 }).drum(0, 0.18, 0, 0.815, 1.14, 'e2574a', { sides: 22, bevel: 0 }).drum(0, 0.62, 0, 0.825, 0.26, 'fff6e2', { sides: 22, bevel: 0 }).box(0.3, 1.5, 0, 0.34, 0.05, 0.14, 'metal 8a8f98', { bevel: 0 }), { tip: 90 }) } },
  neon: { how: 'walk', size: 0.95, draw(k) { k.drum(0, 0.08, 0, 0.85, 0.32, '2a2440', { sides: 22, bevel: 0.08 }).drum(0, 0.2, 0, 0.87, 0.08, 'neon 4affd8 0.1', { sides: 22, bevel: 0 }).drum(0, 0.4, 0, 0.3, 0.12, 'neon ff3fa8 0.3', { sides: 14 }).box(0.7, 0.2, 0, 0.2, 0.14, 0.7, '3a3358').bar([-0.4, 0.4, 0], [-0.5, 1.6, 0], 0.03, '8a86a8', 6).board([[-0.5, 1.25], [-0.05, 1.42], [-0.5, 1.6]], -0.015, 0.015, 'neon ffe14a 0.5') } },
  lava: { how: 'hop', size: 0.8, draw(k) { k.ball(0, 0.8, 0, 0.62, 'glow ff7a28', { sides: 12 }).ball(0, 0.8, 0, 0.44, 'glow ffe08a', { sides: 10, tall: 1.5 }); for (let i = 0; i < 6; i++) k.box(0.55 * sin(i * 1.05), 0.75 + 0.5 * cos(i * 1.05), i % 2 ? 0.25 : -0.25, 0.34, 0.26, 0.3, 'blocks 4a4048 0.8 0.6', { roll: i * 60, bevel: 0.04 }) } },
  pirate: { how: 'walk', size: 0.95, draw(k) { k.ball(0, 0.55, 0, 0.72, 'e2573a', { tall: 0.52, sides: 16 }); for (const s of [-1, 1]) { k.bar([s * 0.2, 0.85, 0.3], [s * 0.24, 1.15, 0.36], 0.04, 'e2573a', 6).ball(s * 0.24, 1.2, 0.38, 0.12, 'ffffff', { sides: 8 }).ball(s * 0.24, 1.21, 0.47, 0.06, '221c26', { sides: 6 }).bar([s * 0.6, 0.6, 0.3], [s * 0.95, 0.95, 0.5], 0.08, 'c8452c', 7).ball(s * 0.98, 1.08, 0.52, 0.26, 'e2573a', { tall: 0.7, sides: 10 }); for (const z of [-0.35, 0, 0.3]) k.bar([s * 0.5, 0.5, z], [s * 0.92, 0, z * 1.4], 0.05, 'c8452c', 5) } } },
  frost: { how: 'walk', size: 0.9, draw(k) { k.ball(0, 0.48, 0, 0.48, '2b3040', { sides: 14, roll: 0 }).ball(-0.4, 0.45, 0, 0.42, '2b3040', { sides: 12 }).ball(0.1, 0.4, 0, 0.44, 'fbfdff', { sides: 14 }).ball(0.55, 0.78, 0, 0.36, '2b3040', { sides: 14 }).ball(0.66, 0.72, 0, 0.28, 'fbfdff', { sides: 12 }).lathe(0.88, 0.75, 0, [[0.09, 0], [0, 0.26]], 'f5913a', { sides: 7, roll: -90 }); eyes(k, 0.82, 0.86, 0.14, 0.06); for (const s of [-1, 1]) k.box(0, 0.42, s * 0.62, 0.3, 0.08, 0.5, '2b3040', { turn: s * 25 }).box(-0.85, 0.3, s * 0.2, 0.34, 0.08, 0.2, 'f5913a') } },
  jungle: { how: 'roll', size: 0.75, draw(k) { k.within(0, 0, -1.1, 0, k => { k.drum(0, 0, 0, 0.72, 2.2, 'grain 7a5a34', { sides: 14 }); for (const y of [-0.01, 2.19]) k.drum(0, y, 0, 0.56, 0.02, 'grain d8b078', { sides: 14, bevel: 0 }); k.ball(0.55, 0.8, 0.35, 0.3, 'leaf 6a9a3c', { sides: 7 }).bar([0.5, 1.5, -0.3], [0.95, 1.7, -0.5], 0.09, 'grain 7a5a34', 6) }, { tip: 90 }) } },
  burbs: { how: 'walk', size: 0.95, draw(k) { k.box(0, 0.22, 0, 1.3, 0.34, 1, 'e2574a', { bevel: 0.09 }).box(0.1, 0.56, 0, 0.6, 0.3, 0.5, '2b2735', { bevel: 0.05 }).bar([-0.6, 0.45, 0.35], [-1.15, 1.35, 0.35], 0.035, 'metal b8bec6', 6).bar([-0.6, 0.45, -0.35], [-1.15, 1.35, -0.35], 0.035, 'metal b8bec6', 6).bar([-1.15, 1.35, -0.36], [-1.15, 1.35, 0.36], 0.05, '2b2735', 7); for (const x of [-0.45, 0.45]) for (const s of [-1, 1]) k.within(x, 0.22, s * 0.56, 0, k => k.drum(0, -0.06, 0, 0.22, 0.12, '2b2735', { sides: 12 }), { tip: 90 }); k.ball(0.75, 0.4, 0, 0.25, 'leaf 86bd5c', { sides: 7 }) } },
  dunes: { how: 'roll', size: 0.85, draw(k) { const r = seeded('tumble'); for (let i = 0; i < 15; i++) { const a = r() * PI, b = r() * 7, u = [sin(a) * cos(b), cos(a), sin(a) * sin(b)], c = r() * PI, d = r() * 7, v = [sin(c) * cos(d), cos(c), sin(c) * sin(d)]; let last = null; for (let n = 0; n <= 5; n++) { const p = u.map((q, j) => q * (1 - n / 5) + v[j] * n / 5 + 0.02), l = hypot(...p) || 1, q = p.map(x => x / l * 0.82); if (last) k.bar(last, q, 0.035, i % 2 ? 'c8a060' : 'a8803f', 4); last = q } } } },
  harbour: { how: 'roll', size: 0.7, draw(k) { k.within(0, 0, -0.85, 0, k => { k.drum(0, 0, 0, 0.68, 1.7, '2f7fc4', { sides: 18 }); for (const y of [0.1, 0.8, 1.5]) k.drum(0, y, 0, 0.71, 0.1, 'f4f1e6', { sides: 18, bevel: 0 }); k.drum(0.3, 1.7, 0, 0.1, 0.05, '2b2735', { sides: 8 }) }, { tip: 90 }) } },
  moon: { how: 'walk', size: 1, draw(k) { k.box(0, 0.5, 0, 1.4, 0.3, 0.9, 'f4f4fa', { bevel: 0.06 }).box(-0.2, 0.8, 0, 0.7, 0.05, 1.3, '324a8c').bar([0.5, 0.8, 0], [0.5, 1.3, 0], 0.04, 'metal b8bccb', 6).box(0.52, 1.28, 0, 0.26, 0.22, 0.4, 'f4f4fa', { bevel: 0.05 }); eyes(k, 0.64, 1.4, 0.1, 0.06); for (const x of [-0.6, 0, 0.6]) for (const s of [-1, 1]) k.within(x, 0.28, s * 0.62, 0, k => k.drum(0, -0.12, 0, 0.28, 0.24, '4a4c60', { sides: 12 }), { tip: 90 }) } },
  library: { how: 'hop', size: 0.85, draw(k) { k.within(0, 0.1, 0, 0, k => k.box(0, 0, 0, 1.1, 0.12, 1.5, '324a7c').box(0.04, 0.12, 0, 1, 0.42, 1.38, 'f2e4c0', { bevel: 0 }).box(0, 0.54, 0, 1.1, 0.12, 1.5, '324a7c', { roll: 10 }).box(-0.52, 0.06, 0, 0.12, 0.54, 1.5, '324a7c').box(0, 0.72, 0, 0.5, 0.02, 0.8, 'metal d8a840', { roll: 10, bevel: 0 })); eyes(k, 0.56, 0.6, 0.32, 0.11) } },
  roofs: { how: 'walk', size: 0.85, draw(k) { const c = '3a3644'; k.ball(-0.05, 0.62, 0, 0.36, c, { sides: 12 }).ball(-0.4, 0.6, 0, 0.34, c, { sides: 12 }).ball(0.55, 0.95, 0, 0.32, c, { sides: 12 }).ball(0.82, 0.86, 0, 0.12, 'fff8ea', { sides: 8 }); for (const s of [-1, 1]) { k.lathe(0.5, 1.16, s * 0.17, [[0.11, 0], [0, 0.26]], c, { sides: 5 }).ball(0.8, 1.02, s * 0.13, 0.06, 'glow b8ff6a', { sides: 7 }); for (const x of [-0.5, 0.2]) k.bar([x, 0.5, s * 0.18], [x + 0.06, 0, s * 0.18], 0.07, c, 6) } k.bar([-0.7, 0.7, 0], [-1, 1.2, 0], 0.06, c, 6).bar([-1, 1.2, 0], [-0.9, 1.6, 0], 0.055, c, 6) } },
  clock: { how: 'roll', size: 0.9, draw(k) { k.within(0, 0, -0.15, 0, k => { k.drum(0, 0, 0, 0.78, 0.3, 'metal c8923a', { sides: 20, bevel: 0.03 }).drum(0, -0.05, 0, 0.22, 0.4, 'metal 6a4a28', { sides: 12 }); for (let i = 0; i < 10; i++) k.box(0.84 * sin(i * PI / 5), 0, 0.84 * cos(i * PI / 5), 0.24, 0.3, 0.2, 'metal c8923a', { turn: i * 36, bevel: 0.02 }) }, { tip: 90 }) } }
}
// One of them at a place of the road, see `list` in race.js. It never leaves the road, so there is always a way past it.
export function crossing(theme, s, late = 0) {
  const { how, size } = CROSSING[theme], far = max(0.6, s.half - 0.25 - size), fast = 3.1 / far, at = t => t * fast + late * 2 * PI
  return {
    i: s.i, how, size, far, f: [s.fx, s.fz], r: [-s.fz, s.fx], at: [s.x, s.top, s.z],
    // Where it is: across, above the road, and how fast it goes to the right.
    q: t => far * sin(at(t)), up: t => how === 'hop' ? 1.7 * abs(sin(t * 2.4 + late * 9)) : 0, speed: t => 3.1 * cos(at(t)),
    y: q => s.top - s.lean * q
  }
}
// Puts what stands for one where it is now. Local x is to the right of the road.
export function crosses(m, c, t) {
  const q = c.q(t), v = c.speed(t), back = Math.atan2(-c.f[0], -c.f[1]), roll = c.how === 'roll', a = roll ? -q / c.size : c.how === 'walk' ? 0.07 * sin(t * 11) : 0
  const turn = back + (roll ? 0 : PI / 2 * (1 - tanh(v * 1.6))), x = c.at[0] + c.r[0] * q, z = c.at[2] + c.r[1] * q, y = c.y(q) + c.up(t) + (roll ? c.size : 0)
  const C = cos(turn), S = sin(turn), ca = cos(a), sa = sin(a)
  m.set(C * ca, -C * sa, S, x, sa, ca, 0, y, -S * ca, S * sa, C, z, 0, 0, 0, 1)
}

// ---- What the road runs through ----------------------------------------------------
// One arch of a row: `w` from the middle to where it stands, `n` its number, `down` metres to the floor.
const arc = (k, w, high, r, colours, n = 9, z = 0, low = -0.5) => {
  let last = [w, low, z]
  for (let i = 0; i <= n; i++) { const a = i / n * PI, p = [w * cos(a), 1 + (high - 1) * sin(a) ** 0.8, z]; k.bar(last, p, r, colours[i % colours.length], 7).ball(...p, r, colours[i % colours.length], { sides: 7 }); last = p }
  return k.bar(last, [-w, low, z], r, colours[0], 7)
}
const both = (k, make) => { for (const s of [-1, 1]) make(s) }
const NEONS = ['36e8ff 0.1', 'ff4fc0 0.4', '7dff6a 0.7', 'ffb03a 0.2']
export const ARCHES = {
  candy(k, w, n) { arc(k, w, 5, 0.26, ['e8483f', 'fff8ea'], 12); both(k, s => k.ball(s * w, -0.2, 0, 0.7, ['8fd8c8', 'ffd66b', 'b79ae8'][n % 3], { sides: 12, tall: 0.8 })); if (n % 2) k.ball(0, 5.5, 0, 0.55, 'f2688f', { sides: 12 }) },
  toys(k, w, n) { const c = ['e8483f', 'ffc93a', '3f8fe0', '4cb35c', 'f5813a']; both(k, s => { for (let i = 0; i < 4; i++) k.box(s * w, -1 + i * 1.3, 0, 1.24, 1.26, 1.24, c[(n + i + (s > 0 ? 2 : 0)) % 5], { bevel: 0.08 }) }); k.box(0, 4.2, 0, w * 2 + 1.5, 0.7, 1.2, 'grain eccda0', { bevel: 0.08 }); if (!(n % 2)) k.board([[-1.5, 0], [1.5, 0], [0, 1.5]].map(([x, y]) => [x, y + 4.9]), -0.5, 0.5, c[n % 5]) },
  kitchen(k, w, n) { both(k, s => k.drum(s * w, -1, 0, 0.72, 5.1, 'metal c0c6ce', { sides: 18 }).drum(s * w, 0.4, 0, 0.74, 2.6, n % 2 ? '5aa45c' : 'e2574a', { sides: 18, bevel: 0 })); k.within(-w - 0.9, 4.75, 0, 0, k => k.drum(0, 0, 0, 0.62, w * 2 + 1.8, 'grain d8a868', { sides: 16 }).drum(0, -0.9, 0, 0.2, w * 2 + 3.6, 'grain a87a48', { sides: 10 }), { roll: -90 }) },
  neon(k, w, n) { const c = 'neon ' + NEONS[n % 4]; both(k, s => k.box(s * w, -0.6, 0, 0.3, 5.4, 0.5, '241d42').box(s * (w - 0.18), -0.4, 0, 0.09, 5, 0.12, c, { bevel: 0 })); k.box(0, 4.6, 0, w * 2 + 0.3, 0.3, 0.5, '241d42').box(0, 4.52, 0, w * 2 - 0.4, 0.09, 0.12, c, { bevel: 0 }) },
  lava(k, w) { both(k, s => { let last = [s * 0.25, 5.3, 0]; for (const [x, y, r] of [[0.55, 5.15, 0.24], [0.9, 4.1, 0.21], [1, 2.6, 0.17], [0.96, 1, 0.13], [0.86, -0.3, 0.08]]) { const p = [s * w * x, y, 0]; k.bar(last, p, r, 'plaster efe3cc', 7).ball(...p, r, 'plaster efe3cc', { sides: 7 }); last = p } }); k.box(0, 5, 0, 1, 0.75, 1.5, 'plaster e4d6ba', { bevel: 0.2 }).lathe(0, 5.7, 0, [[0.3, 0], [0, 0.9]], 'plaster efe3cc', { sides: 6 }) },
  pirate(k, w, n) { both(k, s => k.drum(s * w, -1.5, 0, 0.22, 6.4, 'grain 6b4526', { sides: 9, bevel: 0 })); k.box(0, 4.6, 0, w * 2 + 0.9, 0.3, 0.34, 'grain 8a5a30', { bevel: 0.03 }); k.bar([0, 4.6, 0], [0, 4.05, 0], 0.025, '2b2735', 5).ball(0, 3.95, 0, 0.2, 'lamp ffb040', { sides: 9 }); if (n % 2) both(k, s => k.board([[-0.8, 4.6], [-0.4, 3.75], [0, 4.1], [0.4, 3.75], [0.8, 4.6]].map(([x, y]) => [x + s * w * 0.55, y]), -0.02, 0.02, 'cloth 2b2735')) },
  frost(k, w, n) { arc(k, w, 4.9, 0.4, ['glass 9ad4f2', 'glass b8e2f6'], 9); both(k, s => k.ball(s * w, -0.3, 0, 0.95, 'plaster f8fbff', { sides: 12, tall: 0.7 })); for (let i = -2; i <= 2; i++) k.lathe(i * w * 0.27, 4.5 - abs(i) * 0.3 - (0.5 + (i * 7 + n * 3) % 3 * 0.2), 0, [[0, 0], [0.13, 0.9 + abs(i + n) % 3 * 0.2]], 'glass a8d8f0', { sides: 6 }) },
  jungle(k, w, n) { arc(k, w, 5, 0.3, ['grain 7a5a34'], 7); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * PI; k.ball(w * cos(a), 1.2 + 4.1 * sin(a), (i % 2 - 0.5) * 0.7, 0.85 + (i + n) % 3 * 0.15, 'leaf ' + ['6aa03c', '4f8a34', '8ab84a'][(i + n) % 3], { sides: 8, tall: 0.75 }) } both(k, s => k.bar([s * w * 0.6, 4.7, 0], [s * w * 0.6, 3.1 + n % 2 * 0.4, 0], 0.045, 'leaf 5a8a34', 5).ball(s * w * 0.6, 3.1 + n % 2 * 0.4, 0, 0.16, 'e87ab0', { sides: 7 })) },
  burbs(k, w, n) { both(k, s => k.box(s * w, -0.8, 0, 1, 5, 1.7, 'leaf 5f9a48', { bevel: 0.18 })); k.box(0, 4, 0, w * 2 + 1, 1, 1.7, 'leaf 6ba854', { bevel: 0.2 }); for (let i = 0; i < 7; i++) k.ball((i / 3 - 1) * w, 4.4 + (i + n) % 2 * 0.4, 0.86, 0.14, ['fff8ea', 'f2688f', 'ffd66b'][(i + n) % 3], { sides: 7 }) },
  dunes(k, w, n) { both(k, s => k.box(s * w, -1.2, 0, 1.2, 6, 1.2, 'blocks d8b07a 0.9 0.5', { bevel: 0.06 }).box(s * w, 2.4, 0, 1.3, 0.3, 1.3, 'c8553f', { bevel: 0.03 })); k.box(0, 4.7, 0, w * 2 + 1.8, 0.9, 1.3, 'blocks c89a62 0.9 0.5', { bevel: 0.06 }); if (n % 2) k.drum(0, 5.6, 0, 0.7, 0.5, 'metal d8a840', { sides: 14, top: 0.1 }); else for (let i = 0; i < 6; i++) k.box((i - 2.5) * w * 0.3, 4.2, 0.4, w * 0.3, 0.5, 0.04, i % 2 ? 'cloth fff3dc' : 'cloth c8553f', { bevel: 0 }) },
  harbour(k, w, n) { const c = ['c8483a', '2f7fc4', 'e0a030', '4a9a6a']; both(k, s => { k.box(s * (w + 0.7), -1.2, 0, 1.5, 2.7, 5.6, c[(n + (s > 0)) % 4], { bevel: 0.04 }).box(s * (w + 0.7), 1.54, 0, 1.5, 2.7, 5.6, c[(n + 2 + (s > 0)) % 4], { bevel: 0.04 }); for (let z = -2.4; z <= 2.5; z += 0.8) k.box(s * (w - 0.07), -0.9, z, 0.08, 4.9, 0.3, c[(n + (s > 0)) % 4], { bevel: 0 }) }); k.box(0, 4.28, 0, w * 2 + 2.9, 2.2, 2.6, c[(n + 1) % 4], { bevel: 0.04 }) },
  moon(k, w, n) { arc(k, w, 4.9, 0.2, ['f4f4fa', 'metal b8bccb'], 10); both(k, s => k.box(s * w, -0.8, 0, 0.7, 1.2, 0.9, 'metal 8a8ea2', { bevel: 0.08 })); k.ball(0, 4.55, 0, 0.17, n % 2 ? 'neon 6ad8ff' : 'neon ffb03a', { sides: 8 }) },
  library(k, w, n) { const c = ['8e2f3c', '2f5a4a', '324a7c', '7a4a22', '5b3566', 'b0852f']; both(k, s => { for (let i = 0; i < 3; i++) k.box(s * (w + 0.1 * (i % 2)), -1 + i * 1.8, 0, 0.75, 1.78, 1.7, c[(n + i * 2 + (s > 0)) % 6], { bevel: 0.05 }).box(s * (w - 0.4), -0.8 + i * 1.8, 0, 0.06, 1.4, 0.1, 'metal d8a840', { bevel: 0 }) }); both(k, s => k.within(s * w * 0.5, 4.95, 0, 0, k => k.box(0, 0, 0, w * 1.12, 0.16, 1.9, c[(n + 3) % 6]).box(0, -0.28, 0, w * 1.02, 0.28, 1.75, 'f2e4c0', { bevel: 0 }), { roll: s * -12 })) },
  roofs(k, w, n) { both(k, s => { for (const z of [-0.5, 0.5]) k.bar([s * w, -1, z], [s * w, 5, z], 0.06, 'e8a020', 6); for (let y = 0.3; y < 5; y += 1.5) k.bar([s * w, y, -0.5], [s * w, y + 0.7, 0.5], 0.04, 'e8a020', 5) }); k.bar([-w, 4.7, 0], [w, 4.7, 0], 0.025, 'fff8ea', 5); const c = ['e2574a', 'fff8ea', '4f9ab8', 'f0c040', 'cfe0a8']; for (let i = 0; i < 5; i++) { const x = (i - 2) * w * 0.36, a = c[(i + n) % 5]; if ((i + n) % 3) k.box(x, 3.6, 0, w * 0.27, 1.08, 0.04, 'cloth ' + a, { bevel: 0 }).box(x, 4.3, 0, w * 0.35, 0.36, 0.045, 'cloth ' + a, { bevel: 0 }); else both(k, s => k.box(x + s * 0.16, 3.5, 0, 0.22, 1.2, 0.05, 'cloth ' + a, { bevel: 0 })) } },
  clock(k, w, n) { arc(k, w, 4.9, 0.22, ['metal c8923a'], 11); for (let i = 0; i <= 11; i++) { const a = i / 11 * PI; k.box((w + 0.32) * cos(a), 0.8 + 4.3 * sin(a) ** 0.8, 0, 0.4, 0.4, 0.42, 'metal b87a48', { roll: a * 180 / PI, bevel: 0.03 }) } both(k, s => k.box(s * w, -1, 0, 0.8, 1.6, 0.8, '5a3a24', { bevel: 0.06 })); if (n % 2) k.ball(0, 4.2, 0, 0.26, 'glow ffd98a', { sides: 9 }) }
}

// ---- Who came to watch ---------------------------------------------------------------
// Rows of dogs on a stand; half of them jump while the others come down, see graphics/arena.js.
const FUR = ['e8c48a', 'c98a52', '8a5a3a', 'f4ead8', '5a5058', 'd8d4cc'], SHIRT = ['e8483f', '3f8fe0', 'ffc93a', '4cb35c', '8a63d2', 'f27aa8', '2fb0b8']
export const STAND = { long: 13, deep: 3.6, rows: 3 }
export function stand(k, C, down) {
  const { long, rows } = STAND
  for (let r = 0; r < rows; r++) k.box(0, -0.6, -r * 1.1, long, 0.6 + 0.55 * (r + 1), 1.1, r % 2 ? 'fff8ea' : C.a, { bevel: 0.03 })
  for (const x of [-long / 2 + 0.4, long / 2 - 0.4]) k.bar([x, 0.4, -2.7], [x, 4.6, -2.7], 0.08, C.post, 7).drum(x, -down, -1.1, 0.3, down - 0.5, C.post, { sides: 9, bevel: 0 })
  for (let i = 0; i < 8; i++) k.box((i - 3.5) * long / 8, 4.5, -1.5, long / 8, 0.1, 3, i % 2 ? 'cloth fff8ea' : 'cloth ' + (/\b[0-9a-f]{6}\b/.exec(C.a)[0]), { tip: 8, bevel: 0 })
}
export function crowd(k, half, word) {
  const { long, rows } = STAND, rnd = seeded('crowd' + word), n = floor(long / 0.95)
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const fur = FUR[floor(rnd() * 6)], shirt = SHIRT[floor(rnd() * 7)], x = (i - (n - 1) / 2) * 0.95 + (rnd() - 0.5) * 0.2, y = 0.55 * (r + 1), up = rnd() < 0.4, there = rnd() < 0.86
    if (!there || (i + r) % 2 !== half) continue
    k.within(x, y, -r * 1.1, (rnd() - 0.5) * 40, k => {
      k.lathe(0, 0, 0, [[0.2, 0], [0.26, 0.25], [0.15, 0.62]], shirt, { sides: 7, smooth: true }).ball(0, 0.82, 0.02, 0.23, fur, { sides: 8 }).ball(0, 0.77, 0.22, 0.1, 'f8efe0', { sides: 6 }).box(0, 0.8, 0.3, 0.07, 0.05, 0.05, '2b2735', { bevel: 0 })
      for (const s of [-1, 1]) k.box(s * 0.09, 0.88, 0.215, 0.05, 0.06, 0.03, '2b2735', { bevel: 0 }).box(s * 0.22, 0.72, 0, 0.09, 0.28, 0.14, fur === 'f4ead8' ? 'c98a52' : fur, { roll: s * 14, bevel: 0 }).box(s * 0.27, up ? 0.5 : 0.2, 0.05, 0.09, 0.38, 0.09, fur, { roll: up ? s * -18 : s * 14, bevel: 0 })
      if (up && rnd() < 0.5) k.box(0.36, 0.84, 0.05, 0.34, 0.24, 0.02, shirt, { bevel: 0 })
    })
  }
}

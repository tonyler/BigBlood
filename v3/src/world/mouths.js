import { at, cave, lips } from './under.js'
import { land } from './terrain.js'
import { boulder, dice, rgb } from './rock.js'

// The mouths of the caves are holes, and nobody advertises them: the ground breaks open, and that is all.
// Whoever comes close sees what broke off lie along the edge, half sunk into the land and nowhere higher
// than a dog, and what somebody lost on the way in. No sign names one, nothing of it is seen from far off.
const { abs, atan2, hypot, max, PI } = Math
//   the stone of the land it lies in, and what has grown or drifted onto it
const SORTS = { woods: ['8a8276', '6f7d4a'], sand: ['cfa468', 'dcb87c'], shroom: ['7f7a80', '64804a'], jungle: ['74786a', '4f8a40'], ice: ['868b94', '76834e'] }
export const RIMS = [['woods', 'underpaw', 0], ['sand', 'big echo', 1], ['shroom', 'shroomwood', 2], ['jungle', 'shrine', 3, 4], ['ice', 'ice', 5, 6, 7], ['ice', 'heart', 8]]
export const TALLEST = 1.4               // no stone of a rim stands higher over the land than this

function rim(k, n, [bare, grown]) {
  const { x, z, u, w, r } = lips()[n], roll = dice(n * 131 + 17), small = r < 5, B = rgb(bare), G = rgb(grown)
  const spot = (side, out) => [x + u * out + w * side, z + w * out - u * side]
  const tint = (up, high) => { const g = max(0, up - 0.55) * 1.9 * (high > 0 ? 1 : 0.4), v = 0.78 + 0.22 * up; return B.map((b, i) => (b * (1 - g) + G[i] * g) * v) }
  const stone = (side, out, s) => {
    const [a, b] = spot(side, out)
    // Never over the hole, nor where one walks, drives or flies in.
    if (cave(a, b) > -0.35 && at.f < land(a, b) + 0.3 || abs(side) < r + s * 0.6 && out > -0.5) return
    if (abs(land(a + s, b) - land(a - s, b)) + abs(land(a, b + s) - land(a, b - s)) > s * 1.6) return   // on a steep side none holds
    boulder(k, a, land(a, b) + s * 0.08, b, s, tint, roll() * 90, { flat: 0.55 + 0.3 * roll(), wide: 0.9 + 0.5 * roll(), kind: 26, solid: s > 0.5 })
  }
  // Along both sides of the cut, in heaps with gaps between them, smaller the further out.
  const long = small ? 9 : r * 1.9
  for (const s of [-1, 1]) for (let d = -r * 0.5; d < long;) {
    const big = (small ? 0.6 : 0.95) * (1 - 0.45 * max(0, d / long)), many = 1 + (roll() * 3 | 0)
    for (let i = 0; i < many; i++) stone(s * (r + 0.5 + big * (0.6 + 1.5 * roll()) + i * 0.5), d + (roll() - 0.5) * 2.2, big * (0.3 + 0.7 * roll()))
    d += (small ? 1.7 : 2.9) + roll() * (small ? 1.6 : 3.2)
  }
  // It breathes: whoever is near sees the air of the caves come out.
  { const [a, b] = spot(0, 0.5); cave(a, b); k.smoke?.(a, at.f + 0.4, b, r * 0.6) }
  // Over the way in, back from the edge.
  for (let i = 0; i < (small ? 5 : 9); i++) stone((roll() * 2 - 1) * r * 1.1, -(small ? 1.2 : 2.6) - roll() * r * 0.7, (small ? 0.5 : 0.9) * (0.35 + 0.65 * roll()))
}
// The mouths of one hill are one shape: one is never far from the other.
export const mouths = () => RIMS.map(([sort, name, ...which]) => {
  const all = which.map(n => lips()[n]), x = all.reduce((s, l) => s + l.x, 0) / all.length, z = all.reduce((s, l) => s + l.z, 0) / all.length
  return { name: `mouth ${name}`, mouths: which, site: [0, 0, 0, 0], middle: [x, z], wide: max(...all.map(l => hypot(l.x - x, l.z - z) + l.r * 2.6)), open: true, build: k => { for (const n of which) rim(k, n, SORTS[sort]) } }
})

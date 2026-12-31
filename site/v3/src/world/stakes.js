import { PLOTS } from './plots.js'
import { ground } from './terrain.js'

// What one sees of a plot out in the land: a stake at every corner with a bit of rope, pegs along the edge,
// and at the gate a board with its name, where one may look at what it costs. The show plot before the land
// office is made of the same things. No solids but the board's post: nobody trips over a peg.
const { atan2, hypot, max, min, PI, round } = Math
const CREAM = 'fff6e0', RED = 'd9483f', WOOD = 'planks 37523f'
const stake = (k, x, z) => { const y = ground(x, z); k.box(x, y - 0.25, z, 0.11, 0.87, 0.11, CREAM, { bevel: 0.018 }).ball(x, y + 0.67, z, 0.075, RED, { sides: 8 }) }
const peg = (k, x, z) => { const y = ground(x, z); k.box(x, y - 0.15, z, 0.07, 0.4, 0.07, CREAM, { bevel: 0 }).box(x, y + 0.25, z, 0.075, 0.09, 0.075, RED, { bevel: 0 }) }
function rope(k, a, b) {
  const end = ([x, z], up) => [x, ground(x, z) + up, z], one = end(a, 0.54), two = end(b, 0.27), low = one.map((v, i) => (v + two[i]) / 2 - (i === 1 ? 0.07 : 0))
  k.bar(one, low, 0.018, 'cloth f6c945', 5).bar(low, two, 0.018, 'cloth f6c945', 5)
}
// Where the board of a plot stands and which way it looks: out of the gate, away from the plot.
export function board({ at: [a, b, , d], gate: [x, z] }) {
  const [u, v] = z === b ? [0, -1] : z === d ? [0, 1] : x === a ? [-1, 0] : [1, 0]
  return [x + v * 1.9, z - u * 1.9, atan2(u, v)]
}
export function marks(k, { id, name, at: [a, b, c, d], gate: [gx, gz] }) {
  const corners = [[a, b], [c, b], [c, d], [a, d]]
  corners.forEach(([x, z], i) => {
    const [u, v] = corners[(i + 1) % 4], long = hypot(u - x, v - z), dx = (u - x) / long, dz = (v - z) / long, n = max(2, round((long - 3) / 4.5))
    stake(k, x, z)
    for (let j = 0; j <= n; j++) {
      const t = 1.5 + (long - 3) * j / n, p = [x + dx * t, z + dz * t]
      if (hypot(p[0] - gx, p[1] - gz) > 1.9) peg(k, ...p)
      if (j === 0) rope(k, [x, z], p); if (j === n) rope(k, [u, v], p)
    }
  })
  const [x, z, turn] = board({ at: [a, b, c, d], gate: [gx, gz] }), y = ground(x, z)
  k.within(x, y, z, turn * 180 / PI, k => {
    k.box(0, -0.3, 0, 0.1, 2.1, 0.1, WOOD, { bevel: 0.015 }).solid(-0.06, -0.06, 0.06, 0.06, 0, 1.8).ball(0, 1.86, 0, 0.085, RED, { sides: 10 })
    k.box(-0.52, 1.6, 0, 1.12, 0.07, 0.07, WOOD, { bevel: 0.012 }).bar([-0.03, 1.32, 0], [-0.3, 1.6, 0], 0.022, WOOD, 5)
    for (const s of [-1, 1]) k.bar([-0.56 + s * 0.36, 1.47, 0], [-0.56 + s * 0.36, 1.61, 0], 0.01, '2b2830', 4)
    k.box(-0.56, 1.0, 0, 0.96, 0.48, 0.05, 'metal e2b85a', { bevel: 0.012 })
    for (const s of [1, -1]) k.within(-0.56, 1.24, s * 0.0265, s > 0 ? 0 : 180, k => k.sign(0, 0, 0, 0.9, 0.42, name, { draw: 'plot' }))
    k.use('See this plot', 'land:' + id, -0.56, 0, 0, 1.7)
  })
}
// Near ones are one shape together.
const groups = []
for (const p of PLOTS) {
  const [a, b, c, d] = p.at, x = (a + c) / 2, z = (b + d) / 2, near = groups.find(g => hypot(g.x - x, g.z - z) < g.room)
  near ? near.plots.push(p) : groups.push({ x, z, room: p.name.startsWith('Village') ? 60 : 200, plots: [p] })
}
export const STAKES = groups.map(({ plots }) => {
  const side = i => [min(...plots.map(p => p.at[i])), max(...plots.map(p => p.at[i + 2]))], [a, c] = side(0), [b, d] = side(1)
  return { name: 'stakes', site: [0, 0, 0, 0], middle: [(a + c) / 2, (b + d) / 2], wide: hypot(c - a, d - b) / 2, reach: 160, rooms: [], lamps: [], build: k => { for (const p of plots) marks(k, p) } }
})

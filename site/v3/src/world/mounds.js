// Stepped mounds of stone, such as pyramids: tier upon tier, each a metre high, with rooms cut
// out of them. A room is a list [x0, z0, x1, z1, y0, y1] in metres from the middle of the mound
// and above its foot; heights are whole metres, so that floors and ceilings lie between two tiers.
const { min, max } = Math
const RIM = 1.4                        // how deep the outer row of stones is
const meets = (v, x0, z0, x1, z1, y) => v[4] <= y && v[5] > y && v[0] < x1 && v[2] > x0 && v[1] < z1 && v[3] > z0
const sorted = list => [...new Set(list.map(v => Math.round(v * 1000) / 1000))].sort((a, b) => a - b)

// What is left of a tier around its rooms, as few boxes as it takes.
function rest(half, rooms, y) {
  const cut = rooms.filter(v => meets(v, -half, -half, half, half, y))
  if (!cut.length) return [[-half, -half, half, half]]
  const inner = v => max(-half, min(half, v)), xs = sorted([-half, half, ...cut.flatMap(v => [inner(v[0]), inner(v[2])])]), zs = sorted([-half, half, ...cut.flatMap(v => [inner(v[1]), inner(v[3])])])
  const full = [], open = new Map()
  for (let j = 0; j + 1 < zs.length; j++) {
    const runs = new Map()
    for (let i = 0, from = null; i < xs.length; i++) {
      const stone = i + 1 < xs.length && !cut.some(v => meets(v, xs[i], zs[j], xs[i + 1], zs[j + 1], y))
      if (stone && from === null) from = xs[i]
      if (!stone && from !== null) { runs.set(from + ' ' + xs[i], [from, zs[j], xs[i], zs[j + 1]]); from = null }
    }
    // A run as wide as the one before grows by a row.
    for (const [key, box] of open) if (runs.has(key)) { box[3] = zs[j + 1]; runs.set(key, box) } else full.push(box)
    open.clear(); for (const [key, box] of runs) open.set(key, box)
  }
  return [...full, ...open.values()]
}

// `shell` gets the stones outside, `inside` the walls of the rooms. The mound has `tiers` tiers;
// the lowest reaches `half` metres from the middle and each one is `step` smaller.
export function mound(shell, inside, { half, step, tiers, rooms = [], stone, walls = stone, floor = walls }) {
  const reach = y => half - step * y
  for (let y = 0; y < tiers; y++) {
    const h = reach(y)
    for (const [a, b, c, d] of rest(h, rooms, y)) shell.solid(a, b, c, d, y ? y : -1, y + 1)
    const low = y ? 0 : 1, box = (a, b, c, d) => shell.box((a + c) / 2, y - low, (b + d) / 2, c - a, 1 + low, d - b, stone, { bevel: 0.07 })
    if (!rooms.some(v => meets(v, -h, -h, h, h, y))) { box(-h, -h, h, h); continue }
    if (y === tiers - 1) { for (const piece of rest(h, rooms, y)) box(...piece); continue }
    // Only its outer row can be seen, with the doors left out.
    for (const [side, a, b, c, d] of [[0, -h, -h, h, RIM - h], [0, -h, h - RIM, h, h], [1, -h, RIM - h, RIM - h, h - RIM], [1, h - RIM, RIM - h, h, h - RIM]]) {
      let from = side ? b : a
      const doors = rooms.filter(v => meets(v, a, b, c, d, y)).sort((v, w) => v[side] - w[side]), to = side ? d : c
      for (const v of [...doors, null]) {
        const end = v ? v[side] : to
        if (end - from > 0.02) side ? box(a, from, c, end) : box(from, b, end, d)
        if (v) from = v[side + 2]
      }
    }
  }
  if (!rooms.length) return
  // The faces that look into the rooms.
  const rims = rooms.flatMap(v => { const list = []; for (let y = v[4]; y < v[5]; y++) if (y < tiers) list.push(reach(y) - RIM, RIM - reach(y)); return list })
  const xs = sorted([...rooms.flatMap(v => [v[0], v[2]]), ...rims]), zs = sorted([...rooms.flatMap(v => [v[1], v[3]]), ...rims]), ys = sorted(rooms.flatMap(v => [v[4], v[5]]))
  const hollow = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i + 1 < xs.length && j + 1 < zs.length && k + 1 < ys.length && rooms.some(v => meets(v, xs[i], zs[j], xs[i + 1], zs[j + 1], ys[k]))
  for (let k = 0; k + 1 < ys.length; k++) for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < xs.length; i++) {
    if (!hollow(i, j, k)) continue
    const [x0, x1, z0, z1, y0, y1] = [xs[i], xs[i + 1], zs[j], zs[j + 1], ys[k], ys[k + 1]], edge = reach(y0) - RIM
    if (!hollow(i, j, k - 1)) inside.face([x0, y0 + 0.005, z1], [x1, y0 + 0.005, z1], [x1, y0 + 0.005, z0], [x0, y0 + 0.005, z0], floor)
    if (!hollow(i, j, k + 1) && y1 < tiers) inside.face([x0, y1 - 0.005, z0], [x1, y1 - 0.005, z0], [x1, y1 - 0.005, z1], [x0, y1 - 0.005, z1], walls)
    if (max(-x0, x1, -z0, z1) > edge + 0.01) continue // there the outer row stands
    if (!hollow(i - 1, j, k)) inside.face([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], walls)
    if (!hollow(i + 1, j, k)) inside.face([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], walls)
    if (!hollow(i, j - 1, k)) inside.face([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], walls)
    if (!hollow(i, j + 1, k)) inside.face([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], walls)
  }
}

// A flight of stairs towards +z, from the ground up to `high`: its foot is at z = 0.
export function flight(k, wide, high, long, stone, { cheek = 0.45, side = stone } = {}) {
  const n = Math.max(2, Math.round(high / 0.25)), h = high / n, d = long / n
  for (let i = 0; i < n; i++) k.box(0, i ? (i - 3) * h : -0.6, (i + 0.5) * d + 0.1, wide, i ? h * 4 : h + 0.6, d + 0.2, stone, { bevel: 0.025 })
  // In pieces, each only as thick as it must be: there may be rooms below.
  const parts = Math.ceil(high / 2), up = high / parts, on = long / parts
  const slope = (x0, x1, more) => { for (let i = 0; i < parts; i++) k.solid(x0, i * on, x1, (i + 1) * on, i * up - 1, i * up + more, 0, up) }
  slope(-wide / 2, wide / 2, 0)
  if (cheek) for (const s of [-1, 1]) {
    const m = Math.max(2, Math.round(high))
    for (let i = 0; i < m; i++) k.box(s * (wide + cheek) / 2, (i - 1) * high / m, (i + 0.5) * long / m, cheek, 2.25 * high / m, long / m, side, { bevel: 0.05 })
    slope(s * (wide + cheek) / 2 - cheek / 2, s * (wide + cheek) / 2 + cheek / 2, 0.75)
  }
}

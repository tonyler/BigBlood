// Stepped mounds of stone, such as pyramids: tier upon tier, each a metre high, with rooms cut
// out of them. A room is a list [x0, z0, x1, z1, y0, y1] in metres from the middle of the mound
// and above its foot; heights are whole metres, so that floors and ceilings lie between two tiers.
const { min, max } = Math
const RIM = 1.4                        // how deep the outer row of stones is
const meets = (v, x0, z0, x1, z1, y) => v[4] <= y && v[5] > y && v[0] < x1 && v[2] > x0 && v[1] < z1 && v[3] > z0
const sorted = list => [...new Set(list.map(v => Math.round(v * 1000) / 1000))].sort((a, b) => a - b)

// A number from 0 to 1 that is always the same for the same place.
const chance = (...at) => { let n = 7; for (const v of at) n = Math.imul(n ^ Math.round(v * 97) + 0x9e37, 0x5bd1e995) ^ n >>> 13; return ((n ^ n >>> 15) >>> 0) / 4294967296 }
// The same stone, but one by itself, without joints.
export const single = (stone, i) => stone.split(' ').slice(0, 2).join(' ') + ' -0.' + (i * 3 % 7 + 1)
// One old stone that looks along +z: from x0 to x1, `high` metres high and `out` metres before the wall.
// Its edges are worn, one upper corner is chipped, and with `skew` one end stands out more.
export function oldStone(k, x0, x1, high, out, colour, luck, { skew = 0, back = -0.3, worn = 0.05 } = {}) {
  const chip = 0.08 + 0.3 * high * luck * luck, left = luck * 7 % 1 < 0.5, mid = (x0 + x1) / 2
  const line = left ? [[x0, 0], [x1, 0], [x1, high], [x0 + chip * 1.3, high], [x0, high - chip]] : [[x0, 0], [x1, 0], [x1, high - chip], [x1 - chip * 1.3, high], [x0, high]]
  return k.slab(line, x => out + skew * (x - mid), back, worn, colour)
}
// The stones of one side that are out of line: a few stand well out, most only a hand's breadth.
function row(k, half, y, side, rooms, stone, loose) {
  const [, hex, long, high] = stone.split(' ')
  // Doors in this side, as [from, to] along it.
  const doors = rooms.filter(v => v[4] <= y && v[5] > y && [v[3], v[2], -v[1], -v[0]][side] > half - RIM).map(v => [[v[0], v[2]], [-v[3], -v[1]], [-v[2], -v[0]], [v[1], v[3]]][side])
  for (let x = -half, i = 0; x < half - 0.3; i++) {
    const luck = chance(half, side, i), wide = min(long * (0.6 + 0.8 * chance(i, half, side, 3)), half - x), a = x, b = x + wide
    x = b
    if (luck > loose || doors.some(d => a < d[1] + 0.3 && b > d[0] - 0.3)) continue
    const own = luck / loose, far = own > 0.93
    oldStone(k, a + 0.015, b - 0.015, high * (1 + 0.05 * chance(i, side, y)), 0.05 + 0.09 * own + (far ? 0.16 : 0), 'blocks ' + hex + ' -' + (0.08 + 0.12 * Math.floor(own * 7.99)).toFixed(2) + ' ' + high, own, { skew: far ? 0.12 * (own * 90 % 1 < 0.5 ? 1 : -1) : 0 })
  }
}

// The smooth coat that once covered the steps, where it still holds: on each side one course of
// slanting stones for every tier from `from` up, broken off towards the corners. One can walk up on it.
export function casing(shell, { half, step, tiers }, from, hex) {
  const lean = Math.atan(step) * 180 / Math.PI, long = Math.hypot(1, step)
  for (let side = 0; side < 4; side++) for (let y = from; y < tiers; y++) {
    const z = half - step * y, most = z - 0.25, ends = [-1, 1].map(s => s * most * (1 - (0.12 + 0.5 * (tiers - y) / (tiers - from)) * chance(side, y, s, 5))), n = Math.max(1, Math.round((ends[1] - ends[0]) / 1.9)), wide = (ends[1] - ends[0]) / n
    shell.within(0, y, 0, side * 90, k => {
      k.solid(ends[0], z, ends[1], z + step, 0, 1, 0, -1)
      k.within(0, 0, z + step, 0, k => { for (let i = 0; i < n; i++) oldStone(k, ends[0] + i * wide + 0.01, ends[0] + (i + 1) * wide - 0.01, long - 0.02, 0.03 * chance(i, y, side), 'blocks ' + hex + ' -' + (0.3 + 0.1 * Math.floor(6 * chance(y, i, side))).toFixed(1), i && i < n - 1 ? 0.1 : 0.9 * chance(i, side, y, 2), { back: -0.7, worn: 0.03 }) }, { tip: -lean })
    })
  }
}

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
// With `loose` that share of the stones in its outer row has come out of line at the foot, and fewer
// further up, where nobody sees them from close by.
export function mound(shell, inside, { half, step, tiers, rooms = [], stone, walls = stone, floor = walls, loose = 0 }) {
  const reach = y => half - step * y
  if (loose) for (let y = 0; y < tiers; y++) for (let side = 0; side < 4; side++) shell.within(0, y, 0, side * 90, k => k.within(0, 0, reach(y), 0, k => row(k, reach(y), y, side, rooms, stone, loose * (1 - 0.6 * y / tiers))))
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
  // Every step is one stone.
  const laid = (paint, i) => paint.startsWith('blocks') ? single(paint, i + 1) : paint
  const n = Math.max(2, Math.round(high / 0.25)), h = high / n, d = long / n
  for (let i = 0; i < n; i++) k.box(0, i ? (i - 3) * h : -0.6, (i + 0.5) * d + 0.1, wide, i ? h * 4 : h + 0.6, d + 0.2, laid(stone, i), { bevel: 0.025 })
  // In pieces, each only as thick as it must be: there may be rooms below.
  const parts = Math.ceil(high / 2), up = high / parts, on = long / parts
  const slope = (x0, x1, more) => { for (let i = 0; i < parts; i++) k.solid(x0, i * on, x1, (i + 1) * on, i * up - 1, i * up + more, 0, up) }
  slope(-wide / 2, wide / 2, 0)
  if (cheek) for (const s of [-1, 1]) {
    const m = Math.max(2, Math.round(high))
    for (let i = 0; i < m; i++) k.box(s * (wide + cheek) / 2, (i - 1) * high / m, (i + 0.5) * long / m, cheek, 2.25 * high / m, long / m, laid(side, i + s), { bevel: 0.05 })
    slope(s * (wide + cheek) / 2 - cheek / 2, s * (wide + cheek) / 2 + cheek / 2, 0.75)
  }
}

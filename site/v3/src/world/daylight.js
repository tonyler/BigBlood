import { topAt } from './blocks.js'

// How much of the sky gets in: 1 under the open sky, less and less the deeper one goes into a house.
// It is worked out from what is solid, in small cells, while the thread draws a place (see
// game/stages.js), and the painted walls darken by it (see graphics/built.js).
const { min, max, abs, round, floor, ceil, hypot, sin, cos, PI } = Math
export const CELL = 0.3                                      // metres
const AROUND = 2, KEEP = 0.93                                // cells of open air around the place; what is left of the light one cell further in
// Where the light comes from, and how much of it: from above, in slants, and low through doors and windows.
const FROM = [[0, 1, 0, 2]]
for (const [n, up, part] of [[6, 0.85, 1], [8, 0.36, 0.7]]) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 2 * PI, f = hypot(1, up); FROM.push([sin(a) / f, up / f, cos(a) / f, part]) }

// `box`: [x0, z0, x1, z1] of the place. Gives back its lowest corner, its size in metres and in cells, and a byte for each cell.
export function daylight(solids, [x0, z0, x1, z1]) {
  const about = solids.filter(b => b[5] - b[4] < 20 && b[2] > x0 && b[0] < x1 && b[3] > z0 && b[1] < z1)
  const low = min(...about.map(b => b[5])) - 1, high = max(...about.map(b => b.high ?? b[5] + max(0, b[6]) + max(0, b[7])))
  const at = [x0 - AROUND * CELL, low, z0 - AROUND * CELL], cells = [x1 - x0, high - low, z1 - z0].map(v => ceil(v / CELL) + 2 * AROUND), [nx, ny, nz] = cells
  const step = [1, nx, nx * ny], all = nx * ny * nz, shut = new Uint8Array(all)
  for (const b of about) {
    // Even a thin wall fills one cell, the one its middle is in, or the light would find its way through.
    const span = (a, c, o, n) => { let from = round((a - o) / CELL), to = round((c - o) / CELL); if (to <= from) { from = floor((a + c - 2 * o) / (2 * CELL)); to = from + 1 } return [max(0, from), min(n, to)] }
    const [i0, i1] = span(b[0], b[2], at[0], nx), [k0, k1] = span(b[1], b[3], at[2], nz)
    for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) {
      const [j0, j1] = span(b[4], topAt(b, min(b[2], max(b[0], at[0] + (i + 0.5) * CELL)), min(b[3], max(b[1], at[2] + (k + 0.5) * CELL))), low, ny)
      for (let j = j0; j < j1; j++) shut[i + j * nx + k * step[2]] = 1
    }
  }
  const sky = sweeps(shut, cells, step), light = spread(sky, shut, cells, step)
  // What is solid takes the darkest of what is next to it, so that no light seeps in through a wall.
  const bytes = new Uint8Array(all)
  for (let k = 0, c = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, c++) {
    if (!shut[c]) { bytes[c] = 255 * light[c] + 0.5; continue }
    let least = 1
    for (let z = max(0, k - 1); z <= min(nz - 1, k + 1); z++) for (let y = max(0, j - 1); y <= min(ny - 1, j + 1); y++) for (let x = max(0, i - 1); x <= min(nx - 1, i + 1); x++) { const q = x + y * nx + z * step[2]; if (!shut[q] && light[q] < least) least = light[q] }
    bytes[c] = 255 * least + 0.5
  }
  return { at, size: cells.map(n => n * CELL), cells, bytes }
}

// The light at one place, from the eight cells around it: what graphics/paint.js has the graphics chip do.
export function lightAt({ at, cells, bytes }, ...p) {
  const low = [], part = [], [nx, ny] = cells
  p.forEach((v, i) => { const c = min(cells[i] - 1, max(0, (v - at[i]) / CELL - 0.5)); low[i] = min(cells[i] - 2, floor(c)); part[i] = c - low[i] })
  let sum = 0
  for (let q = 0; q < 8; q++) {
    const on = [q & 1, q >> 1 & 1, q >> 2]
    sum += bytes[low[0] + on[0] + (low[1] + on[1]) * nx + (low[2] + on[2]) * nx * ny] * on.reduce((w, o, i) => w * (o ? part[i] : 1 - part[i]), 1)
  }
  return sum / 255
}

// The light of each direction goes through the cells slice by slice: what a cell gets is what the slice before it let through.
function sweeps(shut, cells, step) {
  const sky = new Float32Array(shut.length), one = new Float32Array(shut.length)
  let whole = 0
  for (const [dx, dy, dz, part] of FROM) {
    const d = [dx, dy, dz], a = abs(dx) > max(dy, abs(dz)) ? 0 : dy >= abs(dz) ? 1 : 2, [b, c] = [0, 1, 2].filter(i => i !== a)
    const na = cells[a], nb = cells[b], nc = cells[c], sa = step[a], sb = step[b], sc = step[c], up = d[a] > 0, u = d[b] / abs(d[a]), v = d[c] / abs(d[a])
    // It comes from between four cells of the slice before.
    const fu = floor(u), fv = floor(v), pu = u - fu, pv = v - fv, w0 = (1 - pu) * (1 - pv), w1 = pu * (1 - pv), w2 = (1 - pu) * pv, w3 = pu * pv
    const back = (up ? sa : -sa) + fu * sb + fv * sc
    whole += part
    for (let s = 0; s < na; s++) for (let k = 0; k < nc; k++) {
      const y = k + fv, inside = s > 0 && y >= 0 && y + 1 < nc
      let here = (up ? na - 1 - s : s) * sa + k * sc
      for (let i = 0; i < nb; i++, here += sb) {
        if (shut[here]) { one[here] = 0; continue }
        // Around the place is open sky.
        const x = i + fu, from = here + back, got = inside && x >= 0 && x + 1 < nb ? w0 * one[from] + w1 * one[from + sb] + w2 * one[from + sc] + w3 * one[from + sb + sc] : 1
        one[here] = got; sky[here] += part * got
      }
    }
  }
  for (let c = 0; c < sky.length; c++) sky[c] /= whole
  return sky
}

// Walls and floors pass on what falls on them: it gets darker with every cell that light has to go on from a door.
function spread(sky, shut, [nx, ny, nz], [, sy, sz]) {
  const far = sky.slice(), n = far.length
  for (let turn = 0; turn < 2; turn++) for (const way of [1, -1]) {
    const first = n => way > 0 ? 1 : n - 2, on = (i, n) => way > 0 ? i < n : i >= 0
    for (let k = first(nz); on(k, nz); k += way) for (let j = first(ny); on(j, ny); j += way) for (let i = first(nx), c = i + j * sy + k * sz; on(i, nx); i += way, c += way) {
      if (shut[c]) continue
      const most = max(far[c - way], far[c - way * sy], far[c - way * sz]) * KEEP
      if (most > far[c]) far[c] = most
    }
  }
  for (let c = 0; c < n; c++) far[c] = shut[c] ? 0 : min(1, 0.55 * sky[c] + 0.45 * far[c])
  return far
}

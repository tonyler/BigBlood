// Measures how high houses, trees and hills are along the rounds of the post (src/world/mailruns.js), and where the decks for
// the parcels stand, and writes it to src/world/mailground.js. To be run whenever a round or what stands on its way has changed:
//   node scripts/mailground.mjs          (about ten seconds)
//   node scripts/mailground.mjs --check  (writes nothing; says whether what is written there still holds)
import '../server/quiet.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { grow } from '../src/world/beyond.js'
import { SHADE, plant } from '../src/world/plants.js'
import { TILE, dig, land, pool, shore } from '../src/world/terrain.js'
import { village } from '../src/world/village.js'
import { PLOTS } from '../src/world/plots.js'
import { flora } from '../src/world/flora.js'
import { KIND } from '../src/world/plants.js'
import { COLS, DISC, ROW, RUNS, line, lowest, side } from '../src/world/mailruns.js'

const { abs, ceil, floor, hypot, max, min, round } = Math
const CLEAR = 3.6, UP = 0.3, ASIDE = 0.55, CELL = 2         // metres a plane keeps above everything; how steeply it climbs, along and across
const planted = new Float32Array(1440000), { records } = grow(planted.subarray(0, plant(planted, new Uint8Array(SHADE * SHADE)) * 8)); dig()
const tops = new Map(), key = (i, j) => (i + 4096) * 8192 + j + 4096
const put = (x0, z0, x1, z1, y) => { for (let i = floor(x0 / CELL); i <= x1 / CELL; i++) for (let j = floor(z0 / CELL); j <= z1 / CELL; j++) { const k = key(i, j); if (!(tops.get(k) > y)) tops.set(k, y) } }
const crowns = v => { for (let a = 0; a < v.length; a += 8) if (v[a + 6] === KIND.crown || v[a + 6] === KIND.palm) put(v[a] - v[a + 3] * 0.8, v[a + 2] - v[a + 5] * 0.8, v[a] + v[a + 3] * 0.8, v[a + 2] + v[a + 5] * 0.8, v[a + 1] + v[a + 4]) }
for (const b of village().solids) if (b[2] - b[0] < 200) put(b[0], b[1], b[2], b[3], b[5])
crowns(records)
// On somebody's land a house may stand one day. The post stays above an ordinary one; round a tower nobody can plan ahead.
const ORDINARY = { residential: 8, commercial: 12, community: 18 }, LOWER = { 'sunvale-r-003': 6, 'sunvale-r-017': 6, 'sunvale-c-003': 10, 'sunvale-c-004': 10, 'sunvale-h-002': 14 }
for (const { at: [a, b, c, d], floor, zone, id } of PLOTS) put(a, b, c, d, floor + (LOWER[id] ?? ORDINARY[zone]))
const tiles = new Set()
const top = (x, z) => max(land(x, z), shore(x, z) < 1 ? pool(x, z) : -99, tops.get(key(floor(x / CELL), floor(z / CELL))) ?? -99)
const write = v => round((max(0, v + 5)) * 10).toString(36).padStart(2, '0')

let out = '// Written by scripts/mailground.mjs: how high one has to fly along every round of the post, and where its decks stand.\nexport const GROUND = {\n'
for (const map of RUNS) {
  const way = line(map), { list, long, step, many } = way, rows = ceil(long / ROW), { half } = map, at = (s, q) => { const a = list[((round(s / step) % many) + many) % many]; return [a.x - a.fz * q, a.z + a.fx * q] }
  for (const s of list) for (const d of [-1, 0, 1]) for (const e of [-1, 0, 1]) { const i = floor(s.x / TILE) + d, j = floor(s.z / TILE) + e, n = i + ':' + j; if (!tiles.has(n)) { tiles.add(n); crowns(flora(i, j).v) } }
  // Each where it has the most room, near the place that was asked for: a deck on open ground, a net on a roof that is level.
  const ring = (x, z) => Array.from({ length: 6 }, (_, i) => top(x + 3.9 * Math.cos(i * Math.PI / 3), z + 3.9 * Math.sin(i * Math.PI / 3)))
  let last = 30
  const spots = map.spots.map(([x0, z0, kind]) => {
    let found = null
    const ahead = list.filter(s => s.i * step > last + 45 && s.i * step < long - 75)
    for (let dx = -8; dx <= 8; dx += 2) for (let dz = -8; dz <= 8; dz += 2) {
      const x = x0 + dx, z = z0 + dz
      let best = [1e9], y = -99
      for (const s of ahead) { const d = hypot(s.x - x, s.z - z); if (d < best[0]) best = [d, s.i * step, (x - s.x) * -s.fz + (z - s.z) * s.fx] }
      for (let a = -DISC; a <= DISC; a += 1) for (let b = -DISC; b <= DISC; b += 1) if (hypot(a, b) <= DISC) y = max(y, top(x + a, z + b))
      const feet = ring(x, z), deep = y - min(...feet), dry = [0, 1, 2, 3].every(i => shore(x + [4, -4, 0, 0][i], z + [0, 0, 4, -4][i]) < 1)
      if (abs(best[2]) > half - 3 || kind === 'raft' && !dry || kind === 'roof' && min(...feet) < land(x, z) + 2) continue
      const bad = (kind === 'raft' ? 0 : kind === 'roof' ? deep * 2 : y - land(x, z) + deep) + hypot(dx, dz) * 0.06
      if (!found || bad < found.bad) found = { bad, x, z, s: best[1], q: best[2], y: kind === 'raft' ? pool(x, z) + 0.45 : y + 0.5, feet: kind === 'raft' ? [] : feet }
    }
    if (!found) throw new Error(`nothing for ${map.key} ${x0} ${z0}`)
    const { x, z, s, q, y, feet } = found; last = s
    put(x - DISC, z - DISC, x + DISC, z + DISC, y)
    return [x, z, s, q, y, ...feet].map(v => round(v * 100) / 100)
  })
  // Twice over in both directions, so that the soft line between the rows still goes over everything.
  const floors = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
    const s = r / rows * long, q = (c / (COLS - 1) * 2 - 1) * half, wide = half / (COLS - 1) * 2 * 0.75
    let y = -99
    for (let a = -ROW; a <= ROW; a += 2) for (let b = -wide; b <= wide; b += 2) y = max(y, top(...at(s + a, q + b)))
    floors.push(y + CLEAR)
  }
  const d = long / rows, e = half * 2 / (COLS - 1)
  for (let n = 0; n < rows; n++) for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) { const i = r * COLS + c; for (const [a, b, far] of [[-1, 0, d * UP], [1, 0, d * UP], [0, -1, e * ASIDE], [0, 1, e * ASIDE]]) if (c + b >= 0 && c + b < COLS) floors[i] = max(floors[i], floors[(r + a + rows) % rows * COLS + c + b] - far) }
  // On the strip it stands on the ground, and from there it can only climb so fast.
  for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) { const s = r / rows * long, off = s > long / 2 ? max(0, long - s - 20) : max(0, s - 20), i = r * COLS + c; if (off < 90) floors[i] = min(floors[i], land(...at(s, 0)) + off * 0.36) }
  // How near it comes to anything, wing tips and all, wherever one is allowed to fly and has left the ground.
  let near = 99, where = ''
  const flown = { ground: floors, rows, long, half }
  for (let s = 30; s < long - 30; s += 1.5) for (let q = -side(flown, s), e = -q; q <= e; q += 1) for (const a of [-2.4, 0, 2.4]) { const free = lowest(flown, s, q) - top(...at(s, q + a)); if (free < near) { near = free; where = [s, q, ...at(s, q + a)].map(round).join(' ') } }
  const tight = list.filter(s => abs(bend(list, s.i, many, step)) > 1 / 34 && s.i % 6 === 0).map(s => `${round(s.x)},${round(s.z)}:${round(1 / abs(bend(list, s.i, many, step)))}`).join(' ')
  console.log(map.key, 'long', long.toFixed(0), 'rows', rows, 'tight', tight, 'nearest', near.toFixed(1), 'at', where)
  console.log('  floor', Array.from({ length: rows }, (_, r) => round(floors[r * COLS + 2])).join(' '))
  for (const [i, [x, z, s, q, y, ...feet]] of spots.entries()) console.log('  spot', i, map.spots[i].join(' '), 'at', x, z, 's', s, 'q', q, 'y', y, 'on', feet.map(round).join(' '))
  out += `  ${map.key}: {\n    floor: '${floors.map(write).join('')}',\n    spots: [${spots.map(s => `[${s.join(', ')}]`).join(', ')}]\n  },\n`
}
function bend(list, i, many, step) { const a = list[(i - 3 + many) % many], b = list[(i + 3) % many]; return (a.fx * b.fz - a.fz * b.fx) / (6 * step) }
out = out.replace(/,\n$/, '\n}\n')
const file = new URL('../src/world/mailground.js', import.meta.url)
if (process.argv.includes('--check')) { const same = readFileSync(file, 'utf8') === out; console.log(same ? 'still holds' : 'no longer holds: run scripts/mailground.mjs'); process.exit(same ? 0 : 1) }
writeFileSync(file, out)

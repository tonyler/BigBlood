import { land, shore, snow, soil } from './world/terrain.js'
import { FIELDS, placed } from './world/farm.js'
import { seeded } from './world/arenas.js'
import { layOut } from './world/race.js'
import { route } from './world/mailruns.js'
import { SITES, lands } from './world/lands.js'

// A race through open country, drawn as a map on paper: the land from above with the sun in the north-west, what grows
// there, and the road in ink. The inks are those of the other maps, see landmap.js and games.js.
const { floor, hypot, max, min } = Math
const EACH = 4                                                  // dots between two questions to the land
const INK = '#2e1e1a', GRASS = [[142, 176, 74], [158, 188, 84], [174, 199, 96], [189, 208, 110]], SAND = [236, 214, 156], ROCK = [176, 160, 136], WHITE = [240, 245, 248], SEA = [108, 178, 200]
const CROPS = ['#8fae3f', '#e2c057', '#f0b93a', '#d9c283', '#cf8a3f', '#7fb36a', '#a58ac4', '#7ba24a']      // see CROP in farm.js
const LEAVES = { woods: [['#c8792c', '#e59a3c'], ['#b0502c', '#d0703a'], ['#5b8f3c', '#7fae4c']], alps: [['#3f7440', '#5c9154']], jungle: [['#3f7440', '#5c9154']], farm: [['#5b8f3c', '#7fae4c']] }
export function country(map, canvas, wide, high) {
  const g = canvas.getContext('2d'), rnd = seeded(map.key), { list, edges, spots: waiting = [] } = map.mail ? route(map) : layOut(map), xs = list.map(p => p.x), zs = list.map(p => p.z)
  const [x0, x1, z0, z1] = [min(...xs), max(...xs), min(...zs), max(...zs)], tall = z1 - z0 > x1 - x0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
  canvas.width = wide; canvas.height = high
  // Its longer side lies along the card.
  const k = min((wide - 44) / (tall ? z1 - z0 : x1 - x0), (high - 52) / (tall ? x1 - x0 : z1 - z0)), top = high / 2 + 8
  const at = (x, z) => tall ? [wide / 2 - (z - mz) * k, top + (x - mx) * k] : [wide / 2 + (x - mx) * k, top + (z - mz) * k]
  const there = (u, v) => tall ? [mx + (v - top) / k, mz - (u - wide / 2) / k] : [mx + (u - wide / 2) / k, mz + (v - top) / k]
  const row = floor(wide / EACH) + 2, rows = floor(high / EACH) + 2, step = EACH / k, up = new Float32Array(row * rows), wet = new Float32Array(row * rows), sand = new Float32Array(row * rows), white = new Float32Array(row * rows), trees = []
  for (let j = 0, i = 0; j < rows; j++) for (let n = 0; n < row; n++, i++) {
    const [x, z] = there(n * EACH, j * EACH), y = up[i] = land(x, z)
    wet[i] = shore(x, z); sand[i] = soil(x, z, y).sand; white[i] = snow(x, z)
    if (n % 2 || j % 2 || wet[i] < 4) continue
    const lot = lands(x, z), kind = ['woods', 'jungle', 'alps', 'farm'].find(a => lot[a] > 0.5), many = { woods: 0.75, jungle: 0.75, alps: white[i] > 0.4 ? 0.12 : 0.4, farm: 0.1 }[kind] ?? 0
    if (rnd() < many) trees.push([n * EACH + rnd() * 7, j * EACH + rnd() * 7, LEAVES[kind][floor(rnd() * LEAVES[kind].length)]])
  }
  const image = g.createImageData(wide, high), out = image.data
  for (let v = 0, o = 0; v < high; v++) for (let u = 0; u < wide; u++, o += 4) {
    const i = floor(v / EACH) * row + floor(u / EACH), q = u % EACH / EACH, w = v % EACH / EACH, mix = f => (f[i] * (1 - q) + f[i + 1] * q) * (1 - w) + (f[i + row] * (1 - q) + f[i + row + 1] * q) * w
    const y = mix(up), dx = (up[i + 1] - up[i]) / step, dy = (up[i + row] - up[i]) / step, steep = hypot(dx, dy)
    const base = mix(wet) < 1 ? SEA : steep > 0.85 ? ROCK : mix(white) > 0.4 ? WHITE : mix(sand) > 0.5 ? SAND : GRASS[(floor(y / 5) % 4 + 4) % 4]
    const lit = dx + dy > 0.3 ? 0.88 : dx + dy < -0.3 ? 1.06 : 1
    for (let c = 0; c < 3; c++) out[o + c] = base[c] * lit
    out[o + 3] = 255
  }
  g.putImageData(image, 0, 0)
  g.lineJoin = g.lineCap = 'round'
  const shape = (points, shut) => { g.beginPath(); for (const p of points) g.lineTo(...at(...p)); if (shut) g.closePath() }
  if (map.theme === 'fields') for (const [a, b, c, d, crop] of FIELDS) {
    shape([placed(a, b), placed(c, b), placed(c, d), placed(a, d)], true)
    g.fillStyle = CROPS[crop]; g.fill(); g.strokeStyle = '#2e1e1a70'; g.lineWidth = 0.8; g.stroke()
  }
  const line = list.map(p => [p.x, p.z]), spots = line.map(p => at(...p)), stroke = (colour, w) => { shape(line, true); g.strokeStyle = colour; g.lineWidth = w; g.stroke() }
  const clear = trees.filter(([x, y]) => spots.every(([u, v]) => hypot(x - u, y - v) > 11)).sort((a, b) => a[1] - b[1])
  for (const [x, y, [dark, light]] of clear) {
    g.fillStyle = '#2e1e1a30'; g.beginPath(); g.ellipse(x + 1.2, y + 1.8, 3.8, 3.4, 0, 0, 7); g.fill()
    g.fillStyle = dark; g.strokeStyle = '#2e1e1acc'; g.lineWidth = 0.9; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.stroke()
    g.fillStyle = light; g.beginPath(); g.arc(x - 1, y - 1.1, 1.6, 0, 7); g.fill()
  }
  // In the air there is no road: dashes, and a round cloth wherever somebody waits.
  if (map.mail) { g.setLineDash([7, 8]); stroke('#2e1e1a', 5); stroke('#fff6df', 2.6); g.setLineDash([]) } else { stroke(INK, 12); stroke('#f3e4bf', 7.5) }
  // The three pyramids: four sides, each in its own light.
  for (const [a, b, r] of SITES.slice(0, 3)) {
    const h = r * 0.44, [x, y] = at(a, b), corners = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([p, q]) => [x + p * k, y + q * k])
    if (x < 0 || y < 0 || x > wide || y > high) continue
    g.strokeStyle = INK; g.lineWidth = 1.2
    corners.forEach((c, i) => { g.fillStyle = ['#ecd091', '#c79a54', '#a87c42', '#f6e2ae'][i]; g.beginPath(); g.moveTo(...c); g.lineTo(...corners[(i + 1) % 4]); g.lineTo(x, y); g.closePath(); g.fill(); g.stroke() })
  }
  // Where the ground breaks off: strokes that point down, as on any map.
  for (const e of edges) {
    const n = list.length, a = list[floor(e) % n], b = list[(floor(e) + 5) % n], [x, y] = at(a.x, a.z), [u, v] = at(b.x, b.z), l = hypot(u - x, v - y), fx = (u - x) / l, fy = (v - y) / l
    g.strokeStyle = '#b23a2c'; g.lineWidth = 2; g.beginPath()
    g.moveTo(x - fy * 11, y + fx * 11); g.lineTo(x + fy * 11, y - fx * 11)
    for (let i = -10; i <= 10; i += 4) { g.moveTo(x + fy * i, y - fx * i); g.lineTo(x + fy * i + fx * 5, y - fx * i + fy * 5) }
    g.stroke()
  }
  for (const p of waiting) for (const [r, colour] of [[9, INK], [7.4, '#e2483f'], [4.8, '#fff6df'], [2.2, '#e8b23c']]) { g.fillStyle = colour; g.beginPath(); g.arc(...at(p.x, p.z), r, 0, 7); g.fill() }
  // The gate, and which way they go from there.
  const [x, y] = spots[0], [u, v] = spots[5], l = hypot(u - x, v - y), fx = (u - x) / l, fy = (v - y) / l
  g.fillStyle = '#e2483f'; g.strokeStyle = INK; g.lineWidth = 1.4
  g.beginPath(); g.moveTo(x + fx * 21, y + fy * 21); g.lineTo(x + fx * 12 - fy * 6, y + fy * 12 + fx * 6); g.lineTo(x + fx * 12 + fy * 6, y + fy * 12 - fx * 6); g.closePath(); g.fill(); g.stroke()
  for (let i = 0; i < 18; i++) { g.fillStyle = (i + floor(i / 6)) % 2 ? '#fff' : INK; g.fillRect(x - 12 + i % 6 * 4, y - 27 + floor(i / 6) * 4, 4, 4) }
  g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 13, y + 3); g.lineTo(x - 13, y - 28); g.moveTo(x + 13, y + 3); g.lineTo(x + 13, y - 28); g.stroke()
}

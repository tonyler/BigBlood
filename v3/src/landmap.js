import { ground, shore, soil } from './world/terrain.js'
import { way } from './world/lands.js'
import { HOUSES, box, paving, street } from './world/plan.js'
import { flora } from './world/flora.js'
import { KIND } from './world/plants.js'
import { PLOTS } from './world/plots.js'
import { DEAREST } from './game/land.js'

// A plot of land and what lies round it, drawn as a map on paper: north is up, and the inks are those of
// the pictures in the shops (games.js). The ground is asked for every few metres and what lies between is
// worked out, so a map costs little; it is still drawn a few lines at a time while the game goes on.
const { abs, atan2, ceil, floor, hypot, max, min, PI, round } = Math
export const WIDE = 384, HIGH = 216
const SCALE = 3.6, EACH = 6, ROW = WIDE / EACH + 2, ROWS = HIGH / EACH + 2     // dots for a metre, dots between two questions
const INK = [46, 30, 26], GRASS = [[142, 176, 74], [158, 188, 84], [174, 199, 96], [189, 208, 110]], SAND = [236, 214, 156], SEA = [[122, 190, 206], [88, 164, 194]], ROAD = [240, 226, 194], FLAGS = [218, 204, 178], ROCK = [190, 170, 142]
const LEAVES = [['#5b8f3c', '#7fae4c'], ['#c8792c', '#e59a3c'], ['#3f7440', '#5c9154']]
const near = (x, z) => x > -200 && x < 200 && z > -200 && z < 200
const middle = ({ at: [a, b, c, d] }) => [(a + c) / 2, (b + d) / 2]
export const spot = (p, x, z) => { const [mx, mz] = middle(p); return [(x - mx) * SCALE + WIDE / 2, (z - mz) * SCALE + HIGH / 2] }

// The land without anybody's name on it. Stops after every few lines; `trunks`: what grows inside the valley.
export function* paper(p, canvas, trunks) {
  const g = canvas.getContext('2d'), [mx, mz] = middle(p), x0 = mx - WIDE / 2 / SCALE, z0 = mz - HIGH / 2 / SCALE, step = EACH / SCALE
  canvas.width = WIDE; canvas.height = HIGH
  const wet = new Float32Array(ROW * ROWS), high = new Float32Array(ROW * ROWS), road = new Float32Array(ROW * ROWS), stones = new Float32Array(ROW * ROWS), sand = new Float32Array(ROW * ROWS)
  for (let j = 0, k = 0; j < ROWS; j++) {
    for (let i = 0; i < ROW; i++, k++) {
      const x = x0 + i * step, z = z0 + j * step, y = high[k] = ground(x, z)
      wet[k] = shore(x, z); sand[k] = near(x, z) ? 0 : soil(x, z, y).sand
      road[k] = min(way(x, z)[0] - 2.2, near(x, z) ? street(x, z) : 9, 9); stones[k] = near(x, z) ? min(paving(x, z), 9) : 9
    }
    yield
  }
  const image = g.createImageData(WIDE, HIGH), out = image.data
  for (let v = 0, o = 0; v < HIGH; v++) {
    const j = floor(v / EACH), w = v / EACH - j
    for (let u = 0; u < WIDE; u++, o += 4) {
      const i = floor(u / EACH), q = u / EACH - i, k = j * ROW + i, a = (1 - q) * (1 - w), b = q * (1 - w), c = (1 - q) * w, d = q * w
      const mix = f => f[k] * a + f[k + 1] * b + f[k + ROW] * c + f[k + ROW + 1] * d
      const y = mix(high), dx = (high[k + 1] - high[k]) / step, dz = (high[k + ROW] - high[k]) / step, steep = hypot(dx, dz)
      // Light from the north-west, in two steps, as the land itself is painted.
      let [red, green, blue] = steep > 0.62 ? ROCK : mix(sand) > 0.5 ? SAND : GRASS[(floor(y / 2.5) % 4 + 4) % 4]
      const lit = dx + dz > 0.3 ? 0.9 : dx + dz < -0.3 ? 1.06 : 1
      red *= lit; green *= lit; blue *= lit
      // Something with an edge of ink round it. `d`: how many dots outside it.
      const lay = (d, [r, g, b], line) => { const on = min(1, max(0, 0.5 - d)), ink = min(1, max(0, line + 0.5 - abs(d))) * 0.72; red += (r - red) * on; green += (g - green) * on; blue += (b - blue) * on; red += (INK[0] - red) * ink; green += (INK[1] - green) * ink; blue += (INK[2] - blue) * ink }
      lay(mix(stones) * SCALE, FLAGS, 0.5); lay(mix(road) * SCALE, ROAD, 0.9)
      // The rim of the water rises steeply in one place and gently in another: its line is as wide everywhere.
      const s = mix(wet), sx = (wet[k + 1] - wet[k] + wet[k + ROW + 1] - wet[k + ROW]) / 2 / EACH, sz = (wet[k + ROW] - wet[k] + wet[k + ROW + 1] - wet[k + 1]) / 2 / EACH
      if (s < 2.5) lay((s - 1) / max(0.02, hypot(sx, sz)), SEA[s < 0.35 ? 1 : 0], 1)
      out[o] = red; out[o + 1] = green; out[o + 2] = blue; out[o + 3] = 255
    }
    if (v % 24 === 23) yield
  }
  g.putImageData(image, 0, 0)
  g.lineJoin = g.lineCap = 'round'
  // Trees, seen from above, the northern ones first.
  const trees = [], tree = (v, i) => { if (v[i + 6] === KIND.trunk) { const [x, y] = spot(p, v[i], v[i + 2]); if (x > -12 && y > -12 && x < WIDE + 12 && y < HIGH + 12) trees.push([x, y, v[i + 4] / 2.35, v[i + 7]]) } }
  if (trunks && near(mx, mz)) for (let i = 0; i < trunks.length; i += 8) tree(trunks, i)
  yield
  for (let i = floor(x0 / 50); i <= (x0 + WIDE / SCALE) / 50; i++) for (let j = floor(z0 / 50); j <= (z0 + HIGH / SCALE) / 50; j++) { const { v } = flora(i, j); for (let n = 0; n < v.length; n += 8) tree(v, n); yield }
  for (const [x, y, s, t] of trees.sort((a, b) => a[1] - b[1])) {
    const r = max(4.5, min(9, 7.5 * s)), [dark, light] = LEAVES[t < 0.16 ? 2 : t < 0.31 ? 1 : 0]
    g.fillStyle = '#2e1e1a30'; g.beginPath(); g.ellipse(x + 2, y + 3, r, r * 0.9, 0, 0, 7); g.fill()
    g.fillStyle = dark; g.strokeStyle = '#2e1e1acc'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + t * 9; g.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.52, a - 1.1, a + 1.1) } g.closePath(); g.fill(); g.stroke()
    g.fillStyle = light; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.28, r * 0.42, 0, 7); g.fill()
  }
  // The houses of the village: two halves of a roof, and the wall below it.
  if (near(mx, mz)) for (const h of [...HOUSES].sort((a, b) => a.z - b.z)) {
    const [a, b, c, d] = box(h), [x, y] = spot(p, a, b), [X, Y] = spot(p, c, d), along = h.turn % 2
    if (X < 0 || Y < 0 || x > WIDE || y > HIGH) continue
    g.strokeStyle = '#2e1e1a'; g.lineWidth = 1.6
    g.fillStyle = '#e9dcc0'; g.fillRect(x, y, X - x, Y - y + 5); g.strokeRect(x, y, X - x, Y - y + 5)
    g.fillStyle = '#b9543c'; g.fillRect(x, y, X - x, Y - y); g.fillStyle = '#d06a4c'; along ? g.fillRect(x, y, X - x, (Y - y) / 2) : g.fillRect(x, y, (X - x) / 2, Y - y)
    g.strokeRect(x, y, X - x, Y - y); g.beginPath(); along ? (g.moveTo(x, (y + Y) / 2), g.lineTo(X, (y + Y) / 2)) : (g.moveTo((x + X) / 2, y), g.lineTo((x + X) / 2, Y)); g.stroke()
  }
}

// Whose land it is, over that: every plot in sight with a rope round it, and a flag at the gate of the one that is meant.
// `colour` says what a plot is painted with.
export function claims(g, p, colour) {
  const line = q => { const [a, b, c, d] = q.at, [x, y] = spot(p, a, b), [X, Y] = spot(p, c, d); return [x, y, X - x, Y - y] }
  g.lineJoin = g.lineCap = 'round'
  for (const q of [...PLOTS.filter(q => q !== p), p]) {
    const [x, y, w, h] = line(q), own = q === p
    if (x > WIDE || y > HIGH || x + w < 0 || y + h < 0) continue
    g.globalAlpha = own ? 0.62 : 0.45; g.fillStyle = colour(q); g.fillRect(x, y, w, h); g.globalAlpha = 1
    g.strokeStyle = '#2e1e1a'; g.lineWidth = own ? 4.5 : 2.6; g.strokeRect(x, y, w, h)
    g.strokeStyle = own ? '#ffe14a' : '#fff6dc'; g.lineWidth = own ? 2 : 1; g.strokeRect(x, y, w, h)
    if (!own) continue
    for (const [u, v] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { g.fillStyle = '#fff6dc'; g.strokeStyle = '#2e1e1a'; g.lineWidth = 1.6; g.beginPath(); g.arc(u, v, 3.4, 0, 7); g.fill(); g.stroke() }
    const [u, v] = spot(p, ...p.gate).map(round)
    g.strokeStyle = '#2e1e1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(u, v); g.lineTo(u, v - 24); g.stroke()
    g.fillStyle = '#e2483f'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(u, v - 25); g.lineTo(u + 16, v - 19); g.lineTo(u, v - 12); g.closePath(); g.fill(); g.stroke()
  }
}

// ---- In words and numbers ----
const SIDES = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east']
export const where = p => { const x = (p.at[0] + p.at[2]) / 2, z = (p.at[1] + p.at[3]) / 2 - 106; return `${round(hypot(x, z) / 10) * 10} m ${SIDES[(round(atan2(z, x) / PI * 4) + 8) % 8]} of the village square` }
// A price one can count to: small steps for small ones.
export const steps = (v, way) => { const at = way > 0 ? v : v - 1, by = at < 20 ? 1 : at < 100 ? 5 : at < 500 ? 10 : at < 2000 ? 50 : at < 10000 ? 500 : 5000; return max(1, min(DEAREST, way > 0 ? (floor(v / by) + 1) * by : (ceil(v / by) - 1) * by)) }

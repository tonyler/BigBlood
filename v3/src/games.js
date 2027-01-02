import { clock } from './game/course.js'
import { layOut } from './world/parkour.js'
import * as roads from './world/race.js'
import { nth } from './game/race.js'
import { LOST } from './game/sled.js'
import * as fields from './world/fields.js'
import { country } from './racemap.js'
import { mountain } from './slopemap.js'
import { ended } from './cup.js'
import { TEAMS } from './game/match.js'
import { THEMES, seeded } from './world/arenas.js'
import { stepTo } from './menu.js'

// The shop of a mini game, on the screen: its maps as cards, what there is to know about the
// chosen one, and after a game how it went. The rules are in game/arcade.js.
const { max } = Math
const el = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e }
const button = (text, act, className = '') => { const b = el('button', className, text); b.onclick = act; return b }
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'
// `shop`: how the village calls it; `one` and `all`: the words for what one picks there.
export const SHOPS = {
  parkour: { title: 'Leap & Bounds', what: 'Parkour against the clock', shop: 'parkour shop', one: 'map', going: 'still running', fell: n => n ? `Fell ${times(n)}.` : 'No falls.' },
  race: { title: 'Zoomies Karting', what: 'Kart races across the country, and round the tracks', shop: 'kart shop', one: 'track', going: 'still driving', fell: n => n ? `Left the track ${times(n)}.` : 'Never left the track.' },
  sled: { title: 'Slippery Slope', what: 'Sled races down the mountain, with an avalanche behind', shop: 'ski lodge', one: 'run', going: 'still sliding', fell: n => n ? `The snow caught you ${times(n)}, that is ${n * LOST} seconds.` : 'The snow never caught you.' },
  fetch: { title: 'The Fetch Club', what: 'Football with one big tennis ball, on paws or in buggies', shop: 'Fetch Club', one: 'pitch', all: 'pitches', going: 'still playing', best: 'Biggest wins', fell: () => '' },
  paint: { title: 'Splat Happens', what: 'Paintball for two and a half minutes, most hits win', shop: 'paintball shop', one: 'arena', going: 'still playing', best: 'Most hits', fell: n => n ? `You were hit ${times(n)}.` : 'You were never hit.' },
  mail: { title: 'Sunvale Post', what: 'Air mail: fly low, drop parcels, hit the cloth', shop: 'post office', one: 'round', going: 'still flying', best: 'Most points', fell: n => `${n || 'No'} parcel${n === 1 ? '' : 's'} arrived where somebody waited.` },
  dodge: { title: 'Duck & Cover', what: 'Dodgeball for two minutes, most hits win', shop: 'dodgeball hall', one: 'court', going: 'still playing', best: 'Most hits', fell: n => n ? `You were hit ${times(n)}.` : 'You were never hit.' }
}
const PRIZE = ['', 'Bronze', 'Silver', 'Gold'], LEVEL = ['', 'Easy', 'Medium', 'Hard', 'Harder', 'Hardest']
const SORTS = { All: () => true, Easy: m => m.stars < 2, Medium: m => m.stars === 2, Hard: m => m.stars > 2, Big: m => m.crowd }
const star = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.5l6.6-.9z"/></svg>`
const cross = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>'
const coin = n => `<svg class="coin c${n}" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h4l2 7h-4zM17 2h-4l-2 7h4z"/><circle cx="12" cy="15" r="7"/><path class="paw" d="M12 14.3q3 2 1.6 3.5-1.6.7-3.2 0-1.4-1.5 1.6-3.5zM8.8 13.5h.1M10.900 11.700h.1M13.100 11.700h.1M15.200 13.500h.1"/></svg>`
// How hard a map is.
export const stars = map => { const s = el('span', 'stars'); s.innerHTML = Array.from({ length: 5 }, (_, i) => star.replace('<svg', `<svg class="${i < map.stars ? 'on' : ''}"`)).join(''); s.setAttribute('aria-label', LEVEL[map.stars]); return s }
const mix = (hex, k) => '#' + [0, 2, 4].map(i => Math.round(Math.max(0, Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')

// ---- A picture of a map ---------------------------------------------------------------------
// The whole way seen from the side and above, as far as a small card can show it.
const drawn = new Map()
export function picture(map, wide = 384, high = 216) {
  if (drawn.has(map)) return drawn.get(map)
  if (map.wild || map.downhill) { const canvas = el('canvas'); drawn.set(map, canvas); (map.wild ? country : mountain)(map, canvas, wide, high); return canvas }
  if (map.laps) return course(map, wide, high)
  if (map.field) return field(map, wide, high)
  const canvas = el('canvas'), g = canvas.getContext('2d'), T = THEMES[map.theme], { decks, flags } = layOut(map), rnd = seeded(map.key)
  canvas.width = wide; canvas.height = high
  drawn.set(map, canvas)
  const sky = g.createLinearGradient(0, 0, 0, high)
  sky.addColorStop(0, '#' + T.sky[0]); sky.addColorStop(1, '#' + T.sky[1])
  g.fillStyle = sky; g.fillRect(0, 0, wide, high)
  if (T.stars) for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`; g.fillRect(rnd() * wide, rnd() * high * 0.7, 2, 2) }
  // The floor far below.
  g.fillStyle = '#' + T.ground[1]; g.globalAlpha = 0.75
  g.beginPath(); g.moveTo(0, high * 0.86); g.quadraticCurveTo(wide / 2, high * 0.76, wide, high * 0.86); g.lineTo(wide, high); g.lineTo(0, high); g.fill()
  g.globalAlpha = 1
  // Along its longer side.
  const span = i => Math.max(...decks.map(d => i ? d.z : d.x)) - Math.min(...decks.map(d => i ? d.z : d.x)), along = span(1) > span(0)
  const flat = (x, y, z) => { const a = along ? -z : x, b = along ? x : z; return [a * 0.94 + b * 0.34, -y * 1.25 + b * 0.42 - a * 0.1] }
  const spots = decks.flatMap(d => [flat(d.x - d.hx, d.top, d.z - d.hz), flat(d.x + d.hx, d.top, d.z + d.hz), flat(d.x - d.hx, d.top - 1, d.z + d.hz), flat(d.x + d.hx, d.top + 1, d.z - d.hz)])
  const xs = spots.map(s => s[0]), ys = spots.map(s => s[1]), [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const k = Math.min((wide - 36) / (r - l), (high - 56) / (b - t)), at = (x, y, z) => { const [u, v] = flat(x, y, z); return [(u - (l + r) / 2) * k + wide / 2, (v - (t + b) / 2) * k + high / 2 + 4] }
  const face = (colour, ...points) => { g.fillStyle = colour; g.beginPath(); for (const p of points) g.lineTo(...at(...p)); g.closePath(); g.fill(); g.stroke() }
  g.lineJoin = 'round'; g.lineWidth = 1.6; g.strokeStyle = '#2e1e1acc'
  g.save(); g.setLineDash([5, 6]); g.strokeStyle = '#ffffffb0'; g.lineWidth = 2; g.beginPath(); for (const d of decks) g.lineTo(...at(d.x, d.top + 0.3, d.z)); g.stroke(); g.restore()
  const { hits } = T, colours = [hits.a, hits.b, hits.ball, hits.glove]
  for (const d of [...decks].sort((a, b) => flat(a.x, a.top * 0, a.z)[1] - flat(b.x, b.top * 0, b.z)[1])) {
    const c = d.kind === 'flag' || d.kind === 'finish' ? 'fff6dc' : colours[d.i % 4], tall = Math.max(0.5, d.thick * 0.7), [x, y, X, Y] = [d.x - d.hx, d.z - d.hz, d.x + d.hx, d.z + d.hz], low = d.top - tall
    face(mix(c, 0.62), [x, d.top, Y], [X, d.top, Y], [X, low, Y], [x, low, Y])
    face(mix(c, 0.78), ...along ? [[X, d.top, y], [X, d.top, Y], [X, low, Y], [X, low, y]] : [[X, d.top, y], [X, d.top, Y], [X, low, Y], [X, low, y]])
    face('#' + c, [x, d.top, y], [X, d.top, y], [X, d.top, Y], [x, d.top, Y])
  }
  for (const [i, f] of flags.entries()) {
    const [x, y] = at(...f.at), end = i === 0 ? '#4cb35c' : '#' + T.flag
    g.strokeStyle = '#2e1e1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 21); g.stroke()
    g.fillStyle = end; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 14, y - 17); g.lineTo(x, y - 11); g.closePath(); g.fill(); g.stroke()
  }
  const last = decks.at(-1), [x, y] = at(last.x, last.top, last.z)
  g.strokeStyle = '#2e1e1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 30); g.stroke()
  for (let i = 0; i < 12; i++) { g.fillStyle = (i + (i / 4 | 0)) % 2 ? '#fff' : '#2e1e1a'; g.fillRect(x + (i % 4) * 6, y - 32 + (i / 4 | 0) * 6, 6, 6) }
  return canvas
}

// A race track the same way: the road from above and a little from the side.
function course(map, wide, high) {
  const canvas = el('canvas'), g = canvas.getContext('2d'), T = THEMES[map.theme], { list, middle, boosts, forks } = roads.layOut(map), look = roads.LOOKS[map.theme], rnd = seeded(map.key), n = list.length
  canvas.width = wide; canvas.height = high
  drawn.set(map, canvas)
  const sky = g.createLinearGradient(0, 0, 0, high); sky.addColorStop(0, '#' + T.sky[1]); sky.addColorStop(1, '#' + T.ground[1])
  g.fillStyle = sky; g.fillRect(0, 0, wide, high)
  for (let i = 0; i < 34; i++) { g.fillStyle = T.stars ? '#ffffff90' : '#ffffff26'; g.beginPath(); g.ellipse(rnd() * wide, rnd() * high, T.stars ? 1.5 : 8 + rnd() * 26, T.stars ? 1.5 : 3 + rnd() * 7, 0, 0, 7); g.fill() }
  // Turned so that its longer side lies along the card.
  const flat = p => [p.x - middle[0], (p.z - middle[2]) * 0.62 - (p.y - middle[1]) * 2.1], spots = list.map(flat), xs = spots.map(p => p[0]), ys = spots.map(p => p[1])
  const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], k = Math.min((wide - 60) / (r - l), (high - 76) / (b - t)), spot = ([u, v]) => [(u - (l + r) / 2) * k + wide / 2, (v - (t + b) / 2) * k + high / 2 + 9], at = (i, low = 0) => { const [x, y] = spot(spots[(i + n) % n]); return [x, y + low] }
  g.lineCap = g.lineJoin = 'round'
  const road = (i, colour, w, low = 0) => { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); g.moveTo(...at(i, low)); g.lineTo(...at(i + 1, low)); g.stroke() }
  const plainly = c => '#' + /\b[0-9a-f]{6}\b/.exec(c)[0], rail = i => plainly(look.rail[(i / 3 | 0) % look.rail.length])
  const parts = [...list.keys()].filter(i => !list[i].gap), draw = some => {
    for (const i of some) road(i, '#2e1e1a', 21, 5); g.lineCap = 'round'
    for (const i of some) road(i, rail(i), 17); for (const i of some) road(i, plainly(look.road), 11)
  }
  // The short cuts first: they come out from below the road.
  for (const f of forks) {
    const way = f.list.filter(s => s.shown && !s.gap).map(s => [s, spot(flat(s))]), line = (colour, w, low) => { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); way.forEach(([s, [x, y]], i) => g[i && way[i - 1][0].i === s.i - 1 ? 'lineTo' : 'moveTo'](x, y + low)); g.stroke() }
    line('#2e1e1a', 14, 4); line(plainly(look.rail[0]), 11, 0); line(plainly(look.road), 6.5, 0)
  }
  draw(parts)
  // The bridges once more, over the road that goes below them.
  const over = i => parts.some(j => { const far = Math.abs(i - j), [x, y] = at(i), [u, v] = at(j); return Math.min(far, n - far) > 12 && list[j].y < list[i].y - 2 && Math.hypot(x - u, y - v) < 24 })
  g.lineCap = 'butt'; draw(parts.filter(over))
  g.setLineDash([]); for (const s of boosts) if (!s.fork) road(Math.round(s.s), '#ffe14a', 8)
  const [x, y] = at(0)
  for (let i = 0; i < 18; i++) { g.fillStyle = (i + (i / 6 | 0)) % 2 ? '#fff' : '#2e1e1a'; g.fillRect(x - 12 + (i % 6) * 5, y - 38 + (i / 6 | 0) * 5, 5, 5) }
  g.strokeStyle = '#2e1e1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 13, y + 3); g.lineTo(x - 13, y - 39); g.moveTo(x + 19, y + 3); g.lineTo(x + 19, y - 39); g.stroke()
  return canvas
}

// The tennis ball with its seam.
function ball(g, x, y, r) {
  g.fillStyle = '#d4ee3a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke()
  g.save(); g.clip(); g.strokeStyle = '#fffbe8'; g.lineWidth = max(1.6, r * 0.16)
  for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * 1.15, y - s * r * 0.5, r * 0.95, 0, 7); g.stroke() }
  g.restore()
}
// A pitch of the Fetch Club: its lines and boards, the two goals, the ball, and who plays there: paws or buggies.
function pitch(g, map, T, wide, high) {
  const { long: L, wide: W, corner: C, goal: [gw, gh, gd], posts, boxes, r } = map.pitch, s = map.buggies ? 1.75 : 1, [BLUE, ORANGE] = TEAMS.map(t => '#' + t.coat)
  const flat = (x, y, z) => [x * 0.9 + z * 0.42, z * 0.5 - x * 0.2 - y * 0.8], ends = [flat(-L - gd, 0, -gw), flat(L + gd, 0, gw), flat(L, gh, -W), flat(-L, 0, W)]
  const [l, rr, t, b] = [ends[0][0], ends[1][0], ends[2][1], ends[3][1]], k = Math.min((wide - 20) / (rr - l), (high - 20) / (b - t))
  const at = (x, y, z) => { const [u, v] = flat(x, y, z); return [(u - (l + rr) / 2) * k + wide / 2, (v - (t + b) / 2) * k + high / 2] }
  const way = (...points) => { g.beginPath(); for (const p of points) g.lineTo(...at(...p)) }, face = (colour, ...points) => { way(...points); g.closePath(); g.fillStyle = colour; g.fill(); g.stroke() }
  const round = (x, z, q, y = 0) => Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 12 * Math.PI) * q, y, z + Math.sin(i / 12 * Math.PI) * q])
  const rim = [[-L, -W + C], [-L + C, -W], [L - C, -W], [L, -W + C], [L, W - C], [L - C, W], [-L + C, W], [-L, W - C]], top = 0.7 * s, ink = '#2e1e1ac0'
  const goal = d => {
    const o = d < 0 ? BLUE : ORANGE, x = d * L, X = d * (L + gd); g.lineWidth = 1; g.strokeStyle = '#ffffffb0'
    for (let i = 0; i <= 5; i++) { const z = -gw + gw * 2 * i / 5; way([x, gh, z], [X, gh, z], [X, 0, z]); g.stroke(); way([X, gh * i / 5, -gw], [X, gh * i / 5, gw]); g.stroke() }
    for (const [w, c] of [[5, '#2e1e1a'], [3, o]]) { g.lineWidth = w; g.strokeStyle = c; way([x, 0, -gw], [x, gh, -gw], [x, gh, gw], [x, 0, gw]); g.stroke() }
  }
  const post = (x, z, a, h) => { g.lineWidth = 1; g.strokeStyle = ink; face('#' + T.hits.b, [x - a, 0, z + a], [x + a, 0, z + a], [x + a, h, z + a], [x - a, h, z + a]); face('#fff6dc', [x - a, h, z - a], [x + a, h, z - a], [x + a, h, z + a], [x - a, h, z + a]) }
  // Who plays: a paw, or a little buggy, in the colour of its team.
  const player = (x, z, colour) => {
    const [u, v] = at(x, 0, z); g.fillStyle = colour; g.strokeStyle = '#2e1e1a'; g.lineWidth = 1.2
    const dot = (dx, dy, a, b = a) => { g.beginPath(); g.ellipse(u + dx, v + dy, a, b, 0, 0, 7); g.fill(); g.stroke() }
    if (!map.buggies) { dot(0, 1.5, 4.6, 3.8); for (const [dx, dy] of [[-5.6, -2.4], [-2, -5.2], [2, -5.2], [5.6, -2.4]]) dot(dx, dy, 1.9); return }
    g.beginPath(); g.roundRect(u - 9, v - 6, 18, 7, 2.5); g.fill(); g.stroke(); g.beginPath(); g.roundRect(u - 4, v - 11, 8, 5.5, 2); g.fill(); g.stroke(); g.fillStyle = '#2e1e1a'; dot(-5, 2, 2.6); dot(5, 2, 2.6)
  }
  g.lineJoin = g.lineCap = 'round'; g.lineWidth = 1.2; g.strokeStyle = ink
  for (const [d, o] of [[-1, BLUE], [1, ORANGE]]) face(o, [d * L, 0, -gw], [d * (L + gd), 0, -gw], [d * (L + gd), 0, gw], [d * L, 0, gw])
  face('#' + T.ground[1], ...rim.map(([x, z]) => [x, 0, z]))
  g.save(); g.clip(); g.fillStyle = mix(T.ground[1], 0.93); for (let i = 0; i < 8; i += 2) { const x = -L + i * L / 4, X = x + L / 4; way([x, 0, -W], [X, 0, -W], [X, 0, W], [x, 0, W]); g.fill() } g.restore()
  g.strokeStyle = mix(T.ground[1], 1.3) === '#ffffff' ? '#5aa7d8' : '#fffbe8'; g.lineWidth = 1.5
  way([0, 0, -W], [0, 0, W]); g.stroke(); way(...round(0, 0, gw * 0.9)); g.stroke()
  for (const d of [-1, 1]) { way([d * L, 0, -gw * 1.5], [d * (L - gw * 1.25), 0, -gw * 1.5], [d * (L - gw * 1.25), 0, gw * 1.5], [d * L, 0, gw * 1.5]); g.stroke() }
  // The boards far away, what is on the pitch, then the boards close by.
  const board = list => { for (let i = 1; i < list.length; i++) { const [x, z] = list[i - 1], [X, Z] = list[i]; g.lineWidth = 1; g.strokeStyle = ink; face((x + X) < 0 ? '#dcebfa' : '#fde6d5', [x, 0, z], [X, 0, Z], [X, top, Z], [x, top, z]) } }
  board([[L, -gw], ...[rim[3], rim[2], [0, -W], rim[1], rim[0]], [-L, -gw]]); goal(1); goal(-1)
  for (const [x, z, a, h] of [...posts, ...boxes.map(([x, z, a, , h]) => [x, z, a, h])]) post(x, z, a, h)
  player(-L * 0.42, -W * 0.3, BLUE); player(-L * 0.5, W * 0.42, BLUE); player(L * 0.4, -W * 0.42, ORANGE); player(L * 0.34, W * 0.36, ORANGE)
  g.strokeStyle = '#2e1e1a'; ball(g, ...at(0, r, 0), max(8, k * r))
  board([[L, gw], rim[4], rim[5], [0, W], rim[6], rim[7], [-L, gw]])
}
// A field to fight on: its walls and roofs as blocks, seen from one corner.
function field(map, wide, high) {
  const canvas = el('canvas'), g = canvas.getContext('2d'), T = THEMES[map.theme], { kit, starts } = fields.layOut(map), [mx, my, mz] = map.at
  canvas.width = wide; canvas.height = high
  drawn.set(map, canvas)
  const sky = g.createLinearGradient(0, 0, 0, high); sky.addColorStop(0, '#' + T.sky[0]); sky.addColorStop(1, '#' + T.sky[1])
  g.fillStyle = sky; g.fillRect(0, 0, wide, high)
  if (map.grounds) { pitch(g, map, T, wide, high); return canvas }
  const flat = (x, y, z) => [(x - mx) * 0.86 + (z - mz) * 0.5, (z - mz) * 0.5 - (x - mx) * 0.29 - (y - my) * 0.86]
  const solid = kit.solids.filter(b => !b.unseen && b[5] - my < 14 && !(b[4] < my - 20 && b[5] > my + 13) && (b[2] - b[0]) * (b[3] - b[1]) > 0.12)
  const all = solid.flatMap(b => [flat(b[0], max(b[4], my - 1), b[1]), flat(b[2], b[5], b[1]), flat(b[0], b[5], b[3]), flat(b[2], max(b[4], my - 1), b[3])]), xs = all.map(p => p[0]), ys = all.map(p => p[1]), [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const k = Math.min((wide - 24) / (r - l), (high - 20) / (b - t)), at = (x, y, z) => { const [u, v] = flat(x, y, z); return [(u - (l + r) / 2) * k + wide / 2, (v - (t + b) / 2) * k + high / 2] }
  const face = (colour, ...points) => { g.fillStyle = colour; g.beginPath(); for (const p of points) g.lineTo(...at(...p)); g.closePath(); g.fill(); g.stroke() }
  g.lineJoin = 'round'; g.lineWidth = 1.2; g.strokeStyle = '#2e1e1ac0'
  const { hits } = T, colours = [hits.a, hits.ball, hits.b, hits.glove, hits.hub]
  // From the far corner to the near one, and what lies low first.
  solid.map((s, i) => [s, i]).sort(([a], [b]) => (a[5] - my > 0.4) - (b[5] - my > 0.4) || (a[1] + a[3] - a[0] - a[2]) - (b[1] + b[3] - b[0] - b[2]) || a[5] - b[5]).forEach(([[x, z, X, Z, low, top], i]) => {
    const wideOne = (X - x) * (Z - z) > 160 || top - my < 0.4, c = wideOne ? T.ground[1] : colours[(i * 7 + Math.round(top * 3)) % colours.length], y = max(low, my - 1.2)
    face(mix(c, 0.66), [x, top, Z], [X, top, Z], [X, y, Z], [x, y, Z]); face(mix(c, 0.82), [x, top, z], [x, top, Z], [x, y, Z], [x, y, z]); face(wideOne ? mix(c, 1.12) : '#' + c, [x, top, z], [X, top, z], [X, top, Z], [x, top, Z])
  })
  // And what one does there.
  if (map.court) {
    for (const [x, y, z] of fields.layOut(map).gifts) { const [u, v] = at(x, y + 0.5, z); g.fillStyle = '#e2483f'; g.beginPath(); g.arc(u, v, max(4, k * 0.42), 0, 7); g.fill(); g.lineWidth = 1.6; g.stroke(); g.fillStyle = '#ffffffb0'; g.beginPath(); g.arc(u - k * 0.13, v - k * 0.14, max(1, k * 0.1), 0, 7); g.fill() }
    return canvas
  }
  const rnd = seeded(map.key), inks = ['#ff5d3a', '#2f8fe0', '#ffc21e', '#4db04a', '#f27aa8']
  starts.forEach((_, i) => {
    const x = 30 + rnd() * (wide - 60), y = 26 + rnd() * (high - 52), s = 5 + rnd() * 9, turn = rnd() * 6
    g.fillStyle = inks[i % 5]; g.beginPath()
    for (let j = 0; j <= 30; j++) { const a = j / 30 * 6.2832, q = s * (1 + 0.28 * Math.sin(a * 3 + turn) + 0.22 * Math.sin(a * 7 + turn * 3)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) }
    g.fill(); for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x + Math.cos(turn + j * 2.1) * s * 1.9, y + Math.sin(turn + j * 2.1) * s * 1.9, s * 0.2, 0, 7); g.fill() }
  })
  return canvas
}

export class Games {
  // `catchMouse()` gives the mouse back to the game, `letGo()` lets go of everything held down.
  constructor(root, { arcade, stages, open, close }) {
    Object.assign(this, { root, arcade, stages, told: open, closed: close })
    this.open = false; this.mode = ''; this.kind = 'parkour'; this.sort = 'All'; this.map = null; this.seen = ''; this.todo = []; this.busy = false
  }
  // A time, or whatever else a game counts.
  says(v, kind = this.kind) { return this.arcade.games[kind].show?.(v) ?? clock(v) }
  get maps() { return this.arcade.games[this.kind].maps }
  // `mode`: 'shop' to choose, 'result' after a game.
  show(mode, kind = mode === 'result' && this.arcade.kind || this.kind) {
    this.mode = mode; this.kind = kind; this.open = true; this.root.hidden = false; this.root.className = mode + ' ' + kind
    this.map = this.arcade.map ?? (this.maps.includes(this.map) ? this.map : this.arcade.cup(kind))
    this.told()
    this.draw()
    this.root.querySelector(mode === 'shop' ? '.card[aria-pressed=true]' : '.first')?.focus({ preventScroll: true })
    this.root.querySelector('.card[aria-pressed=true]')?.scrollIntoView({ block: 'center' })
  }
  hide() { if (!this.open) return; this.open = false; this.root.hidden = true; document.activeElement?.blur?.(); this.closed() }
  // The place itself is made ready while one still chooses, see game/stages.js. Whoever is faster than that waits a moment.
  async play(together) {
    const { kind, map, stages } = this
    if (this.waits) return
    if (!stages.ready(kind, map)) {
      const { activeElement: b } = document, going = b?.tagName === 'BUTTON' && this.root.contains(b) ? b : null, word = going?.textContent
      this.waits = true; if (going) going.textContent = 'One moment…'
      await stages.want(kind, map)
      this.waits = false; if (going) going.textContent = word
      if (!this.open || this.map !== map || this.kind !== kind) return
    }
    this.hide(); this.arcade.play(kind, map, together)
  }
  // The arrow keys and the Escape key.
  key(a) {
    if (a.code === 'Escape') { a.preventDefault(); this.hide(); return }
    const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[a.code]
    if (step) { a.preventDefault(); stepTo([this.root], step) }
  }
  // Others come and go while the shop is open.
  update() {
    if (!this.open) return
    const now = JSON.stringify([this.arcade.waiting().map(([f, k, m]) => [f.id, f.name, k, m.key]), this.mode === 'result' && this.arcade.ranks().map(r => [r.name, r.done, r.done && r.time]), Object.keys(this.arcade.tops).length])
    if (now === this.seen) return
    const at = document.activeElement, was = this.root.contains(at) ? at.textContent : null, top = this.list?.scrollTop
    this.draw()
    if (was) [...this.root.querySelectorAll('button')].find(b => b.textContent === was)?.focus({ preventScroll: true })
    if (top) this.list.scrollTop = top
  }
  draw() {
    this.todo.length = 0
    this.seen = JSON.stringify([this.arcade.waiting().map(([f, k, m]) => [f.id, f.name, k, m.key]), this.mode === 'result' && this.arcade.ranks().map(r => [r.name, r.done, r.done && r.time]), Object.keys(this.arcade.tops).length])
    if (this.mode === 'shop') { this.shop(); this.stages.want(this.kind, this.map) } else this.result()
  }
  stars(map) { return stars(map) }
  medal(n) { const m = el('span', 'medal'); m.innerHTML = coin(n); m.title = PRIZE[n]; return m }
  // A map that was never seen before is drawn in a frame of its own, or a shop full of them would stop the game.
  image(map) {
    const to = el('canvas'), fill = () => { const from = picture(map); to.width = from.width; to.height = from.height; to.getContext('2d').drawImage(from, 0, 0) }
    if (drawn.has(map)) { fill(); return to }
    to.width = 384; to.height = 216
    this.todo.push([map, fill])
    const next = () => { this.busy = this.open && this.todo.length > 0; if (this.busy) { this.todo.shift()[1](); requestAnimationFrame(next) } }
    if (!this.busy) { this.busy = true; requestAnimationFrame(next) }
    return to
  }
  shop() {
    const { arcade, kind } = this, { title, what } = SHOPS[kind], head = el('header'), name = el('div', 'name'), tabs = el('div', 'tabs'), body = el('div', 'body'), list = this.list = el('div', 'cards'), cup = arcade.cup(kind), wait = arcade.waiting().filter(w => w[1] === kind)
    name.append(el('strong', '', title), el('span', '', what))
    for (const s of Object.keys(SORTS)) {
      if (!this.maps.some(SORTS[s])) continue
      const b = button(s, () => { this.sort = s; const maps = this.maps.filter(SORTS[s]); if (!maps.includes(this.map)) this.map = maps[0]; this.draw() }); b.setAttribute('aria-pressed', s === this.sort); tabs.append(b) }
    const shut = button('', () => this.hide(), 'close'); shut.innerHTML = cross; shut.title = 'Back to the village'; shut.setAttribute('aria-label', 'Close')
    head.append(name, tabs, shut)
    for (const map of this.maps.filter(SORTS[this.sort])) {
      const best = arcade.best[arcade.key(kind, map)], here = wait.filter(w => w[2] === map), card = button('', () => { if (this.map === map) return; this.map = map; const top = list.scrollTop; this.draw(); this.list.scrollTop = top; this.list.querySelector('[aria-pressed=true]').focus({ preventScroll: true }) }, 'card'), foot = el('span', 'foot')
      card.setAttribute('aria-pressed', map === this.map)
      foot.append(this.stars(map))
      if (best) { const won = arcade.games[kind].medal(map, best), b = el('span', 'best', this.says(best)); if (won) b.prepend(this.medal(won)); foot.append(b) }
      card.append(this.image(map), el('span', 'title', map.name), foot)
      if (here.length) card.append(el('span', 'badge wait', here.length === 1 ? `${here[0][0].name || 'Somebody'} is waiting` : here.length + ' are waiting')); else if (map === cup) card.append(el('span', 'badge', 'Cup of the day')); else if (map.crowd) card.append(el('span', 'badge', 'Big map'))
      list.append(card)
    }
    body.append(list, this.detail(wait.filter(w => w[2] === this.map)))
    this.root.replaceChildren(head, body)
  }
  // All about the chosen map, and the ways to play it.
  detail(here) {
    const { arcade, kind, map } = this, game = arcade.games[kind], box = el('div', 'detail'), cup = arcade.cup(kind) === map, goals = el('div', 'goals'), go = el('div', 'go')
    const title = el('h2', '', map.name); title.append(this.stars(map))
    for (const n of [3, 2, 1]) { const g = el('span', 'goal', this.says(game.goal(map, n))); g.prepend(this.medal(n)); goals.append(g) }
    box.append(this.image(map), title, el('p', '', map.about), goals)
    box.append(this.table(cup ? 'Best of today, for the cup' : SHOPS[kind].best ?? 'Best times', arcade.table(kind, map, cup)))
    // Whoever has company waiting is led there, else straight into the game.
    go.append(button('Play alone', () => this.play(false), here.length ? '' : 'lead'), button(here.length ? `Join ${here[0][0].name || 'them'}` : 'Play with others', () => this.play(true), here.length ? 'lead' : ''))
    box.append(go)
    return box
  }
  table(title, rows) {
    const t = el('div', 'table'); t.append(el('h3', '', title))
    if (!rows.length) t.append(el('p', '', 'Nobody has played it yet.'))
    const list = el('ol'); for (const [time, name, mine] of rows) { const li = el('li', mine ? 'mine' : ''); li.append(el('span', '', name), el('b', '', this.says(time))); list.append(li) }
    if (rows.length) t.append(list)
    return t
  }
  result() {
    const { arcade } = this, r = arcade.result
    if (!r) { this.hide(); return }
    const { map, kind, together } = arcade, { low } = arcade.games[kind], ranks = arcade.ranks(), mine = ranks.findIndex(x => x.mine), place = ranks.length > 1 ? nth(mine + 1) : '', { one, all = one + 's', going, fell } = SHOPS[kind], box = el('div', 'done'), cup = arcade.games[kind].match && ended(arcade.games[kind])
    const big = el('div', 'big'); if (r.medal) big.append(this.medal(r.medal)); big.append(el('b', '', cup ? cup.big : this.says(r.time)))
    const next = arcade.games[kind].goal(map, r.medal + 1), words = r.record ? r.was ? low ? `Your best so far, ${(r.was - r.time).toFixed(1)} s faster than before` : `Your best so far. It was ${this.says(r.was)}` : `Your first result on this ${one}` : r.was ? `Your best is ${this.says(r.was)}` : 'No hits this time'
    if (cup) box.append(el('h2', '', cup.title), el('p', 'on', map.name), big, el('p', r.record ? 'record' : '', cup.words + (r.record ? ' Your biggest win here.' : '')), el('p', '', r.medal < 3 ? `${PRIZE[r.medal + 1]} starts with ${next === 1 ? 'one goal' : next + ' goals'} more than they have.` : ''))
    else box.append(el('h2', '', place ? `${place} place` : r.medal ? PRIZE[r.medal] + ' medal' : low ? 'Finished' : arcade.games[kind].live ? 'Back on the ground' : 'Time is up'), el('p', 'on', map.name), big, el('p', r.record ? 'record' : '', words), el('p', '', fell(r.falls) + (r.medal < 3 ? ` ${PRIZE[r.medal + 1]} starts at ${this.says(next)}.` : '')))
    if (cup) { const list = el('ol', 'ranks teams'); for (const x of cup.list) { const li = el('li', x.mine ? 'mine' : ''); li.style.setProperty('--of', '#' + x.coat); li.append(el('span', '', x.name), el('b', '', x.goals ? `${x.goals} ${x.goals > 1 ? 'goals' : 'goal'}` : '–')); list.append(li) } box.append(list) }
    else if (ranks.length > 1) { const list = el('ol', 'ranks'); for (const x of ranks) { const li = el('li', x.mine ? 'mine' : ''); li.append(el('span', '', x.name), el('b', '', x.done ? this.says(x.time) : going)); list.append(li) } box.append(list) }
    else box.append(this.table(r.cup ? 'Cup of the day' : SHOPS[kind].best ?? 'Best times', arcade.table(kind, map, r.cup)))
    const go = el('div', 'go'), maps = this.maps, after = maps[(maps.indexOf(map) + 1) % maps.length]
    this.stages.want(kind, after)
    go.append(button('Play again', () => { this.hide(); arcade.again() }, 'first lead'), button('Next ' + one, () => { this.map = after; this.play(together) }), button(`All ${all}`, () => this.show('shop')), button('Back to the village', () => { this.hide(); arcade.leave() }))
    box.append(go)
    this.root.replaceChildren(box)
  }
}

// ---- Over the game itself ------------------------------------------------------------------
// The big 3, 2, 1, and who is how far.
export class Score {
  constructor(count, ranks) { this.count = count; this.list = ranks; this.seen = '' }
  tell(text, last = false) {
    const { count } = this
    clearTimeout(this.off)
    count.textContent = text; count.hidden = false; count.className = last ? 'last' : ''
    count.style.animation = 'none'; void count.offsetWidth; count.style.animation = ''
    if (last) this.off = setTimeout(() => { count.hidden = true }, 900)
  }
  clear() { clearTimeout(this.off); this.count.hidden = true }
  // `aside`: small at the edge, for a game that needs the middle.
  // `show`: what to write behind a name when it is not how far that one is.
  ranks(list, aside = false, show = null) {
    this.list.classList.toggle('outs', !!show)
    this.list.classList.toggle('side', aside)
    this.list.hidden = list.length < 2
    const now = JSON.stringify(list.map(r => [r.name, r.done, Math.round(r.far * 50), (r.done || show) && r.time]))
    if (this.list.hidden || now === this.seen) return
    this.seen = now
    this.list.replaceChildren(...list.map(r => {
      const li = el('li', r.mine ? 'mine' : ''), bar = el('i')
      bar.style.setProperty('--far', Math.round(r.far * 100) + '%')
      li.append(el('span', '', r.name), bar, el('b', '', show ? r.time : r.done ? clock(r.time) : Math.round(r.far * 100) + '%'))
      return li
    }))
  }
}

// The track seen from above, with everybody on it.
const SIDE = 150
export class Track {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.map = null; canvas.width = canvas.height = SIDE * 2 }
  show(game) {
    const { canvas, g } = this, way = game?.stage?.way
    canvas.hidden = !way
    if (!way) return
    if (this.map !== game.map) {
      this.map = game.map
      const xs = way.list.map(p => p.x), zs = way.list.map(p => p.z), [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], k = (SIDE - 26) / Math.max(r - l, b - t), [u, v] = way.downhill ? [(100 - SIDE) / (r - l), -k] : [k, k]   // a run goes down the map, and its bends are drawn wider than they are
      this.at = (x, z) => [(x - (l + r) / 2) * u + SIDE / 2, (z - (t + b) / 2) * v + SIDE / 2]
      this.road = new Path2D(); for (const p of way.list) this.road.lineTo(...this.at(p.x, p.z)); if (!way.downhill) this.road.closePath()
      this.forks = new Path2D(); for (const f of way.forks) f.list.forEach((p, i) => this.forks[i ? 'lineTo' : 'moveTo'](...this.at(p.x, p.z)))
    }
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, SIDE, SIDE); g.lineJoin = 'round'
    for (const [colour, w, thin] of [['#2e1e1ad9', 9, 6.5], ['#fff6df', 5.5, 3]]) { g.strokeStyle = colour; g.lineWidth = thin; g.stroke(this.forks); g.lineWidth = w; g.stroke(this.road) }
    const across = (s, colour, w, long) => { const i = Math.floor(s / way.step), a = way.list[i], b = way.list[i + 1], [u, v] = this.at(a.x, a.z), [p, q] = this.at(b.x, b.z), l = Math.hypot(p - u, q - v) / long, fx = (p - u) / l, fz = (q - v) / l; g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); g.moveTo(u - fz, v + fx); g.lineTo(u + fz, v - fx); g.stroke() }
    if (way.downhill) { across(way.gate, '#2e1e1a', 3, 6); across(way.goal, '#2e1e1a', 3, 6); g.lineCap = 'round'; across(game.snow, '#2e1e1a', 9, 9); across(game.snow, '#ffffff', 6, 9); g.lineCap = 'butt' } else across(0, '#2e1e1a', 3, 6)
    // Who waits for a parcel, and who has one.
    for (const p of way.spots ?? []) { const [u, v] = this.at(p.x, p.z), got = game.kart.served >> p.i & 1; for (const [r, colour] of [[6.5, '#2e1e1a'], [5.2, got ? '#8fce5a' : '#fff6df'], ...got ? [] : [[2.6, '#e2483f']]]) { g.fillStyle = colour; g.beginPath(); g.arc(u, v, r, 0, 7); g.fill() } }
    const all = [...game.karts()]
    for (const k of all.reverse()) { const own = k === game.kart; g.fillStyle = '#' + k.coat; g.strokeStyle = own ? '#fff' : '#2e1e1a'; g.lineWidth = own ? 2.5 : 1.5; g.beginPath(); g.arc(...this.at(k.x, k.z), own ? 6 : 4.5, 0, 7); g.fill(); g.stroke() }
  }
}
